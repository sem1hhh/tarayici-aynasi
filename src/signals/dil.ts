import type { SignalResult } from '../types';
import { isIOSLike, ok, unsupported } from './util';

const ID = 'dil';
const LABEL = 'Dil ve klavye';
const HOW = 'Tarayıcın tercih ettiği dilleri `navigator.languages` ile söylüyor. Chrome ve Edge ayrıca `navigator.keyboard.getLayoutMap()` ile hangi tuşun hangi harfi yazdığını izin sormadan veriyor; klavye düzenini oradan, saat dilimini de `Intl` ile okudum.';

// Tarayıcı farkları:
// - iOS Safari çoğu zaman tek dil döndürür (sadece sistem dili), masaüstü Chrome tüm listeyi verir.
// - Firefox'ta privacy.resistFingerprinting açıksa liste "en-US"e sabitlenir.
// - Türkçe Firefox ve Chrome varsayılan olarak listeye en-US/en ekleyebilir → "yedekte İngilizce" cümlesi "sanırım" ile temkinli.
// - Eski tarayıcılarda `languages` yok; `navigator.language`a düşüyoruz.
// - Klavye düzeni (`navigator.keyboard.getLayoutMap`) yalnızca masaüstü Chromium'da var (Chrome/Edge/Opera, güvenli bağlam,
//   üst çerçeve). Safari ve Firefox'ta hiç yok; Android Chrome'da da pratikte yok. Yoksa sadece dil + saat diliminden çıkarım yapıyoruz.
// - getLayoutMap yalnızca o anki AKTİF düzeni verir; iki düzen arasında geçiş yapan biri için yanılabiliriz → "büyük ihtimalle".

// Temsili oranlar (birincil dile göre); kesinlik iddiası yok.
const BASE_SHARE: Record<string, number> = {
  tr: 0.012, en: 0.35, de: 0.05, fr: 0.04, es: 0.07, ru: 0.04, ar: 0.03, zh: 0.12, ja: 0.03, pt: 0.04,
};

type Kb = 'trQ' | 'trF' | 'us' | 'qwertz' | 'azerty' | 'diger' | null;

const KB_NAME: Record<Exclude<Kb, null>, string> = {
  trQ: 'Türkçe Q', trF: 'Türkçe F', us: 'İngilizce (Q)', qwertz: 'QWERTZ', azerty: 'AZERTY', diger: 'başka',
};

function langName(code: string): string {
  try {
    const dn = new Intl.DisplayNames(['tr'], { type: 'language' });
    return dn.of(code) || code;
  } catch {
    return code; // Intl.DisplayNames: Safari 14.1+, eski tarayıcılarda yok.
  }
}

interface KeyboardLike { getLayoutMap?: () => Promise<Map<string, string>> }

/** Klavye düzeni tahmini. 500 ms içinde cevap yoksa ya da API yoksa null. Hiç throw etmez. */
async function readKeyboard(): Promise<Kb> {
  try {
    const kb = (navigator as Navigator & { keyboard?: KeyboardLike }).keyboard;
    if (!kb || typeof kb.getLayoutMap !== 'function') return null;
    const map = await Promise.race<Map<string, string> | null>([
      kb.getLayoutMap().catch(() => null),
      new Promise<null>((res) => setTimeout(() => res(null), 500)),
    ]);
    if (!map || typeof map.get !== 'function') return null;
    const q = (map.get('KeyQ') || '').toLowerCase();
    const y = (map.get('KeyY') || '').toLowerCase();
    const i = map.get('KeyI') || '';
    const semi = map.get('Semicolon') || '';
    if (!q) return null;
    if (q === 'f') return 'trF';
    if (q === 'a') return 'azerty';
    if (y === 'z') return 'qwertz';
    if (q === 'q') {
      if (i === 'ı' || semi === 'ş') return 'trQ';
      if (semi === ';') return 'us';
    }
    return 'diger';
  } catch {
    return null;
  }
}

function trTimeZone(): boolean {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    return tz === 'Europe/Istanbul' || tz === 'Asia/Istanbul';
  } catch {
    return false;
  }
}

