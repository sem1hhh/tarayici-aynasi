import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { ok, unsupported } from './util';

const ID = 'ekran';
const LABEL = 'Cihaz';
const HOW = '`screen.width`/`screen.height` ekranının boyutunu, `devicePixelRatio` bir CSS pikseline kaç gerçek piksel düştüğünü söylüyor. Bunu işletim sisteminle birleştirip bilinen Apple cihazlarının varsayılan çözünürlükleriyle karşılaştırdım.';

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
  '1512x982': { name: 'MacBook Pro 14"', line: 'Büyük ihtimalle 14 inç bir MacBook Pro. Ucuz değildi.', share: 0.02 },
  '1728x1117': { name: 'MacBook Pro 16"', line: 'Büyük ihtimalle 16 inç bir MacBook Pro. Çantan ağır, faturası daha ağırdı.', share: 0.008 },
  '1470x956': { name: 'MacBook Air 13" (M2+)', line: 'Büyük ihtimalle çentikli, 13 inç bir MacBook Air. Hafif, sessiz, kahveciye yakışır.', share: 0.02 },
  '1710x1112': { name: 'MacBook Air 15"', line: 'Büyük ihtimalle 15 inç bir MacBook Air. Büyük ekran istedin ama Pro parasını vermedin; mantıklı.', share: 0.01 },
  '1440x900': { name: 'MacBook Air/Pro 13" (eski kasa)', line: "Büyük ihtimalle eski kasa 13 inç bir MacBook (Air ya da Pro). Yıllardır seninle; değiştirme vakti gelmedi mi?", share: 0.03 },
  '2240x1260': { name: 'iMac 24"', line: 'Büyük ihtimalle 24 inç bir iMac. Masan renkli, kabloların az.', share: 0.005 },
  '2560x1440': { name: '5K ekran', line: "Mac'e bağlı 5K bir ekran: büyük ihtimalle Studio Display ya da 27 inç iMac. Gösterişten hoşlanıyorsun, sanırım.", share: 0.004 },
};

