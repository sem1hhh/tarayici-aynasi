import type { Confidence, SignalResult } from '../types';
import { browser, ok, unsupported } from './util';

const ID = 'gpu';
const LABEL = 'Ekran kartı';
const HOW = 'Görünmez bir WebGL tuvali açıp `WEBGL_debug_renderer_info` uzantısıyla ekran kartının adını sordum. Tuvali sayfaya eklemedim, işim bitince de kapattım.';

// Tarayıcı farkları:
// - Safari (macOS + iOS) renderer'ı çoğu zaman sadece "Apple GPU" diye maskeler.
// - Firefox WEBGL_debug_renderer_info'yu kullanımdan kaldırdı; RENDERER zaten "sadeleştirilmiş" bir ad döner
//   (bazen sonunda ", or similar" olur).
// - Chrome ANGLE kullanır: "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x...) Direct3D11 ..., D3D11)" → sadeleştiriyoruz.
// - WebGL kapalıysa / donanım hızlandırma yoksa SwiftShader / llvmpipe gibi yazılım çiziciler görünür.

function readRenderer(): string | null {
  const canvas = document.createElement('canvas'); // DOM'a eklenmiyor
  const gl = (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
  if (!gl) return null;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return typeof r === 'string' ? r : null;
  } finally {
    try {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      /* sorun değil */
    }
  }
}

const OR_SIMILAR = /,?\s*or similar\s*$/i;

/** Firefox'un bilerek sadeleştirdiği ad mı? (", or similar" eki ya da Firefox'un kendisi) */
export function isFuzzyRenderer(r: string): boolean {
  return OR_SIMILAR.test(r.trim()) || browser() === 'firefox';
}

/** En dış seviyedeki virgüllerden böler; iç parantezlerdeki virgüller ("(radeonsi, navi21)") bölünmez. */
function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** Eşi olmayan parantezleri atar: "GTX 980 (" → "GTX 980", "a) b" → "a b". */
function balanceParens(s: string): string {
  const drop = new Set<number>();
  const open: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') open.push(i);
    else if (s[i] === ')') {
      if (open.length) open.pop();
      else drop.add(i);
    }
  }
  for (const i of open) drop.add(i);
  let out = '';
  for (let i = 0; i < s.length; i++) if (!drop.has(i)) out += s[i];
  return out.replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim();
}

export function cleanRenderer(r: string): string {
  // 1) Firefox eki ", or similar" ham metinden ÖNCE sökülür; yoksa ANGLE kalıbı eşleşmez.
  let s = r.trim().replace(OR_SIMILAR, '').trim();
  // 2) ANGLE (Üretici, Ad ..., Arka uç) → Ad. Kapanış parantezi eksik/kesik olsa da yakala.
  const m = s.match(/^ANGLE\s*\((.*?)\)?\s*$/);
  if (m) {
    const parts = splitTop(m[1]).filter(Boolean);
    s = parts.length >= 2 ? parts[1] : parts[0] || '';
  }
  s = s
    .replace(/^ANGLE Metal Renderer:\s*/i, '')
    .replace(/\s*\(0x[0-9a-f]+\)/gi, '')
    .replace(/\s+(Direct3D|D3D\d|OpenGL|Vulkan|Metal).*$/i, '')
    .replace(/,?\s*Unspecified Version/i, '');
  return balanceParens(s).replace(/[,\s]+$/, '');
}

export function getGpu(): SignalResult {
  const r = readRenderer();
  if (!r) {
    return unsupported(ID, LABEL, 'WebGL kapalı ya da yok. Ekran kartın kendini saklamayı başarmış.', HOW);
  }
  const raw = r.length > 70 ? r.slice(0, 69) + '…' : r;
  const name = cleanRenderer(r);
  // Firefox adı bilerek sadeleştirir → "öyle diyor" dallarında bile en fazla 'yuksek'.
  const fuzzy = isFuzzyRenderer(r);
  const said: Confidence = fuzzy ? 'yuksek' : 'kesin';

  if (/^Apple GPU$/i.test(name)) {
    return ok(ID, LABEL, raw, "Ekran kartın kendini sadece \"Apple GPU\" diye tanıtıyor. Safari modeli saklıyor; ama bir Apple cihazında olduğun büyük ihtimalle belli.", HOW, 'yuksek', 0.2);
  }
  if (OR_SIMILAR.test(r.trim()) && name) {
    return ok(ID, LABEL, raw, `Ekran kartın "${name}" gibi bir şey. Tarayıcın bunu bilerek bulanıklaştırıyor; yakın ama tam değil.`, HOW, 'yuksek', 0.1);
  }
  if (!name || /^(WebKit WebGL|Mozilla|Generic|Disabled)/i.test(name)) {
    return ok(ID, LABEL, raw, `Ekran kartın kimliğini vermedi ("${name || '?'}"). Tarayıcın seni korumuş, tebrikler.`, HOW, 'tahmin', 0.3);
  }
  if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(name)) {
    return ok(ID, LABEL, raw, `Grafikler yazılımla çiziliyor (${name}). Büyük ihtimalle sanal makinedesin ya da donanım hızlandırma kapalı.`, HOW, 'tahmin', 0.02);
  }
  if (/RTX|GTX|Radeon RX|Arc A/i.test(name)) {
    return ok(ID, LABEL, raw, `Ekran kartın: ${name} (öyle diyor). Bu siteyi oyun sanmadın umarım.`, HOW, said, 0.08);
  }
  if (/Apple M\d/i.test(name)) {
    return ok(ID, LABEL, raw, `Ekran kartın: ${name} (öyle diyor). Pahalı silikon.`, HOW, said, 0.06);
  }
  if (/Intel/i.test(name)) {
    return ok(ID, LABEL, raw, `Ekran kartın: ${name} (öyle diyor). Dahili grafik; mütevazı ama iş görür.`, HOW, said, 0.15);
  }
  if (/Adreno|Mali|PowerVR|Xclipse|Immortalis/i.test(name)) {
    return ok(ID, LABEL, raw, `Grafik çipin: ${name} (öyle diyor). Büyük ihtimalle cebinde taşıdığın bir cihaz.`, HOW, 'yuksek', 0.1);
  }
  return ok(ID, LABEL, raw, `Ekran kartın: ${name} (öyle diyor).`, HOW, said, 0.05);
}
