import type { SignalResult } from '../types';
import { nowParts, ok, unsupported } from './util';

const ID = 'saat-dilimi';
const LABEL = 'Saat ve gün';
const HOW = 'Saat dilimini `Intl.DateTimeFormat().resolvedOptions().timeZone`, saati ve haftanın gününü cihazının saatinden (`new Date()`), dilini `navigator.language`dan okudum. Konumuna bakmadım; işletim sisteminin ayarı yetti.';

// Tarayıcı farkları:
// - Firefox'ta resistFingerprinting açıksa saat dilimi "UTC" olarak raporlanır (saat de UTC'ye kayar).
// - Saat dilimi konum DEĞİLDİR: Europe/Istanbul tüm Türkiye'yi kapsar, şehir iddia etmiyoruz.
//   Yurt dışı saat dilimlerinde adı geçen şehir sadece dilimin adıdır; "oradasın" demiyoruz, "büyük ihtimalle" diyoruz.

const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

/** Gün + saat → iğneleyici çıkarım. dow: 0 = pazar. */
function dayJoke(h: number, dow: number): string {
  const g = GUN[dow];
  const weekend = dow === 0 || dow === 6;
  if (h < 5) {
    // 01:00 pazar = cumartesi gecesi: gece yarısından sonrası bir önceki günün gecesi sayılır.
    const prev = (dow + 6) % 7;
    if (prev === 5 || prev === 6) return `${GUN[prev]} gecesi saat yarımı geçmiş, sen hâlâ buradasın. Parti başka yerdeydi ama ekran daha cazip geldi, değil mi?`;
    return 'Gece yarısı çoktan devrilmiş, hâlâ uyanıksın. Sabah alarm çalınca sakın bana söylenme.';
  }
  if (dow === 1 && h < 12) return 'Pazartesi sabahı işe güce başlamak yerine burada oyalanıyorsun. Haftaya muazzam bir erteleme ile girdin.';
  if (dow === 5 && h >= 17) return 'Cuma akşamı ekran başındasın. Dışarı planları son dakika mı yattı?';
  if (weekend) {
    if (h < 11) return `${g} sabahı bu saatte ayaktasın. Ya çok disiplinlisin ya da kahvaltı henüz hazır değil.`;
    if (h < 16) return `${g} öğlen vakti ekran başındasın. Ya bir hackathondasın ya da fena sıkılıyorsun.`;
    if (dow === 0) return 'Pazar akşamı. Yarının pazartesi olduğunu unutmaya çalışıyorsun, bahse girerim.';
    if (h >= 22) return 'Cumartesi gecesi ve bu sayfayı okuyorsun. Evde sakin bir gece, kulağa fena gelmiyor.';
    return 'Cumartesi akşamı ekran karşısındasın. Dışarısı mı çok kalabalık, yoksa koltuk mu fazla rahat?';
  }
  if (h < 9) return `${g} sabahı, mesai başlamadan açmışsın. Kahveden önce bu sayfaya mı baktın gerçekten?`;
  if (h >= 12 && h < 13) return 'Hafta içi öğle arası. Bir elde çatal, öbür elde sekme geziyorsun, yanılıyorsam söyle.';
  if (h < 18) return `${g}, tam mesai ya da ders saati. Patron ya da hoca yaklaşırsa Alt+Tab hazır olsun, bizden sır çıkmaz.`;
  if (h < 22) return 'Mesai bitti ama sen ekranı bırakamadın. İş ekranından çıkıp eğlence ekranına geçtin, değil mi?';
  return 'Uyku vakti gelmiş ama "son bir sayfa" diyorsun. Yarın gece de aynı yalanı söyleyeceksin.';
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
    return unsupported(ID, LABEL, `Saat dilimini söylemedin ama ${g.toLowerCase()} günü olduğunu biliyorum. ${joke}`, HOW, `${g} ${t}`);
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
    return ok(ID, LABEL, raw, 'Saat dilimin dümdüz UTC. Güzel, tarayıcın saatini gizliyor (ya da sunucudan bakıyorsun). Bütün uyku ve mesai esprilerimi çöp ettin, tebrikler.', HOW, 'tahmin', 0.01);
  }
  const city = cityOf(tz);
  if (trLang) {
    return ok(ID, LABEL, raw, `Dilin Türkçe ama saatin ${city} diyor. Ya gurbettesin ya da saati tatilden döndüğünden beri düzeltmedin. ${joke}`, HOW, 'tahmin', 0.002);
  }
  return ok(ID, LABEL, raw, `Saat dilimin ${city}. Oradan bu Türkçe sayfaya nasıl geldin, gerçekten merak ettim. ${joke}`, HOW, 'tahmin', 0.01);
}
