import type { Confidence, SignalResult } from '../types';
import { detectOS } from './isletimSistemi';
import { browser, ok, unsupported } from './util';

const ID = 'gpu';
const LABEL = 'Ekran kartı';
const HOW = 'Görünmez bir WebGL tuvali açıp `WEBGL_debug_renderer_info` uzantısıyla ekran kartının adını sordum, sonra işletim sisteminle birleştirdim. Tuvali sayfaya eklemedim, işim bitince de kapattım.';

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
    if (os === 'iOS') return ok(ID, LABEL, raw, "Safari ekran kartının adını saklıyor, ama iPhone'da zaten tek seçenek var: Apple'ın kendi çipi. Gizlilik başarılı, sürpriz yok.", HOW, 'yuksek', 0.17);
    if (os === 'iPadOS' || os === 'iPadOS?') return ok(ID, LABEL, raw, "Safari çipin adını saklıyor; iPad'de zaten Apple'ın kendi çipinden başkası olmaz. Model sende kalsın.", HOW, 'yuksek', 0.03);
    return ok(ID, LABEL, raw, 'Safari ekran kartının adını "Apple GPU" diye bulanıklaştırıyor. Bir Apple cihazında olduğun belli; hangisi olduğu değil. Bu turu Safari kazandı.', HOW, 'yuksek', 0.1);
  }
  if (!name || /^(WebKit WebGL|Mozilla|Generic|Disabled)/i.test(name)) {
    return ok(ID, LABEL, raw, 'Ekran kartın kimliğini vermedi. Tarayıcın seni korumuş, tebrikler; ben de bu sefer boş döndüm.', HOW, 'tahmin', 0.3);
  }
  if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(name)) {
    return ok(ID, LABEL, raw, 'Grafikler ekran kartıyla değil, yazılımla çiziliyor. Büyük ihtimalle sanal makinedesin ya da donanım hızlandırma kapalı; ikisi de şüpheli.', HOW, 'tahmin', 0.02);
  }
  const m = name.match(/Apple M(\d+)\s*(Pro|Max|Ultra)?/i);
  if (m) {
    const tier = (m[2] || '').toLowerCase();
    const line = tier === 'max' || tier === 'ultra'
      ? `${m[2]} sınıfı bir Apple çipi. Video mu kurguluyorsun, yoksa alırken "en iyisi olsun" mu dedin?`
      : tier === 'pro'
        ? 'Pro sınıfı bir Apple çipi. Fan sesi duymadan derleme ya da kurgu yapıyorsun, büyük ihtimalle.'
        : "Taban model bir Apple M çipi. Büyük ihtimalle MacBook Air ya da iMac; mantıklı alışveriş, sessiz makine.";
    return ok(ID, LABEL, raw, line, HOW, fuzzy ? 'tahmin' : tier ? 'yuksek' : 'tahmin', tier ? 0.02 : 0.05);
  }
  if (/RTX|GTX|Radeon RX|Arc A|Arc B/i.test(name)) {
    const fresh = /RTX\s*(40|50)\d\d/i.test(name);
    const line = fresh
      ? 'Güncel nesil bir oyuncu kartı. Bu sayfa onun için ısınma turu bile değil; Steam arka planda açık, büyük ihtimalle.'
      : 'Ayrı, oyuncu sınıfı bir ekran kartın var. Bu siteyi oyun sanmadın umarım; kasada RGB ışık var mı, sanırım var.';
    return ok(ID, LABEL, raw, line, HOW, said, fresh ? 0.03 : 0.08);
  }
  if (/Adreno/i.test(name)) {
    if (os === 'Windows') return ok(ID, LABEL, raw, "Windows'ta Qualcomm grafiği: büyük ihtimalle Snapdragon'lu, ARM işlemcili yeni nesil bir dizüstü. Erken benimseyenlerdensin.", HOW, 'tahmin', 0.01);
    return ok(ID, LABEL, raw, "Adreno grafik: büyük ihtimalle Snapdragon işlemcili bir Android. Cebinde Qualcomm taşıyorsun.", HOW, 'tahmin', 0.1);
  }
  if (/Mali|Immortalis|Xclipse|PowerVR/i.test(name)) {
    return ok(ID, LABEL, raw, 'Bu grafik çipi telefon dünyasından: büyük ihtimalle Exynos, MediaTek ya da Tensor işlemcili bir Android. Snapdragon olmadığı kesin gibi.', HOW, 'tahmin', 0.1);
  }
  if (/Radeon/i.test(name)) {
    return ok(ID, LABEL, raw, "İşlemcinin içinde AMD grafiği var: büyük ihtimalle Ryzen'li bir dizüstü ya da kompakt bir masaüstü. Fiyat-performansçısın, sanırım.", HOW, 'tahmin', 0.06);
  }
  if (/Intel/i.test(name)) {
    if (os === 'macOS') return ok(ID, LABEL, raw, "Mac'te Intel grafik: Apple'ın kendi çiplerinden önceki kuşaktan bir Mac, büyük ihtimalle. Emektar ama hâlâ ayakta.", HOW, 'tahmin', 0.02);
    return ok(ID, LABEL, raw, 'Dahili Intel grafik: büyük ihtimalle iş için alınmış, ayrı ekran kartı olmayan bir bilgisayar. Excel\'e yeter, oyuna yetmez.', HOW, 'tahmin', 0.15);
  }
  return ok(ID, LABEL, raw, `Ekran kartın kendini "${name}" diye tanıtıyor. Az rastlanan bir çip; kalabalıktan hemen ayrıldın.`, HOW, 'tahmin', 0.05);
}
