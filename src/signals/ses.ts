// Sinyal: yüklü sentetik sesler (speechSynthesis.getVoices). Hiçbir ses KONUŞTURULMAZ, ağ isteği yok.
import type { SignalResult } from '../types';

const ID = 'ses';
const LABEL = 'Sesler';
const HOW = 'Tarayıcının sesli okuma özelliği (`speechSynthesis.getVoices()`), izin sormadan cihazda yüklü bütün sentetik seslerin adını ve dilini listeliyor. Bu liste işletim sistemine, tarayıcıya ve yüklü dil paketlerine göre değiştiği için ayırt edici.';
const OFF = 'Seslerini sustum. Artık cihazın benim için dilsiz; kimseyle konuşmuyor.';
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
      return result(false, 'yok', 'Tarayıcının hiç sesi yok; sesli okuma bile bilmiyor. Seni dinlemeyen bir tarayıcı, gizlilik açısından fena değil.', 'tahmin', 1);
    }
    const voices = await waitVoices(synth);
    const n = voices.length;
    if (n === 0) {
      return result(
        false,
        '0 ses',
        'Ses listen boş geldi. Ya tarayıcın listeyi geç veriyor ya da büyük ihtimalle Linux\'ta ya da Android\'de sessiz bir kurulumdasın. Bu sefer kazandın.',
        'tahmin',
        1,
      );
    }

    const langs = new Set(voices.map((v) => (v.lang || '').slice(0, 2).toLowerCase()).filter(Boolean));
    const hasTr = voices.some((v) => /^tr/i.test(v.lang || ''));
    const google = voices.filter((v) => /^Google\b/.test(v.name)).length;
    const msOnline = voices.filter((v) => /Microsoft.*Online/i.test(v.name)).length;
    const apple = voices.some((v) => APPLE_NOVELTY.test(v.name));

    const raw = `${n} ses · ${langs.size} dil${hasTr ? ' · Türkçe var' : ''}`;
    const trTail = hasTr
      ? ' Aralarında Türkçe ses de var; demek ki dil paketini kurmuşsun ya da sistemin zaten Türkçe.'
      : ' Türkçe ses yok gibi görünüyor; cihazın Türkçe okumayı bilmiyor.';

    let line: string;
    let share: number;
    if (msOnline >= 20) {
      line = `Bilgisayarında ${n} ses var, çoğu Microsoft'un çevrimiçi sesleri. Büyük ihtimalle Edge kullanıyorsun; kimsenin kullanmadığı yüzlerce sesle birlikte.`;
      share = 0.05;
    } else if (apple || n >= 120) {
      line = `Cihazında ${n} ses yüklü, içinde "Zarvox" gibi tuhaf olanlar da var. Bu büyük ihtimalle bir Apple cihazı ve bu liste neredeyse parmak izi kadar ayırt edici.`;
      share = 0.2;
    } else if (google >= 5) {
      line = `${n} ses var, ${google} tanesi Google'ın bulut sesleri. Büyük ihtimalle Chrome kullanıyorsun; Google sesini bile senin yerine buluta koymuş.`;
      share = 0.25;
    } else if (n <= 5) {
      line = `Sadece ${n} ses var. Büyük ihtimalle Firefox ya da sade bir Windows/Linux kurulumu; sistemin pek konuşkan değil.`;
      share = 0.12;
    } else {
      line = `Cihazında ${n} ses, ${langs.size} farklı dilde yüklü. Bu sayı ve isim listesi sanırım seni kalabalıktan epey ayırıyor.`;
      share = 0.06;
    }
    return result(true, raw, line + trTail, 'yuksek', share);
  } catch {
    return result(false, 'yok', 'Seslerini saymaya çalıştım, tarayıcın ağzını açmadı. Bu turu sen aldın.', 'tahmin', 1);
  }
}
