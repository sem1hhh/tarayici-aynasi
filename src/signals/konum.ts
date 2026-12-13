// Sinyal: IP'den kaba konum + internet sağlayıcısı.
// PROJENİN TEK AĞ İSTEĞİ (kullanıcının açık kararıyla istisna). İsteğe hiçbir sinyal ya da parametre eklenmez;
// ipinfo.io yalnızca isteğin geldiği IP adresini görür. Çerez gönderilmez, referrer gönderilmez, önbellek yok.
import type { SignalResult } from '../types';

const ID = 'konum';
const LABEL = 'Konum (IP)';
const URL_ = 'https://ipinfo.io/json';
const TIMEOUT_MS = 3000;
const HOW = 'Bunu öğrenmek için tek bir istek attık; sitenin yaptığı tek ağ isteği bu. IP adresinden şehir ve internet sağlayıcısı tahmin ediliyor.';
const OFF = 'Konumunu unuttum. Artık dünyanın herhangi bir yerinde olabilirsin; ben de öyle varsayıyorum.';

// Tarayıcı farkları ve sınırlar:
// - Reklam engelleyiciler (uBlock, Brave Shields, Firefox ETP sıkı mod) ipinfo.io'yu engelleyebilir → null, kart gizlenir.
//   (Engellenen istek için tarayıcı kendisi konsola kırmızı satır basabilir; biz hiçbir şey basmıyoruz.)
// - Safari iCloud Özel Geçiş / VPN: IP bir veri merkezine (Apple, Cloudflare, Akamai, Fastly…) aittir; şehir kayar.
// - Mobil operatörler (Turkcell, Vodafone, TT Mobil) birkaç merkezden çıkış yapar: başka şehir görünmesi olağan.
// - ipinfo ücretsiz kotası dolarsa 429 döner → null.
// - AbortController her modern tarayıcıda var; yoksa timeout'suz deneriz.

interface IpInfo {
  city?: string;
  region?: string;
  country?: string;
  org?: string;
  bogon?: boolean;
}

// ipinfo şehir adlarını ASCII veriyor ("Istanbul"); sık görülenleri Türkçeleştir.
const CITY_TR: Record<string, string> = {
  istanbul: 'İstanbul', izmir: 'İzmir', ankara: 'Ankara', eskisehir: 'Eskişehir', sanliurfa: 'Şanlıurfa',
  diyarbakir: 'Diyarbakır', mugla: 'Muğla', kirsehir: 'Kırşehir', kirikkale: 'Kırıkkale', kirklareli: 'Kırklareli',
  canakkale: 'Çanakkale', corum: 'Çorum', cankiri: 'Çankırı', gumushane: 'Gümüşhane', usak: 'Uşak',
  agri: 'Ağrı', igdir: 'Iğdır', sirnak: 'Şırnak', tekirdag: 'Tekirdağ', bingol: 'Bingöl', mus: 'Muş',
  nigde: 'Niğde', aydin: 'Aydın', balikesir: 'Balıkesir', duzce: 'Düzce', karabuk: 'Karabük', kutahya: 'Kütahya',
  elazig: 'Elazığ', adiyaman: 'Adıyaman', kahramanmaras: 'Kahramanmaraş', 'kahramanmaraş': 'Kahramanmaraş',
};
const BIG: Record<string, number> = { 'İstanbul': 0.2, Ankara: 0.07, 'İzmir': 0.05, Bursa: 0.04, Antalya: 0.03 };

function trCity(c: string): string {
  const k = c.trim().toLowerCase();
  return CITY_TR[k] ?? c.trim();
}

/** Bulunma eki: İstanbul'da, İzmir'de, Sivas'ta, Kayseri'de + 2. tekil şahıs (-sın/-sin). */
function locative(city: string): string {
  const low = city.toLocaleLowerCase('tr');
  const vowels = low.match(/[aıoueiöü]/g);
  const last = vowels ? vowels[vowels.length - 1] : 'a';
  const back = 'aıou'.includes(last);
  const hard = /[fstkçşhp]$/.test(low);
  return `${city}'${hard ? 't' : 'd'}${back ? 'asın' : 'esin'}`;
}

function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(['tr'], { type: 'region' }).of(code) || code;
  } catch {
    return code;
  }
}

interface Provider {
  name: string;
  mobile: boolean;
  datacenter: boolean;
  campus: boolean;
}

