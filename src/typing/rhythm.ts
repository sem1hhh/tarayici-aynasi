// Yazma testi — canlı ritim şeridi (EKG gibi). Saf SVG, kütüphane yok.
// Tuşlar arası ms farkını `input` olaylarının zaman damgalarından alır; ölçüm mantığına dokunmaz.

const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 320; // viewBox genişliği
const H = 80; // viewBox yüksekliği
const BASE = 52; // taban çizgisi (y)
const STEP = 14; // bir atımın yatay genişliği
const MAX_BEATS = Math.floor(W / STEP) - 1; // çok uzun girişte yalnızca son N atım
const MAX_GAP = 1200; // bu sürenin üstü tepeyi daha fazla büyütmez
const MAX_AMP = BASE - 8;

interface Beat {
  gap: number; // ms
  del: boolean; // silme mi?
}

export interface RhythmStrip {
  el: HTMLElement;
  push(t: number, deletion: boolean): void;
  reset(): void;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

/** Bir atımın yolu: düz çizgi + sivri tepe. Aralık uzadıkça tepe yükselir. Silme aşağı vurur. */
function beatPath(x: number, b: Beat): string {
  const amp = 4 + Math.sqrt(Math.min(b.gap, MAX_GAP) / MAX_GAP) * (MAX_AMP - 4);
  const dir = b.del ? 1 : -1;
  const peak = BASE + dir * (b.del ? Math.min(amp, H - BASE - 4) : amp);
  const dip = BASE - dir * Math.min(amp * 0.25, 10);
  const r = (n: number) => Math.round(n * 10) / 10;
  return `L${r(x + STEP * 0.35)} ${BASE} L${r(x + STEP * 0.5)} ${r(peak)} L${r(x + STEP * 0.65)} ${r(dip)} L${r(x + STEP * 0.75)} ${BASE} L${r(x + STEP)} ${BASE}`;
}

export function createRhythmStrip(): RhythmStrip {
  const wrap = document.createElement('figure');
  wrap.className = 'typing__rhythm';

  const head = document.createElement('figcaption');
  head.className = 'typing__rhythm-head';
  const tag = document.createElement('span');
  tag.textContent = 'RİTİM · ms';
  const readout = document.createElement('span');
  readout.className = 'typing__rhythm-readout';
  readout.textContent = '—';
  head.append(tag, readout);

  const root = svg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    preserveAspectRatio: 'none',
    class: 'typing__rhythm-svg',
    role: 'img',
    'aria-label': 'Tuş ritmi grafiği',
    focusable: 'false',
  });

  // İnce ızgara
  const grid = svg('g', { class: 'typing__rhythm-grid' });
  for (let x = STEP; x < W; x += STEP * 2) grid.append(svg('line', { x1: x, y1: 0, x2: x, y2: H }));
  for (const y of [BASE - MAX_AMP / 2, BASE - MAX_AMP, BASE + 14]) grid.append(svg('line', { x1: 0, y1: y, x2: W, y2: y }));
  grid.append(svg('line', { x1: 0, y1: BASE, x2: W, y2: BASE, class: 'typing__rhythm-base' }));

  const trace = svg('path', { class: 'typing__rhythm-trace', d: '' });
  const fresh = svg('path', { class: 'typing__rhythm-fresh', d: '', pathLength: 1 });
  root.append(grid, trace, fresh);
  wrap.append(head, root);

  let beats: Beat[] = [];
  let lastT = 0;

  const draw = () => {
    const shown = beats.slice(-MAX_BEATS);
    // Şerit sağa yaslı: en yeni atım hep sağ kenarda.
    let x = W - shown.length * STEP;
    let d = `M0 ${BASE} L${x} ${BASE} `;
    let freshD = '';
    shown.forEach((b, i) => {
      const seg = beatPath(x, b);
      if (i === shown.length - 1) freshD = `M${x} ${BASE} ${seg}`;
      else d += seg + ' ';
      x += STEP;
    });
    trace.setAttribute('d', d.trim());
    // Son atım ayrı yol: yalnızca o "çizilerek" gelir (reduced-motion'da CSS animasyonu kapalı).
    fresh.setAttribute('d', freshD);
    fresh.classList.remove('is-anim');
    if (freshD) {
      void fresh.getBoundingClientRect(); // animasyonu yeniden başlat
      fresh.classList.add('is-anim');
    }
  };

  return {
    el: wrap,
    push(t, deletion) {
      if (lastT === 0) {
        lastT = t; // ilk vuruşun öncesi yok: kronometre burada başlar
        return;
      }
      const gap = Math.max(0, t - lastT);
      lastT = t;
      beats.push({ gap, del: deletion });
      if (beats.length > MAX_BEATS * 2) beats = beats.slice(-MAX_BEATS);
      readout.textContent = `${Math.round(gap)} ms`;
      draw();
    },
    reset() {
      beats = [];
      lastT = 0;
      readout.textContent = '—';
      draw();
    },
  };
}
