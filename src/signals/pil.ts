import type { SignalResult } from '../types';
import { browser, isIOSLike, ok, unsupported } from './util';

const ID = 'pil';
const LABEL = 'Pil';
const HOW = 'Chromium tabanlı tarayıcılar (Chrome, Edge, Opera) `navigator.getBattery()` ile pil yüzdesini ve şarjda olup olmadığını izin sormadan veriyor. Safari ve Firefox bunu gizlilik için kapattı.';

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

    if (b.charging && p >= 100) {
      return ok(ID, LABEL, raw, 'Pil %100 ve şarjda. Ya masaüstü bilgisayardasın ya da prizden hiç ayrılmıyorsun, büyük ihtimalle ilki.', HOW, 'tahmin', 0.3);
    }
    if (b.charging) {
      return ok(ID, LABEL, raw, `Şarjdasın, pil %${p}. Büyük ihtimalle prize yakın bir yerde oturuyorsun.`, HOW, 'tahmin', 0.25);
    }
    if (p <= 20) {
      return ok(ID, LABEL, raw, `Pil %${p} ve şarjda değilsin. Bu sayfayı okurken şarj aletini aramaya başla.`, HOW, 'kesin', 0.1);
    }
    if (p <= 50) {
      return ok(ID, LABEL, raw, `Pil %${p}, şarjda değilsin. Hâlâ vaktin var ama çok değil.`, HOW, 'kesin', 0.2);
    }
    return ok(ID, LABEL, raw, `Pil %${p}, şarjda değilsin. Rahatsın; kablo kimin umurunda.`, HOW, 'kesin', 0.3);
  } catch {
    return unsupported(ID, LABEL, 'Pilini okumaya çalıştım, tarayıcın elime vurdu. Bu konuda benden öndesin.', HOW);
  }
}