function provider(org: string | undefined): Provider | null {
  if (!org) return null;
  const asn = (org.match(/^AS(\d+)/i) || [])[1] || '';
  let name = org.replace(/^AS\d+\s*/i, '').trim();
  if (!name) return null;
  const mobileAsn = ['16135', '15897', '20978']; // Turkcell, Vodafone TR mobil, TT Mobil
  let mobile = mobileAsn.includes(asn) || /\b(TT Mobil|Vodafone Telekomunikasyon|Turkcell Iletisim)\b/i.test(name) || /\b(mobile|wireless|cellular)\b/i.test(name);
  if (/superonline/i.test(name)) mobile = false; // Turkcell'in sabit hattı
  const campus = /National Academic Network|ULAKBIM|ULAKNET|universit|eduroam/i.test(name);
  const datacenter = /amazon|google|microsoft|digitalocean|hetzner|ovh|cloudflare|akamai|fastly|apple|m247|datacamp|linode|vultr|leaseweb|hosting|data ?cent|vpn|proton|mullvad|nordvpn|oracle/i.test(name);

  // Okunur sağlayıcı adı
  if (/National Academic Network|ULAKBIM|ULAKNET/i.test(name)) name = 'ULAKNET';
  else if (/superonline/i.test(name)) name = 'Superonline';
  else if (/turkcell/i.test(name)) name = 'Turkcell';
  else if (/TT Mobil/i.test(name)) name = 'Türk Telekom (mobil)';
  else if (/turk ?telekom/i.test(name)) name = 'Türk Telekom';
  else if (/vodafone/i.test(name)) name = 'Vodafone';
  else if (/turknet/i.test(name)) name = 'TurkNet';
  else if (/turksat|kablonet/i.test(name)) name = 'Türksat Kablonet';
  else if (/millenicom/i.test(name)) name = 'Millenicom';
  else name = name.replace(/\s+(Anonim Sirketi|A\.?S\.?|Inc\.?|LLC|Ltd\.?|GmbH|Iletisim Hizmetleri)\b.*$/i, '').trim() || name;
  return { name, mobile, datacenter, campus };
}

/** Başarısız/eksik/zaman aşımı/engellenmiş → null (kart sessizce gizlenir). Asla throw etmez, konsola yazmaz. */
export async function fetchKonum(): Promise<SignalResult | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    if (typeof fetch !== 'function') return null;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timeout = new Promise<null>((res) => {
      timer = setTimeout(() => {
        try {
          ctrl?.abort();
        } catch {
          /* yoksay */
        }
        res(null);
      }, TIMEOUT_MS);
    });
    const req = fetch(URL_, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: ctrl?.signal,
    })
      .then((r) => (r.ok ? (r.json() as Promise<IpInfo>) : null))
      .catch(() => null);
    const data = await Promise.race([req, timeout]);
    if (!data || typeof data !== 'object' || data.bogon) return null;
    if (typeof data.city !== 'string' || !data.city.trim() || typeof data.country !== 'string' || !data.country) return null;

    const city = trCity(data.city);
    const country = data.country.toUpperCase();
    const prov = provider(typeof data.org === 'string' ? data.org : undefined);
    const raw = [`${city}${data.region && data.region !== data.city ? `, ${data.region}` : ''}, ${country}`, prov?.name].filter(Boolean).join(' · ');
    const base = { id: ID, label: LABEL, supported: true, raw, how: HOW, confidence: 'tahmin' as const, offLine: OFF, network: true };

    if (prov?.datacenter) {
      return { ...base, share: 0.02, line: `Bağlantın ${prov.name} sunucularından çıkıyor; büyük ihtimalle VPN ya da iCloud Özel Geçiş kullanıyorsun. ${city} dediğim yer senin değil, sunucunun şehri olabilir. Tebrikler.` };
    }
    if (country !== 'TR') {
      return { ...base, share: 0.02, line: `IP'n seni ${countryName(country)}, ${city} civarında gösteriyor. Ya gerçekten oradasın ya da büyük ihtimalle bir VPN arkasındasın.` };
    }
    const share = BIG[city] ?? 0.02;
    if (prov?.campus) {
      // ULAKNET IP'leri çoğu zaman üniversitenin değil, ağın kayıtlı olduğu şehre konumlanır.
      return { ...base, share: 0.03, line: `${prov.name} üzerinden bağlanıyorsun; büyük ihtimalle bir üniversite kampüsündesin, belki de tam bu salonda. IP seni ${city} civarına koyuyor ama üniversite ağlarında şehir tahmini sık sık şaşar.` };
    }
    if (prov?.mobile) {
      return { ...base, share: share * 0.5, line: `${prov.name} hattındasın, büyük ihtimalle mobil veriyle bağlanıyorsun. IP'n seni ${city} civarına koyuyor ama mobil hatlarda bu tahmin başka şehre kayabilir.` };
    }
    if (prov) {
      return { ...base, share, line: `${prov.name} ile ${locative(city)} sanırım. Sağlayıcını bilmek kolaydı; şehir ise IP'den tahmin, komşu ilçeyi de gösterebilir.` };
    }
    return { ...base, share, line: `${locative(city)} sanırım. IP adresin bunu fısıldadı; şehir düzeyinde yanılma payı var.` };
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
