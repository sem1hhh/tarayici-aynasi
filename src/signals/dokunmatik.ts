import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { mq, ok, unsupported } from './util';

const ID = 'dokunmatik';
const LABEL = 'Dokunmatik / fare';
const HOW = 'CSS\'in `pointer` ve `hover` sorgularıyla parmak mı fare mi kullandığını, `navigator.maxTouchPoints` ile ekranın dokunmatiğini okudum; boyut ve sistemle birleştirdim.';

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
      return ok(ID, LABEL, raw, 'Avuç içi kadar ekranda parmakla geziyorsun. Bu satıra başparmağınla kaydırarak indin, yanılıyorsam söyle.', HOW, 'yuksek', 0.55);
    }
    return ok(ID, LABEL, raw, 'Parmakla geziyorsun ama ekran maşallah geniş; tablet bu. Bir koltuk, bir de yarım kalmış dizi yakındadır şimdi.', HOW, 'tahmin', 0.06);
  }
  if (fine && hover && (anyCoarse || touch > 0)) {
    if (os === 'iPadOS' || os === 'iPadOS?') {
      return ok(ID, LABEL, raw, 'Hem dokunmatik hem trackpad: iPad\'e klavye takmışsın, bahse girerim. "Artık bilgisayara gerek yok" cümlesini kurdun, değil mi?', HOW, 'tahmin', 0.02);
    }
    if (os === 'Windows') {
      return ok(ID, LABEL, raw, 'Fare de var, dokunmatik ekran da; katlanabilir bir Windows laptop kokusu alıyorum. Ekrandaki parmak izlerini saymayalım şimdi.', HOW, 'tahmin', 0.08);
    }
    return ok(ID, LABEL, raw, 'Hem fare hem dokunmatik ekranın var gibi duruyor. Ekrana parmak basıp sonra silenlerdensin, tuttu mu?', HOW, 'tahmin', 0.08);
  }
  if (fine && hover) {
    if (os === 'macOS') {
      return ok(ID, LABEL, raw, "Dokunmatik ekran yok; fare ya da trackpad devrede. Mac'teysen o trackpad'de üç parmak şov yapıyorsun, bahse girerim.", HOW, 'tahmin', 0.15);
    }
    return ok(ID, LABEL, raw, 'Dokunmatik yok, klasik fare ya da touchpad. Masa başı insanısın; ekrana parmak uzatana kızarsın.', HOW, 'yuksek', 0.3);
  }
  return ok(ID, LABEL, raw, 'İşaretçin ne tam parmak ne tam fare, kafası karışık. Kalem mi tutuyorsun, kumanda mı, ilginç bir şeyler dönüyor.', HOW, 'tahmin', 0.03);
}
