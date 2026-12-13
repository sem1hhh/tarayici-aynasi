// Canlı davranış tepkileri: kullanıcının sayfadaki hareketlerine kısa toast mesajlarıyla tepki verir.
// Hiçbir veri saklanmaz/gönderilmez; izin isteyen API ve pano okuma yoktur. Toast çizimi UI'ın işidir,
// burada yalnızca onToast(msg) çağrılır.

type Kind = 'wheel-touchpad' | 'wheel-mouse' | 'away' | 'resize' | 'rotate' | 'copy' | 'idle';

const SAME_KIND_GAP_MS = 8000; // aynı türden iki mesaj arası en az
const ANY_GAP_MS = 2500; // herhangi iki mesaj arası en az (fazlası düşürülür, kuyruk yok)
const IDLE_MS = 20000; // hareketsizlik eşiği
const IDLE_CHECK_MS = 1000;
const RESIZE_DEBOUNCE_MS = 500;
const AWAY_MIN_MS = 2000; // daha kısa sekme ayrılıklarında sessiz kal
const RESIZE_SIGNIFICANT = 0.15; // yükseklikte anlamlı değişim oranı
const TOUCHPAD_HITS = 4; // art arda kaç "yumuşak" wheel olayı touchpad sayılır
const MOUSE_HITS = 2; // art arda kaç "tam adım" wheel olayı fare sayılır

