import { text } from '../copy/ekranText';
import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { ok, unsupported } from './util';

const ID = 'ekran';
const LABEL = text.label;
const HOW = text.how;

// Tarayıcı farkları:
// - Değerler CSS pikselidir (fiziksel değil). Fiziksel çözünürlük ≈ width × devicePixelRatio.
// - Chrome'da sayfa yakınlaştırma devicePixelRatio'yu değiştirir; Firefox'ta screen.* de yakınlaştırmayla ölçeklenir.
//   Bu yüzden Mac eşleşmesinde dpr'ye değil, ekran boyutuna bakıyoruz; Windows sınıflamasında fiziksel pikseli kullanıyoruz.
// - Firefox resistFingerprinting açıksa ekranı pencere boyutuna eşitler ve dpr=1 raporlar → eşleşme olmaz, genel cümleye düşer.
// - iOS Safari screen.width/height'i her zaman dikey yönde verir; yine de iki yönü de deniyoruz.
// - macOS "ölçekli" çözünürlüğü raporlar. Kullanıcı varsayılanı değiştirdiyse (ör. "Daha fazla alan") eşleşme olmaz.

interface Model { name: string; line: string; share: number }

// Sadece emin olduğumuz varsayılan (ölçekli) CSS çözünürlükleri. Aynı değeri paylaşan modeller birlikte anılıyor.
const MAC: Record<string, Model> = {
  '1512x982': { name: 'MacBook Pro 14"', line: text.macbookPro14, share: 0.02 },
  '1728x1117': { name: 'MacBook Pro 16"', line: text.macbookPro16, share: 0.008 },
  '1470x956': { name: 'MacBook Air 13" (M2+)', line: text.macbookAir13, share: 0.02 },
  '1710x1112': { name: 'MacBook Air 15"', line: text.macbookAir15, share: 0.01 },
  '1440x900': { name: 'MacBook Air/Pro 13" (eski kasa)', line: text.olderMacbook, share: 0.03 },
  '2240x1260': { name: 'iMac 24"', line: text.imac24, share: 0.005 },
  '2560x1440': { name: '5K ekran', line: text.mac5k, share: 0.004 },
};

const IPHONE: Record<string, Model> = {
  '375x667@2': { name: 'iPhone SE / 8', line: text.iphoneSEor8, share: 0.03 },
  '375x812@3': { name: 'iPhone mini / X / 11 Pro', line: text.iphoneMiniOrX, share: 0.02 },
  '414x896@2': { name: 'iPhone XR / 11', line: text.iphone11orXR, share: 0.04 },
  '414x896@3': { name: 'iPhone XS Max / 11 Pro Max', line: text.iphone11orXSMax, share: 0.015 },
  '390x844@3': { name: 'iPhone 12–14 / 16e', line: text.iphone12to14, share: 0.08 },
  '428x926@3': { name: 'iPhone 12/13 Pro Max / 14 Plus', line: text.iphone13ProMaxOr14Plus, share: 0.03 },
  '393x852@3': { name: 'iPhone 14 Pro / 15 / 16', line: text.iphone14ProTo16, share: 0.08 },
  '430x932@3': { name: 'iPhone 14 Pro Max / 15 Plus / 15 Pro Max / 16 Plus', line: text.iphone15ProMaxOrPlus, share: 0.05 },
  '402x874@3': { name: 'iPhone 16 Pro / 17 / 17 Pro', line: text.iphone16ProOr17, share: 0.04 },
  '440x956@3': { name: 'iPhone 16/17 Pro Max', line: text.iphone16Or17ProMax, share: 0.02 },
};

function fmt(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** Eşleşme yoksa sınıfa göre temkinli çıkarım. */
function byClass(os: string, w: number, h: number, dpr: number): { line: string; share: number } {
  const long = Math.max(w, h);
  const short = Math.min(w, h);
  const pw = Math.round(long * dpr);
  const ph = Math.round(short * dpr);
  if (os === 'iOS') return { line: text.birIphoneAma, share: 0.05 };
  if (os === 'iPadOS' || os === 'iPadOS?') return { line: text.cozunurlukBirIpad, share: 0.03 };
  if (os === 'Android' || (short < 500 && dpr >= 2)) {
    return dpr >= 3
      ? { line: text.yogunPikselliBir, share: 0.08 }
      : { line: text.birAndroidTelefon, share: 0.12 };
  }
  if (os === 'macOS') {
    if (dpr < 1.5) return { line: text.macEHarici, share: 0.02 };
    return { line: text.retinaBirMac, share: 0.02 };
  }
  // Windows / Linux / ChromeOS: fiziksel piksele göre sınıf.
  if (pw >= 3440 && pw / ph > 2) return { line: text.ultraGenisBir, share: 0.01 };
  if (pw >= 3800) return dpr >= 1.5
    ? { line: text.metin4kBirEkran, share: 0.02 }
    : { line: text.metin4kEkranOlceklemesiz, share: 0.01 };
  if (pw === 2560 && ph === 1440) return { line: text.metin1440pBirMonitor, share: 0.06 };
  if (pw === 1920 && ph === 1080) {
    if (dpr > 1) return { line: text.metin1080pEkranWindows, share: 0.18 };
    return { line: text.metin1080pEkranVe, share: 0.2 };
  }
  if (pw === 1366 && ph === 768) return { line: text.buCozunurlukUcuz, share: 0.08 };
  if (dpr >= 1.5) return { line: text.yuksekYogunlukluBir, share: 0.04 };
  if (dpr < 1) return { line: text.sayfayiUzaklastirmissinHer, share: 0.03 };
  return { line: text.pekYayginOlmayan, share: 0.03 };
}

export function getEkran(): SignalResult {
  const w = screen?.width;
  const h = screen?.height;
  const dpr = window.devicePixelRatio || 1;
  if (!w || !h) {
    return unsupported(ID, LABEL, text.ekranininBoyutunuSoylemedi, HOW);
  }
  const raw = `${w}×${h} @${fmt(dpr)}x`;
  const os = detectOS();
  const long = Math.max(w, h);
  const short = Math.min(w, h);

  // Model eşleşmesi: yalnızca OS da tutuyorsa (Windows'ta 1440×900 bir MacBook değildir).
  if (os === 'macOS') {
    const m = MAC[`${long}x${short}`];
    if (m && (dpr >= 1.75 || long !== 2560)) return ok(ID, LABEL, `${raw} · ${m.name}?`, m.line, HOW, 'tahmin', m.share);
  }
  if (os === 'iOS') {
    const m = IPHONE[`${short}x${long}@${Math.round(dpr)}`];
    if (m) return ok(ID, LABEL, `${raw} · ${m.name}?`, m.line, HOW, 'tahmin', m.share);
  }
  const c = byClass(os, w, h, dpr);
  return ok(ID, LABEL, raw, c.line, HOW, 'tahmin', c.share);
}
