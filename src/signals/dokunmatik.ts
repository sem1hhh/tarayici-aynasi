import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { mq, ok, unsupported } from './util';

const ID = 'dokunmatik';
const LABEL = 'Dokunmatik / fare';
const HOW = 'CSS\'in `pointer` ve `hover` sorgularıyla ana işaretçinin parmak mı fare mi olduğunu, `navigator.maxTouchPoints` ile de ekranın kaç dokunuşu aynı anda algıladığını okudum; ekran genişliği ve işletim sistemiyle birleştirdim.';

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

  const os = detectOS();
  const short = Math.min(screen?.width || 0, screen?.height || 0);

  if (coarse && !hover) {
    if (short && short < 500) {
      return ok(ID, LABEL, raw, 'Parmakla geziyorsun ve ekran avuç içi kadar. Büyük ihtimalle bu cümleye başparmağınla kaydırarak geldin.', HOW, 'yuksek', 0.55);
    }
    return ok(ID, LABEL, raw, 'Parmakla geziyorsun ama ekran geniş: büyük ihtimalle bir tablet. Kanepe ve dizi de yakında olabilir.', HOW, 'tahmin', 0.06);
  }
  if (fine && hover && (anyCoarse || touch > 0)) {
    if (os === 'iPadOS' || os === 'iPadOS?') {
      return ok(ID, LABEL, raw, 'Dokunmatik ekran ve trackpad bir arada: iPad\'e klavye takmışsın, büyük ihtimalle. "Bu artık benim bilgisayarım" diyorsun.', HOW, 'tahmin', 0.02);
    }
    if (os === 'Windows') {
      return ok(ID, LABEL, raw, 'Hem fare/touchpad hem dokunmatik ekran: büyük ihtimalle katlanabilen ya da dokunmatik bir Windows dizüstü. Ekranda parmak izi var mı, bakmayalım.', HOW, 'tahmin', 0.08);
    }
    return ok(ID, LABEL, raw, 'Hem fare/touchpad var hem dokunmatik ekran, sanırım. Ekranda parmak izi var mı, bakmayalım.', HOW, 'tahmin', 0.08);
  }
  if (fine && hover) {
    if (os === 'macOS') {
      return ok(ID, LABEL, raw, "Dokunmatik ekran yok, fare ya da trackpad var. Mac'te büyük ihtimalle trackpad; iki parmakla kaydırıp üç parmakla uygulama değiştiriyorsun.", HOW, 'tahmin', 0.15);
    }
    return ok(ID, LABEL, raw, 'Fare ya da touchpad var, dokunmatik ekran yok. Klasik bir masa başı insanısın; ekranında parmak izi bırakmazsın.', HOW, 'yuksek', 0.3);
  }
  return ok(ID, LABEL, raw, 'İşaretçin kararsız: ne tam dokunmatik ne tam fare. Sanırım kalem ya da kumanda gibi alışılmadık bir şey.', HOW, 'tahmin', 0.03);
}
