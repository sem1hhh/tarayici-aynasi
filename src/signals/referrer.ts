// Sinyal: nereden geldin (document.referrer). Yalnızca host gösterilir; tam URL asla gösterilmez/saklanmaz.
import { text } from '../copy/referrerText';
import type { SignalResult } from '../types';

const ID = 'referrer';
const LABEL = text.label;
const HOW = text.how;
const OFF = text.off;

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
  [/(^|\.)mail\.google\.com$|(^|\.)outlook\.(live|office)\.com$|(^|\.)mail\.yahoo\.com$/, text.ePostandakiBir, 0.05],
  [/^(www\.)?google\.[a-z.]+$/, text.googleDanGeldin, 0.2],
  [/(^|\.)bing\.com$/, text.bingDenGeldin, 0.01],
  [/(^|\.)duckduckgo\.com$/, text.duckduckgoDanGeldin, 0.01],
  [/(^|\.)yandex\.[a-z.]+$/, text.yandexTenGeldin, 0.01],
  [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, text.xTenTwitter, 0.06],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, text.linkedinDenGeldin, 0.06],
  [/(^|\.)instagram\.com$/, text.instagramDanGeldin, 0.06],
  [/(^|\.)facebook\.com$|^fb\.me$/, text.facebookTanGeldin, 0.02],
  [/(^|\.)whatsapp\.(com|net)$|^wa\.me$/, text.whatsappTanBiri, 0.06],
  [/^t\.me$|(^|\.)telegram\.(org|me)$/, text.telegramDanGeldin, 0.02],
  [/(^|\.)github\.com$|(^|\.)github\.io$/, text.githubDanGeldin, 0.03],
  [/(^|\.)vercel\.app$|(^|\.)netlify\.app$|(^|\.)amplifyapp\.com$|(^|\.)pages\.dev$/, text.birOnizlemeSayfasindan, 0.02],
  [/(^|\.)youtube\.com$|^youtu\.be$/, text.youtubeDanGeldin, 0.03],
  [/(^|\.)reddit\.com$/, text.redditTenGeldin, 0.02],
  [/(^|\.)slack\.com$|(^|\.)discord\.com$|(^|\.)teams\.microsoft\.com$/, text.birIsYa, 0.04],
  [/^localhost$|^127\.0\.0\.1$|^\[::1\]$/, text.localhostTanGeldin, 0.005],
];

export function getReferrer(): SignalResult {
  try {
    const ref = typeof document !== 'undefined' ? document.referrer : '';
    if (!ref) {
      return result(true, text.bos, text.linkiKendinYazdin, 'tahmin', 0.4);
    }
    let host: string;
    try {
      host = new URL(ref).hostname.toLowerCase();
    } catch {
      return result(false, text.okunamadi, text.neredenGeldiginiSoyleyen, 'tahmin', 1);
    }
    if (!host) {
      return result(false, text.okunamadi, text.neredenGeldiginiSoyleyen, 'tahmin', 1);
    }
    if (typeof location !== 'undefined' && host === location.hostname.toLowerCase()) {
      return result(true, host, text.buSiteninKendi, 'yuksek', 0.1);
    }
    const shown = host.replace(/^www\./, '');
    for (const [re, line, share] of RULES) {
      if (re.test(host)) return result(true, shown, line, 'yuksek', share);
    }
    return result(true, shown, text.adresindenGeldinBu(shown), 'yuksek', 0.01);
  } catch {
    return result(false, text.yok, text.neredenGeldigineBakmak, 'tahmin', 1);
  }
}
