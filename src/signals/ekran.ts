import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { ok, unsupported } from './util';

const ID = 'ekran';
const LABEL = 'Cihaz';
const HOW = '`screen.width`/`screen.height` ekran ölçünü, `devicePixelRatio` piksel yoğunluğunu veriyor. İşletim sisteminle eşleştirip bilinen Apple çözünürlük listesiyle kıyasladım.';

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
  '1512x982': { name: 'MacBook Pro 14"', line: '14 inç MacBook Pro kokusu alıyorum. Pahalı değil miydi, hâlâ taksit ödüyor musun?', share: 0.02 },
  '1728x1117': { name: 'MacBook Pro 16"', line: '16 inç MacBook Pro, bahse girerim. Sırt çantan ağır, faturası daha da ağırdı.', share: 0.008 },
  '1470x956': { name: 'MacBook Air 13" (M2+)', line: 'Çentikli 13 inç MacBook Air, yanılıyorsam söyle. Hafif, sessiz, kahveci masalarının vazgeçilmezi.', share: 0.02 },
  '1710x1112': { name: 'MacBook Air 15"', line: '15 inç MacBook Air\'desin, iddiasına varım. Ekran büyük olsun ama Pro parası çıkmasın demişsin; zekice.', share: 0.01 },
  '1440x900': { name: 'MacBook Air/Pro 13" (eski kasa)', line: "Eski kasa 13 inç bir MacBook bu, tuttu mu? Yıllardır kahrını çekiyor; emekliye ayırmaya kıyamıyorsun.", share: 0.03 },
  '2240x1260': { name: 'iMac 24"', line: '24 inç iMac karşısındasın, bahse girerim. Masan Pinterest panosu gibi tertemiz, değil mi?', share: 0.005 },
  '2560x1440': { name: '5K ekran', line: "Mac'te 5K ekran: Studio Display ya da 27 inç iMac bu. Kaliteyi seviyorsun, cüzdanı biraz yormuşsun.", share: 0.004 },
};

