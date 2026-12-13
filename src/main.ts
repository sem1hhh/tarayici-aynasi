import './style.css';
import type { SignalResult } from './types';
import { collectSignals } from './signals';
import { startBehavior } from './behavior';
import { createCrowd } from './crowd';
import { mountUI } from './ui';

// Birleştirme: sinyaller → kartlar + kalabalık; toggle → kalabalık; davranış → toast.
const root = document.querySelector<HTMLDivElement>('#app')!;

let signals: SignalResult[] = [];
const off = new Set<string>();

const ui = mountUI(root, {
  onToggle(id, on) {
    if (on) off.delete(id);
    else off.add(id);
    updateCrowd();
  },
});

const crowd = createCrowd(ui.crowdCanvas, {
  onCount: (remaining, total) => ui.setCrowdCount(remaining, total),
});

function updateCrowd() {
  crowd.setActive(signals.filter((s) => s.supported && !off.has(s.id)));
}

startBehavior((msg) => ui.showToast(msg));

collectSignals().then((result) => {
  signals = result;
  ui.renderSignals(signals);
  updateCrowd();
});
