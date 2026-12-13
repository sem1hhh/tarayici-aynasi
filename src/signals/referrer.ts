// Sinyal: nereden geldin (document.referrer). Yalnızca host gösterilir; tam URL asla gösterilmez/saklanmaz.
import type { SignalResult } from '../types';

const ID = 'referrer';
const LABEL = 'Nereden geldin';
const HOW = 'Bir linke tıkladığında tarayıcın, geldiğin sitenin adresini yeni sayfaya `document.referrer` olarak söylüyor. Ben sadece alan adına baktım.';
const OFF = 'Nereden geldiğini unuttum. Artık gökten düşmüş gibisin; benim için öyle.';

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
  [/(^|\.)mail\.google\.com$|(^|\.)outlook\.(live|office)\.com$|(^|\.)mail\.yahoo\.com$/, 'E-postandaki bir linke tıkladın. Gelen kutusunu temizlerken yolun buraya düştü sanırım.', 0.05],
  [/^(www\.)?google\.[a-z.]+$/, "Google'dan geldin. Büyük ihtimalle bir şey aradın; ne aradığını söylemedi, merak etme.", 0.2],
  [/(^|\.)bing\.com$/, "Bing'den geldin. Bing kullanan birini görmek her gün olmuyor.", 0.01],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo'dan geldin. Gizliliğine önem veriyorsun; yine de buradasın.", 0.01],
  [/(^|\.)yandex\.[a-z.]+$/, "Yandex'ten geldin. Google'a küs müsün, yoksa sadece farklı mı olmak istiyorsun?", 0.01],
  [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, "X'ten (Twitter) geldin. Zaman tüneli seni buraya fırlattı; kavgadan kaçtın sanırım.", 0.06],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn'den geldin. Büyük ihtimalle mesai saatinde \"ağ kuruyordun\".", 0.06],
  [/(^|\.)instagram\.com$/, "Instagram'dan geldin. Hikâyeler arasında kaybolurken buraya düştün sanırım.", 0.06],
  [/(^|\.)facebook\.com$|^fb\.me$/, "Facebook'tan geldin. Hâlâ orada birileri var demek.", 0.02],
  [/(^|\.)whatsapp\.(com|net)$|^wa\.me$/, "WhatsApp'tan biri sana bu linki attı. Grubun en meraklısı sensin galiba.", 0.06],
  [/^t\.me$|(^|\.)telegram\.(org|me)$/, "Telegram'dan geldin. Kanal kanal geziyordun sanırım.", 0.02],
  [/(^|\.)github\.com$|(^|\.)github\.io$/, "GitHub'dan geldin. Kodu okumadan önce siteyi açanlardansın.", 0.03],
  [/(^|\.)vercel\.app$|(^|\.)netlify\.app$|(^|\.)amplifyapp\.com$|(^|\.)pages\.dev$/, 'Bir önizleme sayfasından geldin. Büyük ihtimalle ya bu projeyi yapanlardansın ya da jüridesin.', 0.02],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "YouTube'dan geldin. Video açıklamasını okuyan nadir insanlardansın.", 0.03],
  [/(^|\.)reddit\.com$/, "Reddit'ten geldin. Yorumları okuyup gelmişsindir, umarım iyi şeyler yazıyorlardır.", 0.02],
  [/(^|\.)slack\.com$|(^|\.)discord\.com$|(^|\.)teams\.microsoft\.com$/, 'Bir iş ya da sohbet kanalından geldin. Biri \"şuna bakın\" dedi, sen de baktın.', 0.04],
  [/^localhost$|^127\.0\.0\.1$|^\[::1\]$/, 'Localhost\'tan geldin. Büyük ihtimalle bu siteyi yazanlardansın; kendi kendini mi izliyorsun?', 0.005],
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
      return result(true, host, 'Bu sitenin kendi sayfasından geldin. Sayfayı yeniledin ya da içeride dolaşıyorsun; bırakamadın yani.', 'yuksek', 0.1);
    }
    const shown = host.replace(/^www\./, '');
    for (const [re, line, share] of RULES) {
      if (re.test(host)) return result(true, shown, line, 'yuksek', share);
    }
    return result(true, shown, `${shown} adresinden geldin. Bu linki orada kim paylaştıysa, ona selam söyle.`, 'yuksek', 0.01);
  } catch {
    return result(false, 'yok', 'Nereden geldiğine bakmak istedim, tarayıcın arkanı kolladı. İzini kaybettim.', 'tahmin', 1);
  }
}
