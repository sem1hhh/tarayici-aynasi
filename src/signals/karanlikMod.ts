import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { mq, nowParts, ok, unsupported } from './util';

const ID = 'karanlik-mod';
const LABEL = 'Karanlık mod';
const HOW = 'CSS\'in `prefers-color-scheme` sorgusunu `matchMedia` ile sorup cihazının saatiyle yan yana koydum. Tarayıcın karanlık mod tercihini girdiğin her siteye anında fısıldıyor.';

// Tarayıcı farkları:
// - Safari 12.1+, Chrome 76+, Firefox 67+ destekliyor; daha eskilerde iki sorgu da false döner → desteklenmiyor sayıyoruz.
// - Firefox resistFingerprinting açıksa hep "light" raporlar.
// - Sistem "otomatik" moddaysa (macOS/iOS/Android) değer saate göre değişebilir; bu yüzden gece cümlesinde temkinliyiz.

export function getKaranlikMod(): SignalResult {
  const dark = mq('(prefers-color-scheme: dark)');
  const light = mq('(prefers-color-scheme: light)');
  if (dark === null || (!dark && !light)) {
    return unsupported(ID, LABEL, 'Tarayıcın renk tercihini söylemiyor. Ne karanlık ne aydınlık; gri alanda yaşıyorsun.', HOW);
  }
  const { h } = nowParts();
  const night = h >= 18 || h < 7; // kışın 18'de hava kararıyor; 'gündüz' iddiasını 07-18 ile sınırlıyoruz
  const os = detectOS();
  const apple = os === 'macOS' || os === 'iOS' || os === 'iPadOS' || os === 'iPadOS?';
  if (dark) {
    const line = night
      ? apple
        ? 'Hava kararmış, karanlık moddasın; mantıklı. Gerçi bunu sen değil Apple\'ın "otomatik" ayarı seçti, itiraf et.'
        : 'Hava kararmış ve karanlık moddasın. Gözlerini korumayı çözmüşsün, bir de uyku saatini çözsen tam olacak.'
      : 'Güpegündüz karanlık moddasın. Senin için bu bir ayar değil, hayat tarzı.';
    return ok(ID, LABEL, 'prefers-color-scheme: dark', line, HOW, 'yuksek', 0.6);
  }
  const line = night
    ? 'Hava kararmış ama ekranın projektör gibi bembeyaz. Yüzün parlıyor, gözlerin yardım istiyor.'
    : 'Gündüz ve açık mod. Ayarlara hiç bulaşmayanlardansın, bahse girerim; varsayılan neyse o.';
  return ok(ID, LABEL, 'prefers-color-scheme: light', line, HOW, night ? 'yuksek' : 'tahmin', 0.4);
}
