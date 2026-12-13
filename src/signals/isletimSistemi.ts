import type { SignalResult } from '../types';
import { browser, ok, ua, unsupported, type Browser } from './util';

const ID = 'isletim-sistemi';
const LABEL = 'İşletim sistemi';

// Tarayıcı farkları:
// - `navigator.userAgentData` sadece Chromium'da (Chrome, Edge, Opera, Samsung) var. Safari ve Firefox'ta yok → User-Agent metnine düşüyoruz.
// - iPadOS 13+ Safari "masaüstü site" modunda kendini "Macintosh" olarak tanıtır. `maxTouchPoints > 1` ile ayırıyoruz
//   (Mac'lerde dokunmatik ekran yok), ama yine de temkinli dil kullanıyoruz.
// - iOS'taki Chrome/Firefox da WebKit'tir; UA'da "iPhone" geçer, userAgentData yoktur.
// - Brave, Vivaldi, Arc gibi Chromium türevleri UA'da kendini "Chrome" diye tanıtır → onlara da Chrome cümlesi düşer.

export type OS = 'macOS' | 'Windows' | 'Linux' | 'Android' | 'iOS' | 'iPadOS' | 'iPadOS?' | 'ChromeOS' | '';

interface UAData { platform?: string; mobile?: boolean }

const OS_SHARE: Record<Exclude<OS, ''>, number> = {
  macOS: 0.15, Windows: 0.3, Linux: 0.03, Android: 0.4, iOS: 0.17, iPadOS: 0.03, 'iPadOS?': 0.03, ChromeOS: 0.01,
};

const BROWSER_NAME: Record<Browser, string> = {
  safari: 'Safari', firefox: 'Firefox', edge: 'Edge', samsung: 'Samsung Internet', opera: 'Opera', chrome: 'Chrome', bilinmiyor: 'bilinmeyen bir tarayıcı',
};

function fromUAData(): OS {
  const d = (navigator as Navigator & { userAgentData?: UAData }).userAgentData;
  const p = (d?.platform || '').toLowerCase();
  if (!p) return '';
  if (p === 'macos') return 'macOS';
  if (p === 'windows') return 'Windows';
  if (p === 'android') return 'Android';
  if (p === 'ios') return 'iOS';
  if (p.includes('chrome os') || p.includes('chromeos') || p.includes('chromium os')) return 'ChromeOS';
  if (p === 'linux') return 'Linux';
  return '';
}

function fromUA(u: string): OS {
  if (/iPhone|iPod/.test(u)) return 'iOS';
  if (/iPad/.test(u)) return 'iPadOS';
  if (/Macintosh|Mac OS X/.test(u)) return navigator.maxTouchPoints > 1 ? 'iPadOS?' : 'macOS';
  if (/Android/.test(u)) return 'Android'; // Linux'tan önce: Android UA'sında "Linux" da geçer
  if (/CrOS/.test(u)) return 'ChromeOS';
  if (/Windows/.test(u)) return 'Windows';
  if (/Linux|X11/.test(u)) return 'Linux';
  return '';
}

/** Diğer sinyallerin çapraz çıkarım için kullandığı ortak OS tespiti. Throw etmez; bilinmiyorsa ''. */
export function detectOS(): OS {
  try {
    return fromUAData() || fromUA(ua());
  } catch {
    return '';
  }
}

