import { text } from '../copy/dokunmatikText';
import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { mq, ok, unsupported } from './util';

const ID = 'dokunmatik';
const LABEL = text.label;
const HOW = text.how;

// Tarayıcı farkları:
// - pointer/hover sorguları Safari 9+, Chrome 41+, Firefox 64+.
// - iPad + klavye/trackpad: pointer "fine" olur ama maxTouchPoints > 0 → "ikisi de" dalına düşer.
// - Bazı Windows dizüstüleri dokunmatik olmasa da maxTouchPoints > 0 raporlayabiliyor → "ikisi de" dalı temkinli.

export function getDokunmatik(): SignalResult {
  const coarse = mq('(pointer: coarse)');
  const fine = mq('(pointer: fine)');
  const hover = mq('(hover: hover)');
  const anyCoarse = mq('(any-pointer: coarse)');
  let touch = 0;
  try {
    touch = navigator.maxTouchPoints || 0;
  } catch {
    touch = 0;
  }
  if (coarse === null) {
    return unsupported(ID, LABEL, text.neyleGezindiginiAnlayamadim, HOW);
  }
  const raw = text.pointerHoverDokunma(coarse ? 'coarse' : fine ? 'fine' : 'none', hover ? 'var' : 'yok', touch);

  const os = detectOS();
  const short = Math.min(screen?.width || 0, screen?.height || 0);

  if (coarse && !hover) {
    if (short && short < 500) {
      return ok(ID, LABEL, raw, text.parmaklaGeziyorsunVe, HOW, 'yuksek', 0.55);
    }
    return ok(ID, LABEL, raw, text.parmaklaGeziyorsunAma, HOW, 'tahmin', 0.06);
  }
  if (fine && hover && (anyCoarse || touch > 0)) {
    if (os === 'iPadOS' || os === 'iPadOS?') {
      return ok(ID, LABEL, raw, text.dokunmatikEkranVe, HOW, 'tahmin', 0.02);
    }
    if (os === 'Windows') {
      return ok(ID, LABEL, raw, text.windowsHybrid, HOW, 'tahmin', 0.08);
    }
    return ok(ID, LABEL, raw, text.hybrid, HOW, 'tahmin', 0.08);
  }
  if (fine && hover) {
    if (os === 'macOS') {
      return ok(ID, LABEL, raw, text.dokunmatikEkranYok, HOW, 'tahmin', 0.15);
    }
    return ok(ID, LABEL, raw, text.fareYaDa, HOW, 'yuksek', 0.3);
  }
  return ok(ID, LABEL, raw, text.isaretcinKararsizNe, HOW, 'tahmin', 0.03);
}
