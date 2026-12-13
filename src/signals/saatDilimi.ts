import type { SignalResult } from '../types';
import { hhmm, ok, unsupported } from './util';

const ID = 'saat-dilimi';
const LABEL = 'Saat dilimi';
const HOW = 'Saat dilimini `Intl.DateTimeFormat().resolvedOptions().timeZone`, saati de cihazının saatinden (`new Date()`) okudum. Konumuna bakmadım; işletim sisteminin ayarı yetti.';

// Tarayıcı farkları:
// - Firefox'ta resistFingerprinting açıksa saat dilimi "UTC" olarak raporlanır.
// - Saat dilimi konum DEĞİLDİR: Europe/Istanbul tüm Türkiye'yi kapsar, şehir iddia etmiyoruz.

function hourJoke(h: number, t: string): string {
  if (h < 5) return `Saat ${t}. Bu saatte burada ne arıyorsun? Yarın sabah erken bir işin yok herhalde.`;
  if (h < 9) return `Saat ${t}. Erkencisin; ya çok disiplinlisin ya da hiç uyumadın.`;
  if (h < 12) return `Saat ${t}. Mesai ya da ders saati. Merak etme, kimseye söylemeyiz.`;
  if (h < 14) return `Saat ${t}. Öğle arası mı, yoksa öğle arası bahanesi mi?`;
  if (h < 18) return `Saat ${t}. Öğleden sonra rehaveti; bir çay iyi gider.`;
  if (h < 22) return `Saat ${t}. Akşam akşam kendini tarayıcına ifşa ettiriyorsun.`;
  return `Saat ${t}. Yatmadan önce "bir sayfa daha" dedin, değil mi?`;
}

export function getSaatDilimi(): SignalResult {
  let tz = '';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    tz = '';
  }
  const now = new Date();
  const t = hhmm(now);
  if (!tz) {
    return unsupported(ID, LABEL, `Saat dilimini söylemedin ama saatin ${t}. Yarım bilgi de bilgidir.`, HOW, t);
  }

  const raw = `${tz} · ${t}`;
  const joke = hourJoke(now.getHours(), t);

  if (tz === 'Europe/Istanbul' || tz === 'Asia/Istanbul') {
    return ok(ID, LABEL, raw, `Türkiye saatindesin. ${joke}`, HOW, 'kesin', 0.012);
  }
  if (/^(UTC|Etc\/|GMT)/.test(tz)) {
    return ok(ID, LABEL, raw, `Saat dilimin ${tz}. Büyük ihtimalle tarayıcın saat dilimini bilerek gizliyor ya da bir sunucudasın.`, HOW, 'tahmin', 0.01);
  }
  const city = (tz.split('/').pop() || tz).replace(/_/g, ' ');
  return ok(ID, LABEL, raw, `Saat dilimin ${city}. ${joke}`, HOW, 'kesin', 0.03);
}