const IPHONE: Record<string, Model> = {
  '375x667@2': { name: 'iPhone SE / 8', line: 'iPhone SE ya da 8 kokusu geliyor. Ana ekran tuşundan ölümüne vazgeçmiyorsun.', share: 0.03 },
  '375x812@3': { name: 'iPhone mini / X / 11 Pro', line: "iPhone mini ya da X/11 Pro taşıyorsun, yanılıyorsam söyle. Tek elle tutulan telefonların son kalesisin.", share: 0.02 },
  '414x896@2': { name: 'iPhone XR / 11', line: 'Elinde iPhone 11 ya da XR var, bahse girerim. Pil sağlığı yüzde kaç, dürüst ol?', share: 0.04 },
  '414x896@3': { name: 'iPhone XS Max / 11 Pro Max', line: 'iPhone 11 Pro Max ya da XS Max bu, tuttu mu? Hem ağır hem emektar; hâlâ iş görüyor.', share: 0.015 },
  '390x844@3': { name: 'iPhone 12–14 / 16e', line: 'iPhone 12, 13 ya da 14 serisindesin, iddiasına varım. "Bir yıl daha gider" deyip duruyorsun.', share: 0.08 },
  '428x926@3': { name: 'iPhone 12/13 Pro Max / 14 Plus', line: 'iPhone 13 Pro Max ya da 14 Plus gibi koca bir model bu. Tek elle yazmaya çalışırken serçe parmağın yoruldu.', share: 0.03 },
  '393x852@3': { name: 'iPhone 14 Pro / 15 / 16', line: 'iPhone 14 Pro, 15 ya da 16 tutuyorsun, yanılıyorsam söyle. Tepedeki Dinamik Ada bile seni izliyor.', share: 0.08 },
  '430x932@3': { name: 'iPhone 14 Pro Max / 15 Plus / 15 Pro Max / 16 Plus', line: '15 Pro Max ya da Plus civarı devasa bir iPhone bu. Cebin geniş, ekranın daha da geniş.', share: 0.05 },
  '402x874@3': { name: 'iPhone 16 Pro / 17 / 17 Pro', line: 'iPhone 16 Pro ya da 17 serisi, bahse girerim. En yenisini kapmışsın; güle güle kullan, taksitlere de kolaylık.', share: 0.04 },
  '440x956@3': { name: 'iPhone 16/17 Pro Max', line: '16 ya da 17 Pro Max ile geziyorsun, tuttu mu? Buna telefon demek ayıp, bildiğin mini tablet.', share: 0.02 },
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
  if (os === 'iOS') return { line: 'Kesin bir iPhone ama modelini çözünürlükten yakalayamadım. Ya ekranı büyüttün ya da elindeki çok yeni; ikisine de saygı.', share: 0.05 };
  if (os === 'iPadOS' || os === 'iPadOS?') return { line: "Bu ölçüler iPad diye bağırıyor, yanılıyorsam söyle. Tam modelini de sana bırakayım bari.", share: 0.03 };
  if (os === 'Android' || (short < 500 && dpr >= 2)) {
    return dpr >= 3
      ? { line: 'Pikselleri jilet gibi bir Android; amiral gemisi bu, bahse girerim. Markasını tahmin etmeyeyim, yorumlarda kavga çıkmasın.', share: 0.08 }
      : { line: 'Orta segment bir Android telefon gibi duruyor. Fazla şova kaçmadan işini görenlerden.', share: 0.12 };
  }
  if (os === 'macOS') {
    if (dpr < 1.5) return { line: "Mac'e harici, düz bir monitör bağlamışsın, iddiasına varım. Laptopun kapağı da kenarda kapalı mı duruyor?", share: 0.02 };
    return { line: "Retina Mac ekranı ama varsayılan ölçeği bozmuşsun. \"Daha fazla alan\" seçtin ya da harici ekrandasın, tuttu mu?", share: 0.02 };
  }
  // Windows / Linux / ChromeOS: fiziksel piksele göre sınıf.
  if (pw >= 3440 && pw / ph > 2) return { line: 'Ultra geniş monitör mü o? Masanın yarısını kaplıyor, sekmeler yan yana halay çekiyordur.', share: 0.01 };
  if (pw >= 3800) return dpr >= 1.5
    ? { line: '4K ekran almışsın, üstüne ölçekleme açmışsın. Pahalı pikselleri büyütüp kullanıyorsun; yazılım ya da tasarım işi bu, bahse girerim.', share: 0.02 }
    : { line: '4K ekran ve ölçekleme sıfır. Ya ekranın televizyon kadar ya da kartal gözün var.', share: 0.01 };
  if (pw === 2560 && ph === 1440) return { line: '1440p monitördesin, yanılıyorsam söyle. Ya sıkı oyuncusun ya da Excel sütunlarıyla duygusal bağın var.', share: 0.06 };
  if (pw === 1920 && ph === 1080) {
    if (dpr > 1) return { line: "1080p ekran, Windows'un klasik büyütmesiyle. Sıradan bir dizüstü; kalabalığın tam ortasında kamufle oldun.", share: 0.18 };
    return { line: 'Dümdüz 1080p, ölçekleme bile yok. Ofis monitörü ya da masaüstü bu; saklanmak için dünyanın en ideal ekranı.', share: 0.2 };
  }
  if (pw === 1366 && ph === 768) return { line: 'Bu çözünürlük, uygun fiyatlı laptopların on yıllık imzası. Emektar ama hâlâ yarı yolda bırakmamış, helal olsun.', share: 0.08 };
  if (dpr >= 1.5) return { line: 'Jilet gibi ince bir Windows ekranı; Surface ya da XPS havası var. Zevkin ince, bütçen de fena değilmiş.', share: 0.04 };
  if (dpr < 1) return { line: 'Sayfayı uzaklaştırmışsın; her şeyi tek karede görmek istiyorsun. Yüzünden cihazını bile tahmin edemedim, tebrikler.', share: 0.03 };
  return { line: 'Pek alışıldık bir ekran ölçüsü değil bu. Modeli bilemedim ama kalabalıktan hemen sıyrıldın.', share: 0.03 };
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
