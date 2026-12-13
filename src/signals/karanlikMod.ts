import type { SignalResult } from '../types';
import { mq, ok, unsupported } from './util';

const ID = 'karanlik-mod';
const LABEL = 'Karanlık mod';
const HOW = 'CSS\'in `prefers-color-scheme` sorgusunu `matchMedia` ile sordum. Tarayıcın, sistemin karanlık mod ayarını her sayfaya açıkça söylüyor.';

// Tarayıcı farkları:
// - Safari 12.1+, Chrome 76+, Firefox 67+ destekliyor; daha eskilerde iki sorgu da false döner → desteklenmiyor sayıyoruz.
// - Firefox resistFingerprinting açıksa hep "light" raporlar.
// - Sistem "otomatik" moddaysa değer saate göre değişebilir; bu yüzden gece cümlesinde temkinliyiz.

export function getKaranlikMod(): SignalResult {
  const dark = mq('(prefers-color-scheme: dark)');
  const light = mq('(prefers-color-scheme: light)');
  if (dark === null || (!dark && !light)) {
    return unsupported(ID, LABEL, 'Tarayıcın renk tercihini söylemiyor. Ne karanlık ne aydınlık; gri alanda yaşıyorsun.', HOW);
  }
  const h = new Date().getHours();
  const night = h >= 20 || h < 7;
  if (dark) {
    const line = night
      ? 'Karanlık moddasın; bu saatte mantıklı. Belki de sistem senin yerine karar verdi.'
      : 'Gündüz gündüz karanlık moddasın. Gözlerin mi, karizman mı?';
    return ok(ID, LABEL, 'prefers-color-scheme: dark', line, HOW, 'kesin', 0.6);
  }
  const line = night
    ? 'Gece gece açık mod. Cesursun; yanındakiler aynı fikirde olmayabilir.'
    : 'Açık moddasın. Ya gözlerin çok sağlam ya da ayarlara hiç girmedin.';
  return ok(ID, LABEL, 'prefers-color-scheme: light', line, HOW, 'kesin', 0.4);
}
