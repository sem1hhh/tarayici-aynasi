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
  ['dil', 'Dil', getDil],
  ['saat-dilimi', 'Saat dilimi', getSaatDilimi],
  ['isletim-sistemi', 'İşletim sistemi', getIsletimSistemi],
  ['ekran', 'Ekran', getEkran],
  ['pencere', 'Pencere', getPencere],
  ['karanlik-mod', 'Karanlık mod', getKaranlikMod],
  ['dokunmatik', 'Dokunmatik / fare', getDokunmatik],
  ['islemci', 'İşlemci çekirdeği', getIslemci],
  ['gpu', 'Ekran kartı', getGpu],
];

/** 1→10 sırasıyla 10 sinyal. Hiçbir koşulda throw etmez. */
export async function collectSignals(): Promise<SignalResult[]> {
  const results = SYNC.map(([id, label, fn]) => guard(id, label, fn));
  let pil: SignalResult;
  try {
    pil = await getPil();
  } catch {
    pil = guard('pil', 'Pil', () => {
      throw new Error('pil');
    });
  }
  return [...results, pil];
}
