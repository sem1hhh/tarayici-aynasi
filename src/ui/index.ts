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

export interface UIHandlers {
  onToggle(id: string, on: boolean): void;
  onCrowdScroll(ids: ReadonlySet<string>): void;
}

export interface UI {
  renderSignals(signals: SignalResult[]): void; // kartları satır satır belirterek çizer
  showToast(msg: string): void;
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

// Statik iskelet: sinyal verisi içermez, sinyaller daima textContent ile yazılır.
const SKELETON = `
<canvas class="crowd-canvas" aria-hidden="true"></canvas>
<span class="crowd-self" aria-hidden="true"></span>
<main class="page">
  <section class="intro" aria-labelledby="intro-title">
    <div class="file-head">
      <span class="stamp stamp--secret">Gizli</span>
      <dl class="file-meta">
        <div><dt>Dosya no</dt><dd data-file-no>—</dd></div>
        <div><dt>Açılış</dt><dd><time data-opened>—</time></dd></div>
      </dl>
    </div>
    <h1 class="intro-title" id="intro-title">
      <span>Çerez koymadık. İzin istemedik.</span>
      <span>Hiçbir şeye tıklamadın.</span>
      <span class="intro-accent">Ve yine de seni tanıdık.</span>
    </h1>
    <a class="intro-arrow" href="#bulgular" aria-label="Dosyayı aç">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M12 4v15m0 0-6.5-6.5M12 19l6.5-6.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/>
      </svg>
    </a>
  </section>

  <section class="section findings" id="bulgular" aria-labelledby="bulgular-title">
    <p class="kicker">Bulgular</p>
    <h2 id="bulgular-title">Tarayıcın arkandan neler söylüyor</h2>
    <dl class="subject">
      <div><dt>Konu</dt><dd>Bu tarayıcının sahibi (adı henüz bilinmiyor)</dd></div>
      <div><dt>Kaynak</dt><dd>Tarayıcının kendisi. İzin istenmedi.</dd></div>
    </dl>
    <p class="lead">
      Tek soru sormadık, tarayıcın hepsini kendi döktü. İstersen her kaydı yanındaki anahtarla sustur.
      Her nokta bir insan. Açık kalan her sinyal, seni kalabalığın içinden cımbızla çeker.
    </p>
    <p class="scan-status" role="status" aria-live="polite" aria-busy="true">Okunuyor…</p>
    <ol class="cards"></ol>
  </section>

  <section class="section typing" id="yazma"></section>

  <p class="section hidden-verdict" hidden></p>

  <section class="section protect" aria-labelledby="koru-title">
    <p class="kicker">Kendini koru</p>
    <h2 id="koru-title">Gerçek hayatta bu kapatma tuşları yok</h2>
    <p class="lead">Girdiğin siteler bunları senden izin almadan okuyor. Tamamen görünmez olamazsın ama işlerini fena zorlaştırabilirsin:</p>
    <ol class="tips">
      <li>
        <strong>Parmak izi kalkanı olan bir tarayıcı seç.</strong>
        Brave ve Tor Browser bu sinyalleri bulanıklaştırır ya da herkesi aynı gösterir.
        Firefox'un “Sıkı” izleme koruması bilinen parmak izi betiklerini engeller; daha ileri giden
        <code>privacy.resistFingerprinting</code> ayarı bazı siteleri bozabilir. Safari de gizli pencerelerde
        gelişmiş parmak izi korumasını açar.
      </li>
      <li>
        <strong>Kullanmadığın eklentileri temizle.</strong>
        Her ekstra eklenti seni biraz daha benzersiz yapar; üstelik bazıları gezdiğin her sayfayı okur.
      </li>
      <li>
        <strong>İşle özel hayatı ayrı profile böl.</strong>
        Çerezler ve oturumlar profiller arası sıçramaz. Dürüst olalım: ekran, işlemci, ekran kartı gibi
        donanım sinyalleri her profilde aynı kalır.
      </li>
      <li>
        <strong>Tek tek ayar kurcalama, kalabalığa karış.</strong>
        Ne kadar sıra dışı ayar yaparsan o kadar nadir olursun; “Beni izleme” bile seni biraz daha ayırt edilebilir
        yapabilir. Herkese aynı kalkanı takan tarayıcı, el yordamıyla yapılan ayarlardan iyidir.
      </li>
    </ol>
  </section>

  <footer class="section outro">
    <p class="kicker kicker--plain">Dosya kapanışı</p>
    <p class="outro-text">
      Tek bayt bile sunucuya gitmedi; sadece konum için dışarı bir istek çıktı.
      <span class="outro-dare">İnanmıyorsan <code>DevTools &gt; Network</code>'e bak.</span>
    </p>
    <a class="outro-top" href="#intro-title">Başa dön ↑</a>
  </footer>
</main>

<aside class="crowd" aria-labelledby="crowd-title">
  <div class="crowd-head">
    <p class="crowd-tag">Ek A · Kalabalık</p>
    <h2 class="crowd-title" id="crowd-title">Senin gibi kaç kişi var?</h2>
    <p class="crowd-desc">Her nokta bir insan. Açık her sinyal, sana benzemeyenleri eler.</p>
  </div>
  <div class="crowd-meta">
    <p class="crowd-count" aria-hidden="true"></p>
    <p class="crowd-note">Oranlar temsilidir.</p>
  </div>
  <button type="button" class="crowd-mute" aria-pressed="false">Tümünü sustur</button>
  <p class="sr-only" aria-live="polite" data-crowd-live></p>
  <div class="toast" role="status" aria-live="polite" aria-atomic="true"></div>
</aside>

`;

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
  root.innerHTML = SKELETON;

