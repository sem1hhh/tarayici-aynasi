import { text } from '../copy/mobileText';
import type { SignalResult } from '../types';
import { guard, isIOSLike, mq, ok, ua, unsupported } from './util';

export function isMobile(): boolean {
  return isIOSLike() || /Android|Mobi/i.test(ua())
    || (mq('(pointer: coarse)') === true && mq('(hover: hover)') === false);
}

const SAFE_AREA = 'guvenli-alan';
const SAFE_LABEL = text.safeAreaLabel;
const SAFE_HOW = text.safeAreaHow;

export function getSafeArea(): SignalResult {
  return guard(SAFE_AREA, SAFE_LABEL, () => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;inset:0 auto auto 0;padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)';
    document.body.append(probe);
    const style = getComputedStyle(probe);
    const [top, left, right] = [style.paddingTop, style.paddingLeft, style.paddingRight].map(parseFloat);
    probe.remove();
    const raw = text.insets(top, left, right);
    const reserve = Math.max(top, left, right);
    if (reserve === 0 || !Number.isFinite(reserve)) {
      return unsupported(SAFE_AREA, SAFE_LABEL, text.noInsets, SAFE_HOW, raw);
    }
    const line = text.safeArea(reserve, /iPhone/i.test(ua()));
    return ok(SAFE_AREA, SAFE_LABEL, raw, line, SAFE_HOW, 'tahmin', 0.4);
  });
}

type InApp = { name: string; from: string; marker: RegExp };

const APPS: InApp[] = [
  { name: text.instagram, from: text.instagramDan, marker: /\bInstagram(?:[\s/;\])]|$)/i },
  { name: text.whatsapp, from: text.whatsappTan, marker: /\bWhatsApp(?:[\s/;\])]|$)/i },
  { name: text.linkedin, from: text.linkedinDen, marker: /\bLinkedIn(?:App|AppId)?(?:[\s/;\])]|$)/i },
  { name: 'X', from: text.xTen, marker: /\b(?:Twitter(?:Android|iPhone|iPad)?|XApp)(?:[\s/;\])]|$)/i },
];

function getInAppBrowser(): SignalResult {
  const id = 'uygulama-ici';
  const label = text.uygulamaIciTarayici;
  const how = text.inAppHow;
  const value = ua();
  const app = APPS.find(({ marker }) => marker.test(value));
  if (!app) return unsupported(id, label, text.inAppMissing, how);
  const marker = value.match(app.marker)?.[0].trim() ?? app.name;
  return ok(id, label, `${app.name} · UA: ${marker}`, text.inApp(app.name, app.from), how, 'yuksek', 0.12);
}

function getSystemTextSize(): SignalResult {
  const id = 'sistem-yazi';
  const label = text.sistemYaziBoyutu;
  const how = text.systemFontHow;
  if (!CSS.supports('font', '-apple-system-body')) {
    return unsupported(id, label, text.systemFontUnavailable, how);
  }
  const probe = document.createElement('span');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;font:-apple-system-body;-webkit-text-size-adjust:100%';
  document.body.append(probe);
  const size = parseFloat(getComputedStyle(probe).fontSize);
  probe.remove();
  if (!Number.isFinite(size) || size <= 0) {
    return unsupported(id, label, text.systemFontUnreadable, how);
  }
  const raw = text.px(size);
  return ok(id, label, raw, text.systemSize(raw), how, 'yuksek', size === 17 ? 0.7 : 0.15);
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
  const label = text.mobilSistemSurumu;
  const how = text.versionHow;
  const userAgent = ua();
  const apple = isIOSLike();
  const os = apple ? (/iPad|Macintosh/.test(userAgent) ? 'iPadOS' : 'iOS') : 'Android';
  const version = apple
    ? userAgent.match(/\b(?:CPU(?: iPhone)? OS|iPhone OS) (\d+(?:_\d+)*)/i)?.[1]?.replaceAll('_', '.')
    : await androidVersion(userAgent);
  if (!version) return unsupported(id, label, text.versionMissing(os), how, os);
  const raw = `${os} ${version}`;
  return ok(id, label, raw, text.version(raw), how, 'yuksek', 0.2);
}

export async function collectMobileSignals(): Promise<SignalResult[]> {
  if (!isMobile()) return [];
  const results = [getSafeArea(), guard('uygulama-ici', text.uygulamaIciTarayici, getInAppBrowser)];
  if (isIOSLike()) results.push(guard('sistem-yazi', text.sistemYaziBoyutu, getSystemTextSize));
  if (isIOSLike() || /Android/i.test(ua())) results.push(await getMobileVersion());
  return results;
}

export function getGrip(left: number, right: number, center: number): SignalResult {
  const total = left + right + center;
  const rightHand = right > left;
  const count = Math.max(left, right);
  const dominant = count / total >= 0.7;
  const raw = text.tapCounts(total, left, right, center);
  const line = dominant
    ? text.dominantGrip(total, count, rightHand)
    : text.mixedGrip(total, left, right, center);
  return ok('tutus', text.telefonuTutus, raw, line,
    text.gripHow,
    'tahmin', dominant ? (rightHand ? 0.65 : 0.2) : 1);
}

export function getReadingPace(pixelsPerSecond: number, viewportHeight: number): SignalResult {
  const speed = Math.round(pixelsPerSecond);
  const screensPerSecond = speed / viewportHeight;
  const fast = screensPerSecond >= 1.5;
  const slow = screensPerSecond < 0.55;
  const raw = text.pxSn(speed);
  const line = fast
    ? text.fastScroll(speed)
    : slow
      ? text.slowScroll(speed)
      : text.steadyScroll(speed);
  return ok('okuma', text.kaydirmaTemposu, raw, line,
    text.paceHow,
    'tahmin', fast ? 0.35 : slow ? 0.25 : 0.4);
}
