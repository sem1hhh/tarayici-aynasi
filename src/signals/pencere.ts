import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { isMobile } from './mobile';
import { ok, unsupported } from './util';

const ID = 'pencere';
const LABEL = 'Pencere';
const HOW = 'Sayfanın gördüğü alanı (`innerWidth`/`innerHeight`) ekranın kullanılabilir alanıyla kıyaslayıp sisteminle birleştirdim. Aradaki boşluk pencereyi nasıl kullandığını fısıldıyor.';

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
      return ok(ID, LABEL, raw, 'Ekranı yan çevirmişsin. Videoya mola verip uğradın, bahse girerim; iki dakikaya dönersin.', HOW, 'tahmin', 0.1);
    }
    return ok(ID, LABEL, raw, 'Cihaz dik duruyor; tek elle, başparmakla geziyorsun, yanılıyorsam söyle. Boştaki elde kahve mi var, kumanda mı?', HOW, 'tahmin', 0.5);
  }
  if (rw >= 0.97 && rh < 0.7) {
    return ok(ID, LABEL, raw, 'Genişlik tam ama alt taraf kırpılmış. Altta DevTools açık, yakaladım! Kodumuza mı bakıyorsun?', HOW, 'tahmin', 0.03);
  }
  if (rw >= 0.97) {
    const line = os === 'macOS'
      ? "Mac'te pencereyi sonuna kadar açmışsın. Yeşil düğmeye basan nadir ruhlardansın; diğer uygulamalar beklesin."
      : os === 'Windows'
        ? "Pencere ekranı milimi milimine kaplamış. Windows'ta \"tam ekran\" refleksin var; görev çubuğundan başka bir şey görünmüyor."
        : 'Pencere tam genişlikte açık. Tüm sahneyi bize vermişsin, şımardık.';
    return ok(ID, LABEL, raw, line, HOW, 'yuksek', 0.5);
  }
  if (rw >= 0.4 && rw <= 0.6) {
    const line = os === 'Windows'
      ? 'Ekranı bıçak gibi ortadan bölmüşsün; Windows\'un kenara yapıştırma hamlesi bu. Öbür yarıda ne açık, ders notu mu dizi mi?'
      : 'Pencere ekranın tam yarısı. Ekranı ikiye böldün, bahse girerim; yan tarafta asıl merak ettiğin şey duruyor.';
    return ok(ID, LABEL, raw, line, HOW, 'tahmin', 0.12);
  }
  if (rw > 0.6) {
    return ok(ID, LABEL, raw, 'Pencereyi elle ayarlamışsın, tam ekrana geçmemişsin. Ya masaüstü ikonlarını seviyorsun ya da yanda başka bir şey göz kırpıyor.', HOW, 'tahmin', 0.3);
  }
  return ok(ID, LABEL, raw, 'Bizi ekranın ufak bir köşesine sıkıştırmışsın. Yanda asıl iş dönüyor, bize göz ucuyla bakıyorsun, değil mi?', HOW, 'tahmin', 0.15);
}
