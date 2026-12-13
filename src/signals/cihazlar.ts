// Sinyal: kamera / mikrofon VARLIĞI. İzin İSTENMEZ: getUserMedia çağrılmaz, hiçbir cihaz açılmaz.
// Yalnızca enumerateDevices() listesindeki `kind` türlerine bakılır; etiketler izin olmadan zaten boş gelir.
import type { SignalResult } from '../types';

const ID = 'cihazlar';
const LABEL = 'Kamera / mikrofon';
const HOW = '`navigator.mediaDevices.enumerateDevices()` izin istemeden cihazındaki kamera ve mikrofon türlerini listeliyor. İsimleri ve sayıları gizli kalıyor ama "var mı, yok mu" sorusunun cevabı ortada. Hiçbirini açmadım.';
const OFF = 'Kamerana ve mikrofonuna bakmayı bıraktım. Artık bant yapıştırmana gerek yok, en azından benim için.';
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
      return result(true, raw, 'En az bir kameran ve bir mikrofonun var. Merak etme, açmadım; sadece orada durduklarını biliyorum. Büyük ihtimalle dizüstü ya da telefondasın.', 'yuksek', 0.7);
    }
    if (mic) {
      return result(true, raw, 'Mikrofonun var ama kamera görünmüyor. Büyük ihtimalle kamerasız bir masaüstündesin ya da kamerayı söken temkinli birisin.', 'tahmin', 0.15);
    }
    if (cam) {
      return result(true, raw, 'Kameran var ama mikrofon görünmüyor. Konuşmadan izleyen tiplerdensin sanırım; ya da tarayıcın listeyi yarım verdi.', 'tahmin', 0.03);
    }
    // Boş liste: Safari'de izin verilmemişken normal. "Yok" demek kendinden emin bir yanlış olurdu.
    return result(false, 'liste boş', 'Tarayıcın kamera ya da mikrofon göstermedi. Gerçekten yok mu, yoksa izin vermeden söylemiyor mu (Safari böyle yapar) bilemiyorum.', 'tahmin', 1);
  } catch {
    return result(false, 'yok', 'Kamera ve mikrofon listesine uzandım, tarayıcın elime vurdu. Haklı da.', 'tahmin', 1);
  }
}