export function startBehavior(onToast: (msg: string) => void): () => void {
  const now = () => performance.now();
  const lastByKind = new Map<Kind, number>();
  let lastAny = -Infinity;

  /** Mesajı gösterir; throttle nedeniyle düşürülürse false döner. */
  function emit(kind: Kind, msg: string): boolean {
    const t = now();
    if (t - lastAny < ANY_GAP_MS) return false;
    const prev = lastByKind.get(kind);
    if (prev !== undefined && t - prev < SAME_KIND_GAP_MS) return false;
    lastAny = t;
    lastByKind.set(kind, t);
    try {
      onToast(msg);
    } catch {
      /* UI hatası davranış modülünü düşürmesin */
    }
    return true;
  }

  const passive: AddEventListenerOptions = { passive: true };
  const cleanups: Array<() => void> = [];
  function on(target: EventTarget, type: string, fn: EventListener, opts: AddEventListenerOptions = passive) {
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  }

  // ---------- Hareketsizlik ----------
  let lastActivity = now();
  let idleFired = false;
  const markActive = () => {
    lastActivity = now();
    idleFired = false;
  };
  for (const type of ['pointermove', 'keydown', 'touchstart', 'wheel']) on(window, type, markActive);
  // scroll kabarcıklanmaz; iç kaydırılabilir alanları da yakalamak için capture.
  on(document, 'scroll', markActive, { passive: true, capture: true });

  const idleTimer = window.setInterval(() => {
    if (document.hidden || idleFired) return; // gizli sekmede sayma, tekrar tekrar sorma
    if (now() - lastActivity >= IDLE_MS) {
      // Throttle yüzünden düşerse bir sonraki saniye tekrar dener.
      if (emit('idle', 'Orada mısın?')) idleFired = true;
    }
  }, IDLE_CHECK_MS);
  cleanups.push(() => window.clearInterval(idleTimer));

  // ---------- Wheel: touchpad / fare tahmini ----------
  // Tarayıcı farkları:
  // - macOS Safari/Chrome touchpad: deltaMode 0, küçük ve çoğu zaman kesirli deltaY.
  // - Windows Chrome/Edge fare tekerleği: deltaMode 0, ±100 (veya DPI'ya göre ±120) katları.
  // - Firefox fare tekerleği: çoğunlukla deltaMode 1 (satır), deltaY ±3 civarı.
  // - macOS'ta fare tekerleği ivmelenmeyle küçük/kesirli değer de üretebilir; bu yüzden dil temkinli.
  let touchpadDone = false;
  let mouseDone = false;
  let softStreak = 0;
  let stepStreak = 0;
  on(window, 'wheel', ((e: WheelEvent) => {
    const dy = e.deltaY;
    if (dy === 0) return;
    const abs = Math.abs(dy);
    const isStep =
      e.deltaMode === 1 || (e.deltaMode === 0 && Number.isInteger(dy) && abs >= 50 && (abs % 100 === 0 || abs % 120 === 0));
    const isSoft = e.deltaMode === 0 && !isStep && (!Number.isInteger(dy) || abs < 10);

    if (isSoft) {
      stepStreak = 0;
      softStreak++;
      if (!touchpadDone && softStreak >= TOUCHPAD_HITS) {
        if (emit('wheel-touchpad', 'Kaydırman çok yumuşak, büyük ihtimalle touchpad.')) touchpadDone = true;
      }
    } else if (isStep) {
      softStreak = 0;
      stepStreak++;
      if (!mouseDone && stepStreak >= MOUSE_HITS) {
        if (emit('wheel-mouse', 'Tık tık kaydırıyorsun. Büyük ihtimalle klasik bir fare tekerleği.')) mouseDone = true;
      }
    } else {
      softStreak = 0;
      stepStreak = 0;
    }
  }) as EventListener);

  // ---------- Sekme görünürlüğü ----------
  let hiddenAt: number | null = document.hidden ? now() : null;
  on(document, 'visibilitychange', () => {
    if (document.hidden) {
      hiddenAt = now();
      return;
    }
    // Geri döndü: gizli geçen süre hareketsizliğe sayılmasın.
    markActive();
    if (hiddenAt === null) return;
    const away = now() - hiddenAt;
    hiddenAt = null;
    if (away < AWAY_MIN_MS) return;
    const sec = Math.round(away / 1000);
    let msg: string;
    if (sec < 60) {
      msg = `Nereye gittin? ${sec} saniye yoktun.`;
    } else {
      const min = Math.round(sec / 60);
      msg = min >= 60 ? 'Nereye gittin? Bir saatten fazla yoktun. Özledik sanma.' : `Nereye gittin? ${min} dakika yoktun.`;
    }
    emit('away', msg);
  });

  // ---------- Resize / döndürme ----------
  // Mobilde adres çubuğunun açılıp kapanması ve sanal klavye yalnızca yüksekliği değiştirip resize tetikler;
  // bunları saymamak için dokunmatik cihazlarda sadece genişlik değişimine, diğerlerinde genişliğe veya
  // >%15 yükseklik değişimine bakılır. Döndürme en-boy oranının tersine dönmesinden (ve varsa
  // orientationchange / screen.orientation change olayından) anlaşılır.
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  let baseW = window.innerWidth;
  let baseH = window.innerHeight;
  let rotateHint = false;
  let resizeTimer: number | undefined;

  const handleResize = () => {
    resizeTimer = undefined;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dw = w - baseW;
    const dh = h - baseH;
    const flipped = baseW !== baseH && w !== h && baseW > baseH !== w > h;
    const rotated = rotateHint || (coarse && flipped && dw !== 0); // masaüstünde pencereyi dikey sürüklemek döndürme sayılmaz
    rotateHint = false;

    const widthChanged = dw !== 0;
    const heightSignificant = !coarse && baseH > 0 && Math.abs(dh) / baseH > RESIZE_SIGNIFICANT;

    if (rotated) {
      baseW = w;
      baseH = h;
      emit('rotate', 'Telefonu çevirdin. Ekran döndü, sen hâlâ aynı kişisin.');
      return;
    }
    if (!widthChanged && !heightSignificant) {
      // Adres çubuğu gibi küçük oynamalar: tabanı güncelle ama konuşma.
      baseH = h;
      return;
    }
    const grew = w * h > baseW * baseH;
    baseW = w;
    baseH = h;
    emit(
      'resize',
      grew
        ? 'Pencereyi büyüttün. Daha iyi görmek için mi, daha iyi görünmek için mi?'
        : 'Pencereyi küçültmek seni gizlemez.',
    );
  };

  on(window, 'resize', () => {
    if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(handleResize, RESIZE_DEBOUNCE_MS);
  });
  cleanups.push(() => {
    if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
  });

  const markRotate = () => {
    rotateHint = true;
  };
  // screen.orientation: Chrome/Firefox/Safari 16.4+; orientationchange: eski iOS Safari (kullanımdan kalkıyor).
  if (typeof screen !== 'undefined' && screen.orientation && 'addEventListener' in screen.orientation) {
    on(screen.orientation, 'change', markRotate);
  } else if ('onorientationchange' in window) {
    on(window, 'orientationchange', markRotate);
  }

  // ---------- Kopyalama ----------
  // Pano OKUNMAZ; yalnızca olayın gerçekleştiği bilinir.
  on(document, 'copy', () => {
    emit('copy', 'Kopyaladın. Ne kopyaladığını da görebilirdim.');
  });

  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    for (const fn of cleanups) fn();
    cleanups.length = 0;
  };
}