const IPHONE: Record<string, Model> = {
  '375x667@2': { name: 'iPhone SE / 8', line: 'Büyük ihtimalle bir iPhone SE ya da eski bir iPhone 8. Ana ekran tuşuna sadıksın.', share: 0.03 },
  '375x812@3': { name: 'iPhone mini / X / 11 Pro', line: "Büyük ihtimalle bir iPhone 12 mini ya da 13 mini (belki daha eski bir X/11 Pro). Küçük telefonun son savunucularındansın.", share: 0.02 },
  '414x896@2': { name: 'iPhone XR / 11', line: 'Büyük ihtimalle bir iPhone 11 ya da XR. Pil hâlâ dayanıyorsa şanslısın.', share: 0.04 },
  '414x896@3': { name: 'iPhone XS Max / 11 Pro Max', line: 'Büyük ihtimalle bir iPhone 11 Pro Max ya da XS Max. Büyük ve emektar.', share: 0.015 },
  '390x844@3': { name: 'iPhone 12–14 / 16e', line: 'Büyük ihtimalle iPhone 12, 13 ya da 14 gibi bir model. Yenilemeyi bir yıl daha erteledin.', share: 0.08 },
  '428x926@3': { name: 'iPhone 12/13 Pro Max / 14 Plus', line: 'Büyük ihtimalle bir iPhone 13 Pro Max ya da 14 Plus gibi büyük bir model. Tek elle kullanmak bir efsane.', share: 0.03 },
  '393x852@3': { name: 'iPhone 14 Pro / 15 / 16', line: 'Büyük ihtimalle iPhone 14 Pro, 15 ya da 16 gibi bir model. Dinamik Ada seni izliyor.', share: 0.08 },
  '430x932@3': { name: 'iPhone 14 Pro Max / 15 Plus / 15 Pro Max / 16 Plus', line: 'Büyük ihtimalle iPhone 15 Pro Max ya da Plus gibi büyük bir model. Cebin geniş, ekranın daha geniş.', share: 0.05 },
  '402x874@3': { name: 'iPhone 16 Pro / 17 / 17 Pro', line: 'Büyük ihtimalle iPhone 16 Pro ya da 17 serisinden biri. Yeni çıkanı almışsın; tebrikler, taksitlerin de.', share: 0.04 },
  '440x956@3': { name: 'iPhone 16/17 Pro Max', line: 'Büyük ihtimalle iPhone 16 ya da 17 Pro Max. Bu sayfayı neredeyse tablet boyutunda okuyorsun.', share: 0.02 },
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
  if (os === 'iOS') return { line: 'Bir iPhone, ama modelini çözünürlükten çıkaramadım. Ya yakınlaştırma açık ya da çok yeni bir model; ikisi de olur.', share: 0.05 };
  if (os === 'iPadOS' || os === 'iPadOS?') return { line: "Çözünürlük bir iPad'i işaret ediyor, büyük ihtimalle. Modeli ise kendine sakla.", share: 0.03 };
  if (os === 'Android' || (short < 500 && dpr >= 2)) {
    return dpr >= 3
      ? { line: 'Yoğun pikselli bir Android telefon, büyük ihtimalle amiral gemisi ya da ona yakın. Marka sormuyorum, kavga çıkmasın.', share: 0.08 }
      : { line: 'Bir Android telefon, büyük ihtimalle orta segment. Ekran işini görüyor, sen de görüyorsun.', share: 0.12 };
  }
  if (os === 'macOS') {
    if (dpr < 1.5) return { line: "Mac'e harici, sıradan çözünürlüklü bir monitör bağlamışsın, büyük ihtimalle. Dizüstünün kapağı kapalı mı?", share: 0.02 };
    return { line: "Retina bir Mac ekranı ama varsayılan ölçekte değil. Büyük ihtimalle ayarlardan 'daha fazla alan' seçtin ya da harici bir ekrandasın.", share: 0.02 };
  }
  // Windows / Linux / ChromeOS: fiziksel piksele göre sınıf.
  if (pw >= 3440 && pw / ph > 2) return { line: 'Ultra geniş bir monitör. Büyük ihtimalle masanın yarısı ekran; sekmeler yan yana yaşıyor.', share: 0.01 };
  if (pw >= 3800) return dpr >= 1.5
    ? { line: '4K bir ekran, üstüne ölçekleme açık. Pahalı piksellerini büyütüp kullanıyorsun; büyük ihtimalle tasarım ya da yazılım işi.', share: 0.02 }
    : { line: '4K ekran, ölçeklemesiz. Yazılar karınca kadar olmalı; büyük ihtimalle çok büyük bir monitördesin.', share: 0.01 };
  if (pw === 2560 && ph === 1440) return { line: '1440p bir monitör, büyük ihtimalle. Ya oyuncusun ya da Excel sütunlarına doyamıyorsun.', share: 0.06 };
  if (pw === 1920 && ph === 1080) {
    if (dpr > 1) return { line: "1080p ekran, Windows'un büyütmesiyle. Büyük ihtimalle sıradan bir dizüstü; kalabalığın tam ortasındasın.", share: 0.18 };
    return { line: '1080p ekran ve ölçekleme yok. Büyük ihtimalle bir ofis monitörü ya da masaüstü bilgisayar; dünyanın en sıradan ekranı, saklanmak için ideal.', share: 0.2 };
  }
  if (pw === 1366 && ph === 768) return { line: 'Bu çözünürlük, ucuz dizüstülerin on yıllık klasiği. Büyük ihtimalle cihazın emektar ama sadık.', share: 0.08 };
  if (dpr >= 1.5) return { line: 'Yüksek yoğunluklu bir dizüstü ekranı, büyük ihtimalle Surface ya da XPS sınıfı ince bir makine. Pahalı zevklerin var, sanırım.', share: 0.04 };
  if (dpr < 1) return { line: 'Sayfayı uzaklaştırmışsın; her şeyi aynı anda görmek istiyorsun. Cihazını bu yüzden tahmin edemiyorum.', share: 0.03 };
  return { line: 'Pek yaygın olmayan bir ekran. Modelini söyleyemem ama kalabalıktan biraz ayrıldın.', share: 0.03 };
}

export function getEkran(): SignalResult {
  const w = screen?.width;
  const h = screen?.height;
  const dpr = window.devicePixelRatio || 1;
  if (!w || !h) {
    return unsupported(ID, LABEL, 'Ekranının boyutunu söylemedi. Belki de hiç ekran yoktur; korkutucu bir düşünce.', HOW);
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