  const crowdEl = q<HTMLElement>(root, '.crowd');
  const list = q<HTMLOListElement>(root, '.cards');
  const status = q<HTMLElement>(root, '.scan-status');
  const crowdCanvas = q<HTMLCanvasElement>(root, '.crowd-canvas');
  const crowdSelf = q<HTMLElement>(root, '.crowd-self');
  const crowdCount = q<HTMLElement>(root, '.crowd-count');
  const verdict = q<HTMLParagraphElement>(root, '.hidden-verdict');

  // Tümünü sustur / Geri aç: kartların kendi anahtarlarına basar, böylece
  // sansür şeridi, offLine ve kalabalık animasyonu aynı yoldan işler.
  const muteBtn = q<HTMLButtonElement>(root, '.crowd-mute');
  let mutedIds: HTMLButtonElement[] = [];
  muteBtn.addEventListener('click', () => {
    if (mutedIds.length) {
      for (const sw of mutedIds) if (sw.isConnected && sw.getAttribute('aria-checked') === 'false') sw.click();
      mutedIds = [];
    } else {
      mutedIds = [...root.querySelectorAll<HTMLButtonElement>('button.switch[aria-checked="true"]:not(:disabled)')];
      for (const sw of mutedIds) sw.click();
    }
    const muted = mutedIds.length > 0;
    muteBtn.textContent = muted ? 'Geri aç' : 'Tümünü sustur';
    muteBtn.setAttribute('aria-pressed', String(muted));
  });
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
  let inView = false;
  let running = false;
  let startedAt = 0;
  let timer = 0;

  function updateStatus(): void {
    const total = cards.size;
    const hiddenCount = latest.filter((s) => !s.supported).length;
    verdict.hidden = total === 0;
    verdict.textContent =
      hiddenCount === 0
        ? 'Tarayıcın her şeyi döktü. Hiç sır tutamıyor.'
        : hiddenCount <= 3
          ? `Tarayıcın ${hiddenCount} sinyali saklayabildi. İyi deneme ama yetmez.`
          : `Tarayıcın ${hiddenCount} sinyali sakladı. Helal olsun, zor lokmasın.`;
    if (running || queue.length > 0) {
      const shown = total - queue.length;
      status.setAttribute('aria-busy', 'true');
      status.textContent = `Okunuyor… ${shown} / ${total}`;
      return;
    }
    const hidden = latest.filter((s) => !s.supported).length;
    const read = total - hidden;
    status.setAttribute('aria-busy', 'false');
    status.textContent =
      hidden > 0
        ? `${read} sinyal okundu, ${hidden} tanesini tarayıcın sakladı.`
        : `${read} sinyal okundu.`;
  }

  function finish(): void {
    window.clearTimeout(timer);
    timer = 0;
    running = false;
    updateStatus();
  }

  function revealNext(): void {
    const card = queue.shift();
    if (!card) {
      finish();
      return;
    }
    card.detect();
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
    while (queue.length) queue.shift()!.detect();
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
  function crowdViewportBottom(): number {
    const vh = window.innerHeight;
    const r = crowdEl.getBoundingClientRect();
    const isBottomStrip = r.width >= window.innerWidth * 0.9 && r.bottom >= vh - 1;
    return isBottomStrip ? Math.max(0, r.top) : vh;
  }

  function bottomInset(): number {
    const vh = window.innerHeight;
    const strip = vh - crowdViewportBottom();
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

  // Ekranın alt sınırına ulaşan kartlar, ekranın üstünden çıksalar da hesaba katılır.
  // Yukarı kaydırınca tekrar bu sınırın altına düşenler hesaptan çıkar.
  let crowdFrame = 0;
  function scheduleCrowdScroll(): void {
    if (crowdFrame) return;
    crowdFrame = requestAnimationFrame(() => {
      crowdFrame = 0;
      const bottom = crowdViewportBottom();
      const reached = new Set<string>();
      for (const [id, card] of cards) {
        if (card.el.getBoundingClientRect().top < bottom) reached.add(id);
      }
      handlers.onCrowdScroll(reached);
    });
  }

  window.addEventListener('scroll', scheduleCrowdScroll, { passive: true });
  window.addEventListener('resize', scheduleCrowdScroll, { passive: true });
  if (typeof ResizeObserver === 'function') {
    const layout = new ResizeObserver(scheduleCrowdScroll);
    layout.observe(list);
    layout.observe(q<HTMLElement>(root, '.page'));
    layout.observe(crowdEl);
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
      text = 'Kalabalık bitti, tek sen kaldın.';
      crowdCount.textContent = text;
    } else if (r === total) {
      text = `${fmt.format(total)} kişi`;
      crowdCount.textContent = text;
    } else {
      text = `${fmt.format(total)} kişiden ${fmt.format(r)} kişi`;
      const strong = document.createElement('strong');
      strong.textContent = fmt.format(r);
      crowdCount.append(`${fmt.format(total)} kişiden `, strong, ' kişi');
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
    showToast: createToast(toastEl),
    setCrowdCount,
    renderSignals(signals: SignalResult[]): void {
      latest = signals;
      const seen = new Set<string>();
      const pending = new Set(queue);
      queue.length = 0;
      let position: ChildNode | null = list.firstChild;
      for (const s of signals) {
        seen.add(s.id);
        const existing = cards.get(s.id);
        if (existing) {
          existing.update(s);
          if (pending.has(existing)) queue.push(existing);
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
        }
      }
      updateStatus();
      if (inView) startReveal();
      scheduleCrowdScroll();
    },
  };
}
