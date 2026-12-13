import type { SignalResult } from '../types';
import { isIOSLike, ok, unsupported } from './util';

const ID = 'dil';
const LABEL = 'Dil ve klavye';
const HOW = 'Tarayıcın bildiği dilleri `navigator.languages` ile sıraya diziyor. Chrome ve Edge bir de \`navigator.keyboard.getLayoutMap()\` ile tuş düzenini izin sormadan veriyor; saat dilimini de \`Intl\` ile ekledim.';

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
    line = 'Dilin Türkçe ama klavyen İngilizce. İtiraf et, mesajlarda "ş" yerine "s" basıp geçiyorsun.';
    share *= 0.2;
  } else if (kb === 'trF') {
    line = 'F klavye mi?! Ya on parmak şov yapıyorsun ya da kimse bilgisayarına dokunamasın diye tuzak kurdun. Neslin tükenmek üzere, kıymetini bil.';
    share *= 0.05;
  } else if (first === 'tr' && kb === 'trQ' && hasEn) {
    line = 'Türkçe Q klavye, yedekte de İngilizce duruyor. Google\'a İngilizce sorup WhatsApp\'ta Türkçe dertleşiyorsun, tuttu mu?';
    conf = 'yuksek';
    share *= 0.8;
  } else if (first === 'tr' && kb === 'trQ') {
    line = 'Klavyen de tarayıcın da baştan sona Türkçe. İngilizce site açınca sağ tık "Türkçeye çevir" refleksin var, bahse girerim.';
    conf = 'yuksek';
  } else if (hasTr && (kb === 'qwertz' || kb === 'azerty')) {
    line = `Türkçe konuşuyorsun ama klavyen ${KB_NAME[kb]}. Ya gurbettesin ya da laptopu bavulda getirdin; her "ğ" lazım olduğunda iç çekiyorsun.`;
    share *= 0.1;
  } else if (first === 'en' && kb === 'trQ') {
    line = 'Tarayıcın İngilizce ama klavyen Türkçe Q. "Menüler İngilizce olsun" demişsin ama "ğ" seni ele verdi.';
    share *= 0.3;
  } else if (first === 'tr' && hasEn) {
    line = 'Tarayıcın Türkçe, kenarda da İngilizce bekliyor. Diziye altyazısız başlayıp beşinci dakikada Türkçe altyazıyı açıyorsun, yanılıyorsam söyle.';
  } else if (first === 'tr' && uniq === 1 && isIOSLike()) {
    // iOS Safari çoğu zaman yalnızca ilk dili verir → "sadece Türkçe biliyorsun" demiyoruz.
    line = 'Telefonun tamamen Türkçe konuşuyor. Siri\'ye de Türkçe söyleniyorsun, bahse girerim; iOS ikinci dili sakladı ama olsun.';
  } else if (first === 'tr' && uniq === 1) {
    line = 'Tarayıcında sadece Türkçe var. Çeviri eklentisi senin en sadık dostun, iddiasına varım.';
  } else if (first === 'tr') {
    line = `Türkçe başrolde, yedekte ${langName(bases.find((b) => b !== 'tr')!)} var. Onu okul kitabından değil, hayattan öğrendin, değil mi?`;
  } else if (first === 'en' && hasTr) {
    line = "Menüler İngilizce ama listede Türkçe de saklı. \"İngilizce kullanınca daha havalı duruyor\" tayfasındansın, itiraf et.";
  } else if (first === 'en' && inTr) {
    line = "Tarayıcın sadece İngilizce ama saatin Türkiye'yi gösteriyor. Ya buraya yeni geldin ya da \"cihazım İngilizce olsun\" diyenlerdensin. Ben ikincisine oynarım, tuttu mu?";
    share *= 0.5;
  } else if (first === 'en') {
    line = 'Tarayıcın İngilizce, saatin de Türkiye dışı. Bu Türkçe sayfaya hangi rüzgâr attı seni, çeviri eklentine selam!';
  } else if (hasTr) {
    line = `İlk dilin ${langName(first)}, Türkçe de hemen arkasında. İki dünya arasında mekik dokuyorsun, yanılıyorsam söyle.`;
  } else {
    line = `Tarayıcın ${langName(first)} diye bağırıyor. Bu Türkçe sayfanın en nadir misafiri sensin, hoş geldin.`;
  }

  const langs = list.slice(0, 4).join(', ') + (list.length > 4 ? ', …' : '');
  const raw = kb ? `${langs} · klavye: ${KB_NAME[kb]}` : langs;
  return ok(ID, LABEL, raw, line, HOW, conf, share);
}
