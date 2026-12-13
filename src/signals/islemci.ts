import type { Confidence, SignalResult } from '../types';
import { readRenderer } from './gpu';
import { detectOS } from './isletimSistemi';
import { browser, isIOSLike, ok, unsupported } from './util';

const ID = 'islemci';
const LABEL = 'İşlemci';
const HOW = '`navigator.hardwareConcurrency` cihazındaki mantıksal çekirdek sayısını çat diye veriyor. İşletim sistemin ve ekran kartınla birleştirip makineni tahmin ettim.';

// Tarayıcı farkları:
// - Safari (macOS + iOS) bu değeri sınırlayabiliyor/yuvarlayabiliyor; gerçek çekirdek sayısı daha fazla olabilir.
// - Firefox resistFingerprinting açıksa sabit bir değer (genelde 2) döner.
// - Chrome gerçek mantıksal çekirdek sayısını verir (hyper-threading dahil).
// - Ekran kartı adı Safari'de "Apple GPU" diye maskeli; Intel Mac'te de öyle görünebilir → Safari'de M-serisi iddia etmiyoruz.
//   Firefox adı sadeleştirir ama "Apple M…" / "Intel" ayrımı genelde korunur.

const SHARE: Record<number, number> = { 1: 0.02, 2: 0.08, 4: 0.2, 6: 0.1, 8: 0.3, 10: 0.06, 12: 0.07, 16: 0.05 };

function macLine(n: number, gpu: string): { line: string; conf: Confidence } {
  const appleSilicon = /Apple M\d/i.test(gpu);
  if (/Intel|AMD|Radeon/i.test(gpu)) {
    return { line: "Mac'te Intel ya da AMD grafik: eski kuşak bir Mac bu. Fanı şu an kalkışa geçmek üzere değil mi?", conf: 'tahmin' };
  }
  if (appleSilicon) {
    if (n >= 14) return { line: 'Bu kadar çekirdekli Apple çipi kesin Pro ya da Max sınıfı. Altı üstü bir web sitesi açmak için uzay mekiği getirmişsin.', conf: 'tahmin' };
    if (n >= 10) return { line: 'Çekirdek sayısı ve Apple çipi birleşince: yeni nesil ya da Pro bir M-serisi Mac bu. Bu sayfa onu gıdıklamıyor bile.', conf: 'tahmin' };
    return { line: 'Apple çipi ve sekiz civarı çekirdek: taban model bir M1, M2 ya da M3 Mac. Sessiz, serin, işini bilen makine.', conf: 'tahmin' };
  }
  return { line: 'Mac\'tesin ama ekran kartın çipin adını saklıyor. Çekirdek sayısı yine de "rahat ol, fazlasıyla yeter" diyor.', conf: 'tahmin' };
}

export function getIslemci(): SignalResult {
  const n = navigator.hardwareConcurrency;
  if (!n || !Number.isFinite(n)) {
    return unsupported(ID, LABEL, 'İşlemcin çekirdek sayısını söylemiyor. Ketum bir donanım; saygı duyuyoruz.', HOW);
  }
  const b = browser();
  const capped = b === 'safari' || isIOSLike();
  const os = detectOS();
  const gpu = readRenderer() || '';
  const gamer = /RTX|GTX|Radeon RX|Arc A|Arc B/i.test(gpu);
  const raw = `${n} çekirdek`;
  const share = SHARE[n] ?? 0.03;

  let line: string;
  let conf: Confidence = 'tahmin';
  if (n <= 2) {
    line = b === 'firefox'
      ? 'Çekirdek sayısı şüpheli derecede düşük. Güzel, Firefox gerçek sayıyı kırpıyor olabilir; yoksa makine gerçekten emektar.'
      : 'Çekirdek sayısı epey az: ya cihazın antika ya da tarayıcın beni kandırıyor. İkinci seçenekse helal olsun, iyi saklanmışsın.';
  } else if (os === 'iOS' || os === 'iPadOS' || os === 'iPadOS?') {
    line = `${os === 'iOS' ? 'Cebindeki' : 'Elindeki'} Apple çipi bu sayfayı kahkaha atarak açıyor; çoğu çekirdek boşta seni izliyor. (iOS sayıyı kırpabiliyor.)`;
  } else if (os === 'Android') {
    line = n >= 8
      ? 'Telefonunda sekiz ve üstü çekirdek var; orta ya da üst segment Android bu. Sekiz çekirdek el ele verip sadece bu sayfayı gösteriyor.'
      : 'Telefonunda çekirdek sayısı az; bütçe dostu ya da birkaç yıllık bir Android bu, yanılıyorsam söyle. Sabırlı cihaz, değerini bil.';
  } else if (os === 'macOS') {
    ({ line, conf } = macLine(n, b === 'safari' ? '' : gpu));
    if (b === 'safari') line = 'Mac\'tesin ama Safari hem çipi hem çekirdek sayısını bulanıklaştırmış. Güzel koruma; "yeterince hızlı" deyip geçiyorum.';
  } else if (gamer && n >= 12) {
    line = 'Bol çekirdek artı oyuncu kartı: bunu kendin topladın, bahse girerim. Bu sayfa onun için ekran koruyucu gibi.';
  } else if (n <= 4) {
    line = os === 'Windows'
      ? 'Az çekirdekli bir Windows: bütçe dostu laptop ya da yorgun bir ofis makinesi, tuttu mu? Kırk Chrome sekmesi açma, yazık.'
      : 'Çekirdek sayısı mütevazı; bu sayfayı açar ama kırk sekmede pes eder.';
  } else if (n <= 8) {
    line = 'Tam ortalama bilgisayar gücü: ne roket ne kağnı. Kalabalığın tam göbeğindesin; buradan seni yakalamak zor.';
  } else if (n <= 16) {
    line = os === 'Linux'
      ? "Linux ve bol çekirdek: bu makinede ciddi derleme dönüyor, yanılıyorsam söyle. Kernel'i de kendin derlediysen şaşırmam."
      : 'Çekirdekler ortalamanın üstünde: oyun, kurgu ya da kod derleme işi var burada. Bu sayfa için fazlasıyla lüks.';
  } else {
    line = 'Bildiğin iş istasyonu bu! Gerçekten render mı alıyorsun, yoksa sadece hava mı atıyorsun?';
  }
  if (capped && os !== 'iOS' && os !== 'iPadOS' && os !== 'iPadOS?' && os !== 'macOS') line += ' (Safari bu sayıyı kısabiliyor, bilgin olsun.)';
  return ok(ID, LABEL, raw, line, HOW, conf, share);
}
