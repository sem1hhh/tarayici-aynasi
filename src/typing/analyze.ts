// Yazma testi — saf analiz fonksiyonları. DOM yok, ağ yok, saklama yok.
// Hem tarayıcıda hem Node'da (scratch testleri) çalışır.

import type { SignalResult } from '../types';

export const TARGET = 'Pijamalı hasta yağız şoföre çabucak güvendi.';

// Türkçe harf → ASCII karşılığı. Büyük harfler de var; 'İ'/'I' bilinçli olarak yok:
// 'ı'nın büyüğü ASCII 'I' olduğu için büyük harfte ı/i ayrımı ölçülemez.
const FOLD: Record<string, string> = {
  'ı': 'i', 'ğ': 'g', 'ş': 's', 'ç': 'c', 'ö': 'o', 'ü': 'u',
  'Ğ': 'G', 'Ş': 'S', 'Ç': 'C', 'Ö': 'O', 'Ü': 'U',
};
export const TR_LETTERS = ['ı', 'ğ', 'ş', 'ç', 'ö', 'ü'] as const;
export type TrLetter = (typeof TR_LETTERS)[number];

const ACC: Record<TrLetter, string> = { 'ı': "ı'yı", 'ğ': "ğ'yi", 'ş': "ş'yi", 'ç': "ç'yi", 'ö': "ö'yü", 'ü': "ü'yü" };
const LOC: Record<TrLetter, string> = { 'ı': "ı'da", 'ğ': "ğ'de", 'ş': "ş'de", 'ç': "ç'de", 'ö': "ö'de", 'ü': "ü'de" };

/** Karşılaştırma için küçült. 'İ'→'i'; 'I'→'i' (ASCII yazan kişinin büyük I'sı ASCII sayılır). */
function lower(c: string): string {
  if (c === 'İ') return 'i';
  return c.toLowerCase();
}
function fold(c: string): string {
  return FOLD[c] ?? c;
}

// ---------------------------------------------------------------------------
// Karakter hizalaması (Levenshtein + geri izleme). Türkçe harf ↔ ASCII karşılığı
// "ucuz" bir değişim (0.3) sayılır; böylece "sofore" → "şoföre" doğru hizalanır
// ve eksik/fazla harfler sonraki konumları kaydırmaz.
// ---------------------------------------------------------------------------

/** target'taki her indeks için typed'daki karşılık gelen karakter (yoksa null). */
export function align(target: string, typed: string): { map: (string | null)[]; distance: number } {
  const a = [...target];
  const b = [...typed];
  const al = a.map(lower);
  const bl = b.map(lower);
  const n = a.length;
  const m = b.length;
  const sub = (i: number, j: number): number => {
    if (al[i] === bl[j]) return 0;
    if (fold(al[i]) === fold(bl[j])) return 0.3;
    return 1;
  };
  const dp: number[][] = [];
  for (let i = 0; i <= n; i++) {
    dp.push(new Array<number>(m + 1).fill(0));
    dp[i][0] = i;
  }
  for (let j = 0; j <= m; j++) dp[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      dp[i][j] = Math.min(dp[i - 1][j - 1] + sub(i - 1, j - 1), dp[i - 1][j] + 1, dp[i][j - 1] + 1);
    }
  }
  const map: (string | null)[] = new Array(n).fill(null);
  let i = n;
  let j = m;
  const eq = (x: number, y: number) => Math.abs(x - y) < 1e-9;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && eq(dp[i][j], dp[i - 1][j - 1] + sub(i - 1, j - 1))) {
      map[i - 1] = b[j - 1];
      i--; j--;
    } else if (i > 0 && eq(dp[i][j], dp[i - 1][j] + 1)) {
      i--; // hedefteki harf yazılmamış
    } else {
      j--; // fazladan yazılmış harf
    }
  }
  return { map, distance: dp[n][m] };
}

export interface LetterStat {
  letter: TrLetter;
  ok: number;      // doğru Türkçe harf
  ascii: number;   // ASCII karşılığı yazılmış
  other: number;   // başka bir harf (yazım hatası)
  missing: number; // o kısım hiç yazılmamış
}

