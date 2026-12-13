import { text } from '../copy/islemciText';
import type { Confidence, SignalResult } from '../types';
import { readRenderer } from './gpu';
import { detectOS } from './isletimSistemi';
import { browser, isIOSLike, ok, unsupported } from './util';

const ID = 'islemci';
const LABEL = text.label;
const HOW = text.how;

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
    return { line: text.macTeIntel, conf: 'tahmin' };
  }
  if (appleSilicon) {
    if (n >= 14) return { line: text.buKadarCekirdekli, conf: 'tahmin' };
    if (n >= 10) return { line: text.cekirdekSayisiVe, conf: 'tahmin' };
    return { line: text.appleCipiVe, conf: 'tahmin' };
  }
  return { line: text.macUnknownChip, conf: 'tahmin' };
}

export function getIslemci(): SignalResult {
  const n = navigator.hardwareConcurrency;
  if (!n || !Number.isFinite(n)) {
    return unsupported(ID, LABEL, text.islemcinCekirdekSayisini, HOW);
  }
  const b = browser();
  const capped = b === 'safari' || isIOSLike();
  const os = detectOS();
  const gpu = readRenderer() || '';
  const gamer = /RTX|GTX|Radeon RX|Arc A|Arc B/i.test(gpu);
  const raw = text.coreCount(n);
  const share = SHARE[n] ?? 0.03;

  let line: string;
  let conf: Confidence = 'tahmin';
  if (n <= 2) {
    line = b === 'firefox'
      ? text.cekirdekSayisiSupheli
      : text.cokAzCekirdek;
  } else if (os === 'iOS' || os === 'iPadOS' || os === 'iPadOS?') {
    line = text.appleCipininCekirdekleri(os === 'iOS' ? 'Cebindeki' : 'Elindeki');
  } else if (os === 'Android') {
    line = n >= 8
      ? text.telefonundaSekizVe
      : text.telefonundaAzSayida;
  } else if (os === 'macOS') {
    ({ line, conf } = macLine(n, b === 'safari' ? '' : gpu));
    if (b === 'safari') line = text.safariMaskedMac;
  } else if (gamer && n >= 12) {
    line = text.bolCekirdekVe;
  } else if (n <= 4) {
    line = os === 'Windows'
      ? text.azCekirdekliBir
      : text.azCekirdekBu;
  } else if (n <= 8) {
    line = text.ortalamaBirBilgisayar;
  } else if (n <= 16) {
    line = os === 'Linux'
      ? text.linuxVeBol
      : text.ortalamaninUstundeCekirdek;
  } else {
    line = text.buBirIs;
  }
  if (capped && os !== 'iOS' && os !== 'iPadOS' && os !== 'iPadOS?' && os !== 'macOS') line += text.safariBuSayiyi;
  return ok(ID, LABEL, raw, line, HOW, conf, share);
}
