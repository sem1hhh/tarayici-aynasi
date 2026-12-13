import type { SignalResult } from '../types';
import { guard, isIOSLike, mq, ok, ua, unsupported } from './util';

export function isMobile(): boolean {
  return isIOSLike() || /Android|Mobi/i.test(ua())
    || (mq('(pointer: coarse)') === true && mq('(hover: hover)') === false);
}

const SAFE_AREA = 'guvenli-alan';
const SAFE_LABEL = 'Çentik / Dynamic Island';
const SAFE_HOW = 'CSS env(safe-area-inset-top) ve yan boşlukları ölçer. Bunlar tarayıcının içerik için ayırdığı alanı gösterir; çentik ile Dynamic Island arasındaki farkı söylemez.';

export function getSafeArea(): SignalResult {
  return guard(SAFE_AREA, SAFE_LABEL, () => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;inset:0 auto auto 0;padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)';
    document.body.append(probe);
    const style = getComputedStyle(probe);
    const [top, left, right] = [style.paddingTop, style.paddingLeft, style.paddingRight].map(parseFloat);
    probe.remove();
    const raw = `üst: ${top} px · sol: ${left} px · sağ: ${right} px`;
    const reserve = Math.max(top, left, right);
    if (reserve === 0 || !Number.isFinite(reserve)) {
      return unsupported(SAFE_AREA, SAFE_LABEL, 'Tarayıcı kesik için boşluk bildirmedi. Çentik burada ipucu bırakmadı.', SAFE_HOW, raw);
    }
    const line = 'Ekranının tepesinde bir ada var. Tarayıcın bile onun etrafından dolaşıyor.';
    return ok(SAFE_AREA, SAFE_LABEL, raw, line, SAFE_HOW, 'tahmin', 0.4);
  });
}

type InApp = { name: string; marker: RegExp };

const APPS: InApp[] = [
  { name: 'Instagram', marker: /\bInstagram(?:[\s/]|$)/i },
  { name: 'WhatsApp', marker: /\bWhatsApp(?:[\s/]|$)/i },
  { name: 'LinkedIn', marker: /\bLinkedIn(?:App|AppId)?(?:[\s/;]|$)/i },
  { name: 'X', marker: /\b(?:Twitter(?:Android|iPhone|iPad)?|XApp)(?:[\s/;]|$)/i },
];

function getInAppBrowser(): SignalResult {
  const id = 'uygulama-ici';
  const label = 'Uygulama içi tarayıcı';
  const how = 'Tarayıcının User-Agent metnindeki uygulama işaretini aradım. Bazı uygulamalar sistem tarayıcısını açar ya da kendi işaretini eklemez.';
  const value = ua();
  const app = APPS.find(({ marker }) => marker.test(value));
  if (!app) return unsupported(id, label, 'User-Agent uygulama adı vermedi. Kimden geldiğin bu kayıtta sır.', how);
  const marker = value.match(app.marker)?.[0].trim() ?? app.name;
  return ok(id, label, `${app.name} · UA: ${marker}`, `Bu linki ${app.name}'dan açtın. Kaydırırken bulmuşsun beni.`, how, 'yuksek', 0.12);
}

function getSystemTextSize(): SignalResult {
  const id = 'sistem-yazi';
  const label = 'Sistem yazı boyutu';
  const how = 'Görünmez bir öğeye font: -apple-system-body uygulayıp tarayıcının hesapladığı CSS piksel değerini okudum. Tarayıcı sistem tercihini sayfaya yansıtıyorsa ölçüm değişir.';
  if (!CSS.supports('font', '-apple-system-body')) {
    return unsupported(id, label, 'Sistem yazı boyutunu Safari saklamış olabilir. Dosyayı hangi puntoda okuyorsun, sır.', how);
  }
  const probe = document.createElement('span');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;font:-apple-system-body;-webkit-text-size-adjust:100%';
  document.body.append(probe);
  const size = parseFloat(getComputedStyle(probe).fontSize);
  probe.remove();
  if (!Number.isFinite(size) || size <= 0) {
    return unsupported(id, label, 'Sistem yazı boyutu bu tarayıcıdan okunmadı. Dosya tek puntoda kaldı.', how);
  }
  const raw = `${size} px`;
  const line = size > 17
    ? 'Telefonunda yazıları büyütmüşsün. Gözlüğü takmaya üşeniyorsun.'
    : `iOS sistem yazısını ${raw} olarak ölçtüm. Dosyanın puntosu bile bir ipucu.`;
  return ok(id, label, raw, line, how, 'yuksek', size === 17 ? 0.7 : 0.15);
}

