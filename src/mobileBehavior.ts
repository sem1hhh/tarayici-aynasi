import type { SignalResult } from './types';
import { getGrip, getReadingPace } from './signals/mobile';

const TAP_COUNT = 5;
const TAP_RADIUS = 12;
const SCROLL_IDLE_MS = 180;

export function startMobileBehavior(onSignal: (signal: SignalResult) => void): void {
  const taps = { left: 0, right: 0, center: 0 };
  let tap: { x: number; y: number; start: number } | null = null;
  let tapCount = 0;

  function touchStart(event: TouchEvent): void {
    const touch = event.touches[0];
    tap = event.isTrusted && event.touches.length === 1 && touch
      ? { x: touch.clientX, y: touch.clientY, start: performance.now() }
      : null;
  }

  function cancelTap(): void {
    tap = null;
  }

  function touchMove(event: TouchEvent): void {
    const touch = event.touches[0];
    if (!tap || !touch || Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) <= TAP_RADIUS) return;
    cancelTap();
  }

  function touchEnd(event: TouchEvent): void {
    const sample = tap;
    cancelTap();
    if (!sample || !event.isTrusted || event.touches.length !== 0 || performance.now() - sample.start > 450) return;
    const x = sample.x / window.innerWidth;
    taps[x < 0.43 ? 'left' : x > 0.57 ? 'right' : 'center']++;
    if (++tapCount < TAP_COUNT) return;
    window.removeEventListener('touchstart', touchStart);
    window.removeEventListener('touchmove', touchMove);
    window.removeEventListener('touchcancel', cancelTap);
    window.removeEventListener('touchend', touchEnd);
    onSignal(getGrip(taps.left, taps.right, taps.center));
  }

  window.addEventListener('touchstart', touchStart, { passive: true });
  window.addEventListener('touchmove', touchMove, { passive: true });
  window.addEventListener('touchcancel', cancelTap, { passive: true });
  window.addEventListener('touchend', touchEnd, { passive: true });

  let lastTouchMove = -Infinity;
  let lastScrollAt = 0;
  let lastY = 0;
  let distance = 0;
  let duration = 0;
  let timer = 0;

  function markSwipe(event: TouchEvent): void {
    if (!event.isTrusted || event.touches.length !== 1 || (window.visualViewport?.scale ?? 1) > 1.05) return;
    if (!timer) {
      lastY = Math.max(0, window.scrollY);
      lastScrollAt = performance.now();
    }
    lastTouchMove = performance.now();
  }

  function finishScroll(): void {
    timer = 0;
    const height = window.innerHeight;
    if (distance < height * 0.3 || duration < 160) return;
    window.removeEventListener('touchmove', markSwipe);
    window.removeEventListener('scroll', scroll);
    onSignal(getReadingPace(distance * 1000 / duration, height));
  }

  function scroll(): void {
    const now = performance.now();
    const inBurst = now - lastScrollAt < SCROLL_IDLE_MS;
    if ((!timer || !inBurst) && now - lastTouchMove > SCROLL_IDLE_MS) return;
    const y = Math.max(0, window.scrollY);
    if (inBurst) {
      distance += Math.abs(y - lastY);
      duration += now - lastScrollAt;
    }
    lastY = y;
    lastScrollAt = now;
    window.clearTimeout(timer);
    timer = window.setTimeout(finishScroll, SCROLL_IDLE_MS);
  }

  window.addEventListener('touchmove', markSwipe, { passive: true });
  window.addEventListener('scroll', scroll, { passive: true });
}
