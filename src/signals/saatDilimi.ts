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
    if (prev === 5 || prev === 6) return `${GUN[prev]} gecesi, saat çoktan yarımı geçmiş ve sen bu sayfadasın. Parti başka yerdeydi, sanırım.`;
    return 'Gece yarısını çoktan geçmiş, hâlâ ekrandasın. Sabah alarm çaldığında bu sayfayı suçlama.';
  }
  if (dow === 1 && h < 12) return 'Pazartesi sabahı ve işe ya da derse başlamak yerine burada oyalanıyorsun. Haftaya güçlü bir başlangıç.';
  if (dow === 5 && h >= 17) return 'Cuma akşamı ekran başındasın. Planlar iptal oldu, değil mi?';
  if (weekend) {
    if (h < 11) return `${g} sabahı erkenden ayaktasın. Ya çok disiplinlisin ya da kahvaltı henüz hazır değil.`;
    if (h < 16) return `${g} öğlen ekran başındasın. Ya bir yarışmadasın ya da çok sıkılıyorsun.`;
    if (dow === 0) return 'Pazar akşamı. Yarının pazartesi olduğunu unutmak için buradasın, büyük ihtimalle.';
    if (h >= 22) return 'Cumartesi gecesi evdesin ve bu sayfayı okuyorsun. Sakin bir hafta sonu, büyük ihtimalle.';
    return 'Cumartesi akşamı ekran başındasın. Dışarısı mı kalabalık, yoksa sen mi evcimensin?';
  }
  if (h < 9) return `${g} sabahı, mesai başlamadan ekrandasın. Kahve mi önce, bu sayfa mı?`;
  if (h >= 12 && h < 13) return 'Hafta içi öğle arası. Yemeği masada yiyip sekmeleri geziyorsun, büyük ihtimalle.';
  if (h < 18) return `${g}, mesai ya da ders saati. Bu sekmeyi kimse görmesin; biz de kimseye söylemeyiz.`;
  if (h < 22) return 'Mesai bitti ama sen hâlâ ekrandasın. Ekran değişti, sen değişmedin.';
  return 'Yatma saati yaklaşıyor ve sen "bir sayfa daha" diyorsun. Yarın da aynısını diyeceksin.';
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
    return ok(ID, LABEL, raw, 'Saat dilimin UTC. Büyük ihtimalle tarayıcın saatini bilerek gizliyor ya da bir sunucudan bakıyorsun. Gün ve saat hakkındaki esprilerimi de boşa çıkardın.', HOW, 'tahmin', 0.01);
  }
  const city = cityOf(tz);
  if (trLang) {
    return ok(ID, LABEL, raw, `Türkçe konuşuyorsun ama saat dilimin ${city}. Büyük ihtimalle gurbettesin; ya da bilgisayarın hâlâ son tatilin saatinde. ${joke}`, HOW, 'tahmin', 0.002);
  }
  return ok(ID, LABEL, raw, `Saat dilimin ${city}. Bu Türkçe sayfaya oradan nasıl düştün, merak ettim. ${joke}`, HOW, 'tahmin', 0.01);
}