type AndroidHints = {
  platform?: string;
  getHighEntropyValues?: (keys: string[]) => Promise<{ platformVersion?: string }>;
};

async function androidVersion(userAgent: string): Promise<string | undefined> {
  // Chromium'un daraltılmış Android UA'sı, gerçek sürüm yerine "Android 10; K" verir.
  const reported = userAgent.match(/\bAndroid\s+(\d+(?:\.\d+)*)/i)?.[1];
  if (reported && !/\bAndroid 10; K\b/i.test(userAgent)) return reported;
  const hints = (navigator as Navigator & { userAgentData?: AndroidHints }).userAgentData;
  if (hints?.platform !== 'Android' || !hints.getHighEntropyValues) return;
  // Bu çağrı ağ isteği göndermez. Gömülü tarayıcılar bilgiyi boş bırakabilir.
  let timer = 0;
  try {
    const result = await Promise.race([
      hints.getHighEntropyValues(['platformVersion']),
      new Promise<undefined>((resolve) => { timer = window.setTimeout(resolve, 400); }),
    ]);
    const version = result?.platformVersion;
    return version && /^[1-9]\d*(?:\.\d+)*$/.test(version) ? version : undefined;
  } catch {
    return;
  } finally {
    window.clearTimeout(timer);
  }
}

