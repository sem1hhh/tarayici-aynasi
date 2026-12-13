import type { SignalResult } from '../types';
import { mq, ok, unsupported } from './util';

const ID = 'dokunmatik';
const LABEL = 'Dokunmatik / fare';
const HOW = 'CSS\'in `pointer` ve `hover` sorgularıyla ana işaretçinin parmak mı fare mi olduğunu, `navigator.maxTouchPoints` ile de ekranın kaç dokunuşu aynı anda algıladığını okudum.';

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
    return unsupported(ID, LABEL, 'Neyle gezindiğini anlayamadım. Belki de sesle komut veriyorsun.', HOW);
  }
  const raw = `pointer: ${coarse ? 'coarse' : fine ? 'fine' : 'none'} · hover: ${hover ? 'var' : 'yok'} · ${touch} dokunma`;

  if (coarse && !hover) {
    return ok(ID, LABEL, raw, 'Parmakla geziyorsun; büyük ihtimalle telefondasın ya da tablettesin.', HOW, 'yuksek', 0.6);
  }
  if (fine && hover && (anyCoarse || touch > 0)) {
    return ok(ID, LABEL, raw, 'Hem fare/touchpad var hem dokunmatik ekran, sanırım. Ekranda parmak izi var mı, bakmayalım.', HOW, 'tahmin', 0.08);
  }
  if (fine && hover) {
    return ok(ID, LABEL, raw, 'Fare ya da touchpad kullanıyorsun. Klasik bir masaüstü insanısın.', HOW, 'yuksek', 0.35);
  }
  return ok(ID, LABEL, raw, 'İşaretçin kararsız: ne tam dokunmatik ne tam fare. Sanırım kalem ya da kumanda gibi alışılmadık bir şey.', HOW, 'tahmin', 0.03);
}
