// Kalabalık paneli — 1.000 noktalık canvas.
// Kalan nokta, kapalı sinyallerin bit payına göre hesaplanır (bkz. computeRemaining).
// Sönme = ayırt edilme, yanma = kalabalığa geri dönüş.
// Performans: tek 2D context, typed array'ler, rAF yalnızca animasyon sürerken çalışır.

import type { SignalResult } from './types';

export interface Crowd {
  setActive(active: SignalResult[], all?: SignalResult[]): void; // active: açık + supported, all: tüm supported
  destroy(): void;
}

const TOTAL = 1000;
const DURATION = 750; // tek noktanın geçiş süresi (ms)
const WAVE = 300; // soldan sağa dalga gecikmesi (ms)
const JITTER = 120; // noktalar arası küçük rastgele gecikme (ms)
const DIM_ALPHA = 0.1; // sönmüş nokta tamamen kaybolmaz
const BUCKETS = 12; // alfa kuantizasyonu: her kova tek path ile çizilir
const LIT_COLOR = '#e8e8ec';
const FALLBACK_ACCENT = '#ff7a1a';
const SEED = 0x5eed1234;

// Deterministik PRNG (mulberry32) — her açılışta aynı noktalar aynı sırada söner.
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function easeInOut(p: number): number {
  return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 1;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// Bir sinyalin ayırt ediciliği bit cinsinden: -log2(share). share=1 → 0 bit.
function bits(s: SignalResult): number {
  return -Math.log2(Math.max(1e-6, clamp01(s.share)));
}

// Saf çarpım 10 sinyalde 1e-11'e iner; tek sinyal kapatmak görünür fark yaratmaz.
// Bu yüzden kalabalık, kapalı bitlerin toplam bitlere oranıyla doğrusal ölçeklenir:
// hepsi açık → 1 nokta, hepsi kapalı → 1000. Temsilidir, gerçek olasılık değildir.
export function computeRemaining(active: SignalResult[], all: SignalResult[] = active): number {
  let total = 0;
  for (const s of all) total += bits(s);
  if (total <= 0) return TOTAL;
  let on = 0;
  for (const s of active) on += bits(s);
  const offRatio = Math.min(1, Math.max(0, (total - on) / total));
  return Math.max(1, Math.round(1 + (TOTAL - 1) * offRatio));
}

export function createCrowd(
  canvas: HTMLCanvasElement,
  opts?: { onCount?: (remaining: number, total: number) => void }
): Crowd {
  const ctx = canvas.getContext('2d');
  const onCount = opts?.onCount;

  // --- Sabit sıra: rank[i] = i. noktanın sönme sırası. rank 0 = "sen" (en son kalan).
  const rank = new Uint16Array(TOTAL);
  {
    const rnd = prng(SEED);
    const perm = new Uint16Array(TOTAL);
    for (let i = 0; i < TOTAL; i++) perm[i] = i;
    for (let i = TOTAL - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = perm[i];
      perm[i] = perm[j];
      perm[j] = t;
    }
    // perm[k] = k. sıradaki noktanın indeksi
    for (let k = 0; k < TOTAL; k++) rank[perm[k]] = k;
  }
  let selfIndex = 0;
  for (let i = 0; i < TOTAL; i++) if (rank[i] === 0) selfIndex = i;

  const jitter = new Float32Array(TOTAL);
  {
    const rnd = prng(SEED ^ 0xa5a5a5a5);
    for (let i = 0; i < TOTAL; i++) jitter[i] = rnd();
  }

  // --- Durum (typed array'ler)
  const level = new Float32Array(TOTAL).fill(1); // 0 = sönük, 1 = yanık (o anki)
  const from = new Float32Array(TOTAL).fill(1);
  const to = new Float32Array(TOTAL).fill(1);
  const delay = new Float32Array(TOTAL);
  const px = new Float32Array(TOTAL);
  const py = new Float32Array(TOTAL);
  const bucketOf = new Uint8Array(TOTAL);

  let hl = 0; // "sen" vurgusu 0-1
  let hlFrom = 0;
  let hlTo = 0;

  let remaining = TOTAL;
  let cssW = 0;
  let cssH = 0;
  let radius = 2;
  let accent = FALLBACK_ACCENT;

  let rafId = 0;
  let animStart = 0;
  let animEnd = 0;
  let destroyed = false;

  // --- Hareket azaltma tercihi (Safari < 14: addListener fallback)
  const mq = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  let reduced = !!mq?.matches;
  const onMotionChange = () => {
    reduced = !!mq?.matches;
    if (reduced && rafId) finishNow();
  };
  if (mq) {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onMotionChange);
    else if (typeof (mq as MediaQueryList).addListener === 'function') mq.addListener(onMotionChange);
  }

  function readAccent() {
    const v = getComputedStyle(canvas).getPropertyValue('--accent').trim();
    accent = v || FALLBACK_ACCENT;
  }

  // --- Izgara: 1000 nokta her zaman sığsın, hücre olabildiğince büyük olsun.
  function layout() {
    const w = cssW;
    const h = cssH;
    if (w <= 0 || h <= 0) return;
    let bestCols = 1;
    let bestCell = 0;
    for (let cols = 1; cols <= TOTAL; cols++) {
      const rows = Math.ceil(TOTAL / cols);
      const cell = Math.min(w / cols, h / rows);
      if (cell > bestCell) {
        bestCell = cell;
        bestCols = cols;
      }
    }
    const cols = bestCols;
    const rows = Math.ceil(TOTAL / cols);
    const cell = bestCell;
    const offX = (w - cols * cell) / 2;
    const offY = (h - rows * cell) / 2;
    const lastRowCount = TOTAL - (rows - 1) * cols;
    const lastOffX = offX + ((cols - lastRowCount) * cell) / 2; // son satır ortalı
    // "Sen" noktası ızgaranın ortasındaki hücreye konur: parıltı (shadowBlur) ve halka kenarda kesilmesin.
    // Yalnızca iki noktanın KONUMU yer değiştirir; rank (sönme sırası) aynı kalır.
    const midRow = rows > 1 ? Math.floor((rows - 1) / 2) : 0;
    const centerSlot = Math.min(TOTAL - 1, midRow * cols + Math.floor(cols / 2));
    for (let i = 0; i < TOTAL; i++) {
      const slot = i === selfIndex ? centerSlot : i === centerSlot ? selfIndex : i;
      const r = Math.floor(slot / cols);
      const c = slot - r * cols;
      const ox = r === rows - 1 ? lastOffX : offX;
      px[i] = ox + (c + 0.5) * cell;
      py[i] = offY + (r + 0.5) * cell;
    }
    radius = Math.max(0.6, cell * 0.32);
  }

  function resize() {
    if (destroyed) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.max(1, Math.round(w * dpr));
    const bh = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    cssW = w;
    cssH = h;
    if (ctx) ctx.setTransform(bw / Math.max(1, w), 0, 0, bh / Math.max(1, h), 0, 0);
    readAccent();
    layout();
    draw();
  }

  function draw() {
    if (!ctx || destroyed || document.hidden || cssW <= 0 || cssH <= 0) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();

    // Noktaları alfa kovalarına ayır; her kova tek fill çağrısı.
    for (let i = 0; i < TOTAL; i++) {
      const b = Math.round(level[i] * (BUCKETS - 1));
      bucketOf[i] = b;
    }
    ctx.fillStyle = LIT_COLOR;
    for (let b = 0; b < BUCKETS; b++) {
      const l = b / (BUCKETS - 1);
      const rr = radius * (0.6 + 0.4 * l);
      let any = false;
      ctx.beginPath();
      for (let i = 0; i < TOTAL; i++) {
        if (bucketOf[i] !== b) continue;
        any = true;
        ctx.moveTo(px[i] + rr, py[i]);
        ctx.arc(px[i], py[i], rr, 0, Math.PI * 2);
      }
      if (!any) continue;
      ctx.globalAlpha = DIM_ALPHA + (1 - DIM_ALPHA) * l;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // "Sen" vurgusu: tek kaldığında büyür ve vurgu rengiyle parlar.
    if (hl > 0.001) {
      const x = px[selfIndex];
      const y = py[selfIndex];
      const rr = radius * (1 + 1.2 * hl);
      ctx.save();
      ctx.globalAlpha = hl;
      ctx.shadowColor = accent;
      ctx.shadowBlur = Math.max(4, radius * 5) * hl;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.fill();
      // ince halka: kalabalığın içinde nerede olduğunu gösterir
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.5 * hl;
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(0.75, radius * 0.35);
      ctx.beginPath();
      ctx.arc(x, y, rr + radius * 1.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function finishNow() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    level.set(to);
    hl = hlTo;
    draw();
  }

  function tick(now: number) {
    rafId = 0;
    if (destroyed) return;
    if (document.hidden) {
      // Arka planda çizme; görünür olunca son hal çizilir.
      level.set(to);
      hl = hlTo;
      return;
    }
    const t = now - animStart;
    for (let i = 0; i < TOTAL; i++) {
      const f = from[i];
      const g = to[i];
      if (f === g) {
        level[i] = g;
        continue;
      }
      let p = (t - delay[i]) / DURATION;
      p = p <= 0 ? 0 : p >= 1 ? 1 : p;
      level[i] = f + (g - f) * easeInOut(p);
    }
    {
      // vurgu dalganın sonunda gelir, kalabalığa dönüşte hemen söner
      const d = hlTo > hlFrom ? WAVE + JITTER : 0;
      let p = (t - d) / DURATION;
      p = p <= 0 ? 0 : p >= 1 ? 1 : p;
      hl = hlFrom + (hlTo - hlFrom) * easeInOut(p);
    }
    draw();
    if (now < animEnd) rafId = requestAnimationFrame(tick);
    else {
      level.set(to);
      hl = hlTo;
      draw();
    }
  }

  function setActive(active: SignalResult[], all: SignalResult[] = active) {
    if (destroyed) return;
    const next = computeRemaining(active, all);
    if (next === remaining) return;
    remaining = next;
    onCount?.(remaining, TOTAL);

    // Hedefler: ilk `remaining` sıradaki noktalar yanık.
    for (let i = 0; i < TOTAL; i++) {
      from[i] = level[i];
      to[i] = rank[i] < remaining ? 1 : 0;
    }
    hlFrom = hl;
    hlTo = remaining === 1 ? 1 : 0;

    if (reduced || document.hidden || !ctx) {
      finishNow();
      return;
    }

    const w = cssW > 0 ? cssW : 1;
    for (let i = 0; i < TOTAL; i++) {
      delay[i] = (px[i] / w) * WAVE + jitter[i] * JITTER;
    }
    readAccent();
    animStart = performance.now();
    animEnd = animStart + WAVE + JITTER * 2 + DURATION;
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  // --- Boyut izleme (ResizeObserver yoksa window resize fallback'i — eski Safari)
  let ro: ResizeObserver | null = null;
  const onWinResize = () => resize();
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
  } else {
    window.addEventListener('resize', onWinResize);
  }

  const onVisibility = () => {
    if (!document.hidden) draw();
  };
  document.addEventListener('visibilitychange', onVisibility);

  resize();
  onCount?.(remaining, TOTAL);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    ro?.disconnect();
    window.removeEventListener('resize', onWinResize);
    document.removeEventListener('visibilitychange', onVisibility);
    if (mq) {
      if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', onMotionChange);
      else if (typeof mq.removeListener === 'function') mq.removeListener(onMotionChange);
    }
  }

  return { setActive, destroy };
}
