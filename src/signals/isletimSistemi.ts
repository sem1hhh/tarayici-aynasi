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
      if (b === 'safari') return { line: "Mac'te Safari: Apple ekosistemine koşulsuz teslimiyet. Cebinde de iPhone var, iddiasına girerim.", bShare: 0.5 };
      if (b === 'chrome') return { line: "Mac'te mis gibi Safari dururken gitmiş Chrome indirmişsin. Alışkanlık zor bırakılıyor, RAM de sessizce ağlıyor.", bShare: 0.4 };
      if (b === 'firefox') return { line: "Mac'te Firefox. Varsayılanlara güvenmiyorsun, saygı duydum; ama ben yine de buradayım.", bShare: 0.06 };
      return { line: `Mac'te ${bn} ha? Herkesin gittiği yoldan gitmek sana göre değil, tuttu mu?`, bShare: 0.05 };
    case 'Windows':
      if (b === 'edge') return { line: "Windows'ta Edge. Ya şirket bilgisayarı ya da Microsoft\'un ısrarına yenik düştün; bahsim ilkinde.", bShare: 0.15 };
      if (b === 'chrome') return { line: "Windows'ta Chrome: internetin en kalabalık meydanı. Burada saklanmak kolay olmalıydı, ama olmadı.", bShare: 0.7 };
      if (b === 'firefox') return { line: "Windows'ta Firefox. Varsayılana baş kaldıran nadir ekiptesin, helal olsun.", bShare: 0.07 };
      return { line: `Windows'ta ${bn} kullanıyorsun. Tarayıcın farklı ama Windows yine köşede pusuda: "Güncelleme için yeniden başlat".`, bShare: 0.08 };
    case 'iOS':
      if (b === 'safari') return { line: "iPhone'da Safari. Varsayılana hiç dokunmamışsın; Tim Cook sana teşekkür ediyor.", bShare: 0.85 };
      return { line: `iPhone'da ${bn} açmışsın. Aramızda kalsın, kaputun altında yine Safari yatıyor.`, bShare: 0.15 };
    case 'Android':
      if (b === 'samsung') return { line: 'Samsung Internet\'tesin; elinde Galaxy var ve varsayılanı hiç kurcalamadın, yanılıyorsam söyle.', bShare: 0.2 };
      if (b === 'chrome') return { line: "Android'de Chrome. Google zaten şecereni biliyordu, ben sadece sıraya girdim.", bShare: 0.65 };
      return { line: `Android'de ${bn}. Telefonunu kendi kafana göre kurcalamayı seviyorsun, tuttu mu?`, bShare: 0.15 };
    case 'Linux':
      return { line: `Linux'ta ${bn}. Söylemesek de sen iki dakika içinde Linux kullandığını anlatacaktın zaten.`, bShare: b === 'firefox' ? 0.4 : 0.5 };
    case 'ChromeOS':
      return { line: "Chromebook'tasın, bahse girerim. Okuldan mı dağıttılar, yoksa gerçekten bilerek mi aldın?", bShare: 1 };
    case 'iPadOS':
      return { line: `iPad'de ${bn}. Demek dizi izlemek dışında da açılıyormuş o ekran.`, bShare: b === 'safari' ? 0.85 : 0.15 };
    case 'iPadOS?':
      return { line: "Kendini Mac diye tanıtıyorsun ama ekranın dokunmatik. Masaüstü kılığına girmiş bir iPad bu, yemezler.", bShare: 1 };
  }
}

export function getIsletimSistemi(): SignalResult {
  let os = fromUAData();
  let source = 'Client Hints';
  let how = 'Chromium tarayıcılar platformunu `navigator.userAgentData.platform` ile açık açık söylüyor; tarayıcı adını da User-Agent\'tan çektim.';
  if (!os) {
    os = fromUA(ua());
    source = 'User-Agent';
    how = 'Tarayıcın her istekte boynunda kimlik kartı gibi User-Agent metni (`navigator.userAgent`) taşıyor. Sistemini de tarayıcını da o karttan okudum.';
  }
  if (!os) {
    return unsupported(ID, LABEL, 'İşletim sistemini çıkaramadım. Ya çok iyi saklanıyorsun ya da ben yetersizim.', how);
  }
  // iPad tespiti dokunma noktası sayısına dayanıyor → tahmin.
  if (os === 'iPadOS?') {
    how += ' Mac gibi davranıp dokunmatik ekranı olan tek yaygın cihaz iPad; oradan yakaladım.';
  }
  const b = browser();
  const { line, bShare } = combo(os, b);
  const label = os === 'iPadOS?' ? 'iPadOS (tahmin)' : os;
  return ok(ID, LABEL, `${label} · ${BROWSER_NAME[b]} · ${source}`, line, how, os === 'iPadOS?' ? 'tahmin' : 'yuksek', OS_SHARE[os] * bShare);
}
