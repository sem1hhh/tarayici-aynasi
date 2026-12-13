import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { mq, nowParts, ok, unsupported } from './util';

const ID = 'karanlik-mod';
const LABEL = 'Karanlık mod';
const HOW = 'CSS\'in `prefers-color-scheme` sorgusunu `matchMedia` ile sordum ve cihazının saatiyle karşılaştırdım. Tarayıcın, sistemin karanlık mod ayarını her sayfaya açıkça söylüyor.';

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
        ? 'Hava kararmış ve karanlık moddasın; mantıklı. Büyük ihtimalle Apple bunu senin yerine "otomatik" ayarla seçti, sen de itiraz etmedin.'
        : 'Hava kararmış ve karanlık moddasın. Gözlerini korumayı biliyorsun; uykunu korumayı henüz değil.'
      : 'Güpegündüz karanlık moddasın. Bu bir tercih değil, kimlik.';
    return ok(ID, LABEL, 'prefers-color-scheme: dark', line, HOW, 'yuksek', 0.6);
  }
  const line = night
    ? 'Hava kararmış ama ekranın bembeyaz. Yüzün ekranın ışığıyla aydınlanıyor; yanındakiler aynı fikirde olmayabilir.'
    : 'Gündüz ve açık mod. Ayarlara hiç girmeyenlerdensin, büyük ihtimalle; varsayılanlarla barışıksın.';
  return ok(ID, LABEL, 'prefers-color-scheme: light', line, HOW, night ? 'yuksek' : 'tahmin', 0.4);
}
