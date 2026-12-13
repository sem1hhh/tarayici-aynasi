// Sinyal: nereden geldin (document.referrer). Yalnızca host gösterilir; tam URL asla gösterilmez/saklanmaz.
import type { SignalResult } from '../types';

const ID = 'referrer';
const LABEL = 'Nereden geldin';
const HOW = 'Bir linke tıkladığında tarayıcın, geldiğin adresi yeni sayfaya `document.referrer` olarak ispiyonluyor. Merak etme, sadece alan adına baktım.';
const OFF = 'Nereden geldiğini hafızamdan sildim. Benim için gökten zembille indin artık.';

// Tarayıcı farkları ve sınırlar:
// - Varsayılan Referrer-Policy (strict-origin-when-cross-origin; Chrome, Firefox, Safari) başka siteden gelişte
//   sadece origin'i (https://www.google.com/) verir, yol ve arama kelimesi gelmez.
// - HTTPS → HTTP geçişinde referrer boş gelir. `rel="noreferrer"` linkler de boş bırakır.
// - Uygulama içi tarayıcılar (WhatsApp, Telegram) ve adres çubuğuna yazma / yer imi / QR çoğunlukla boş verir.
//   Instagram/Facebook linkleri l.instagram.com / l.facebook.com yönlendiricisinden geçer.
// - Safari ITP, bilinen takipçi alanlarından gelen referrer'ı origin'e indirger.
// - Boş referrer kesin bilgi değildir → temkinli dil.

function result(supported: boolean, raw: string, line: string, confidence: SignalResult['confidence'], share: number): SignalResult {
  return { id: ID, label: LABEL, supported, raw, line, how: HOW, confidence, share: Math.min(1, Math.max(0.001, share)), offLine: OFF };
}

type Rule = [RegExp, string, number];

// [host regex, cümle, temsili share]. Sıra önemli: daha spesifik olan önce.
const RULES: Rule[] = [
  [/(^|\.)mail\.google\.com$|(^|\.)outlook\.(live|office)\.com$|(^|\.)mail\.yahoo\.com$/, 'E-postandaki bir linkten zıpladın. Gelen kutusunu ayıklarken yolun buraya düştü, tuttu mu?', 0.05],
  [/^(www\.)?google\.[a-z.]+$/, "Google'dan geldin. Bir şey aratıp düştün buraya; ne aradığını gizledi ama, şanslısın.", 0.2],
  [/(^|\.)bing\.com$/, "Bing'den geldin?! Vahşi doğada Bing kullanıcısı görmek her gün nasip olmuyor.", 0.01],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo'dan geldin. Gizliliğe bayılıyorsun ama yine de benim elimdesin.", 0.01],
  [/(^|\.)yandex\.[a-z.]+$/, "Yandex'ten geldin. Google\'a mı küstün, yoksa sırf farklı olmak için mi?", 0.01],
  [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, "X'ten (Twitter) geldin. Zaman tünelindeki kavgadan kaçıp buraya sığındın, itiraf et.", 0.06],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn'den geldin. Mesai saatinde \"ağ kuruyordun\", iddiasına varım.", 0.06],
  [/(^|\.)instagram\.com$/, "Instagram'dan geldin. Hikâyelere bakarken kendini burada buldun, yanılıyorsam söyle.", 0.06],
  [/(^|\.)facebook\.com$|^fb\.me$/, "Facebook'tan geldin. Demek orada hâlâ ışıklar yanıyor.", 0.02],
  [/(^|\.)whatsapp\.(com|net)$|^wa\.me$/, "WhatsApp'tan biri sana bu linki pasladı. Grubun her linke ilk tıklayanı sensin, bahse girerim.", 0.06],
  [/^t\.me$|(^|\.)telegram\.(org|me)$/, "Telegram'dan geldin. Kanallar arası tur atarken buraya saptın, değil mi?", 0.02],
  [/(^|\.)github\.com$|(^|\.)github\.io$/, "GitHub'dan geldin. Kodu kurcalamadan önce canlı linke koşanlardansın, sevdim.", 0.03],
  [/(^|\.)vercel\.app$|(^|\.)netlify\.app$|(^|\.)amplifyapp\.com$|(^|\.)pages\.dev$/, 'Bir önizleme linkinden geldin. Ya bu projeyi yapan ekipsin ya da jüridesin; hoş geldin!', 0.02],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "YouTube'dan geldin. Video açıklamasını okuyan efsanevi azınlıktasın.", 0.03],
  [/(^|\.)reddit\.com$/, "Reddit'ten geldin. Umarım yorumlarda hakkımızda iyi şeyler yazıyordur.", 0.02],
  [/(^|\.)slack\.com$|(^|\.)discord\.com$|(^|\.)teams\.microsoft\.com$/, 'Bir sohbet ya da iş kanalından düştün buraya. Biri "şuna bakın" yazdı, sen de hemen atladın.', 0.04],
  [/^localhost$|^127\.0\.0\.1$|^\[::1\]$/, 'Localhost\'tan geldin. Bu siteyi yazan sensin, kendi kendini mi gözetliyorsun?', 0.005],
];

export function getReferrer(): SignalResult {
  try {
    const ref = typeof document !== 'undefined' ? document.referrer : '';
    if (!ref) {
      return result(true, 'boş', 'Linki kendin yazdın, yer iminden açtın ya da QR okuttun sanırım; kimse seni buraya yönlendirmemiş gibi. Ya da geldiğin yer izini silmiş.', 'tahmin', 0.4);
    }
    let host: string;
    try {
      host = new URL(ref).hostname.toLowerCase();
    } catch {
      return result(false, 'okunamadı', 'Nereden geldiğini söyleyen not buruşuk çıktı; okuyamadım. Bu seferlik izini kaybettin.', 'tahmin', 1);
    }
    if (!host) {
      return result(false, 'okunamadı', 'Nereden geldiğini söyleyen not buruşuk çıktı; okuyamadım. Bu seferlik izini kaybettin.', 'tahmin', 1);
    }
    if (typeof location !== 'undefined' && host === location.hostname.toLowerCase()) {
      return result(true, host, 'Yine bu sitenin içinden geldin. Sayfayı yenileyip duruyorsun; bizden kopamadın.', 'yuksek', 0.1);
    }
    const shown = host.replace(/^www\./, '');
    for (const [re, line, share] of RULES) {
      if (re.test(host)) return result(true, shown, line, 'yuksek', share);
    }
    return result(true, shown, `${shown} üzerinden geldin. Linki oraya kim bıraktıysa benden selam söyle.`, 'yuksek', 0.01);
  } catch {
    return result(false, 'yok', 'Nereden geldiğine bakmak istedim, tarayıcın arkanı kolladı. İzini kaybettim.', 'tahmin', 1);
  }
}
