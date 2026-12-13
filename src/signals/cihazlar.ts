// Sinyal: kamera / mikrofon VARLIĞI. İzin İSTENMEZ: getUserMedia çağrılmaz, hiçbir cihaz açılmaz.
// Yalnızca enumerateDevices() listesindeki `kind` türlerine bakılır; etiketler izin olmadan zaten boş gelir.
import type { SignalResult } from '../types';

const ID = 'cihazlar';
const LABEL = 'Kamera / mikrofon';
const HOW = '`navigator.mediaDevices.enumerateDevices()` izin sormadan cihazındaki kamera ve mikrofon türlerini listeliyor. Marka model gizli ama "var mı, yok mu" sorusu kabak gibi ortada. Rahat ol, hiçbirini açmadım.';
const OFF = 'Kamerana da mikrofonuna da gözümü yumdum. Bant yapıştırmana gerek kalmadı, en azından benden yana.';
const TIMEOUT_MS = 1000;

// Tarayıcı farkları (izin VERİLMEMİŞKEN):
// - Chrome/Edge: her türden (videoinput, audioinput, audiooutput) EN FAZLA 1 kayıt döner; label ve deviceId boş.
//   Yani "3 kamera" bile olsa 1 görünür → asla sayı söylemiyoruz, sadece "en az bir".
// - Safari (macOS + iOS): sayfa daha önce kamera/mikrofon kullanmadıysa boş liste ya da kısıtlı liste dönebilir;
//   audiooutput hiç listelenmez. Boş liste = "yok" DEĞİL, "söylemiyor" → supported:false.
// - Firefox: yeni sürümler de spesifikasyona uyup tür başına en fazla 1 kayıt döndürüyor; eski sürümler hepsini
//   (etiketsiz) listeleyebiliyordu. Yine sadece tür bazında konuşuyoruz.
// - mediaDevices yalnızca güvenli bağlamda (HTTPS / localhost) var; düz HTTP'de undefined → supported:false.
// - Sayfa arka planda açıldıysa bazı tarayıcılar sonucu odak gelene kadar bekletir → 1 sn timeout.

interface DeviceLike {
  kind: string;
}

function result(supported: boolean, raw: string, line: string, confidence: SignalResult['confidence'], share: number): SignalResult {
  return { id: ID, label: LABEL, supported, raw, line, how: HOW, confidence, share: supported ? Math.min(1, Math.max(0.001, share)) : 1, offLine: OFF };
}

export async function getCihazlar(): Promise<SignalResult> {
  try {
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!md || typeof md.enumerateDevices !== 'function') {
      return result(false, 'yok', 'Tarayıcın kamera ve mikrofon listesini bana hiç göstermedi. Ya güvenli bağlantıda değiliz ya da tarayıcın ketum; ikisi de işine yarar.', 'tahmin', 1);
    }
    const list = await Promise.race<DeviceLike[] | null>([
      md.enumerateDevices().then((d) => Array.from(d) as DeviceLike[]).catch(() => null),
      new Promise<null>((res) => setTimeout(() => res(null), TIMEOUT_MS)),
    ]);
    if (!list) {
      return result(false, 'yanıt yok', 'Kameran ve mikrofonun var mı diye sordum; tarayıcın cevap vermedi. Kapıyı çalmadan dönüyorum.', 'tahmin', 1);
    }
    const cam = list.some((d) => d.kind === 'videoinput');
    const mic = list.some((d) => d.kind === 'audioinput');
    const raw = [cam ? 'kamera: var' : 'kamera: görünmüyor', mic ? 'mikrofon: var' : 'mikrofon: görünmüyor'].join(' · ');

    if (cam && mic) {
      return result(true, raw, 'Kamera da var, mikrofon da. Korkma açmadım; sadece karşımda durduklarını biliyorum. Bahse girerim dizüstü ya da telefondasın.', 'yuksek', 0.7);
    }
    if (mic) {
      return result(true, raw, 'Mikrofon hazır ama kamera ortada yok. Ya kamerasız masaüstündesin ya da fişini çeken temkinli tayfadansın.', 'tahmin', 0.15);
    }
    if (cam) {
      return result(true, raw, 'Kamera var, mikrofon kayıp. Toplantılarda hep sessizde takılanlardansın, yanılıyorsam söyle; ya da tarayıcın yarım söyledi.', 'tahmin', 0.03);
    }
    // Boş liste: Safari'de izin verilmemişken normal. "Yok" demek kendinden emin bir yanlış olurdu.
    return result(false, 'liste boş', 'Tarayıcın ne kamera gösterdi ne mikrofon. Güzel, bu koruma açık. Takdir ettim (ya da gerçekten ikisi de yok).', 'tahmin', 1);
  } catch {
    return result(false, 'yok', 'Kamera ve mikrofon listesine uzandım, tarayıcın elime vurdu. Haklı da.', 'tahmin', 1);
  }
}
