// Sinyal modülünün ortak yardımcıları. Ağ isteği yok, DOM'a hiçbir şey eklenmez.
import type { Confidence, SignalResult } from '../types';

export type Browser = 'safari' | 'firefox' | 'edge' | 'samsung' | 'opera' | 'chrome' | 'bilinmiyor';

export function ua(): string {
  try {
    return typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  } catch {
    return '';
  }
}

/** iPhone / iPad / iPod. iPadOS 13+ kendini "Macintosh" olarak tanıtır; maxTouchPoints > 1 ile ayırırız. */
export function isIOSLike(): boolean {
  const u = ua();
  if (/iPhone|iPad|iPod/.test(u)) return true;
  try {
    return /Macintosh/.test(u) && navigator.maxTouchPoints > 1;
  } catch {
    return false;
  }
}

/** Kaba tarayıcı tespiti (UA). Sıra önemli: Edge/Opera/Samsung UA'larında "Chrome" da geçer, Chrome'da "Safari" de geçer. */
export function browser(): Browser {
  const u = ua();
  if (/Firefox\/|FxiOS\//.test(u)) return 'firefox';
  if (/Edg(e|A|iOS)?\//.test(u)) return 'edge';
  if (/SamsungBrowser\//.test(u)) return 'samsung';
  if (/OPR\/|Opera/.test(u)) return 'opera';
  if (/Chrome\/|CriOS\/|Chromium\//.test(u)) return 'chrome';
  if (/Safari\//.test(u) && /Version\//.test(u)) return 'safari';
  return 'bilinmiyor';
}

/** matchMedia güvenli sarmalayıcı: API yoksa null döner. */
export function mq(query: string): boolean | null {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
    return window.matchMedia(query).matches;
  } catch {
    return null;
  }
}

export function clampShare(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(1, Math.max(0.001, n));
}

export function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Desteklenmeyen / okunamayan sinyal: bilinmeyen bilgi kalabalığı daraltmaz (share: 1). */
export function unsupported(id: string, label: string, line: string, how: string, raw = 'yok'): SignalResult {
  return { id, label, supported: false, raw, line, how, confidence: 'tahmin', share: 1 };
}

export function ok(
  id: string,
  label: string,
  raw: string,
  line: string,
  how: string,
  confidence: Confidence,
  share: number,
): SignalResult {
  return { id, label, supported: true, raw, line, how, confidence, share: clampShare(share) };
}

/** Bir sinyali try/catch içinde çalıştırır; hata olursa esprili bir unsupported döner. */
export function guard(id: string, label: string, fn: () => SignalResult): SignalResult {
  try {
    return fn();
  } catch {
    return unsupported(id, label, 'Bunu okumaya çalışırken tarayıcın elimden aldı. Şimdilik sen kazandın.', 'Okuma sırasında tarayıcı hata verdi; bu yüzden bu sinyal hakkında bir şey söylemiyorum.');
  }
}
