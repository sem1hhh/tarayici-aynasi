import { text } from '../copy/pilText';
import type { SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { browser, isIOSLike, isNight, nowParts, ok, unsupported } from './util';

const ID = 'pil';
const LABEL = text.label;
const HOW = text.how;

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
  if (isIOSLike()) return text.iphoneVeIpad;
  switch (browser()) {
    case 'safari':
      return text.safariPiliniBenden;
    case 'firefox':
      return text.firefoxPilBilgisini;
    default:
      return text.tarayicinPilDurumunu;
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
      return unsupported(ID, LABEL, text.piliniSordumCevap, HOW);
    }
    const p = Math.round(b.level * 100);
    const raw = text.batteryStatus(p, b.charging);
    const { h, dow } = nowParts();
    const night = isNight(h);
    const workHours = dow >= 1 && dow <= 5 && h >= 9 && h < 18;
    const os = detectOS();

    if (b.charging && p >= 100) {
      if (os === 'macOS') {
        return ok(ID, LABEL, raw, text.pilDoluVe, HOW, 'tahmin', 0.2);
      }
      return ok(ID, LABEL, raw, text.pilHepDolu, HOW, 'tahmin', 0.3);
    }
    if (b.charging) {
      if (night) return ok(ID, LABEL, raw, text.geceVeSarjdasin, HOW, 'tahmin', 0.1);
      if (workHours) return ok(ID, LABEL, raw, text.mesaiSaatindeSarjdasin, HOW, 'tahmin', 0.15);
      return ok(ID, LABEL, raw, text.sarjdasinBuyukIhtimalle, HOW, 'tahmin', 0.2);
    }
    if (p <= 20) {
      if (night) return ok(ID, LABEL, raw, text.gecePilBitmek, HOW, 'tahmin', 0.05);
      return ok(ID, LABEL, raw, text.pilKirmiziyaYaklasiyor, HOW, 'tahmin', 0.1);
    }
    if (p <= 50) {
      return ok(ID, LABEL, raw, text.pilYaridanAz, HOW, 'tahmin', 0.2);
    }
    return ok(ID, LABEL, raw, night
      ? text.geceAmaPil
      : text.pilDolgunKablo, HOW, 'tahmin', 0.3);
  } catch {
    return unsupported(ID, LABEL, text.piliniOkumayaCalistim, HOW);
  }
}