async function getMobileVersion(): Promise<SignalResult> {
  const id = 'mobil-surum';
  const label = 'Mobil sistem sürümü';
  const userAgent = ua();
  const apple = isIOSLike();
  const os = apple ? (/iPad|Macintosh/.test(userAgent) ? 'iPadOS' : 'iOS') : 'Android';
  const userAgentIOS = userAgent.match(/\b(?:CPU(?: iPhone)? OS|iPhone OS) (\d+(?:_\d+)*)/i)?.[1]?.replaceAll('_', '.');
  const safari = apple ? userAgent.match(/\bVersion\/(\d+(?:\.\d+)*)\b.*\bSafari\//)?.[1] : undefined;
  // Safari 26+ dondurulmuş OS alanı gönderir. Version belirteci sürüm ailesini verir.
  const safariFamily = safari && Number(safari.split('.')[0]) >= 26 && Number(userAgentIOS?.split('.')[0] ?? 0) < 26;
  const how = safariFamily
    ? 'Safari işletim sistemi alanını dondurduğu için User-Agent metnindeki Safari sürümünü kullandım. Güncellik kıyası ana sürüm ailesine dayanıyor.'
    : 'iOS sürümünü User-Agent metninden, Android sürümünü User-Agent ya da cihazda okunan User-Agent Client Hints bilgisinden aldım. Güncellik kıyası ana sürüm ailesine dayanıyor.';
  const version = apple ? (safariFamily ? safari : userAgentIOS) : await androidVersion(userAgent);
  if (!version) return unsupported(id, label, `${os} sürüm numarasını saklamış. Bu haneye dosyada boşluk bıraktım.`, how, os);
  const raw = `${os} ${version}`;
  const major = Number(version.split('.')[0]);
  // Aralık 2026 güncel ana sürümleri: iOS/iPadOS 27, Android 17.
  const current = major >= (apple ? 27 : 17);
  const line = current
    ? `${raw}. Güncellemeleri ertelemeyenlerdensin. Nadir bir tür.`
    : `${raw}'desin. 'Daha sonra hatırlat'a epey basmışsın.`;
  return ok(id, label, raw, line, how, safariFamily ? 'tahmin' : 'yuksek', 0.2);
}

export async function collectMobileSignals(): Promise<SignalResult[]> {
  if (!isMobile()) return [];
  startReadingMeasurement();
  const results = [getSafeArea(), guard('uygulama-ici', 'Uygulama içi tarayıcı', getInAppBrowser)];
  if (isIOSLike()) results.push(guard('sistem-yazi', 'Sistem yazı boyutu', getSystemTextSize));
  if (isIOSLike() || /Android/i.test(ua())) results.push(await getMobileVersion());
  return results;
}

export function getGrip(left: number, right: number, center: number): SignalResult {
  const total = left + right + center;
  const rightHand = right > left;
  const side = rightHand ? 'sağ' : 'sol';
  const count = Math.max(left, right);
  const dominant = count / total >= 0.7;
  const raw = `${total} dokunuş · sol ${left} · sağ ${right} · orta ${center}`;
  const line = dominant
    ? `${rightHand ? 'Sağ' : 'Sol'} başparmağınla geziyorsun. Telefon ${side} elinde; ${rightHand ? 'sol' : 'sağ'} elin ne yapıyor?`
    : `İlk ${total} dokunuşun dağıldı: sol ${left}, sağ ${right}, orta ${center}. Hangi el dosyayı tutuyor, şimdilik belirsiz.`;
  return ok('tutus', 'Telefonu tutuş', raw, line,
    'Tek parmakla kısa dokunuşların ekranın hangi tarafına düştüğünü saydım. Uzanma yönü elini kesin olarak göstermez; ortadaki dokunuşları ayrı saydım.',
    'tahmin', dominant ? (rightHand ? 0.65 : 0.2) : 1);
}

let finishReadingMeasurement: (() => { duration: number; cards: number }) | undefined;

function startReadingMeasurement(): void {
  if (finishReadingMeasurement) return;
  // Canlı kaydırma sinyaliyle aynı dokunma ve 180 ms hareket aralığı kullanılır.
  const idleMs = 180;
  let lastTouchAt = -Infinity;
  let lastScrollAt = -Infinity;
  let lastY = 0;
  let duration = 0;
  const passed = new Set<Element>();

  function touch(event: TouchEvent): void {
    if (!event.isTrusted || event.touches.length !== 1 || (window.visualViewport?.scale ?? 1) > 1.05) return;
    const now = performance.now();
    if (now - lastScrollAt >= idleMs) {
      lastScrollAt = now;
      lastY = Math.max(0, window.scrollY);
    }
    lastTouchAt = now;
  }

  function scroll(): void {
    const now = performance.now();
    const elapsed = now - lastScrollAt;
    if (elapsed >= idleMs && now - lastTouchAt > idleMs) return;
    const y = Math.max(0, window.scrollY);
    if (elapsed < idleMs) {
      duration += elapsed;
      const moved = y - lastY;
      if (moved > 0) {
        document.querySelectorAll('.cards > .card').forEach((card) => {
          const bottom = card.getBoundingClientRect().bottom;
          if (bottom <= 0 && bottom + moved > 0) passed.add(card);
        });
      }
    }
    lastScrollAt = now;
    lastY = y;
  }

  finishReadingMeasurement = () => {
    window.removeEventListener('touchmove', touch);
    window.removeEventListener('scroll', scroll);
    finishReadingMeasurement = undefined;
    return { duration, cards: passed.size };
  };
  window.addEventListener('touchmove', touch, { passive: true });
  window.addEventListener('scroll', scroll, { passive: true });
}

export function getReadingPace(pixelsPerSecond: number, viewportHeight: number): SignalResult {
  const measured = finishReadingMeasurement?.();
  const speed = Math.round(pixelsPerSecond);
  const screensPerSecond = speed / viewportHeight;
  const fast = screensPerSecond >= 1.5;
  const slow = screensPerSecond < 0.55;
  const raw = `${speed} px/sn`;
  const line = fast && measured
    ? `Okumuyorsun, tarıyorsun. ${(measured.duration / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} saniyede ${measured.cards} kart geçtin.`
    : slow
      ? 'Her satırı okuyorsun. Sözleşmeleri de böyle okusan keşke.'
      : `Saniyede ${speed} piksel. Büyük ihtimalle göz gezdirirken bazı satırlarda duruyorsun.`;
  return ok('okuma', 'Kaydırma temposu', raw, line,
    'Dokunarak kaydırdığın süreyi, sayfa hızını ve ekranın üstünden geçen kartları ölçtüm. Okuma tarzı, bu ölçümlere dayanan bir tahmin.',
    'tahmin', fast ? 0.35 : slow ? 0.25 : 0.4);
}
