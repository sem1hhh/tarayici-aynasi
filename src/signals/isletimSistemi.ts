import { text } from '../copy/isletimSistemiText';
import type { SignalResult } from '../types';
import { browser, ok, ua, unsupported, type Browser } from './util';

const ID = 'isletim-sistemi';
const LABEL = text.label;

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
  safari: 'Safari', firefox: 'Firefox', edge: 'Edge', samsung: 'Samsung Internet', opera: 'Opera', chrome: 'Chrome', bilinmiyor: text.bilinmeyenBirTarayici,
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
      if (b === 'safari') return { line: text.macTeSafari, bShare: 0.5 };
      if (b === 'chrome') return { line: text.macInIcinde, bShare: 0.4 };
      if (b === 'firefox') return { line: text.macTeFirefox, bShare: 0.06 };
      return { line: text.macTeKalabaligin(bn), bShare: 0.05 };
    case 'Windows':
      if (b === 'edge') return { line: text.windowsTaEdge, bShare: 0.15 };
      if (b === 'chrome') return { line: text.windowsTaChrome, bShare: 0.7 };
      if (b === 'firefox') return { line: text.windowsTaFirefox, bShare: 0.07 };
      return { line: text.windowsTaSiradan(bn), bShare: 0.08 };
    case 'iOS':
      if (b === 'safari') return { line: text.iphoneDaSafari, bShare: 0.85 };
      return { line: text.iphoneDaKullaniyorsun(bn), bShare: 0.15 };
    case 'Android':
      if (b === 'samsung') return { line: text.samsungInternetKullaniyorsun, bShare: 0.2 };
      if (b === 'chrome') return { line: text.androidDeChrome, bShare: 0.65 };
      return { line: text.androidDeTelefonunu(bn), bShare: 0.15 };
    case 'Linux':
      return { line: text.linuxTaBunu(bn), bShare: b === 'firefox' ? 0.4 : 0.5 };
    case 'ChromeOS':
      return { line: text.chromebookTasinBuyuk, bShare: 1 };
    case 'iPadOS':
      return { line: text.ipadDeDemek(bn), bShare: b === 'safari' ? 0.85 : 0.15 };
    case 'iPadOS?':
      return { line: text.kendiniMacOlarak, bShare: 1 };
  }
}

export function getIsletimSistemi(): SignalResult {
  let os = fromUAData();
  let source: string = text.clientHints;
  let how: string = text.chromiumTabanliTarayicilar;
  if (!os) {
    os = fromUA(ua());
    source = text.userAgent;
    how = text.tarayicinHerIstekte;
  }
  if (!os) {
    return unsupported(ID, LABEL, text.isletimSisteminiCikaramadim, how);
  }
  // iPad tespiti dokunma noktası sayısına dayanıyor → tahmin.
  if (os === 'iPadOS?') {
    how += text.macGibiGorunup;
  }
  const b = browser();
  const { line, bShare } = combo(os, b);
  const label = os === 'iPadOS?' ? 'iPadOS (tahmin)' : os;
  return ok(ID, LABEL, `${label} · ${BROWSER_NAME[b]} · ${source}`, line, how, os === 'iPadOS?' ? 'tahmin' : 'yuksek', OS_SHARE[os] * bShare);
}
