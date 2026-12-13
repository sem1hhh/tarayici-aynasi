import '@fontsource/ibm-plex-serif/latin-400.css';
import '@fontsource/ibm-plex-serif/latin-ext-400.css';
import '@fontsource/ibm-plex-serif/latin-400-italic.css';
import '@fontsource/ibm-plex-serif/latin-ext-400-italic.css';
import '@fontsource/ibm-plex-serif/latin-600.css';
import '@fontsource/ibm-plex-serif/latin-ext-600.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-ext-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-ext-600.css';
import '../style.css';

import type { SignalResult } from '../types';
import { createCard, type CardHandle } from './cards';
import { createToast } from './toast';
import { skeleton, uiText } from '../copy/uiText';

export interface UIHandlers {
  onToggle(id: string, on: boolean): void;
  /** Kart göründüğü (belirme animasyonu başladığı) anda, her id için yalnızca bir kez. */
  onReveal(id: string): void;
}

export interface UI {
  renderSignals(signals: SignalResult[]): void; // kartları satır satır belirterek çizer
  showToast(msg: string): void;
  showCombination(line: string): void;
  setCrowdCount(remaining: number, total: number): void;
  crowdCanvas: HTMLCanvasElement; // kalabalık modülü bu canvas'a çizecek
  /** Bulgulardan sonra, "Kendini koru"dan önce boş bölüm: yazma testi buraya monte edilir. */
  typingContainer: HTMLElement;
}

/** Kartlar arası süre (ms). Kart belirmesi = tespit; hızlı ama okunabilir. */
const REVEAL_STEP_MS = 240;
/** Bulgulara gelirken yapılan kaydırma/tıklama, gösterimi hemen atlatmasın. */
const SKIP_GRACE_MS = 600;
/**
 * Bulgular "görünür" sayılmadan önce durum satırının, yapışkan şeridin üstünde bu kadar
 * yukarı çıkması gerekir. Böylece ilk kart şeridin arkasında değil, gözün önünde belirir.
 */
const REVEAL_PAD_PX = 72;

/** Dosya numarası: tarih + rastgele ek. Hiçbir yere gönderilmez, yalnızca dekor. */
function fileNumber(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  const tail = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, '0');
  return `TA-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${tail}`;
}

function q<T extends Element>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`UI: ${selector} bulunamadı`);
  return found;
}

