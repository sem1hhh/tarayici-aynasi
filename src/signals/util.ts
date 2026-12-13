// Sinyal modülünün ortak yardımcıları. Ağ isteği yok, DOM'a hiçbir şey eklenmez.
import { text } from '../copy/utilText';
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

/**
 * Sinyal kapatılınca gösterilen, her sinyale özel cümle. `ok`/`unsupported`/`guard` id'ye göre buradan doldurur;
 * böylece hiçbir dalda boş kalmaz. Listede olmayan id'ler (başka modüller) son parametreyle kendi cümlesini verebilir.
 */
export const OFF_LINES: Record<string, string> = {
  dil: text.artikHangiDilde,
  'saat-dilimi': text.uyuyorMusunCalisiyor,
  'isletim-sistemi': text.macMiWindows,
  ekran: text.hangiCihaziAldigini,
  pencere: text.pencereniNeKadar,
  'karanlik-mod': text.geceKusuMusun,
  dokunmatik: text.parmaklaMiFareyle,
  islemci: text.makinenNeKadar,
  gpu: text.ekranKartiniArtik,
  pil: text.pilinBitiyorMu,
  'guvenli-alan': text.ekraninKenariniDosyadan,
  'uygulama-ici': text.linkiHangiUygulamadan,
  'sistem-yazi': text.sistemYazisininPuntosu,
  'mobil-surum': text.telefonununSurumNumarasi,
  tutus: text.sagElSol,
  okuma: text.kaydirmaTemponuDosyadan,
};

const OFF_FALLBACK = text.buBilgiyiElimden;

export function offLineFor(id: string, override?: string): string {
  return override || OFF_LINES[id] || OFF_FALLBACK;
}

/** Desteklenmeyen / okunamayan sinyal: bilinmeyen bilgi kalabalığı daraltmaz (share: 1). */
export function unsupported(id: string, label: string, line: string, how: string, raw: string = text.yok, offLine?: string): SignalResult {
  return { id, label, supported: false, raw, line, how, confidence: 'tahmin', share: 1, offLine: offLineFor(id, offLine) };
}

export function ok(
  id: string,
  label: string,
  raw: string,
  line: string,
  how: string,
  confidence: Confidence,
  share: number,
  offLine?: string,
): SignalResult {
  return { id, label, supported: true, raw, line, how, confidence, share: clampShare(share), offLine: offLineFor(id, offLine) };
}

/** Yerel saat + haftanın günü (0 = pazar). Birden fazla sinyal saati birleştirdiği için tek yerde. */
export function nowParts(): { h: number; dow: number; t: string } {
  const d = new Date();
  return { h: d.getHours(), dow: d.getDay(), t: hhmm(d) };
}

export function isNight(h: number): boolean {
  return h >= 22 || h < 6;
}

/** Bir sinyali try/catch içinde çalıştırır; hata olursa esprili bir unsupported döner. */
export function guard(id: string, label: string, fn: () => SignalResult, offLine?: string): SignalResult {
  try {
    return fn();
  } catch {
    return unsupported(id, label, text.bunuOkumayaCalisirken, text.okumaSirasindaTarayici, text.yok, offLine);
  }
}
