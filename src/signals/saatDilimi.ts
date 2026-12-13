import { text } from '../copy/saatDilimiText';
import type { SignalResult } from '../types';
import { nowParts, ok, unsupported } from './util';

const ID = 'saat-dilimi';
const LABEL = text.label;
const HOW = text.how;

// Tarayıcı farkları:
// - Firefox'ta resistFingerprinting açıksa saat dilimi "UTC" olarak raporlanır (saat de UTC'ye kayar).
// - Saat dilimi konum DEĞİLDİR: Europe/Istanbul tüm Türkiye'yi kapsar, şehir iddia etmiyoruz.
//   Yurt dışı saat dilimlerinde adı geçen şehir sadece dilimin adıdır; "oradasın" demiyoruz, "büyük ihtimalle" diyoruz.

const GUN = [text.pazar, text.pazartesi, text.sali, text.carsamba, text.persembe, text.cuma, text.cumartesi];

/** Gün + saat → iğneleyici çıkarım. dow: 0 = pazar. */
function dayJoke(h: number, dow: number): string {
  const g = GUN[dow];
  const weekend = dow === 0 || dow === 6;
  if (h < 5) {
    // 01:00 pazar = cumartesi gecesi: gece yarısından sonrası bir önceki günün gecesi sayılır.
    const prev = (dow + 6) % 7;
    if (prev === 5 || prev === 6) return text.gecesiSaatCoktan(GUN[prev]);
    return text.geceYarisiniCoktan;
  }
  if (dow === 1 && h < 12) return text.pazartesiSabahiVe;
  if (dow === 5 && h >= 17) return text.cumaAksamiEkran;
  if (weekend) {
    if (h < 11) return text.sabahiErkendenAyaktasin(g);
    if (h < 16) return text.oglenEkranBasindasin(g);
    if (dow === 0) return text.pazarAksamiYarinin;
    if (h >= 22) return text.cumartesiGecesiEvdesin;
    return text.cumartesiAksamiEkran;
  }
  if (h < 9) return text.sabahiMesaiBaslamadan(g);
  if (h >= 12 && h < 13) return text.haftaIciOgle;
  if (h < 18) return text.mesaiYaDa(g);
  if (h < 22) return text.mesaiBittiAma;
  return text.yatmaSaatiYaklasiyor;
}

function cityOf(tz: string): string {
  return (tz.split('/').pop() || tz).replace(/_/g, ' ');
}

export function getSaatDilimi(): SignalResult {
  let tz = '';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    tz = '';
  }
  const { h, dow, t } = nowParts();
  const g = GUN[dow];
  const joke = dayJoke(h, dow);
  if (!tz) {
    return unsupported(ID, LABEL, text.saatDiliminiSoylemedin(g.toLowerCase(), joke), HOW, `${g} ${t}`);
  }

  const raw = `${tz} · ${g} ${t}`;
  let lang = '';
  try {
    lang = (navigator.language || '').toLowerCase();
  } catch {
    lang = '';
  }
  const trLang = lang.startsWith('tr');

  if (tz === 'Europe/Istanbul' || tz === 'Asia/Istanbul') {
    return ok(ID, LABEL, raw, joke, HOW, 'yuksek', 0.012);
  }
  if (/^(UTC|Etc\/|GMT)/.test(tz)) {
    return ok(ID, LABEL, raw, text.saatDiliminUtc, HOW, 'tahmin', 0.01);
  }
  const city = cityOf(tz);
  if (trLang) {
    return ok(ID, LABEL, raw, text.turkceKonusuyorsunAma(city, joke), HOW, 'tahmin', 0.002);
  }
  return ok(ID, LABEL, raw, text.saatDiliminBu(city, joke), HOW, 'tahmin', 0.01);
}
