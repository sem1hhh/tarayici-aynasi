import type { SignalResult } from './types';

export interface Crowd {
  setActive(active: SignalResult[], all?: SignalResult[]): void;
  destroy(): void;
}

const TOTAL = 1000;
const DURATION = 660;
const WAVE = 260;
const BUCKETS = 8;
const SEED = 0x5eed1234;
const TAU = 2 * Math.PI;

// Mulberry32: aynı sahnede sönme sırası ve konumlar değişmez.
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

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(1, value));
}

function ease(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function bits(signal: SignalResult): number {
  return -Math.log2(Math.max(1e-6, clamp01(signal.share)));
}

// Cihaz ve işletim sistemi birbiriyle ilişkili. Geometrik ortalama, aynı ipucunu
// iki kez çarparak kalabalığı herkeste 1'e indirmeden temsili bir alt sınır verir.
// Geometrik pay %1–3 ise 1–3 kişi, %5–20 ise 5–20 kişi kalır.
export function computeRemaining(active: SignalResult[], all: SignalResult[] = active, total = TOTAL): number {
  const supported = all.filter((signal) => signal.supported);
  const availableBits = supported.reduce((sum, signal) => sum + bits(signal), 0);
  if (availableBits <= 0) return total;
  const device = supported.filter((signal) => signal.id === 'ekran' || signal.id === 'isletim-sistemi');
  const deviceBits = device.length
    ? device.reduce((sum, signal) => sum + bits(signal), 0) / device.length
    : availableBits / supported.length;
  const floor = Math.min(total, 20, Math.max(1, Math.round(100 * 2 ** -deviceBits)));
  const activeBits = active.reduce((sum, signal) => sum + (signal.supported ? bits(signal) : 0), 0);
  // Henüz ekrana girmeyen ve kapatılan sinyaller doğrusal olarak kalabalığa geri eklenir.
  const offRatio = clamp01((availableBits - activeBits) / availableBits);
  return Math.round(floor + (total - floor) * offRatio);
}

export function createCrowd(
  canvas: HTMLCanvasElement,
  opts?: { onCount?: (remaining: number, total: number) => void },
): Crowd {
  const total = TOTAL;
  const ctx = canvas.getContext('2d');
  const random = prng(SEED);
  // 0 her zaman ziyaretçi. Diğer noktalar konumları karıştırılmış sırayla söner.
  const slots = Uint16Array.from({ length: total - 1 }, (_, index) => index);
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const offsetX = Float32Array.from(slots, () => 0.12 + random() * 0.76);
  const offsetY = Float32Array.from(slots, () => 0.12 + random() * 0.76);
  const x = new Float32Array(total);
  const y = new Float32Array(total);
  const level = new Float32Array(total).fill(1);
  for (let i = 1; i < total; i++) level[i] = 0.45 + random() * 0.55;
  const brightness = level.slice();
  level.fill(1);
  const from = level.slice();
  const delay = new Float32Array(total);
  // Her parlaklık grubu için bağlı indeks listesi. Her çizimde bir kez parçacıkları dolaşır.
  const heads = new Int16Array(BUCKETS);
  const next = new Int16Array(total);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0, strength: 0, target: 0 };
  let remaining = total;
  let width = 0;
  let height = 0;
  let radius = 1;
  let accent = '#e8553a';
  let glow: CanvasGradient | undefined;
  let alone = 0;
  let aloneFrom = 0;
  let animStart = 0;
  let animating = false;
  let frame = 0;
  let destroyed = false;

  function resize(): void {
    if (destroyed || !ctx) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    // Tam ekran yüzeyin piksel sayısını kısıtla; özellikle mobilde her kareyi ucuz tutar.
    const scale = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(1_800_000 / (width * height)));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    const columns = Math.min(total - 1, Math.max(1, Math.round(Math.sqrt((total - 1) * width / height))));
    const rows = Math.ceil((total - 1) / columns);
    const cellX = width / columns;
    const cellY = height / rows;
    radius = Math.max(0.8, Math.min(1.65, Math.min(cellX, cellY) * 0.12));
    x[0] = width / 2;
    y[0] = height / 2;
    for (let i = 1; i < total; i++) {
      const slot = slots[i - 1];
      x[i] = ((slot % columns) + offsetX[i - 1]) * cellX;
      y[i] = (Math.floor(slot / columns) + offsetY[i - 1]) * cellY;
      delay[i] = x[i] / width * WAVE;
    }
    accent = getComputedStyle(canvas).getPropertyValue('--accent').trim() || accent;
    glow = ctx.createRadialGradient(x[0], y[0], 1, x[0], y[0], 23);
    glow.addColorStop(0, accent);
    glow.addColorStop(1, 'transparent');
    draw();
  }

  function draw(): void {
    if (!ctx || document.hidden || !width || !height) return;
    ctx.clearRect(0, 0, width, height);
    heads.fill(-1);
    for (let i = 1; i < total; i++) {
      const bucket = Math.round(level[i] * brightness[i] * (BUCKETS - 1));
      next[i] = heads[bucket];
      heads[bucket] = i;
    }
    const strength = pointer.strength;
    const reach = width < 650 ? 85 : 120;
    for (let bucket = 0; bucket < BUCKETS; bucket++) {
      if (heads[bucket] === -1) continue;
      const light = bucket / (BUCKETS - 1);
      const size = radius * (0.92 + 0.08 * light);
      ctx.fillStyle = bucket === 0 ? '#aaadb3' : '#eee0ca';
      ctx.globalAlpha = 0.28 + 0.42 * light;
      ctx.beginPath();
      for (let i = heads[bucket]; i !== -1; i = next[i]) {
        let px = x[i];
        let py = y[i];
        const dx = px - pointer.x;
        const dy = py - pointer.y;
        const distanceSquared = dx * dx + dy * dy;
        if (strength > 0 && distanceSquared < reach * reach) {
          const displacement = (1 - Math.sqrt(distanceSquared) / reach) * strength * 0.42;
          px += dx * displacement;
          py += dy * displacement;
        }
        ctx.moveTo(px + size, py);
        ctx.arc(px, py, size, 0, TAU);
      }
      ctx.fill();
    }
    if (glow && alone > 0) {
      ctx.globalAlpha = 0.6 * alone;
      ctx.fillStyle = glow;
      ctx.fillRect(x[0] - 23, y[0] - 23, 46, 46);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x[0], y[0], 8, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = alone > 0 ? accent : '#eee0ca';
    ctx.beginPath();
    ctx.arc(x[0], y[0], radius + alone * 2.6, 0, TAU);
    ctx.fill();
  }

  function finishNow(): void {
    cancelAnimationFrame(frame);
    frame = 0;
    animating = false;
    level.fill(1, 0, remaining);
    level.fill(0, remaining);
    alone = remaining === 1 ? 1 : 0;
    pointer.strength = 0;
    pointer.target = 0;
    draw();
  }

  function schedule(): void {
    if (ctx && !frame && !document.hidden && !motion.matches) frame = requestAnimationFrame(tick);
  }

  function tick(now: number): void {
    frame = 0;
    if (animating) {
      const elapsed = now - animStart;
      for (let i = 1; i < total; i++) {
        const target = i < remaining ? 1 : 0;
        if (from[i] !== target) level[i] = from[i] + (target - from[i]) * ease((elapsed - delay[i]) / DURATION);
      }
      const target = remaining === 1 ? 1 : 0;
      alone = aloneFrom + (target - aloneFrom) * ease((elapsed - target * WAVE) / DURATION);
      animating = elapsed < WAVE + DURATION;
    }
    const difference = pointer.target - pointer.strength;
    pointer.strength = Math.abs(difference) < 0.02 ? pointer.target : pointer.strength + difference * 0.22;
    draw();
    if (animating || pointer.strength !== pointer.target) schedule();
  }

  function setActive(active: SignalResult[], all: SignalResult[] = active): void {
    if (destroyed) return;
    const count = computeRemaining(active, all, total);
    if (count === remaining) return;
    remaining = count;
    opts?.onCount?.(remaining, total);
    if (document.hidden || motion.matches || !ctx) {
      finishNow();
      return;
    }
    from.set(level);
    aloneFrom = alone;
    animStart = performance.now();
    animating = true;
    schedule();
  }

  function track(event: PointerEvent): void {
    if (!event.isPrimary || motion.matches || remaining === 1) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.target = 1;
    schedule();
  }

  function release(): void {
    pointer.target = 0;
    schedule();
  }

  function onVisibility(): void {
    finishNow();
  }

  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  observer?.observe(canvas);
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', track, { passive: true });
  window.addEventListener('pointerdown', track, { passive: true });
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  document.documentElement.addEventListener('pointerleave', release, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  if (motion.addEventListener) motion.addEventListener('change', finishNow);
  else motion.addListener(finishNow);
  resize();
  opts?.onCount?.(remaining, total);

  return {
    setActive,
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', track);
      window.removeEventListener('pointerdown', track);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      document.documentElement.removeEventListener('pointerleave', release);
      document.removeEventListener('visibilitychange', onVisibility);
      if (motion.removeEventListener) motion.removeEventListener('change', finishNow);
      else motion.removeListener(finishNow);
    },
  };
}