export async function getDil(): Promise<SignalResult> {
  const list = (navigator.languages && navigator.languages.length ? [...navigator.languages] : [navigator.language]).filter(Boolean);
  if (!list.length) {
    return unsupported(ID, LABEL, 'Tarayıcın hangi dili konuştuğunu söylemedi. Sessizlik de bir cevaptır.', HOW);
  }
  const bases = list.map((l) => l.split('-')[0].toLowerCase());
  const first = bases[0];
  const hasTr = bases.includes('tr');
  const hasEn = bases.includes('en');
  const uniq = new Set(bases).size;
  const kb = await readKeyboard();
  const inTr = trTimeZone();

  let line: string;
  let conf: 'yuksek' | 'tahmin' = 'tahmin';
  let share = BASE_SHARE[first] ?? 0.02;
  if (uniq > 1) share *= 0.6; // ek diller kombinasyonu daraltır (temsili)

  if (first === 'tr' && kb === 'us') {
    line = 'Türkçe konuşuyorsun ama klavyen İngiliz. ş yerine s yazanlardansın büyük ihtimalle.';
    share *= 0.2;
  } else if (kb === 'trF') {
    line = 'F klavye! Ya on parmak yazıyorsun ya da başkası bilgisayarına dokunamasın istiyorsun. Nadir bir türsün.';
    share *= 0.05;
  } else if (first === 'tr' && kb === 'trQ' && hasEn) {
    line = 'Türkçe Q klavye, tarayıcıda yedek İngilizce. Arama kutusuna İngilizce, mesajlara Türkçe yazıyorsun, sanırım.';
    conf = 'yuksek';
    share *= 0.8;
  } else if (first === 'tr' && kb === 'trQ') {
    line = 'Klavyen de tarayıcın da yalnızca Türkçe. İngilizce sitelere "Çevir" tuşuyla giriyorsun, büyük ihtimalle.';
    conf = 'yuksek';
  } else if (hasTr && (kb === 'qwertz' || kb === 'azerty')) {
    line = `Türkçe biliyorsun ama klavyen ${KB_NAME[kb]} düzeninde. Büyük ihtimalle gurbettesin ya da laptopu yurt dışından aldın; "ğ" için her seferinde dua ediyorsun.`;
    share *= 0.1;
  } else if (first === 'en' && kb === 'trQ') {
    line = 'Tarayıcın İngilizce ama klavyen Türkçe Q. Menüleri İngilizce okuyup "ğ" ile yazıyorsun; kimliğini klavyen ele verdi.';
    share *= 0.3;
  } else if (first === 'tr' && hasEn) {
    line = 'Tarayıcın Türkçe ama yedekte İngilizce bekliyor. Dizilere altyazısız başlayıp yarıda altyazıyı açanlardansın, sanırım.';
  } else if (first === 'tr' && uniq === 1 && isIOSLike()) {
    // iOS Safari çoğu zaman yalnızca ilk dili verir → "sadece Türkçe biliyorsun" demiyoruz.
    line = 'Telefonun Türkçe konuşuyor. Siri\'ye de Türkçe kızıyorsun, büyük ihtimalle; iOS bana ikinci dilini söylemedi, ben de sormadım.';
  } else if (first === 'tr' && uniq === 1) {
    line = 'Tarayıcın sadece Türkçe biliyor. Çeviri eklentisi en yakın arkadaşın, büyük ihtimalle.';
  } else if (first === 'tr') {
    line = `Tarayıcın Türkçe, yedekte ${langName(bases.find((b) => b !== 'tr')!)} var. Büyük ihtimalle o dili okulda değil, hayatta öğrendin.`;
  } else if (first === 'en' && hasTr) {
    line = "Menüler İngilizce ama listede Türkçe de var. 'Ayarlar İngilizce olunca daha profesyonel' ekolündensin, sanırım.";
  } else if (first === 'en' && inTr) {
    line = "Tarayıcın sadece İngilizce ama saatin Türkiye'yi gösteriyor. Ya buraya yeni geldin ya da \"cihazım İngilizce olsun\" diyenlerdensin; büyük ihtimalle ikincisi.";
    share *= 0.5;
  } else if (first === 'en') {
    line = 'Tarayıcın İngilizce, saatin de Türkiye dışında. Bu Türkçe sayfaya nasıl düştün bilmiyorum; çeviri eklentine selam söyle.';
  } else if (hasTr) {
    line = `Tarayıcının ilk dili ${langName(first)}, ama Türkçe de listede. Büyük ihtimalle iki dünya arasında yaşıyorsun.`;
  } else {
    line = `Tarayıcın ${langName(first)} öncelikli. Bu Türkçe sayfanın en nadir ziyaretçilerindensin, büyük ihtimalle.`;
  }

  const langs = list.slice(0, 4).join(', ') + (list.length > 4 ? ', …' : '');
  const raw = kb ? `${langs} · klavye: ${KB_NAME[kb]}` : langs;
  return ok(ID, LABEL, raw, line, HOW, conf, share);
}
