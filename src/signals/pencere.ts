import { text } from '../copy/pencereText';
import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { isMobile } from './mobile';
import { ok, unsupported } from './util';

const ID = 'pencere';
const LABEL = text.label;
const HOW = text.how;

// Tarayıcı farkları:
// - Telefon/tablette pencere genelde tam ekran; oran pek anlamlı değil → ayrı, temkinli cümle.
//   iPad Split View / Stage Manager ve Android tablet çoklu pencerede tam ekran DEĞİLDİR; bu yüzden "genelde" diyoruz.
//   (iOS'ta screen.width döndürmeyle yer değiştirmediği için oranla dal seçmeye güvenmiyoruz.)
// - Chrome'da sayfa yakınlaştırması innerWidth'i (CSS px) küçültür ama screen.* aynı kalır → oran yanıltabilir, bu yüzden "tahmin".
// - DevTools açıkken innerWidth/innerHeight küçülür (bu da aslında bir ipucu).
// - Firefox resistFingerprinting açıkken screen = pencere boyutu raporlanır → hep "tam ekran" görünür.

export function getPencere(): SignalResult {
  const iw = window.innerWidth;
  const ih = window.innerHeight;
  const aw = screen?.availWidth || screen?.width;
  const ah = screen?.availHeight || screen?.height;
  if (!iw || !ih || !aw || !ah) {
    return unsupported(ID, LABEL, text.pencereniOlcemedimBelki, HOW);
  }
  const rw = iw / aw;
  const rh = ih / ah;
  const pct = Math.round(Math.min(1, rw) * 100);
  const raw = `${iw}×${ih} / ${aw}×${ah} (%${pct})`;
  const os = detectOS();

  if (isMobile()) {
    // Yön için ekran değil pencere oranına bakıyoruz (iOS'ta screen.* döndürmeyle değişmiyor).
    if (iw > ih) {
      return ok(ID, LABEL, raw, text.telefonuYaDa, HOW, 'tahmin', 0.1);
    }
    return ok(ID, LABEL, raw, text.cihaziDikTutuyorsun, HOW, 'tahmin', 0.5);
  }
  if (rw >= 0.97 && rh < 0.7) {
    return ok(ID, LABEL, raw, text.genislikTamAma, HOW, 'tahmin', 0.03);
  }
  if (rw >= 0.97) {
    const line = os === 'macOS'
      ? text.macTePencereyi
      : os === 'Windows'
        ? text.pencereEkraniTamamen
        : text.pencereTamGenislikte;
    return ok(ID, LABEL, raw, line, HOW, 'yuksek', 0.5);
  }
  if (rw >= 0.4 && rw <= 0.6) {
    const line = os === 'Windows'
      ? text.ekraniTamOrtadan
      : text.pencereEkraninYarisi;
    return ok(ID, LABEL, raw, line, HOW, 'tahmin', 0.12);
  }
  if (rw > 0.6) {
    return ok(ID, LABEL, raw, text.pencereyiElleBoyutlandirmissin, HOW, 'tahmin', 0.3);
  }
  return ok(ID, LABEL, raw, text.pencereEkraninKucuk, HOW, 'tahmin', 0.15);
}
