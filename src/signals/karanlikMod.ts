import { text } from '../copy/karanlikModText';
import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { mq, nowParts, ok, unsupported } from './util';

const ID = 'karanlik-mod';
const LABEL = text.label;
const HOW = text.how;

// Tarayıcı farkları:
// - Safari 12.1+, Chrome 76+, Firefox 67+ destekliyor; daha eskilerde iki sorgu da false döner → desteklenmiyor sayıyoruz.
// - Firefox resistFingerprinting açıksa hep "light" raporlar.
// - Sistem "otomatik" moddaysa (macOS/iOS/Android) değer saate göre değişebilir; bu yüzden gece cümlesinde temkinliyiz.

export function getKaranlikMod(): SignalResult {
  const dark = mq('(prefers-color-scheme: dark)');
  const light = mq('(prefers-color-scheme: light)');
  if (dark === null || (!dark && !light)) {
    return unsupported(ID, LABEL, text.tarayicinRenkTercihini, HOW);
  }
  const { h } = nowParts();
  const night = h >= 18 || h < 7; // kışın 18'de hava kararıyor; 'gündüz' iddiasını 07-18 ile sınırlıyoruz
  const os = detectOS();
  const apple = os === 'macOS' || os === 'iOS' || os === 'iPadOS' || os === 'iPadOS?';
  if (dark) {
    const line = night
      ? apple
        ? text.darkAppleNight
        : text.darkNight
      : text.darkDay;
    return ok(ID, LABEL, text.darkValue, line, HOW, 'yuksek', 0.6);
  }
  const line = night
    ? text.lightNight
    : text.lightDay;
  return ok(ID, LABEL, text.lightValue, line, HOW, night ? 'yuksek' : 'tahmin', 0.4);
}
