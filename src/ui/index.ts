import '@fontsource/space-grotesk/latin-500.css';
import '@fontsource/space-grotesk/latin-ext-500.css';
import '@fontsource/space-grotesk/latin-700.css';
import '@fontsource/space-grotesk/latin-ext-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-ext-400.css';
import '../style.css';

import type { SignalResult } from '../types';
import { createCard, type CardHandle } from './cards';
import { createToast } from './toast';

export interface UI {
  renderSignals(signals: SignalResult[]): void; // kartları satır satır belirterek çizer
  showToast(msg: string): void;
  setCrowdCount(remaining: number, total: number): void;
  crowdCanvas: HTMLCanvasElement; // kalabalık modülü bu canvas'a çizecek
}

/** Kartlar arası süre (ms). Kart belirmesi = tespit; hızlı ama okunabilir. */
const REVEAL_STEP_MS = 240;
/** Bulgulara gelirken yapılan kaydırma/tıklama, gösterimi hemen atlatmasın. */
const SKIP_GRACE_MS = 600;

// Statik iskelet: sinyal verisi içermez, sinyaller daima textContent ile yazılır.
const SKELETON = `
<main class="page">
  <section class="intro" aria-labelledby="intro-title">
    <h1 class="intro-title" id="intro-title">
      <span>Bir şey yazmadın.</span>
      <span>Hiçbir şeye tıklamadın.</span>
      <span class="intro-accent">Ama seni tanımaya başladık.</span>
    </h1>
    <a class="intro-arrow" href="#bulgular" aria-label="Bulgulara in">
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">
        <path d="M12 4v15m0 0-6.5-6.5M12 19l6.5-6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </a>
  </section>

  <section class="section findings" id="bulgular" aria-labelledby="bulgular-title">
    <p class="kicker">01 · Bulgular</p>
    <h2 id="bulgular-title">Tarayıcın seni anlatıyor</h2>
    <p class="lead">
      Bunların hiçbirini sormadık; tarayıcın kendiliğinden verdi. Her kartın anahtarını kapatabilirsin.
      <span class="only-mobile">Alttaki şeritte</span><span class="only-desktop">Sağdaki panelde</span>
      her nokta bir kişi: açık her sinyal seni kalabalıktan biraz daha ayırır.
    </p>
    <p class="scan-status" role="status" aria-live="polite" aria-busy="true">Okunuyor…</p>
    <ol class="cards"></ol>
  </section>

  <section class="section protect" aria-labelledby="koru-title">
    <p class="kicker">02 · Kendini koru</p>
    <h2 id="koru-title">Buradaki anahtarlar gerçek hayatta yok</h2>
    <p class="lead">Siteler bu sinyalleri izin istemeden okur. Tamamen kaçamazsın ama işlerini zorlaştırabilirsin:</p>
    <ol class="tips">
      <li>
        <strong>Parmak izine karşı korumalı bir tarayıcı kullan.</strong>
        Brave ve Tor Browser bu tür sinyalleri bulanıklaştırır ya da herkeste aynı gösterir.
        Firefox'un “Sıkı” izleme koruması bilinen parmak izi betiklerini engeller; daha ileri giden
        <code>privacy.resistFingerprinting</code> ayarı bazı siteleri bozabilir. Safari de gizli pencerelerde
        gelişmiş parmak izi korumasını açar.
      </li>
      <li>
        <strong>Gereksiz eklentileri kaldır.</strong>
        Her eklenti seni kalabalıktan ayıran bir iz daha olabilir; bazıları da girdiğin her sayfayı okuyabilir.
      </li>
      <li>
        <strong>İşler için ayrı tarayıcı profili aç.</strong>
        Çerezler ve oturumlar profiller arasında taşınmaz. Dürüst olalım: ekran, işlemci, ekran kartı gibi
        donanım sinyalleri her profilde aynı kalır.
      </li>
      <li>
        <strong>Ayarları tek tek kurcalama, kalabalıkta kaybol.</strong>
        Ne kadar sıra dışı ayar yaparsan o kadar nadir olursun; “Beni izleme” bile seni biraz daha ayırt edilebilir
        yapabilir. Korumayı herkese aynı uygulayan bir tarayıcı, tek tek ayarlardan iyidir.
      </li>
    </ol>
  </section>

  <footer class="section outro">
    <p class="outro-text">
      Bu sayfa okuduğu sinyallerin hiçbirini sunucuya göndermedi.
      <span class="outro-dare">İnanmıyorsan <code>DevTools &gt; Network</code>'e bak.</span>
    </p>
    <a class="outro-top" href="#intro-title">Başa dön ↑</a>
  </footer>
</main>

<aside class="crowd" aria-labelledby="crowd-title">
  <div class="crowd-head">
    <h2 class="crowd-title" id="crowd-title">Senin gibi kaç kişi var?</h2>
    <p class="crowd-desc">Her nokta bir kişi. Açık her sinyal, sana benzemeyenleri söndürür.</p>
  </div>
  <div class="crowd-stage">
    <canvas class="crowd-canvas" role="img" aria-label="1.000 noktalık kalabalık: her nokta bir kişi"></canvas>
  </div>
  <div class="crowd-meta">
    <p class="crowd-count" aria-hidden="true"><strong>1.000</strong> kişi</p>
    <p class="crowd-note">Oranlar temsilidir.</p>
  </div>
  <p class="sr-only" aria-live="polite" data-crowd-live></p>
</aside>

<div class="toast" role="status" aria-live="polite" aria-atomic="true"></div>
`;

