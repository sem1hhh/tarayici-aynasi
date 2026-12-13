// Sinyal: yüklü sentetik sesler (speechSynthesis.getVoices). Hiçbir ses KONUŞTURULMAZ, ağ isteği yok.
import { text } from '../copy/sesText';
import type { SignalResult } from '../types';

const ID = 'ses';
const LABEL = text.label;
const HOW = text.how;
const OFF = text.off;
const TIMEOUT_MS = 1200;

// Tarayıcı farkları:
// - Chrome (masaüstü): ilk getVoices() çağrısı çoğu zaman boş döner, liste `voiceschanged` olayıyla gelir.
//   İşletim sisteminin sesleri + ~19 adet "Google ..." bulut sesi (localService: false) listelenir.
// - Edge (Windows): yüzlerce "Microsoft ... Online (Natural)" bulut sesi ekler; liste çok uzun.
// - Safari (macOS + iOS): Apple'ın bütün sesleri (Bells, Zarvox, Bad News gibi eğlenceli olanlar dahil);
//   macOS'ta 150-190 civarı. Eski Safari'lerde `voiceschanged` olayı yok ama liste çoğunlukla hemen dolu gelir.
//   iOS'ta Chrome/Firefox da WebKit kullandığı için aynı listeyi görür.
// - Firefox: Windows'ta yalnızca birkaç yerel Microsoft sesi; Linux'ta speech-dispatcher yoksa liste boş kalır.
// - Android Chrome: liste bazen hiç gelmez (boş) ya da yüklü TTS motoruna göre değişir.
// - speechSynthesis olmayan ortamlar (bazı WebView'lar, eski tarayıcılar) → supported:false.

interface VoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
}

function result(supported: boolean, raw: string, line: string, confidence: SignalResult['confidence'], share: number): SignalResult {
  return { id: ID, label: LABEL, supported, raw, line, how: HOW, confidence, share: supported ? Math.min(1, Math.max(0.001, share)) : 1, offLine: OFF };
}

function readVoices(synth: SpeechSynthesis): VoiceLike[] {
  try {
    return Array.from(synth.getVoices() || []);
  } catch {
    return [];
  }
}

/** Liste boşsa voiceschanged olayını (ve yedek olarak kısa aralıklı yoklamayı) en fazla TIMEOUT_MS bekler. */
function waitVoices(synth: SpeechSynthesis): Promise<VoiceLike[]> {
  const first = readVoices(synth);
  if (first.length > 0) return Promise.resolve(first);
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearInterval(poll);
      clearTimeout(timer);
      try {
        synth.removeEventListener('voiceschanged', onChange);
      } catch {
        /* eski Safari: olay yok */
      }
      resolve(readVoices(synth));
    };
    const onChange = () => {
      if (readVoices(synth).length > 0) finish();
    };
    try {
      synth.addEventListener('voiceschanged', onChange);
    } catch {
      /* addEventListener yoksa yoklama yeter */
    }
    const poll = setInterval(onChange, 200);
    const timer = setTimeout(finish, TIMEOUT_MS);
  });
}

// macOS/iOS'a özgü "eğlenceli" sesler: bunlar varsa büyük ihtimalle Apple cihazı.
const APPLE_NOVELTY = /^(Bells|Bad News|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Albert|Fred|Junior|Ralph|Kathy)\b/;

export async function getSes(): Promise<SignalResult> {
  try {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!synth || typeof synth.getVoices !== 'function') {
      return result(false, text.yok, text.tarayicininHicSesi, 'tahmin', 1);
    }
    const voices = await waitVoices(synth);
    const n = voices.length;
    if (n === 0) {
      return result(
        false,
        text.zeroVoices,
        text.sesListenBos,
        'tahmin',
        1,
      );
    }

    const langs = new Set(voices.map((v) => (v.lang || '').slice(0, 2).toLowerCase()).filter(Boolean));
    const hasTr = voices.some((v) => /^tr/i.test(v.lang || ''));
    const google = voices.filter((v) => /^Google\b/.test(v.name)).length;
    const msOnline = voices.filter((v) => /Microsoft.*Online/i.test(v.name)).length;
    const apple = voices.some((v) => APPLE_NOVELTY.test(v.name));

    const raw = text.sesDil(n, langs.size, hasTr ? text.turkishAvailable : '');
    const trTail = hasTr
      ? text.aralarindaTurkceSes
      : text.turkceSesYok;

    let line: string;
    let share: number;
    if (msOnline >= 20) {
      line = text.bilgisayarindaSesVar(n);
      share = 0.05;
    } else if (apple || n >= 120) {
      line = text.cihazindaSesYuklu(n);
      share = 0.2;
    } else if (google >= 5) {
      line = text.sesVarTanesi(n, google);
      share = 0.25;
    } else if (n <= 5) {
      line = text.sadeceSesVar(n);
      share = 0.12;
    } else {
      line = text.cihazindaSesFarkli(n, langs.size);
      share = 0.06;
    }
    return result(true, raw, line + trTail, 'yuksek', share);
  } catch {
    return result(false, text.yok, text.sesleriniSaymayaCalistim, 'tahmin', 1);
  }
}
