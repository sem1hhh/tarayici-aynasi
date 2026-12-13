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

/**
 * Sinyal kapatılınca gösterilen, her sinyale özel cümle. `ok`/`unsupported`/`guard` id'ye göre buradan doldurur;
 * böylece hiçbir dalda boş kalmaz. Listede olmayan id'ler (başka modüller) son parametreyle kendi cümlesini verebilir.
 */
export const OFF_LINES: Record<string, string> = {
  dil: 'Hangi dilde rüya gördüğünü artık bilmiyorum.',
  'saat-dilimi': 'Uyanık mısın, mesai mi yapıyorsun? Artık fikrim yok.',
  'isletim-sistemi': 'Mac mi, Windows mu? Artık tartışma bile çıkaramam.',
  ekran: 'Cihazının modeli bende yok artık. Kaça aldığın aramızda kalsın.',
  pencere: 'Pencerenin boyunu göremiyorum. Perdeyi güzel çektin.',
  'karanlik-mod': 'Gece kuşu musun, gündüz insanı mı? Ekran rengin artık sır.',
  dokunmatik: 'Parmak mı fare mi, artık sadece tahmin yürütüp dururum.',
  islemci: 'Makinenin kas gücünü sildim. Hesap makinesi de olabilir, süper bilgisayar da.',
  gpu: 'Ekran kartın karardı. Oyuncu musun, Excel üstadı mı, kimse bilemeyecek.',
  pil: 'Pilin ne durumda, göremiyorum. Birazdan kapanırsa bana kızma.',
  'guvenli-alan': 'Ekran kenarını dosyadan uçurdum. Tepende ada varsa aranızda kalsın.',
  'uygulama-ici': 'Linki hangi uygulamadan açtığını unuttum gitti.',
  'sistem-yazi': 'Yazı boyutun artık senin küçük sırrın.',
  'mobil-surum': 'Telefon sürümünü dosyadan kazıdım.',
  tutus: 'Sağ el mi, sol el mi? İkisi de artık kapsam dışı.',
  okuma: 'Kaydırma hızını sildim. İstersen bu satırı ağır çekimde oku.',
};

const OFF_FALLBACK = 'Bu bilgiyi elimden aldın; kalabalığın arasına bir adım daha geri döndün.';

export function offLineFor(id: string, override?: string): string {
  return override || OFF_LINES[id] || OFF_FALLBACK;
}

/** Desteklenmeyen / okunamayan sinyal: bilinmeyen bilgi kalabalığı daraltmaz (share: 1). */
export function unsupported(id: string, label: string, line: string, how: string, raw = 'yok', offLine?: string): SignalResult {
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
    return unsupported(id, label, 'Bunu okumaya çalışırken tarayıcın elimden aldı. Şimdilik sen kazandın.', 'Okuma sırasında tarayıcı hata verdi; bu yüzden bu sinyal hakkında bir şey söylemiyorum.', 'yok', offLine);
  }
}