export interface TrAnalysis {
  letters: LetterStat[];
  ok: number;
  ascii: number;
  judged: number;     // ok + ascii
  similarity: number; // 0-1, metin hedefe ne kadar benziyor
}

export function analyzeTurkish(typed: string, target = TARGET): TrAnalysis {
  const clean = typed.normalize('NFC').slice(0, 200);
  const { map, distance } = align(target, clean);
  const chars = [...target];
  const stats = new Map<TrLetter, LetterStat>();
  for (const l of TR_LETTERS) stats.set(l, { letter: l, ok: 0, ascii: 0, other: 0, missing: 0 });
  chars.forEach((c, idx) => {
    const key = lower(c) as TrLetter;
    const st = stats.get(key);
    if (!st || !(c in FOLD)) return;
    const got = map[idx];
    if (got === null) st.missing++;
    else if (lower(got) === lower(c)) st.ok++;
    else if (lower(got) === fold(lower(c))) st.ascii++;
    else st.other++;
  });
  const letters = [...stats.values()].filter((s) => s.ok + s.ascii + s.other + s.missing > 0);
  const ok = letters.reduce((s, l) => s + l.ok, 0);
  const ascii = letters.reduce((s, l) => s + l.ascii, 0);
  const len = Math.max(chars.length, [...clean].length, 1);
  return { letters, ok, ascii, judged: ok + ascii, similarity: Math.max(0, 1 - distance / len) };
}

// ---------------------------------------------------------------------------
// Zamanlama ölçümleri
// ---------------------------------------------------------------------------

/** Bir `input` olayının özeti. Mobil sanal klavyeler keydown'da çoğu zaman
 *  key: 'Unidentified' (Android/Gboard) verdiği için temel kaynak `input` olayı:
 *  InputEvent.inputType + değer uzunluğu farkı. */
export interface TypingEvent {
  t: number;              // performance.now()
  inputType: string;      // 'insertText', 'deleteContentBackward', 'insertFromPaste', ...
  data: string | null;
  len: number;            // olaydan sonraki değer uzunluğu
  prevLen: number;        // olaydan önceki değer uzunluğu
}

export interface Metrics {
  chars: number;
  durationMs: number;
  wpm: number;            // 5 karakter = 1 kelime
  cv: number | null;      // tuşlar arası sürelerin varyasyon katsayısı
  deletions: number;
  pauses: number;         // >800ms duraksama
  pasted: boolean;
  autocorrected: boolean;
}

export const PAUSE_MS = 800;

export function computeMetrics(events: TypingEvent[], finalText: string): Metrics {
  const chars = [...finalText].length;
  let deletions = 0;
  let pasted = false;
  let autocorrected = false;
  const typeTimes: number[] = [];
  for (const e of events) {
    const t = e.inputType || '';
    if (t === 'insertFromPaste' || t === 'insertFromDrop' || t === 'insertFromYank') pasted = true;
    else if (t === 'insertReplacementText') autocorrected = true;
    // Tek olayda 6+ karakter eklenmesi: tip bilgisi vermeyen eski tarayıcılarda yapıştırma.
    else if (!t && e.len - e.prevLen > 5) pasted = true;
    // Silme: inputType 'delete*' ya da uzunluk azaldıysa (bazı Android IME'leri
    // silmeyi insertCompositionText olarak bildirir).
    if (t.startsWith('delete') || (e.len < e.prevLen && !t.startsWith('insertReplacement'))) deletions++;
    typeTimes.push(e.t);
  }
  const intervals: number[] = [];
  for (let k = 1; k < typeTimes.length; k++) intervals.push(typeTimes[k] - typeTimes[k - 1]);
  const pauses = intervals.filter((d) => d > PAUSE_MS).length;
  // Ritim için uzun duraksamaları dışarıda bırak (onlar ayrıca sayılıyor).
  const rhythm = intervals.filter((d) => d > 0 && d <= PAUSE_MS);
  let cv: number | null = null;
  if (rhythm.length >= 5) {
    const mean = rhythm.reduce((s, d) => s + d, 0) / rhythm.length;
    const sd = Math.sqrt(rhythm.reduce((s, d) => s + (d - mean) ** 2, 0) / rhythm.length);
    cv = mean > 0 ? sd / mean : null;
  }
  const durationMs = typeTimes.length >= 2 ? typeTimes[typeTimes.length - 1] - typeTimes[0] : 0;
  const wpm = durationMs >= 1000 ? Math.round(chars / 5 / (durationMs / 60000)) : 0;
  return { chars, durationMs, wpm, cv, deletions, pauses, pasted, autocorrected };
}

