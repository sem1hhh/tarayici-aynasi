import type { Confidence, SignalResult } from '../types';
import { ok, unsupported } from './util';

const ID = 'ekran';
const LABEL = 'Ekran';
const HOW = '`screen.width` ve `screen.height` ekranının boyutunu, `devicePixelRatio` da bir CSS pikseline kaç gerçek piksel düştüğünü söylüyor. Sayfayı yakınlaştırırsan bu oran da değişir.';

// Tarayıcı farkları:
// - Değerler CSS pikselidir (fiziksel değil). Fiziksel çözünürlük ≈ width × devicePixelRatio.
// - Chrome'da sayfa yakınlaştırma devicePixelRatio'yu değiştirir; Firefox'ta screen.* de yakınlaştırmayla ölçeklenir.
// - Firefox resistFingerprinting açıksa ekranı pencere boyutuna eşitler ve dpr=1 raporlar.

// Yaygın çözünürlükler (temsili): bunlardan biriyse kalabalık daha az daralır.
const COMMON = new Set([
  '1920x1080', '1366x768', '1536x864', '1440x900', '1280x720', '1600x900', '2560x1440', '1280x800', '1512x982', '1470x956', '1728x1117',
  '390x844', '393x852', '375x812', '414x896', '360x800', '412x915', '384x854', '375x667', '430x932', '402x874', '440x956', '360x780',
]);

function fmt(n: number): string {
  return String(Math.round(n * 100) / 100);
}

export function getEkran(): SignalResult {
  const w = screen?.width;
  const h = screen?.height;
  const dpr = window.devicePixelRatio || 1;
  if (!w || !h) {
    return unsupported(ID, LABEL, 'Ekranının boyutunu söylemedi. Belki de hiç ekran yoktur; korkutucu bir düşünce.', HOW);
  }
  const d = fmt(dpr);
  const raw = `${w}×${h} @${d}x`;

  // Rozet = çıkarımdan ne kadar eminiz. 3x masaüstünde yakınlaştırmayla da çıkabilir → "telefon" sadece tahmin.
  let line: string;
  let conf: Confidence;
  if (dpr >= 3) {
    line = `Piksel yoğunluğu ${d}x. Büyük ihtimalle bir telefondasın (ya da sayfayı epey yakınlaştırdın); pikselleri boşuna arama.`;
    conf = 'tahmin';
  } else if (dpr >= 2) {
    line = `Yüksek yoğunluklu bir ekran (${d}x). Büyük ihtimalle pahalı zevklerin var.`;
    conf = 'tahmin';
  } else if (dpr > 1) {
    line = `Piksel oranın ${d}x. Ya ekran ölçeklendirmesi açık ya da sayfayı yakınlaştırdın; sanırım ilki.`;
    conf = 'tahmin';
  } else if (dpr < 1) {
    line = `Piksel oranın ${d}x. Sayfayı uzaklaştırmışsın; her şeyi aynı anda görmek istiyorsun.`;
    conf = 'yuksek';
  } else {
    line = 'Piksel oranın 1x. Klasik, dürüst bir ekran; her piksel tek başına.';
    conf = 'kesin';
  }
  if (Math.max(w, h) >= 2560) line += ` ${Math.max(w, h)} piksel genişlik; masan da geniştir herhalde.`;

  const common = COMMON.has(`${w}x${h}`) || COMMON.has(`${h}x${w}`);
  let share = common ? 0.15 : 0.05;
  if (dpr % 1 !== 0) share *= 0.5; // kesirli oranlar daha nadir

  return ok(ID, LABEL, raw, line, HOW, conf, share);
}
