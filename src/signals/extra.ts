// Ek sinyaller: ziyaret hafızası, referrer, sesler, kamera/mikrofon varlığı. Ağ isteği YOK.
// Konum (tek ağ isteği) ayrı tutulur ve ayrıca çağrılır: fetchKonum().
import { text } from '../copy/extraText';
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
    raw: text.yok,
    line: text.bunuOkumayaCalisirken,
    how: text.okumaSirasindaTarayici,
    confidence: 'tahmin',
    share: 1,
    offLine: text.zatenBirSey,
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
  const ziyaret = safeSync('ziyaret', text.ziyaretHafizasi, getZiyaret);
  const referrer = safeSync('referrer', text.neredenGeldin, getReferrer);
  const [ses, cihazlar] = await Promise.all([
    safeAsync('ses', text.sesler, getSes),
    safeAsync('cihazlar', text.kameraMikrofon, getCihazlar),
  ]);
  return [ziyaret, referrer, ses, cihazlar];
}

export { fetchKonum } from './konum';