// ---------------------------------------------------------------------------
// Çıkarım → SignalResult + gösterim satırları
// ---------------------------------------------------------------------------

export interface Row { key: string; label: string; value: string; note: string }
export interface TypingOutcome { result: SignalResult; rows: Row[]; tr: TrAnalysis; metrics: Metrics }

function joinTr(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return items.slice(0, -1).join(', ') + ' ve ' + items[items.length - 1];
}

function trLine(tr: TrAnalysis, touch: boolean): { line: string; share: number } {
  if (tr.judged === 0) {
    return {
      line: 'Türkçe harflerin yanına bile yaklaşmamışsın. Riske girmemek de bir strateji tabii.',
      share: 0.5,
    };
  }
  if (tr.ascii === 0) {
    return { line: 'Türkçe klavye kullanıyorsun, üstelik noktasına virgülüne üşenmiyorsun.', share: 0.4 };
  }
  if (tr.ok === 0) {
    return {
      line: "Ya klavyen İngilizce ya da noktaları koymaya fena üşeniyorsun. \"Sofore cabucak guvendi\" ekolünden olduğunu kaydettik.",
      share: 0.3,
    };
  }
  const judged = tr.letters.filter((l) => l.ok + l.ascii > 0);
  const okL = judged.filter((l) => l.ascii === 0);
  const ascL = judged.filter((l) => l.ok === 0);
  const mixL = judged.filter((l) => l.ok > 0 && l.ascii > 0);
  const parts: string[] = [];
  if (ascL.length) {
    parts.push(
      joinTr(ascL.map((l) => `${ACC[l.letter]} ${l.ascii > 1 ? 'hep ' : ''}${fold(l.letter)}`)) + ' yazdın',
    );
  }
  if (mixL.length) {
    parts.push(joinTr(mixL.map((l) => LOC[l.letter])) + ' kararsız kaldın');
  }
  const head = okL.length ? `${joinTr(okL.map((l) => ACC[l.letter]))} bildin ama ` : '';
  const tail = touch
    ? 'telefonda uzun basmaya üşeniyorsun, bahse girerim.'
    : 'o tuşları klavyede aramaya üşeniyorsun, yanılıyorsam söyle.';
  return { line: `${head}${parts.join(', ')} — ${tail}`, share: 0.15 };
}

function rhythmText(cv: number | null): string {
  if (cv === null) return 'Bu kadarla hız ölçülmez ki.';
  if (cv < 0.35) return 'Metronom gibi ritmik. Bu klavyeyle epey mesainiz var, bahse girerim.';
  if (cv < 0.75) return 'Gayet dengeli bir ritim. Ne robot ne acemi.';
  return 'Tane tane yazıyorsun; tuşlarla yeni tanışıyorsunuz galiba.';
}

function speedText(wpm: number): string {
  if (wpm === 0) return 'Hız çıkmadı.';
  if (wpm < 20) return 'Hiç acelen yok. Ya aşırı dikkatlisin ya da telefondan yazıyorsun.';
  if (wpm < 45) return 'Tam kıvamında, ortalama hız. Kalabalığın içinde kaybolursun.';
  if (wpm < 75) return 'Bayağı hızlısın; günün yarısı klavyede geçiyor, yanılıyorsam söyle.';
  return 'Bu hız ya ciddi meslek alışkanlığı ya da üçüncü kahve.';
}

