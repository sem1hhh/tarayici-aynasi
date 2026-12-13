import type { Confidence, SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { browser, ok, unsupported } from './util';

const ID = 'gpu';
const LABEL = 'Ekran kartı';
const HOW = 'Görünmez bir WebGL tuvali açıp `WEBGL_debug_renderer_info` ile ekran kartının adını sordum, sonra sisteminle eşleştirdim. Tuvali ekrana bile çizmedim, işim bitince hemen kapattım.';

// Tarayıcı farkları:
// - Safari (macOS + iOS) renderer'ı çoğu zaman sadece "Apple GPU" diye maskeler.
// - Firefox WEBGL_debug_renderer_info'yu kullanımdan kaldırdı; RENDERER zaten "sadeleştirilmiş" bir ad döner
//   (bazen sonunda ", or similar" olur).
// - Chrome ANGLE kullanır: "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x...) Direct3D11 ..., D3D11)" → sadeleştiriyoruz.
// - WebGL kapalıysa / donanım hızlandırma yoksa SwiftShader / llvmpipe gibi yazılım çiziciler görünür.

function readRendererOnce(): string | null {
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

let cached: string | null | undefined;

/** Renderer adını bir kez okur ve saklar (işlemci sinyali de kullanıyor; ikinci WebGL bağlamı açmayalım). Throw etmez. */
export function readRenderer(): string | null {
  if (cached !== undefined) return cached;
  try {
    cached = readRendererOnce();
  } catch {
    cached = null;
  }
  return cached;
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
  const os = detectOS();
  // Firefox adı bilerek sadeleştirir → en fazla 'yuksek'; cümleler zaten çıkarım olduğu için çoğu 'tahmin'.
  const fuzzy = isFuzzyRenderer(r);
  const said: Confidence = fuzzy ? 'tahmin' : 'yuksek';

  if (/^Apple GPU$/i.test(name)) {
    // Safari Intel Mac'te de "Apple GPU" diyebilir → çip neslini iddia etmiyoruz.
    if (os === 'iOS') return ok(ID, LABEL, raw, "Safari ekran kartının adını saklamış ama iPhone'da başka ne olacak, Apple çipi tabii. Güzel çaba Safari, ama sürpriz bozulmadı.", HOW, 'yuksek', 0.17);
    if (os === 'iPadOS' || os === 'iPadOS?') return ok(ID, LABEL, raw, "Safari çip adını gizlemiş; iPad'de zaten Apple'dan başkası olmaz. Tam modeli sende kalsın, hak ettin.", HOW, 'yuksek', 0.03);
    return ok(ID, LABEL, raw, 'Safari ekran kartını "Apple GPU" diye yuvarlıyor. Apple cihazdasın ama hangisi sır. Güzel koruma, bu eli Safari aldı.', HOW, 'yuksek', 0.1);
  }
  if (!name || /^(WebKit WebGL|Mozilla|Generic|Disabled)/i.test(name)) {
    return ok(ID, LABEL, raw, 'Ekran kartın ağzını bıçak açmıyor. Güzel, bu koruma açık. Takdir ettim, ben boş döndüm.', HOW, 'tahmin', 0.3);
  }
  if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(name)) {
    return ok(ID, LABEL, raw, 'Grafikleri ekran kartı değil yazılım çiziyor. Ya sanal makinedesin ya donanım hızlandırmayı kapattın; ikisi de hafif şüpheli.', HOW, 'tahmin', 0.02);
  }
  const m = name.match(/Apple M(\d+)\s*(Pro|Max|Ultra)?/i);
  if (m) {
    const tier = (m[2] || '').toLowerCase();
    const line = tier === 'max' || tier === 'ultra'
      ? `${m[2]} sınıfı Apple çipi mi o? Gerçekten kurgu mu yapıyorsun, yoksa alırken "en pahalısı olsun" mu dedin?`
      : tier === 'pro'
        ? 'Pro sınıfı bir Apple çipi, güzel makine bu arada. Fan sesi duymadan kod derleyip hava atıyorsun, yanılıyorsam söyle.'
        : "Taban model bir Apple M çipi. MacBook Air ya da iMac kokusu var; mantıklı harcama, sessiz keyif.";
    return ok(ID, LABEL, raw, line, HOW, fuzzy ? 'tahmin' : tier ? 'yuksek' : 'tahmin', tier ? 0.02 : 0.05);
  }
  if (/RTX|GTX|Radeon RX|Arc A|Arc B/i.test(name)) {
    const fresh = /RTX\s*(40|50)\d\d/i.test(name);
    const line = fresh
      ? 'Güncel nesil canavar bir oyuncu kartı. Bu sayfa ona çerez bile değil; arka planda Steam açık, bahse girerim.'
      : 'Harici, oyuncu sınıfı bir ekran kartın var. Kasanın içi RGB ışıkla pavyon gibi yanıyordur, itiraf et.';
    return ok(ID, LABEL, raw, line, HOW, said, fresh ? 0.03 : 0.08);
  }
  if (/Adreno/i.test(name)) {
    if (os === 'Windows') return ok(ID, LABEL, raw, "Windows'ta Qualcomm grafiği: Snapdragon'lu yeni nesil ARM laptop bu, bahse girerim. Yeni teknolojiyi herkesten önce denemeden duramıyorsun.", HOW, 'tahmin', 0.01);
    return ok(ID, LABEL, raw, "Adreno grafik: Snapdragon işlemcili bir Android. Cebinde Qualcomm taşıyorsun, fena değil.", HOW, 'tahmin', 0.1);
  }
  if (/Mali|Immortalis|Xclipse|PowerVR/i.test(name)) {
    return ok(ID, LABEL, raw, 'Mobil grafik çipi: Exynos, MediaTek ya da Tensor\'lu bir Android, yanılıyorsam söyle. Snapdragon olmadığı neredeyse kesin.', HOW, 'tahmin', 0.1);
  }
  if (/Radeon/i.test(name)) {
    return ok(ID, LABEL, raw, "İşlemci içi AMD grafiği: Ryzen'li bir laptop ya da mini masaüstü kokusu var. Fiyat-performans hesaplamadan almazsın sen, tuttu mu?", HOW, 'tahmin', 0.06);
  }
  if (/Intel/i.test(name)) {
    if (os === 'macOS') return ok(ID, LABEL, raw, "Mac'te Intel grafik: Apple Silicon öncesi efsane kuşak. Kışın odayı da ısıtıyor mu hâlâ?", HOW, 'tahmin', 0.02);
    return ok(ID, LABEL, raw, 'Dahili Intel grafik: harici kartsız, efendi bir iş bilgisayarı. Excel\'de uçar, oyunda ağlar.', HOW, 'tahmin', 0.15);
  }
  return ok(ID, LABEL, raw, `Ekran kartın kendini "${name}" diye takdim etti. Her köşede rastlanmayan bir çip; kalabalıktan anında fırladın.`, HOW, 'tahmin', 0.05);
}
