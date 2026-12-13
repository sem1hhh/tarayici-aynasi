import type { SignalResult } from '../types';
import { ok, unsupported } from './util';

const ID = 'dil';
const LABEL = 'Dil';
const HOW = 'Tarayıcın her sayfaya hangi dilleri tercih ettiğini `navigator.languages` ile söylüyor. Bu liste, ayarlardaki dil sıralamandan geliyor.';

// Tarayıcı farkları:
// - iOS Safari çoğu zaman tek dil döndürür (sadece sistem dili), masaüstü Chrome tüm listeyi verir.
// - Firefox'ta privacy.resistFingerprinting açıksa liste "en-US"e sabitlenir.
// - Eski tarayıcılarda `languages` yok; `navigator.language`a düşüyoruz.

// Temsili oranlar (birincil dile göre); kesinlik iddiası yok.
const BASE_SHARE: Record<string, number> = {
  tr: 0.012, en: 0.35, de: 0.05, fr: 0.04, es: 0.07, ru: 0.04, ar: 0.03, zh: 0.12, ja: 0.03, pt: 0.04,
};

function langName(code: string): string {
  try {
    const dn = new Intl.DisplayNames(['tr'], { type: 'language' });
    return dn.of(code) || code;
  } catch {
    return code; // Intl.DisplayNames: Safari 14.1+, eski tarayıcılarda yok.
  }
}

export function getDil(): SignalResult {
  const list = (navigator.languages && navigator.languages.length ? [...navigator.languages] : [navigator.language]).filter(Boolean);
  if (!list.length) {
    return unsupported(ID, LABEL, 'Tarayıcın hangi dili konuştuğunu söylemedi. Sessizlik de bir cevaptır.', HOW);
  }
  const bases = list.map((l) => l.split('-')[0].toLowerCase());
  const first = bases[0];
  const hasTr = bases.includes('tr');
  const hasEn = bases.includes('en');
  const uniq = new Set(bases).size;

  let line: string;
  let conf: 'kesin' | 'yuksek' = 'kesin';
  if (first === 'tr' && hasEn) {
    line = 'Tarayıcın Türkçe konuşuyor ama yedekte İngilizce de var. Altyazısız dizi mi izliyorsun?';
  } else if (first === 'tr' && uniq === 1) {
    line = 'Tarayıcın sadece Türkçe biliyor. Net, sade, tartışmasız.';
  } else if (first === 'tr') {
    line = `Tarayıcın Türkçe konuşuyor, yedekte ${langName(bases.find((b) => b !== 'tr')!)} var. İlginç bir ikili.`;
  } else if (first === 'en' && hasTr) {
    line = 'Tarayıcın İngilizce ayarlı ama listede Türkçe de var. Menüler İngilizce daha havalı duruyor, değil mi?';
  } else if (first === 'en') {
    line = 'Tarayıcın İngilizce konuşuyor. Bu Türkçe sayfayı okuyabiliyorsan saygılar.';
  } else if (hasTr) {
    line = `Tarayıcının ilk dili ${langName(first)}, ama Türkçe de listede. Büyük ihtimalle iki dünya arasında yaşıyorsun.`;
    conf = 'yuksek';
  } else {
    line = `Tarayıcın ${langName(first)} öncelikli. Bu sayfada pek sık rastlanmıyor; kalabalıktan hemen ayrıldın.`;
  }
  if (uniq >= 3) line += ` Listede ${uniq} farklı dil var; tarayıcın epey kültürlü.`;

  let share = BASE_SHARE[first] ?? 0.02;
  if (uniq > 1) share *= 0.6; // ek diller kombinasyonu daraltır (temsili)

  return ok(ID, LABEL, list.slice(0, 4).join(', ') + (list.length > 4 ? ', …' : ''), line, HOW, conf, share);
}