export function mountUI(
  root: HTMLElement,
  handlers: UIHandlers,
): UI {
  root.innerHTML = skeleton;

  const crowdEl = q<HTMLElement>(root, '.crowd');
  const list = q<HTMLOListElement>(root, '.cards');
  const status = q<HTMLElement>(root, '.scan-status');
  const combination = q<HTMLElement>(root, '.combination');
  const crowdCanvas = q<HTMLCanvasElement>(root, '.crowd-canvas');
  const crowdSelf = q<HTMLElement>(root, '.crowd-self');
  const crowdCount = q<HTMLElement>(root, '.crowd-count');
  const crowdLive = q<HTMLElement>(root, '[data-crowd-live]');
  const toastEl = q<HTMLElement>(root, '.toast');
  const typingContainer = q<HTMLElement>(root, '.typing');

  // Dosya başlığı: numara ve açılış zamanı (yerel saat, yalnızca ekranda).
  const opened = new Date();
  q<HTMLElement>(root, '[data-file-no]').textContent = fileNumber(opened);
  const openedEl = q<HTMLTimeElement>(root, '[data-opened]');
  openedEl.dateTime = opened.toISOString();
  openedEl.textContent = new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(opened);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cards = new Map<string, CardHandle>();
  let latest: SignalResult[] = [];

  // ---- Satır satır tespit (tespit = sansürün kalkması) ----
  const queue: CardHandle[] = [];
  const revealedIds = new Set<string>();
  let inView = false;
  let running = false;
  let startedAt = 0;
  let timer = 0;

  function updateStatus(): void {
    const total = cards.size;
    if (total === 0) return;
    if (running || queue.length > 0) {
      const shown = total - queue.length;
      status.setAttribute('aria-busy', 'true');
      status.textContent = uiText.scanProgress(shown, total);
      return;
    }
    const hidden = latest.filter((s) => !s.supported).length;
    const read = total - hidden;
    status.setAttribute('aria-busy', 'false');
    status.textContent = uiText.scanDone(read, hidden);
  }

  function finish(): void {
    window.clearTimeout(timer);
    timer = 0;
    running = false;
    updateStatus();
  }

  /** Kartın sansürünü kaldır ve orkestratöre bildir (aynı id için bir kez: tespit = ayırt edilme). */
  function show(card: CardHandle): void {
    card.detect();
    const id = card.el.dataset.id;
    if (id && !revealedIds.has(id)) {
      revealedIds.add(id);
      handlers.onReveal(id);
    }
  }

  function revealNext(): void {
    const card = queue.shift();
    if (!card) {
      finish();
      return;
    }
    show(card);
    const el = card.el;
    el.classList.add('card--enter');
    // Animasyon bitince sınıfı kaldır: son durum animasyonun fill'ine bağlı kalmasın.
    const done = (e: AnimationEvent): void => {
      if (e.target !== el) return;
      el.classList.remove('card--enter');
      el.removeEventListener('animationend', done);
    };
    el.addEventListener('animationend', done);
    updateStatus();
    timer = window.setTimeout(revealNext, REVEAL_STEP_MS);
  }

  function skipAll(): void {
    while (queue.length) show(queue.shift()!);
    // Yarım kalan satır animasyonları da anında tamamlansın.
    list.querySelectorAll('.card--enter').forEach((c) => c.classList.remove('card--enter'));
    finish();
  }

  function startReveal(): void {
    if (running || queue.length === 0) return;
    if (reduceMotion.matches) {
      skipAll();
      return;
    }
    running = true;
    startedAt = performance.now();
    revealNext();
  }

  // Gösterim yalnızca bulgular görünür olunca başlar (startReveal), bu yüzden `running` zaten
  // "bölüm görüldü" demektir: açılıştaki ilk kaydırma kartları önceden açamaz.
  function onUserSkip(): void {
    if (running && performance.now() - startedAt > SKIP_GRACE_MS) skipAll();
  }
  for (const type of ['pointerdown', 'wheel', 'touchmove', 'keydown'] as const) {
    window.addEventListener(type, onUserSkip, { passive: true });
  }

  // Görünürlük: durum satırı (kartların hemen üstü), alttaki yapışkan şeridin ÜSTÜNDEKİ görünür
  // alana REVEAL_PAD_PX kadar girince. Mobilde şerit ekranın altını örter; masaüstünde panel
  // sağda olduğu için alttan yalnızca pay düşülür. Düzen değişince (döndürme, 960px eşiği)
  // gözlemci yeni payla yeniden kurulur.
  function bottomInset(): number {
    const vh = window.innerHeight;
    const r = crowdEl.getBoundingClientRect();
    const isBottomStrip = r.width >= window.innerWidth * 0.9 && r.bottom >= vh - 1;
    const strip = isBottomStrip ? Math.max(0, vh - r.top) : 0;
    // Çok kısa ekranlarda (yatay telefon) kök alan sıfıra inmesin.
    return Math.round(Math.min(strip + REVEAL_PAD_PX, vh * 0.6));
  }

  if ('IntersectionObserver' in window) {
    let io: IntersectionObserver | null = null;
    let inset = -1;
    const observe = (): void => {
      const next = bottomInset();
      if (next === inset) return;
      inset = next;
      io?.disconnect();
      io = new IntersectionObserver(
        (entries) => {
          // Hızlı kaydırmada satır bir karede üstten çıkabilir: geçilmişse de görülmüş say.
          inView = entries.some(
            (e) => e.isIntersecting || e.boundingClientRect.bottom <= (e.rootBounds?.top ?? 0),
          );
          if (inView) startReveal();
        },
        { rootMargin: `0px 0px -${next}px 0px`, threshold: 0 },
      );
      io.observe(status);
    };
    observe();
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(observe, 150);
    });
  } else {
    inView = true;
  }

  // ---- Kalabalık sayacı ----
  const fmt = new Intl.NumberFormat('tr-TR');
  let liveTimer = 0;

  function setCrowdCount(remaining: number, total: number): void {
    const r = Math.max(0, Math.round(remaining));
    crowdCount.replaceChildren();
    crowdCount.classList.toggle('is-alone', r <= 1);
    crowdSelf.classList.toggle('is-alone', r <= 1);
    let text: string;
    if (r <= 1) {
      text = uiText.alone();
      crowdCount.textContent = text;
    } else if (r === total) {
      text = uiText.people(fmt.format(total));
      crowdCount.textContent = text;
    } else {
      const [before, after] = uiText.crowdCountParts(fmt.format(total));
      const current = fmt.format(r);
      text = before + current + after;
      const strong = document.createElement('strong');
      strong.textContent = current;
      crowdCount.append(before, strong, after);
    }
    // Ekran okuyucuya animasyon karelerini değil, son durumu bildir.
    window.clearTimeout(liveTimer);
    liveTimer = window.setTimeout(() => {
      crowdLive.textContent = text;
    }, 900);
  }

  return {
    crowdCanvas,
    typingContainer,
    showToast: createToast(toastEl, q<HTMLElement>(toastEl, '[data-toast-message]')),
    showCombination(line) {
      if (combination.textContent === line) return;
      combination.textContent = line;
      combination.hidden = !line;
      combination.classList.toggle('is-revealed', Boolean(line));
    },
    setCrowdCount,
    renderSignals(signals: SignalResult[]): void {
      latest = signals;
      const seen = new Set<string>();
      let position: ChildNode | null = list.firstChild;
      for (const s of signals) {
        seen.add(s.id);
        const existing = cards.get(s.id);
        if (existing) {
          existing.update(s);
          if (existing.el !== position) list.insertBefore(existing.el, position);
          position = existing.el.nextSibling;
          continue;
        }
        // Kart sansürlü olarak hemen yerini alır; tespit sırası gelince şerit kalkar.
        const card = createCard(s, handlers.onToggle);
        cards.set(s.id, card);
        queue.push(card);
        list.insertBefore(card.el, position);
      }
      for (const [id, card] of cards) {
        if (!seen.has(id)) {
          card.el.remove();
          cards.delete(id);
          const i = queue.indexOf(card);
          if (i >= 0) queue.splice(i, 1);
        }
      }
      updateStatus();
      if (inView) startReveal();
    },
  };
}
