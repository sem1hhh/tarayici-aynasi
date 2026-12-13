import type { SignalResult } from '../types';
import { isIOSLike, mq, ok, ua, unsupported } from './util';

const ID = 'pencere';
const LABEL = 'Pencere';
const HOW = 'Sayfanın gördüğü alanı (`innerWidth`/`innerHeight`) ekranın kullanılabilir alanıyla (`screen.availWidth`/`availHeight`) karşılaştırdım. Aradaki fark pencereyi nasıl açtığını ele veriyor.';

// Tarayıcı farkları:
// - Telefon/tablette pencere genelde tam ekran; oran pek anlamlı değil → ayrı, temkinli cümle.
//   iPad Split View / Stage Manager ve Android tablet çoklu pencerede tam ekran DEĞİLDİR; bu yüzden "genelde" diyoruz.
//   (iOS'ta screen.width döndürmeyle yer değiştirmediği için oranla dal seçmeye güvenmiyoruz.)
// - Chrome'da sayfa yakınlaştırması innerWidth'i (CSS px) küçültür ama screen.* aynı kalır → oran yanıltabilir, bu yüzden "tahmin".
// - DevTools açıkken innerWidth/innerHeight küçülür (bu da aslında bir ipucu).
// - Firefox resistFingerprinting açıkken screen = pencere boyutu raporlanır → hep "tam ekran" görünür.

function isMobile(): boolean {
  if (isIOSLike() || /Android|Mobi/.test(ua())) return true;
  return mq('(pointer: coarse)') === true && mq('(hover: hover)') === false;
}

export function getPencere(): SignalResult {
  const iw = window.innerWidth;
  const ih = window.innerHeight;
  const aw = screen?.availWidth || screen?.width;
  const ah = screen?.availHeight || screen?.height;
  if (!iw || !ih || !aw || !ah) {
    return unsupported(ID, LABEL, 'Pencereni ölçemedim. Belki de sonsuz büyüklükte bir penceren var.', HOW);
  }
  const rw = iw / aw;
  const rh = ih / ah;
  const pct = Math.round(Math.min(1, rw) * 100);
  const raw = `${iw}×${ih} / ${aw}×${ah} (%${pct})`;

  if (isMobile()) {
    return ok(ID, LABEL, raw, 'Büyük ihtimalle telefon ya da tabletteysin; orada pencere genelde tam ekran açılır, kaçacak köşe az. Bu sinyal sende pek bir şey anlatmıyor.', HOW, 'tahmin', 0.55);
  }
  if (rw >= 0.97 && rh < 0.7) {
    return ok(ID, LABEL, raw, 'Genişlik tam ama yükseklik eksik. Büyük ihtimalle altta DevTools açık. Bizi mi inceliyorsun?', HOW, 'tahmin', 0.03);
  }
  if (rw >= 0.97) {
    return ok(ID, LABEL, raw, 'Pencere tam genişlikte açık. Bütün dikkatin bizde; onur duyduk.', HOW, 'yuksek', 0.5);
  }
  if (rw >= 0.6) {
    return ok(ID, LABEL, raw, `Pencere ekranın %${pct}'ini kaplıyor. Tam açmamışsın; büyük ihtimalle yanda başka bir şey var (ya da DevTools).`, HOW, 'tahmin', 0.3);
  }
  return ok(ID, LABEL, raw, `Pencere ekranın sadece %${pct}'i. Sanırım yanda başka bir pencere açık; bizi köşeye sıkıştırdın.`, HOW, 'tahmin', 0.15);
}