/** İşletim sistemi + tarayıcı birleşimi → cümle ve tarayıcı payı (temsili). */
function combo(os: Exclude<OS, ''>, b: Browser): { line: string; bShare: number } {
  const bn = BROWSER_NAME[b];
  switch (os) {
    case 'macOS':
      if (b === 'safari') return { line: "Mac'te Safari: Apple ekosistemine tam teslimiyet. Büyük ihtimalle cebinde de bir iPhone var.", bShare: 0.5 };
      if (b === 'chrome') return { line: "Mac'in içinde hazır Safari varken Chrome'u indirmişsin. Alışkanlık zor bırakılıyor; RAM de buna bir şey diyemiyor.", bShare: 0.4 };
      if (b === 'firefox') return { line: "Mac'te Firefox. Varsayılanlara güvenmiyorsun; buna rağmen ben yine de buradayım.", bShare: 0.06 };
      return { line: `Mac'te ${bn}. Kalabalığın gittiği yoldan gitmeyi sevmiyorsun, sanırım.`, bShare: 0.05 };
    case 'Windows':
      if (b === 'edge') return { line: "Windows'ta Edge. Ya kurumsal bir bilgisayardasın ya da Microsoft'un ısrarına yenik düştün; büyük ihtimalle ilki.", bShare: 0.15 };
      if (b === 'chrome') return { line: "Windows'ta Chrome: internetin en kalabalık köşesi. Saklanmak burada kolay olmalıydı; olmadı.", bShare: 0.7 };
      if (b === 'firefox') return { line: "Windows'ta Firefox. Varsayılanı sorgulayan azınlıktasın; sistem güncellemesini de bir gün sorgularsın.", bShare: 0.07 };
      return { line: `Windows'ta ${bn}. Sıradan seçim yapmıyorsun ama Windows yine de seni bekliyor: "Güncelleme birazdan".`, bShare: 0.08 };
    case 'iOS':
      if (b === 'safari') return { line: "iPhone'da Safari. Varsayılanı hiç değiştirmemişsin; Apple bundan çok memnun.", bShare: 0.85 };
      return { line: `iPhone'da ${bn} kullanıyorsun. Söylemesi ayıp, içi yine Safari motoru.`, bShare: 0.15 };
    case 'Android':
      if (b === 'samsung') return { line: 'Samsung Internet kullanıyorsun; büyük ihtimalle elinde bir Galaxy var ve varsayılanları kurcalamadın.', bShare: 0.2 };
      if (b === 'chrome') return { line: "Android'de Chrome. Google seni zaten tanıyordu; ben sadece sıraya girdim.", bShare: 0.65 };
      return { line: `Android'de ${bn}. Telefonunu kendine göre kurcalayanlardansın, sanırım.`, bShare: 0.15 };
    case 'Linux':
      return { line: `Linux'ta ${bn}. Bunu birazdan bize kendin de söyleyecektin zaten.`, bShare: b === 'firefox' ? 0.4 : 0.5 };
    case 'ChromeOS':
      return { line: "Chromebook'tasın, büyük ihtimalle. Okuldan mı verdiler, yoksa bilerek mi aldın?", bShare: 1 };
    case 'iPadOS':
      return { line: `iPad'de ${bn}. Demek dizi izlemek dışında da kullanılıyormuş.`, bShare: b === 'safari' ? 0.85 : 0.15 };
    case 'iPadOS?':
      return { line: "Kendini Mac olarak tanıtıyorsun ama ekranın dokunmatik. Sanırım masaüstü kılığına girmiş bir iPad'desin.", bShare: 1 };
  }
}

export function getIsletimSistemi(): SignalResult {
  let os = fromUAData();
  let source = 'Client Hints';
  let how = 'Chromium tabanlı tarayıcılar platformu `navigator.userAgentData.platform` ile açıkça söylüyor; tarayıcının adını da User-Agent metninden okudum.';
  if (!os) {
    os = fromUA(ua());
    source = 'User-Agent';
    how = 'Tarayıcın her istekte kendini tanıtan bir User-Agent metni taşıyor (`navigator.userAgent`). İşletim sistemini de tarayıcını da o metinden tahmin ettim.';
  }
  if (!os) {
    return unsupported(ID, LABEL, 'İşletim sistemini çıkaramadım. Ya çok iyi saklanıyorsun ya da ben yetersizim.', how);
  }
  // iPad tespiti dokunma noktası sayısına dayanıyor → tahmin.
  if (os === 'iPadOS?') {
    how += ' Mac gibi görünüp dokunmatik ekranı olan tek yaygın cihaz iPad olduğu için öyle tahmin ettim.';
  }
  const b = browser();
  const { line, bShare } = combo(os, b);
  const label = os === 'iPadOS?' ? 'iPadOS (tahmin)' : os;
  return ok(ID, LABEL, `${label} · ${BROWSER_NAME[b]} · ${source}`, line, how, os === 'iPadOS?' ? 'tahmin' : 'yuksek', OS_SHARE[os] * bShare);
}
