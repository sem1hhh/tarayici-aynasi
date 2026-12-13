// Sinyal modülü giriş noktası. Saf okuma: ağ isteği yok, DOM'a görünür bir şey eklenmez.
import type { SignalResult } from '../types';
import { guard } from './util';
import { getDil } from './dil';
import { getSaatDilimi } from './saatDilimi';
import { getIsletimSistemi } from './isletimSistemi';
import { getEkran } from './ekran';
import { getPencere } from './pencere';
import { getKaranlikMod } from './karanlikMod';
import { getDokunmatik } from './dokunmatik';
import { getIslemci } from './islemci';
import { getGpu } from './gpu';
import { getPil } from './pil';

export { getDil, getSaatDilimi, getIsletimSistemi, getEkran, getPencere, getKaranlikMod, getDokunmatik, getIslemci, getGpu, getPil };

const SYNC: Array<[string, string, () => SignalResult]> = [
  ['saat-dilimi', 'Saat ve gün', getSaatDilimi],
  ['isletim-sistemi', 'İşletim sistemi', getIsletimSistemi],
  ['ekran', 'Cihaz', getEkran],
  ['pencere', 'Pencere', getPencere],
  ['karanlik-mod', 'Karanlık mod', getKaranlikMod],
  ['dokunmatik', 'Dokunmatik / fare', getDokunmatik],
  ['islemci', 'İşlemci', getIslemci],
  ['gpu', 'Ekran kartı', getGpu],
];

/** Async bir sinyali güvenle bekler; hata olursa guard'ın esprili unsupported'ı döner. */
async function guardAsync(id: string, label: string, fn: () => Promise<SignalResult>): Promise<SignalResult> {
  try {
    return await fn();
  } catch {
    return guard(id, label, () => {
      throw new Error(id);
    });
  }
}

/** 1→10 sırasıyla 10 sinyal. Hiçbir koşulda throw etmez. Dil (klavye düzeni, ≤500 ms) ve pil (≤1 s) async; paralel beklenir. */
export async function collectSignals(): Promise<SignalResult[]> {
  const dilP = guardAsync('dil', 'Dil ve klavye', getDil);
  const pilP = guardAsync('pil', 'Pil', getPil);
  const results = SYNC.map(([id, label, fn]) => guard(id, label, fn));
  const [dil, pil] = await Promise.all([dilP, pilP]);
  return [dil, ...results, pil];
}
