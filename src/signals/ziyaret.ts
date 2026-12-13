// Sinyal: ziyaret hafızası. Tarayıcıya (localStorage) küçük bir sayaç bırakır; sunucuya hiçbir şey gitmez.
import type { SignalResult } from '../types';

const ID = 'ziyaret';
const LABEL = 'Ziyaret hafızası';
const KEY = 'ta:ziyaret';
const HOW = 'İlk geldiğinde tarayıcına (localStorage) küçük bir not bıraktım: kaç kez geldin, ilk ve son ne zaman. Not sunucuya gitmiyor ama sen silene kadar bu tarayıcıda duruyor; çerez temizlemek bu yüzden işe yarar.';
const OFF = 'Hafızamı kapattın. Bundan sonra her gelişin ilk buluşmamız gibi; ben de seni ilk kez görüyormuş gibi yaparım.';

// Tarayıcı farkları:
// - Safari gizli mod: eski sürümler (iOS < 11) setItem'da QuotaExceededError fırlatıyordu; yenilerde çalışır ama
//   pencere kapanınca silinir. Safari ITP, 7 gün etkileşim olmayan sitelerin script ile yazılan verisini siler →
//   Safari'de sayaç bir hafta sonra sıfırlanabilir.
// - Firefox / Chrome'da "tüm çerezleri engelle" açıksa `window.localStorage` erişimi SecurityError fırlatır.
// - Firefox gizli pencere: çalışır, pencere kapanınca silinir.
// - Hepsi try/catch içinde; erişilemezse supported:false + espri.

interface Visit {
  count: number;
  first: number;
  last: number;
}

let cached: SignalResult | null = null; // Sayaç sayfa yüklemesi başına bir kez artsın.

function result(supported: boolean, raw: string, line: string, share: number): SignalResult {
  return { id: ID, label: LABEL, supported, raw, line, how: HOW, confidence: supported ? 'yuksek' : 'tahmin', share: supported ? Math.min(1, Math.max(0.001, share)) : 1, offLine: OFF };
}

function parse(s: string | null): Visit | null {
  if (!s) return null;
  try {
    const v = JSON.parse(s) as Partial<Visit>;
    if (typeof v.count === 'number' && v.count >= 1 && typeof v.first === 'number' && typeof v.last === 'number') {
      return { count: Math.floor(v.count), first: v.first, last: v.last };
    }
  } catch {
    /* bozuk kayıt → ilk ziyaret say */
  }
  return null;
}

function gapLine(ms: number): string {
  const min = Math.round(ms / 60000);
  if (ms < 60000) return 'Bir dakika bile dayanamadın; sayfayı yeniledin, değil mi?';
  if (min < 60) return `Daha ${min} dakika önce buradaydın. Bir şey mi unuttun?`;
  const h = Math.round(min / 60);
  if (h < 24) return `Son gelişinden bu yana ${h} saat geçmiş; aklından çıkmamışım.`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} gün sonra geri döndün. Özlemişsin sanırım.`;
  return `${d} gün sonra geldin. Ben de seni unuttum sanıyordum, ama not defterim unutmamış.`;
}

function dateStr(t: number): string {
  try {
    return new Date(t).toLocaleDateString('tr-TR');
  } catch {
    return new Date(t).toISOString().slice(0, 10);
  }
}

export function getZiyaret(): SignalResult {
  if (cached) return cached;
  try {
    const ls = window.localStorage; // getter'ın kendisi SecurityError fırlatabilir
    const now = Date.now();
    const prev = parse(ls.getItem(KEY));
    const next: Visit = prev ? { count: prev.count + 1, first: prev.first, last: now } : { count: 1, first: now, last: now };
    ls.setItem(KEY, JSON.stringify(next));

    if (!prev) {
      cached = result(true, '1. ziyaret', 'İlk kez geldin. Artık seni hatırlayacağım.', 0.6);
      return cached;
    }
    const n = next.count;
    const raw = `${n}. ziyaret · ilk: ${dateStr(next.first)}`;
    let line = `Yine geldin. Bu senin ${n}. ziyaretin. ${gapLine(now - prev.last)}`;
    if (n >= 5) line += ' Artık müdavim sayılırsın.';
    const share = n === 2 ? 0.2 : n <= 5 ? 0.1 : 0.03;
    cached = result(true, raw, line, share);
    return cached;
  } catch {
    cached = result(false, 'erişilemedi', 'Seni hatırlamak için tarayıcına not bırakmaya çalıştım, izin vermedi. Ya gizli moddasın ya da çerezleri kapatmışsın; her durumda unutulmaya kararlısın.', 1);
    return cached;
  }
}