function asciiSummary(tr: TrAnalysis): string {
  const wrong = tr.letters.filter((l) => l.ascii > 0).map((l) => `${l.letter}→${fold(l.letter)}${l.ascii > 1 ? ' ×' + l.ascii : ''}`);
  if (wrong.length) return wrong.join(', ');
  return tr.judged ? `Türkçe harf ${tr.ok}/${tr.judged}` : 'Türkçe harf yok';
}

export function buildOutcome(typed: string, events: TypingEvent[], opts: { touch: boolean }): TypingOutcome {
  const text = typed.normalize('NFC');
  const metrics = computeMetrics(events, text);
  const tr = analyzeTurkish(text);

  let { line, share } = trLine(tr, opts.touch);
  if (text.trim().length < 3) {
    line = 'İki harf basıp bıraktın. Gizemli takılmayı seviyorsun; bunu da not ettik.';
    share = 0.5;
  } else if (metrics.pasted) {
    line = 'Kopyala-yapıştır ha? Ayıp. Klavyen hakkında tek bildiğim: Ctrl+V tuşları sağlam.';
    share = 0.05;
  } else if (tr.similarity < 0.5) {
    line = 'Biz başka cümle vermiştik sanki. Talimat okumak pek sana göre değil, tuttu mu?';
    share = 0.2;
  } else if (metrics.autocorrected && tr.judged > 0) {
    line += ' (Gerçi otomatik düzeltme yetişmiş; birkaç harfin hakkını ona verelim.)';
  }

  const rows: Row[] = [
    { key: 'hiz', label: 'Hız', value: metrics.wpm ? `${metrics.wpm} wpm` : '—', note: speedText(metrics.wpm) },
    {
      key: 'ritim',
      label: 'Ritim',
      value: metrics.cv === null ? '—' : `CV ${metrics.cv.toFixed(2)}`,
      note: rhythmText(metrics.cv),
    },
    {
      key: 'silme',
      label: 'Silme',
      value: `${metrics.deletions}×`,
      note:
        metrics.deletions === 0
          ? 'Tek silme bile yok. Ya çok iyisin ya da yanlış harf umurunda değil.'
          : metrics.deletions <= 3
            ? 'Ufak tefek düzeltmeler. İnsani seviye.'
            : 'Backspace tuşu yoruldu. İçindeki mükemmeliyetçi hiç susmuyor, değil mi?',
    },
    {
      key: 'durak',
      label: 'Duraksama',
      value: `${metrics.pauses}× >0,8 sn`,
      note: metrics.pauses === 0 ? 'Nefessiz yazdın.' : metrics.pauses <= 2 ? 'Arada birkaç kez durup düşündün.' : 'Epey takıldın; şoförlü cümle terletti galiba.',
    },
  ];
  if (metrics.pasted || metrics.autocorrected) {
    rows.push({
      key: 'hile',
      label: 'Yardım',
      value: metrics.pasted ? 'yapıştırma' : 'oto-düzeltme',
      note: metrics.pasted ? 'Yapıştırdın, yakaladım.' : 'Klavyen arkandan toparlamış.',
    });
  }
  rows.push({ key: 'turkce', label: 'Türkçe harfler', value: asciiSummary(tr), note: line });

  const raw = `${metrics.wpm || '—'} wpm · ${metrics.deletions} silme · ${asciiSummary(tr)}`;
  const result: SignalResult = {
    id: 'yazma',
    label: 'Yazma testi',
    supported: true,
    raw,
    line,
    how:
      'Her tuş vuruşunun zamanını, silmelerini ve 0,8 saniyeyi aşan duraksamalarını ölçtüm; ı, ğ, ş, ç, ö, ü harflerini üşenip düzleştirmiş misin diye baktım. Yazdıkların hiçbir yere gitmedi, tarayıcından dışarı adım atmadı.',
    confidence: 'tahmin',
    share,
    offLine: 'Klavyenle arandaki sırrı sildim, artık bilmiyorum.',
  };
  return { result, rows, tr, metrics };
}
