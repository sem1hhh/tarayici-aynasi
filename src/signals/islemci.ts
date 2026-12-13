import type { SignalResult } from '../types';
import { browser, isIOSLike, ok, unsupported } from './util';

const ID = 'islemci';
const LABEL = 'İşlemci çekirdeği';
const HOW = '`navigator.hardwareConcurrency` tarayıcının kullanabileceği mantıksal çekirdek sayısını veriyor. İşleri bölüştürmek için var, ama seni de tarif ediyor.';

// Tarayıcı farkları:
// - Safari (macOS + iOS) bu değeri sınırlayabiliyor/yuvarlayabiliyor; gerçek çekirdek sayısı daha fazla olabilir.
// - Firefox resistFingerprinting açıksa sabit bir değer (genelde 2) döner.
// - Chrome gerçek mantıksal çekirdek sayısını verir (hyper-threading dahil).

const SHARE: Record<number, number> = { 1: 0.02, 2: 0.08, 4: 0.2, 6: 0.1, 8: 0.3, 10: 0.06, 12: 0.07, 16: 0.05 };

export function getIslemci(): SignalResult {
  const n = navigator.hardwareConcurrency;
  if (!n || !Number.isFinite(n)) {
    return unsupported(ID, LABEL, 'İşlemcin çekirdek sayısını söylemiyor. Ketum bir donanım; saygı duyuyoruz.', HOW);
  }
  const capped = browser() === 'safari' || isIOSLike();
  let line: string;
  if (n <= 2) line = `${n} çekirdek. Ya cihazın emektar ya da tarayıcın gerçek sayıyı saklıyor.`;
  else if (n <= 4) line = `${n} çekirdek. Bu siteyi açmaya yeter, kırk sekme biriktirmeye yetmez.`;
  else if (n <= 8) line = `${n} çekirdek. Gayet yeterli; bu siteyi açmak için biraz fazla bile.`;
  else if (n <= 12) line = `${n} çekirdek. Bu siteyi açmak için biraz fazla.`;
  else line = `${n} çekirdek. Burada derleme mi yapıyorsun, yoksa sadece gösteriş mi?`;
  if (capped) line += ` (${browser() === 'safari' ? 'Safari' : 'iOS'} bu sayıyı sınırlayabiliyor; gerçeği daha fazla olabilir.)`;

  // ≤2 çekirdek cümlesi bir çıkarım (emektar cihaz mı, gizleyen tarayıcı mı?) → tahmin.
  const conf = n <= 2 ? 'tahmin' : capped ? 'yuksek' : 'kesin';
  return ok(ID, LABEL, `${n} çekirdek`, line, HOW, conf, SHARE[n] ?? 0.03);
}
