import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { browser, isIOSLike, isNight, nowParts, ok, unsupported } from './util';

const ID = 'pil';
const LABEL = 'Pil';
const HOW = 'Chromium tarayıcılar `navigator.getBattery()` ile pil yüzdesini ve şarj durumunu izin sormadan söylüyor; saatle birleştirdim. Safari ve Firefox bu kapıyı gizlilik için kapattı.';

// Tarayıcı farkları:
// - Safari (macOS + iOS) ve Firefox'ta getBattery yok → espri.
// - iOS'ta Chrome/Firefox da WebKit motoru kullanır → onlarda da yok.
// - Pili olmayan masaüstünde Chrome: level=1, charging=true, dischargingTime=Infinity döner.

interface BatteryLike {
  level: number;
  charging: boolean;
  dischargingTime?: number;
}

const TIMEOUT_MS = 1000;

function noBatteryLine(): string {
  if (isIOSLike()) return 'iPhone ve iPad\'de tüm tarayıcılar Safari motoru kullanıyor ve pilini benden saklıyor. Güzel, bu koruma açık. Takdir ettim.';
  switch (browser()) {
    case 'safari':
      return 'Safari pilini göstermiyor. Helal olsun, bu turu sen aldın.';
    case 'firefox':
      return 'Firefox pil bilgisini yıllar önce kapattı. İyi hamle, benden bir adım öndesin.';
    default:
      return 'Tarayıcın pil durumunu söylemiyor. Bu konuda benden öndesin.';
  }
}

export async function getPil(): Promise<SignalResult> {
  try {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryLike> };
    if (typeof nav.getBattery !== 'function') {
      return unsupported(ID, LABEL, noBatteryLine(), HOW);
    }
    const b = await Promise.race<BatteryLike | null>([
      nav.getBattery().catch(() => null),
      new Promise<null>((res) => setTimeout(() => res(null), TIMEOUT_MS)),
    ]);
    if (!b || typeof b.level !== 'number') {
      return unsupported(ID, LABEL, 'Pilini sordum, cevap gelmedi. Tarayıcın bu konuda ağzı sıkı.', HOW);
    }
    const p = Math.round(b.level * 100);
    const raw = `%${p} · ${b.charging ? 'şarjda' : 'şarjda değil'}`;
    const { h, dow } = nowParts();
    const night = isNight(h);
    const workHours = dow >= 1 && dow <= 5 && h >= 9 && h < 18;
    const os = detectOS();

    if (b.charging && p >= 100) {
      if (os === 'macOS') {
        return ok(ID, LABEL, raw, "Pil yüzde yüz ve hâlâ prizde. Ya fişten hiç çekilmeyen bir MacBook ya da masaüstü Mac; ikisi de masaya kök salmış.", HOW, 'tahmin', 0.2);
      }
      return ok(ID, LABEL, raw, 'Pil hep dolu, kablo hep takılı: masaüstü bilgisayar bu, bahse girerim. Priz senin en yakın arkadaşın.', HOW, 'tahmin', 0.3);
    }
    if (b.charging) {
      if (night) return ok(ID, LABEL, raw, 'Gece vakti şarjdasın. Yatakta kablonun yetiştiği tarafa dönmüş son tura çıkıyorsun, itiraf et.', HOW, 'tahmin', 0.1);
      if (workHours) return ok(ID, LABEL, raw, 'Mesai saatinde prizdesin. Ofis masasında ya da kafenin prizli köşesini kapmışsın, tuttu mu?', HOW, 'tahmin', 0.15);
      return ok(ID, LABEL, raw, 'Şarja takılısın. Prizin yanına kamp kurmuşsun, yakın zamanda kalkmaya niyetin yok.', HOW, 'tahmin', 0.2);
    }
    if (p <= 20) {
      if (night) return ok(ID, LABEL, raw, 'Gece vakti pil can çekişiyor ama kablo yok. Şarj aleti öbür odada, kalkmaya da üşeniyorsun, yanılıyorsam söyle.', HOW, 'tahmin', 0.05);
      return ok(ID, LABEL, raw, 'Pil kırmızıya göz kırpıyor ve priz yok. Bu sayfayı bitirirsin de sonra priz avı başlar.', HOW, 'tahmin', 0.1);
    }
    if (p <= 50) {
      return ok(ID, LABEL, raw, 'Pil yarıyı geçmiş, kablo da yok. Prizsiz bir köşedesin; sınıf, kafe ya da kanepe, tuttu mu?', HOW, 'tahmin', 0.2);
    }
    return ok(ID, LABEL, raw, night
      ? 'Gece olmuş ama pilin hâlâ dolgun ve kablosuzsun. Bugün cihazı pek yormamışsın ya da senin gün yeni başlıyor.'
      : 'Pilin keyfi yerinde, kablo da yok. Özgürce geziyorsun, priz şu an umurunda bile değil.', HOW, 'tahmin', 0.3);
  } catch {
    return unsupported(ID, LABEL, 'Pilini okumaya çalıştım, tarayıcın elime vurdu. Bu konuda benden öndesin.', HOW);
  }
}
