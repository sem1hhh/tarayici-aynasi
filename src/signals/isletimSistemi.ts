import type { SignalResult } from '../types';
import { ok, ua, unsupported } from './util';

const ID = 'isletim-sistemi';
const LABEL = 'İşletim sistemi';

// Tarayıcı farkları:
// - `navigator.userAgentData` sadece Chromium'da (Chrome, Edge, Opera, Samsung) var. Safari ve Firefox'ta yok → User-Agent metnine düşüyoruz.
// - iPadOS 13+ Safari "masaüstü site" modunda kendini "Macintosh" olarak tanıtır. `maxTouchPoints > 1` ile ayırıyoruz
//   (Mac'lerde dokunmatik ekran yok), ama yine de temkinli dil kullanıyoruz.
// - iOS'taki Chrome/Firefox da WebKit'tir; UA'da "iPhone" geçer, userAgentData yoktur.

type OS = 'macOS' | 'Windows' | 'Linux' | 'Android' | 'iOS' | 'iPadOS' | 'iPadOS?' | 'ChromeOS' | '';

interface UAData { platform?: string; mobile?: boolean }

const LINES: Record<Exclude<OS, ''>, { line: string; share: number }> = {
  macOS: { line: "Büyük ihtimalle bir Mac'tesin. Kapağın neresinde çıkartma var?", share: 0.15 },
  Windows: { line: 'Büyük ihtimalle Windows kullanıyorsun. Güncelleme yine "birazdan" diyordur.', share: 0.3 },
  Linux: { line: "Büyük ihtimalle Linux'tasın. Bunu birazdan bize kendin de söyleyecektin zaten.", share: 0.03 },
  Android: { line: "Büyük ihtimalle Android'desin. Markasını söylemesen de olur, biz sormayalım.", share: 0.4 },
  iOS: { line: "Büyük ihtimalle bir iPhone'dasın. Bu haftaki ekran süresi raporuna bakmasan iyi olur.", share: 0.17 },
  iPadOS: { line: "Büyük ihtimalle bir iPad'desin. Demek dizi izlemek dışında da kullanılıyormuş.", share: 0.03 },
  'iPadOS?': { line: "Kendini Mac olarak tanıtıyorsun ama ekranın dokunmatik. Sanırım masaüstü kılığına girmiş bir iPad'desin.", share: 0.03 },
  ChromeOS: { line: "Büyük ihtimalle bir Chromebook'tasın. Okuldan mı verdiler?", share: 0.01 },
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

export function getIsletimSistemi(): SignalResult {
  let os = fromUAData();
  let source = 'Client Hints';
  let how = 'Chromium tabanlı tarayıcılar platformu `navigator.userAgentData.platform` ile açıkça söylüyor. Ben sadece sordum.';
  if (!os) {
    os = fromUA(ua());
    source = 'User-Agent';
    how = 'Tarayıcın her istekte kendini tanıtan bir User-Agent metni taşıyor (`navigator.userAgent`). İşletim sistemini o metinden tahmin ettim.';
  }
  if (!os) {
    return unsupported(ID, LABEL, 'İşletim sistemini çıkaramadım. Ya çok iyi saklanıyorsun ya da ben yetersizim.', how);
  }
  // iPad tespiti dokunma noktası sayısına dayanıyor → tahmin.
  if (os === 'iPadOS?') {
    how += ' Mac gibi görünüp dokunmatik ekranı olan tek yaygın cihaz iPad olduğu için öyle tahmin ettim.';
  }
  const { line, share } = LINES[os];
  const label = os === 'iPadOS?' ? 'iPadOS (tahmin)' : os;
  return ok(ID, LABEL, `${label} · ${source}`, line, how, os === 'iPadOS?' ? 'tahmin' : 'yuksek', share);
}
