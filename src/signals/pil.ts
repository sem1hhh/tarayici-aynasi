import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { browser, isIOSLike, isNight, nowParts, ok, unsupported } from './util';

const ID = 'pil';
const LABEL = 'Pil';
const HOW = 'Chromium tabanlı tarayıcılar (Chrome, Edge, Opera) `navigator.getBattery()` ile pil yüzdesini ve şarjda olup olmadığını izin sormadan veriyor; ben de bunu saatle birleştirdim. Safari ve Firefox bunu gizlilik için kapattı.';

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
  if (isIOSLike()) return 'iPhone ve iPad\'de bütün tarayıcılar Safari motoruyla çalışıyor ve pilini benden saklıyor. Bu konuda benden öndesin.';
  switch (browser()) {
    case 'safari':
      return 'Safari pilini benden saklıyor. Bu konuda benden öndesin.';
    case 'firefox':
      return 'Firefox pil bilgisini yıllar önce kapattı. Bu konuda benden öndesin.';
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
        return ok(ID, LABEL, raw, "Pil dolu ve hâlâ prizde. Ya fişten hiç çekilmeyen bir MacBook ya da pili hiç olmayan bir masaüstü Mac; ikisi de masaya kök salmış, büyük ihtimalle.", HOW, 'tahmin', 0.2);
      }
      return ok(ID, LABEL, raw, 'Pil hep dolu, hep şarjda: büyük ihtimalle pili olmayan bir masaüstü. Kablo senin yaşam biçimin.', HOW, 'tahmin', 0.3);
    }
    if (b.charging) {
      if (night) return ok(ID, LABEL, raw, 'Gece ve şarjdasın. Büyük ihtimalle yataktasın ve kablo tam yetiyor; uyumadan önce son tur.', HOW, 'tahmin', 0.1);
      if (workHours) return ok(ID, LABEL, raw, 'Mesai saatinde şarjdasın. Büyük ihtimalle ofis masasında ya da prizli bir kafe köşesindesin.', HOW, 'tahmin', 0.15);
      return ok(ID, LABEL, raw, 'Şarjdasın. Büyük ihtimalle priz yakınında bir yere yerleşmişsin; kalkmaya niyetin yok.', HOW, 'tahmin', 0.2);
    }
    if (p <= 20) {
      if (night) return ok(ID, LABEL, raw, 'Gece, pil bitmek üzere ve şarja takmamışsın. Kablo öbür odada, büyük ihtimalle; kalkmaya da üşeniyorsun.', HOW, 'tahmin', 0.05);
      return ok(ID, LABEL, raw, 'Pil kırmızıya yaklaşıyor ve kablo yok. Bu sayfayı bitirmeye yeter; sonra priz avına çıkarsın, sanırım.', HOW, 'tahmin', 0.1);
    }
    if (p <= 50) {
      return ok(ID, LABEL, raw, 'Pil yarıdan az, şarjda değilsin. Büyük ihtimalle prizsiz bir köşedesin; sınıf, kafe ya da kanepe.', HOW, 'tahmin', 0.2);
    }
    return ok(ID, LABEL, raw, night
      ? 'Gece ama pil hâlâ dolgun ve kablo yok. Bugün cihazı pek kullanmamışsın, ya da gün yeni başladı senin için.'
      : 'Pil dolgun, kablo yok. Hareket halindesin ya da kanepedesin, büyük ihtimalle; priz umurunda değil.', HOW, 'tahmin', 0.3);
  } catch {
    return unsupported(ID, LABEL, 'Pilini okumaya çalıştım, tarayıcın elime vurdu. Bu konuda benden öndesin.', HOW);
  }
}
