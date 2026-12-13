import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { isIOSLike, mq, ok, ua, unsupported } from './util';

const ID = 'pencere';
const LABEL = 'Pencere';
const HOW = 'Sayfanın gördüğü alanı (`innerWidth`/`innerHeight`) ekranın kullanılabilir alanıyla (`screen.availWidth`/`availHeight`) karşılaştırdım ve işletim sisteminle birleştirdim. Aradaki fark pencereyi nasıl açtığını ele veriyor.';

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
  const os = detectOS();

  if (isMobile()) {
    // Yön için ekran değil pencere oranına bakıyoruz (iOS'ta screen.* döndürmeyle değişmiyor).
    if (iw > ih) {
      return ok(ID, LABEL, raw, 'Telefonu ya da tableti yan çevirmişsin. Video izlemeye ara verip bu sayfaya geldin, büyük ihtimalle; hemen dönersin.', HOW, 'tahmin', 0.1);
    }
    return ok(ID, LABEL, raw, 'Cihazı dik tutuyorsun; büyük ihtimalle tek elle, başparmakla geziyorsun. Diğer elde ne var, çay mı?', HOW, 'tahmin', 0.5);
  }
  if (rw >= 0.97 && rh < 0.7) {
    return ok(ID, LABEL, raw, 'Genişlik tam ama yükseklik eksik. Büyük ihtimalle altta DevTools açık. Bizi mi inceliyorsun?', HOW, 'tahmin', 0.03);
  }
  if (rw >= 0.97) {
    const line = os === 'macOS'
      ? "Mac'te pencereyi tam açmışsın. Yeşil düğmeye basanlardansın; başka uygulamalar seni bekleyebilir."
      : os === 'Windows'
        ? "Pencere ekranı tamamen kaplıyor. Windows'ta 'büyüt' tuşu senin refleksin; görev çubuğu dışında hiçbir şey göremiyorsun."
        : 'Pencere tam genişlikte açık. Bütün dikkatin bizde; onur duyduk.';
    return ok(ID, LABEL, raw, line, HOW, 'yuksek', 0.5);
  }
  if (rw >= 0.4 && rw <= 0.6) {
    const line = os === 'Windows'
      ? 'Ekranı tam ortadan bölmüşsün; Windows\'un pencereyi kenara yapıştırma özelliğini seviyorsun. Diğer yarıda ne var, ders notu mu, dizi mi?'
      : 'Pencere ekranın yarısı kadar. Büyük ihtimalle ekranı ikiye bölmüşsün; diğer yarıda ders notu mu var, dizi mi?';
    return ok(ID, LABEL, raw, line, HOW, 'tahmin', 0.12);
  }
  if (rw > 0.6) {
    return ok(ID, LABEL, raw, 'Pencereyi elle boyutlandırmışsın, tam açmamışsın. Yanda başka bir şey var ya da masaüstü ikonların görünsün istiyorsun, sanırım.', HOW, 'tahmin', 0.3);
  }
  return ok(ID, LABEL, raw, 'Pencere ekranın küçük bir köşesi. Sanırım yanda asıl iş açık; bizi köşeye sıkıştırdın.', HOW, 'tahmin', 0.15);
}
