import type { SignalResult } from '../types';
import { ok, unsupported } from './util';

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

export function cleanRenderer(r: string): string {
  let s = r.trim();
  const m = s.match(/^ANGLE \((.*)\)$/);
  if (m) {
    const parts = m[1].split(', ');
    s = parts.length >= 2 ? parts[1] : parts[0];
  }
  return s
    .replace(/^ANGLE Metal Renderer:\s*/, '')
    .replace(/\s*\(0x[0-9a-f]+\)/i, '')
    .replace(/\s+(Direct3D|OpenGL|Vulkan|Metal).*$/i, '')
    .replace(/,?\s*Unspecified Version/i, '')
    .trim();
}

export function getGpu(): SignalResult {
  const r = readRenderer();
  if (!r) {
    return unsupported(ID, LABEL, 'WebGL kapalı ya da yok. Ekran kartın kendini saklamayı başarmış.', HOW);
  }
  const raw = r.length > 70 ? r.slice(0, 69) + '…' : r;
  const name = cleanRenderer(r);

  if (/^Apple GPU$/i.test(name)) {
    return ok(ID, LABEL, raw, "Ekran kartın kendini sadece \"Apple GPU\" diye tanıtıyor. Safari modeli saklıyor; ama bir Apple cihazında olduğun büyük ihtimalle belli.", HOW, 'yuksek', 0.2);
  }
  if (/or similar/i.test(name)) {
    return ok(ID, LABEL, raw, `Ekran kartın "${name.replace(/,?\s*or similar/i, '')}" gibi bir şey. Tarayıcın bunu bilerek bulanıklaştırıyor; yakın ama tam değil.`, HOW, 'tahmin', 0.1);
  }
  if (!name || /^(WebKit WebGL|Mozilla|Generic|Disabled)/i.test(name)) {
    return ok(ID, LABEL, raw, `Ekran kartın kimliğini vermedi ("${name || '?'}"). Tarayıcın seni korumuş, tebrikler.`, HOW, 'tahmin', 0.3);
  }
  if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(name)) {
    return ok(ID, LABEL, raw, `Grafikler yazılımla çiziliyor (${name}). Büyük ihtimalle sanal makinedesin ya da donanım hızlandırma kapalı.`, HOW, 'tahmin', 0.02);
  }
  if (/RTX|GTX|Radeon RX|Arc A/i.test(name)) {
    return ok(ID, LABEL, raw, `Ekran kartın: ${name} (öyle diyor). Bu siteyi oyun sanmadın umarım.`, HOW, 'kesin', 0.08);
  }
  if (/Apple M\d/i.test(name)) {
    return ok(ID, LABEL, raw, `Ekran kartın: ${name} (öyle diyor). Pahalı silikon.`, HOW, 'kesin', 0.06);
  }
  if (/Intel/i.test(name)) {
    return ok(ID, LABEL, raw, `Ekran kartın: ${name} (öyle diyor). Dahili grafik; mütevazı ama iş görür.`, HOW, 'kesin', 0.15);
  }
  if (/Adreno|Mali|PowerVR|Xclipse|Immortalis/i.test(name)) {
    return ok(ID, LABEL, raw, `Grafik çipin: ${name} (öyle diyor). Büyük ihtimalle cebinde taşıdığın bir cihaz.`, HOW, 'kesin', 0.1);
  }
  return ok(ID, LABEL, raw, `Ekran kartın: ${name} (öyle diyor).`, HOW, 'kesin', 0.05);
}
