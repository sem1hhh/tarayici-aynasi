import type { Confidence, SignalResult } from '../types';
import { readRenderer } from './gpu';
import { detectOS } from './isletimSistemi';
import { browser, isIOSLike, ok, unsupported } from './util';

const ID = 'islemci';
const LABEL = 'İşlemci';
const HOW = '`navigator.hardwareConcurrency` tarayıcının kullanabileceği mantıksal çekirdek sayısını veriyor. Bunu işletim sisteminle ve WebGL\'in söylediği ekran kartı adıyla birleştirip makineni tahmin ettim.';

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
    return { line: "Mac'te Intel ya da AMD grafik: Apple'ın kendi çiplerinden önceki kuşak, büyük ihtimalle. Fanını bu sayfa bile duyurabilir.", conf: 'tahmin' };
  }
  if (appleSilicon) {
    if (n >= 14) return { line: 'Bu kadar çekirdekli bir Apple çipi: Pro ya da Max sınıfı, büyük ihtimalle. Bu siteyi açmak için uzay mekiği getirmişsin.', conf: 'tahmin' };
    if (n >= 10) return { line: 'Çekirdek sayısı ve Apple çipi birlikte bakınca: büyük ihtimalle yeni nesil ya da Pro sınıfı bir M-serisi Mac. Bu sayfa onu terletmiyor.', conf: 'tahmin' };
    return { line: 'Apple çipi ve sekiz civarı çekirdek: büyük ihtimalle M1, M2 ya da M3 gibi taban bir M-serisi Mac. Sessiz, serin, yeterli.', conf: 'tahmin' };
  }
  return { line: 'Bir Mac, ama hangi çip olduğunu ekran kartın saklıyor. Çekirdek sayısı da sadece "fazlasıyla yeter" diyor.', conf: 'tahmin' };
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
      ? 'Çekirdek sayısı şüpheli derecede az. Büyük ihtimalle Firefox gerçek sayıyı saklıyor; ya da cihazın gerçekten emektar.'
      : 'Çok az çekirdek: ya cihazın emektar ya da tarayıcın gerçek sayıyı saklıyor. Ben ikincisine iyimser bakıyorum.';
  } else if (os === 'iOS' || os === 'iPadOS' || os === 'iPadOS?') {
    line = `${os === 'iOS' ? 'Cebindeki' : 'Elindeki'} Apple çipinin çekirdekleri bu sayfayı rahatça kaldırıyor; çoğu boşta oturup seni izliyor. (iOS gerçek sayıyı kırpabiliyor.)`;
  } else if (os === 'Android') {
    line = n >= 8
      ? 'Telefonunda sekiz ve üstü çekirdek: büyük ihtimalle orta ya da üst segment bir Android. Hepsi bu sayfayı izlemekle meşgul.'
      : 'Telefonunda az sayıda çekirdek var; büyük ihtimalle bütçe dostu ya da birkaç yaşında bir Android. Sabırlı bir cihaz.';
  } else if (os === 'macOS') {
    ({ line, conf } = macLine(n, b === 'safari' ? '' : gpu));
    if (b === 'safari') line = 'Bir Mac, ama Safari hem çipin adını hem çekirdek sayısını yumuşatıyor. "Yeterince güçlü" demekle yetineceğim.';
  } else if (gamer && n >= 12) {
    line = 'Bol çekirdek ve oyuncu ekran kartı: büyük ihtimalle kendi topladığın, RGB ışıklı bir masaüstü. Bu sayfa onun için ekran koruyucu kadar zahmetsiz.';
  } else if (n <= 4) {
    line = os === 'Windows'
      ? 'Az çekirdekli bir Windows makinesi: büyük ihtimalle bütçe dostu bir dizüstü ya da yorgun bir ofis bilgisayarı. Kırk sekmeyi kaldırmaz.'
      : 'Az çekirdek; bu siteyi açmaya yeter, kırk sekme biriktirmeye yetmez.';
  } else if (n <= 8) {
    line = 'Ortalama bir bilgisayar gücü: ne oyun canavarı ne emektar. Kalabalığın tam ortasındasın; bu sinyal seni az ele veriyor.';
  } else if (n <= 16) {
    line = os === 'Linux'
      ? "Linux ve bol çekirdek: büyük ihtimalle bu makinede derleme yapılıyor. Kernel'i de kendin mi derledin?"
      : 'Ortalamanın üstünde çekirdek: büyük ihtimalle oyun, kurgu ya da derleme yapıyorsun. Bu sayfa için fazlasıyla fazla.';
  } else {
    line = 'Bu bir iş istasyonu. Burada render mı alıyorsun, yoksa sadece gösteriş mi?';
  }
  if (capped && os !== 'iOS' && os !== 'iPadOS' && os !== 'iPadOS?' && os !== 'macOS') line += ' (Safari bu sayıyı sınırlayabiliyor.)';
  return ok(ID, LABEL, raw, line, HOW, conf, share);
}
