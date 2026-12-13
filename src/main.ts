import './style.css';
import type { SignalResult } from './types';
import { collectSignals } from './signals';
import { collectExtraSignals, fetchKonum } from './signals/extra';
import { collectMobileSignals, isMobile } from './signals/mobile';
import { startMobileBehavior } from './mobileBehavior';
import { startBehavior } from './behavior';
import { createCrowd } from './crowd';
import { mountUI } from './ui';
import { mountTypingTest } from './typing';
import { combinationLine } from './copy/combinations';
import { variantSignal } from './copy/variants';

// Birleştirme: sinyaller → kartlar + kalabalık; toggle → kalabalık; davranış → toast.
// Kaynaklar farklı hızlarda gelir: yerel sinyaller, konum (tek ağ isteği), yazma testi.
const root = document.querySelector<HTMLDivElement>('#app')!;

let base: SignalResult[] = [];
let konum: SignalResult | null = null;
let yazma: SignalResult | null = null;
let signals: SignalResult[] = [];
const mobileBehavior = new Map<string, SignalResult>();
const off = new Set<string>();
// Kalabalık yalnızca kullanıcının gördüğü kartlarla daralır: tespit = ayırt edilme.
const revealed = new Set<string>();

const ui = mountUI(root, {
  onToggle(id, on) {
    if (on) off.delete(id);
    else off.add(id);
    ui.showCombination(combinationLine(signals, off));
    updateCrowd();
  },
  onReveal(id) {
    revealed.add(id);
    updateCrowd();
  },
});

const crowd = createCrowd(ui.crowdCanvas, {
  onCount: (remaining, total) => ui.setCrowdCount(remaining, total),
});

function updateCrowd() {
  const supported = signals.filter((s) => s.supported);
  crowd.setActive(supported.filter((s) => revealed.has(s.id) && !off.has(s.id)), supported);
}

// Yerel sinyaller gelmeden konum ya da yazma sonucu tek başına çizilmez.
function refresh() {
  if (!base.length) return;
  signals = [...base, ...mobileBehavior.values(), ...(konum ? [konum] : []), ...(yazma ? [yazma] : [])].map(variantSignal);
  ui.showCombination(combinationLine(signals, off));
  ui.renderSignals(signals);
  updateCrowd();
}

startBehavior((msg) => ui.showToast(msg));
if (isMobile()) {
  startMobileBehavior((result) => {
    mobileBehavior.set(result.id, result);
    ui.showToast(variantSignal(result).line);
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
