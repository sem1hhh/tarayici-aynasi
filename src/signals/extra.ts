// Ek sinyaller: ziyaret hafızası, referrer, sesler, kamera/mikrofon varlığı. Ağ isteği YOK.
// Konum (tek ağ isteği) ayrı tutulur ve ayrıca çağrılır: fetchKonum().
import type { SignalResult } from '../types';
import { getZiyaret } from './ziyaret';
import { getReferrer } from './referrer';
import { getSes } from './ses';
import { getCihazlar } from './cihazlar';

function fallback(id: string, label: string): SignalResult {
  return {
    id,
    label,
    supported: false,
    raw: 'yok',
    line: 'Bunu okumaya çalışırken tarayıcın elimden aldı. Şimdilik sen kazandın.',
    how: 'Okuma sırasında tarayıcı hata verdi; bu yüzden bu sinyal hakkında bir şey söylemiyorum.',
    confidence: 'tahmin',
    share: 1,
    offLine: 'Zaten bir şey bilmiyordum; şimdi resmen de bilmiyorum.',
  };
}

function safeSync(id: string, label: string, fn: () => SignalResult): SignalResult {
  try {
    return fn();
  } catch {
    return fallback(id, label);
  }
}

async function safeAsync(id: string, label: string, fn: () => Promise<SignalResult>): Promise<SignalResult> {
  try {
    return await fn();
  } catch {
    return fallback(id, label);
  }
}

/** [ziyaret, referrer, ses, cihazlar] — hiç throw etmez. */
export async function collectExtraSignals(): Promise<SignalResult[]> {
  const ziyaret = safeSync('ziyaret', 'Ziyaret hafızası', getZiyaret);
  const referrer = safeSync('referrer', 'Nereden geldin', getReferrer);
  const [ses, cihazlar] = await Promise.all([
    safeAsync('ses', 'Sesler', getSes),
    safeAsync('cihazlar', 'Kamera / mikrofon', getCihazlar),
  ]);
  return [ziyaret, referrer, ses, cihazlar];
}

export { fetchKonum } from './konum';