function q<T extends Element>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`UI: ${selector} bulunamadı`);
  return found;
}

export function mountUI(
  root: HTMLElement,
  handlers: { onToggle(id: string, on: boolean): void },
): UI {
  root.innerHTML = SKELETON;

  const findings = q<HTMLElement>(root, '#bulgular');
  const list = q<HTMLOListElement>(root, '.cards');
  const status = q<HTMLElement>(root, '.scan-status');
  const crowdCanvas = q<HTMLCanvasElement>(root, '.crowd-canvas');
  const crowdCount = q<HTMLElement>(root, '.crowd-count');
  const crowdLive = q<HTMLElement>(root, '[data-crowd-live]');
  const toastEl = q<HTMLElement>(root, '.toast');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cards = new Map<string, CardHandle>();
  let latest: SignalResult[] = [];

  // ---- Satır satır belirme (kart belirmesi = tespit) ----
  const queue: HTMLLIElement[] = [];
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
    card.hidden = false;
    card.classList.add('card--enter');
    // Animasyon bitince sınıfı kaldır: son durum animasyonun fill'ine bağlı kalmasın.
    const done = (e: AnimationEvent): void => {
      if (e.target !== card) return;
      card.classList.remove('card--enter');
      card.removeEventListener('animationend', done);
    };
    card.addEventListener('animationend', done);
    updateStatus();
    timer = window.setTimeout(revealNext, REVEAL_STEP_MS);
  }

  function skipAll(): void {
    while (queue.length) queue.shift()!.hidden = false;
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

  function onUserSkip(): void {
    if (running && performance.now() - startedAt > SKIP_GRACE_MS) skipAll();
  }
  for (const type of ['pointerdown', 'wheel', 'touchmove', 'keydown'] as const) {
    window.addEventListener(type, onUserSkip, { passive: true });
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((e) => e.isIntersecting);
        if (inView) startReveal();
      },
      { threshold: 0.15 },
    );
    io.observe(findings);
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
    let text: string;
    if (r <= 1) {
      text = 'Bu kombinasyonda sen varsın.';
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
    showToast: createToast(toastEl),
    setCrowdCount,
    renderSignals(signals: SignalResult[]): void {
      latest = signals;
      const seen = new Set<string>();
      for (const s of signals) {
        seen.add(s.id);
        const existing = cards.get(s.id);
        if (existing) {
          existing.update(s);
          list.append(existing.el); // sırayı diziye göre koru
          continue;
        }
        const card = createCard(s, handlers.onToggle);
        cards.set(s.id, card);
        card.el.hidden = true;
        queue.push(card.el);
        list.append(card.el);
      }
      for (const [id, card] of cards) {
        if (!seen.has(id)) {
          card.el.remove();
          cards.delete(id);
          const i = queue.indexOf(card.el);
          if (i >= 0) queue.splice(i, 1);
        }
      }
      updateStatus();
      if (inView) startReveal();
    },
  };
}
