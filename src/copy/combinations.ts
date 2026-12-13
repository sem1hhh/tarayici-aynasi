import type { SignalResult } from '../types';
import { choose, type Variants } from './choose';

type Line = (a: string, b: string, c: string) => string;
type Rule = {
  ids: [string, string] | [string, string, string];
  when?: (a: string, b: string, c: string) => boolean;
  lines: Variants<Line>;
};

const time = (value: string) => value.match(/\b\d{2}:\d{2}\b/)?.[0] ?? value;
const os = (value: string) => value.split(' · ')[0];
const app = os;
const dark = (value: string) => /: dark$/.test(value);

const rules: Rule[] = [
  {
    ids: ['isletim-sistemi', 'saat-dilimi', 'karanlik-mod'],
    when: (system, clock, theme) => system.startsWith('macOS') && /^(?:2[23]|0[0-5]):/.test(time(clock)) && dark(theme),
    lines: [
      (system, clock) => `${os(system)}, saat ${time(clock)}, karanlık mod. Büyük ihtimalle “son bir sekme” biraz uzadı.`,
      (system, clock) => `Saat ${time(clock)} ve ${os(system)} karanlık modda. Dosyaya gece vardiyası diye geçti.`,
      (system, clock) => `${time(clock)}'te ${os(system)} başında karanlık modu seçmişsin. Ekran sakin, dosya hareketli.`,
      (system, clock) => `Karanlık mod açık, sistem ${os(system)}, saat ${time(clock)}. Büyük ihtimalle sabah alarmıyla başka bir dosya açılacak.`,
    ],
  },
  {
    ids: ['isletim-sistemi', 'gpu', 'islemci'],
    when: (system, gpu) => system.startsWith('macOS') && /Apple M\d/i.test(gpu),
    lines: [
      (system, gpu, cpu) => `${os(system)}, ${cpu}, “${gpu}”. Bu dosya için epey hazırlıklı gelmişsin.`,
      (system, gpu, cpu) => `İş istasyonu tutanağı: ${os(system)}, ${cpu}, “${gpu}”. Açılan şey bir sayfa.`,
      (system, gpu, cpu) => `“${gpu}” grafiği ve ${cpu}, ${os(system)} dosyasında yan yana. Kalabalığa karışma işi zorlaştı.`,
      (system, gpu, cpu) => `${os(system)} sahneye ${cpu} ve “${gpu}” ile çıktı. Birkaç satır okumak için etkileyici kadro.`,
    ],
  },
  {
    ids: ['mobil-surum', 'uygulama-ici', 'guvenli-alan'],
    lines: [
      (version, browser, inset) => `${app(browser)} bağlantısı, ${version} ve güvenli alan (${inset}). Telefon üç imza birden bıraktı.`,
      (version, browser, inset) => `${version} üzerinde ${app(browser)} açık. Kenardan gelen ölçü de dosyada: ${inset}.`,
      (version, browser, inset) => `Dosyayı ${app(browser)} taşımış, ${version} teslim almış. Ekranda kenar payı bile belli: ${inset}.`,
      (version, browser, inset) => `${app(browser)} damgasının yanında ${version} ve ekran payı var (${inset}). Link ayrıntılı gelmiş.`,
    ],
  },
  {
    ids: ['mobil-surum', 'sistem-yazi', 'karanlik-mod'],
    when: (_version, _size, theme) => dark(theme),
    lines: [
      (version, size) => `${version}, ${size} sistem yazısı, karanlık mod. Dosyayı kendi okuma ayarlarınla açtın.`,
      (version, size) => `Karanlıkta da iz var: ${version} ve ${size} sistem yazısı.`,
      (version, size) => `Sistemde ${version}, yazıda ${size}, temada karanlık. Dosyaya üçü de okunaklı düştü.`,
      (version, size) => `${version} karanlık temayı, sistem fontu ${size} değerini bildirdi. Dosyanın kenarına küçük bir not düştüm.`,
    ],
  },
  {
    ids: ['mobil-surum', 'uygulama-ici'],
    lines: [
      (version, browser) => `${app(browser)} içinden açtığın dosya ${version} üzerinden geldi. Linkin yolculuğu kısa, fişi ayrıntılı.`,
      (version, browser) => `${app(browser)} linki taşımış, ${version} da kendi adını vermiş. Kurye fişini dosyaya koydum.`,
      (version, browser) => `${version} üzerinde ${app(browser)} açık. Linkle birlikte iki etiket gelmiş.`,
      (version, browser) => `Açan uygulama ${app(browser)}, sistem ${version}. Telefon tanışma faslını kendi halletti.`,
    ],
  },
  {
    ids: ['guvenli-alan', 'sistem-yazi'],
    lines: [
      (inset, size) => `Kenar payı ${inset}, sistem yazısı ${size}. Tarayıcı dosyayı dizip ölçülerini de vermiş.`,
      (inset, size) => `${size} sistem yazısını görünce ölçtüm. Ekran kenarları da rakamla geldi: ${inset}.`,
      (inset, size) => `Sayfa ölçüleri arşivde: ${size} sistem yazısı, ${inset}. Matbaaya bile bu kadar bilgi vermiyorlar.`,
      (inset, size) => `Ekran kenarları (${inset}) ve ${size} sistem yazısı. Telefon kendi dizgi kılavuzunu bırakmış.`,
    ],
  },
  {
    ids: ['tutus', 'okuma'],
    lines: [
      (grip, pace) => `${grip}. Kaydırırken ${pace} ölçtüm. Dosyanın iki ayrı hareket tutanağı var.`,
      (grip, pace) => `Kaydırma hızı ${pace}. Dokunma dağılımı da ortada: ${grip}.`,
      (grip, pace) => `Sayfayı ${pace} hızla kaydırdın; dokunmalar ${grip}. Kâğıt dosya bu kadar dikkatli bakmıyor.`,
      (grip, pace) => `Dokunma kaydı: ${grip}. Kaydırma: ${pace}. Sadece sayfada gezinmek de ayrıntı bırakıyor.`,
    ],
  },
  {
    ids: ['isletim-sistemi', 'dokunmatik'],
    when: (system, pointer) => system.startsWith('Windows') && /pointer: fine/.test(pointer) && !/· 0 dokunma$/.test(pointer),
    lines: [
      (system, pointer) => `${os(system)} ve ${pointer}. Büyük ihtimalle fareyle parmağın sırayla mesai yapıyor.`,
      (system, pointer) => `${os(system)} cihazında hem hassas işaretçi hem dokunma kaydı var (${pointer}). Araç seçimini açık bırakmışsın.`,
      (system, pointer) => `Dosyanın işaretçi hanesinde ${pointer}, sisteminde ${os(system)} yazıyor. Masada seçenek bol.`,
      (system, pointer) => `${os(system)} bir yandan işaretçi, bir yandan dokunma bildiriyor: ${pointer}. İkisini de kayda aldım.`,
    ],
  },
  {
    ids: ['pil', 'saat-dilimi'],
    when: (battery, clock) => /%\s*(?:[0-9]|1[0-9]|20)\b/.test(battery) && /^(?:2[23]|0[0-5]):/.test(time(clock)),
    lines: [
      (battery, clock) => `Saat ${time(clock)}, pil ${battery}. Büyük ihtimalle biriniz uyumak üzere.`,
      (battery, clock) => `${time(clock)} oldu. Pilin de ${battery}; geceye ikinizden hangisi dayanacak bakalım.`,
      (battery, clock) => `Gece dosyasına ${time(clock)} ve ${battery} düştü. Kapanışa pil karar verebilir.`,
      (battery, clock) => `Pil ${battery}, saat ${time(clock)}. Cihaz büyük ihtimalle mesaiyi bitirmeye senden daha hazır.`,
    ],
  },
  {
    ids: ['dil', 'saat-dilimi'],
    when: (language, clock) => /^tr(?:\b|-)/i.test(language) && !/Istanbul|^UTC/i.test(clock),
    lines: [
      (language, clock) => `Dil kaydı ${language}, saat kaydı ${clock}. Büyük ihtimalle Türkçe başka bir saat diliminde mesai yapıyor.`,
      (language, clock) => `${language} ayarlı tarayıcının saati ${clock}. Dosyada dil ve saat ayrı adreslere bakıyor.`,
      (language, clock) => `Saat hanesi ${clock}, dil hanesi ${language}. Büyük ihtimalle saat ayarın senden daha çok seyahat etmiş.`,
      (language, clock) => `Dosyada ${language} ile ${clock} yan yana. Büyük ihtimalle tarayıcı Türkçeye saatinden daha sadık.`,
    ],
  },
  {
    ids: ['ziyaret', 'yazma'],
    when: (visits) => /^(?:[2-9]|[1-9]\d+)\./.test(visits),
    lines: [
      (visits, typing) => `${visits}. Üstüne yazma deneyi de var: ${typing}. Dosyaya bu sefer ek belge geldi.`,
      (visits, typing) => `Hafıza kaydı ${visits}; yazma kaydı ${typing}. Dosyayı her açışta biraz daha dolduruyorsun.`,
      (visits, typing) => `Tekrar geldin (${visits}) ve klavye de imza attı: ${typing}.`,
      (visits, typing) => `İki ek birden: ${visits} ve ${typing}. Gelişinde dosyaya bu kez yazılı tutanak da girdi.`,
    ],
  },
  {
    ids: ['islemci', 'gpu'],
    when: (cpu, gpu) => /^(?:1[2-9]|[2-9]\d|\d{3,}) çekirdek/.test(cpu) && /GeForce|Radeon RX/i.test(gpu),
    lines: [
      (cpu, gpu) => `${cpu} ve “${gpu}”. Bu dosyayı büyük ihtimalle oyun arasında açtın.`,
      (cpu, gpu) => `Grafik kaydı “${gpu}”, işlemci ${cpu}. Dosya o kadar iş çıkarmayacaktı.`,
      (cpu, gpu) => `Donanım listesinde ${cpu} ve “${gpu}” yazıyor. Tarayıcı küçük bir iş için büyük ekip toplamış.`,
      (cpu, gpu) => `“${gpu}” ile ${cpu} bu sayfa için toplandı. Birkaç satırdan fazlasını beklemiş olabilirler.`,
    ],
  },
];

export function combinationLine(signals: SignalResult[], off: ReadonlySet<string>): string {
  const active = new Map(signals.filter((signal) => signal.supported && !off.has(signal.id)).map((signal) => [signal.id, signal.raw]));
  for (const rule of rules) {
    if (!rule.ids.every((id) => active.has(id))) continue;
    const [a, b, c = ''] = rule.ids.map((id) => active.get(id)!);
    if (rule.when && !rule.when(a, b, c)) continue;
    return choose(rule.ids.join('+'), rule.lines)(a, b, c);
  }
  return '';
}
