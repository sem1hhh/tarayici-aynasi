# Agent C — Kalabalık (src/crowd.ts)
- API: `createCrowd(canvas, { onCount })` -> `{ setActive(signals), destroy() }`. Ek olarak saf `computeRemaining(signals)` export edildi.
- Kalan = max(1, round(1000 × Π clamp01(share))). Sabit tohumlu (mulberry32) karıştırma ile her noktaya deterministik sıra; rank 0 = "sen". Tek kalınca "sen" noktası vurgu rengiyle büyür, parlar ve ince halka alır. `--accent` CSS değişkeni okunur, yoksa #ff7a1a.
- `onCount(remaining, 1000)`: oluşturulurken bir kez (1000) ve sonra yalnızca değer değişince, setActive içinde hemen çağrılır (animasyonu beklemez).
- Animasyon: 750 ms easeInOut, soldan sağa 300 ms dalga + 120 ms jitter. Sönük nokta %10 alfa ve küçük yarıçapla görünür kalır. reduced-motion: anında geçiş; matchMedia değişimi dinleniyor (eski Safari için addListener fallback'i var).
- Boyut: ResizeObserver (yoksa window resize), DPR en fazla 2, ızgara en-boy oranına göre en büyük hücreyi seçer (375×90 için yaklaşık 64×16, r≈1.8px), son satır ortalanır. Canvas arka planı şeffaf; panel arka planını UI verir.
- Performans: typed array'ler, alfa 12 kovaya ayrılıyor (kova başına tek path ve fill). rAF yalnızca animasyon sırasında çalışır. `document.hidden` iken çizilmez, görünür olunca son hali çizer.
- Bilinen: Gerçek cihazda görsel test yapılmadı, yalnızca `tsc` temiz. Canvas'ın CSS boyutu 0 ise hiçbir şey çizilmez (UI'nın yükseklik vermesi gerekir).
- Backlog: "sen" noktası için sürekli nabız efekti yok (rAF'i durdurma kuralı yüzünden bilinçli olarak eklenmedi).
