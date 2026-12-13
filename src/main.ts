import './style.css';
import type { SignalResult } from './types';
import { collectSignals } from './signals';
import { collectExtraSignals, fetchKonum } from './signals/extra';
import { collectMobileSignals, isMobile } from './signals/mobile';
import { browser, isIOSLike } from './signals/util';
import { startMobileBehavior } from './mobileBehavior';
import { startBehavior } from './behavior';
import { createCrowd } from './crowd';
import { mountUI } from './ui';
import { mountTypingTest } from './typing';

// Birleştirme: sinyaller → kartlar + kalabalık; toggle → kalabalık; davranış → toast.
// Kaynaklar farklı hızlarda gelir: yerel sinyaller, konum (tek ağ isteği), yazma testi.
const root = document.querySelector<HTMLDivElement>('#app')!;

// DevTools'u açana küçük bir not.
console.log(
  "%cGİZLİ%c DevTools'u açtığını gördük. Haklısın, güvenme — Network sekmesine bak: konum dışında hiçbir istek çıkmadı.",
  'background:#e8553a;color:#0b0b0b;font:700 11px monospace;padding:2px 6px;letter-spacing:.1em',
  'color:#e8553a;font:13px Georgia,serif;padding-left:6px',
);
const priority = new Map([['ekran', 0], ['konum', 1], ['saat-dilimi', 2]]);
const browserName = browser();
const safariLike = browserName === 'safari' || isIOSLike();

let base: SignalResult[] = [];
let konum: SignalResult | null = null;
let yazma: SignalResult | null = null;
let signals: SignalResult[] = [];
const mobileBehavior = new Map<string, SignalResult>();
const off = new Set<string>();
let reachedCards: ReadonlySet<string> = new Set();

const ui = mountUI(root, {
  onToggle(id, on) {
    if (on) off.delete(id);
    else off.add(id);
    updateCrowd();
  },
  onCrowdScroll(ids) {
    reachedCards = ids;
    updateCrowd();
  },
});

const crowd = createCrowd(ui.crowdCanvas, {
  onCount: (remaining, total) => ui.setCrowdCount(remaining, total),
});

function updateCrowd() {
  const supported = signals.filter((s) => s.supported);
  crowd.setActive(supported.filter((s) => reachedCards.has(s.id) && !off.has(s.id)), supported);
}

function isPrivacyFallback({ id, supported, raw }: SignalResult): boolean {
  if (id === 'pil' && !supported && (safariLike || browserName === 'firefox')) {
    const nav = navigator as Navigator & { getBattery?: unknown };
    return typeof nav.getBattery !== 'function';
  }
  if (id === 'cihazlar') return safariLike && !supported && raw === 'liste boş';
  if (id === 'gpu') return /^Apple GPU$/i.test(raw) || (safariLike && /^WebKit WebGL/i.test(raw));
  return false;
}

// Yerel sinyaller gelmeden konum ya da yazma sonucu tek başına çizilmez.
function refresh() {
  if (!base.length) return;
  const candidates = [...base, ...mobileBehavior.values(), konum, yazma];
  const findings: SignalResult[] = [];
  const privacyFallbacks: SignalResult[] = [];
  for (const signal of candidates) {
    if (!signal) continue;
    if (isPrivacyFallback(signal)) {
      privacyFallbacks.push(signal);
    } else if (
      signal.supported && signal.raw.trim()
      && !(signal.id === 'referrer' && signal.raw === 'boş')
      && !(signal.id === 'gpu' && /^(WebKit WebGL|Mozilla|Generic|Disabled)/i.test(signal.raw))
    ) {
      findings.push(signal);
    }
  }
  findings.sort((a, b) => (priority.get(a.id) ?? 3) - (priority.get(b.id) ?? 3));
  signals = [...findings, ...privacyFallbacks];
  ui.renderSignals(signals);
}

startBehavior((msg) => ui.showToast(msg));
if (isMobile()) {
  startMobileBehavior((result) => {
    mobileBehavior.set(result.id, result);
    ui.showToast(result.line);
    refresh();
  });
}

Promise.all([collectSignals(), collectExtraSignals(), collectMobileSignals()]).then(([core, extra, mobile]) => {
  base = [...mobile, ...core, ...extra];
  refresh();
});

// Başarısız olursa null döner; kart hiç görünmez.
fetchKonum().then((result) => {
  konum = result;
  refresh();
});

mountTypingTest(ui.typingContainer, (result) => {
  yazma = result;
  refresh();
});
