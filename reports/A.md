# Agent A — Sinyaller

- `src/signals/` altında 1–10 numaralı sinyaller yazıldı; her biri `SignalResult` dönen saf fonksiyon: `dil.ts`, `saatDilimi.ts`, `isletimSistemi.ts`, `ekran.ts`, `pencere.ts`, `karanlikMod.ts`, `dokunmatik.ts`, `islemci.ts`, `gpu.ts`, `pil.ts` (+ ortak yardımcılar `util.ts`).
- Giriş: `src/signals/index.ts` → `collectSignals(): Promise<SignalResult[]>` (10 eleman, 1→10 sırası, asla throw etmez; her sinyal `guard` try/catch içinde; pil 1 sn timeout). Tekil `getXxx` fonksiyonları da dışa açık.
- Desteklenmeyen/okunamayan sinyal: `supported:false`, `share:1`, esprili `line`. Cümleler değere göre değişiyor (saat dilimi saatine göre, karanlık mod gece/gündüz, dil sayısı, çekirdek sayısı, pil yüzdesi, GPU ailesi).
- OS tespiti: `userAgentData.platform` (Chromium) → yoksa UA regex (ua-parser-js kullanılmadı, paket küçük kalsın). iPad "Macintosh + maxTouchPoints>1" ile ayrılıyor, `confidence:'tahmin'` ve temkinli cümle.
- Tarayıcı farkları yorumlarda: Safari "Apple GPU" maskesi, Firefox sadeleştirilmiş renderer ("or similar"), Safari/iOS çekirdek sınırlaması, Safari/Firefox/iOS'ta `getBattery` yok (tarayıcıya göre farklı espri), Firefox resistFingerprinting (UTC, en-US, light), Chrome zoom'un pencere oranını etkilemesi.
- `tsc --noEmit` temiz; Chrome/Windows ve iPhone/Safari sahte ortamında mantık kontrolü yapıldı. fetch/sendBeacon yok; WebGL canvas DOM'a eklenmiyor, `WEBGL_lose_context` ile bırakılıyor.
- Bilinen: pencere sinyali DevTools/zoom yüzünden yanılabilir (cümleler "büyük ihtimalle/sanırım" ile); Saat dilimi + saat ile karanlık mod cümleleri o anki saate göre hesaplanır (sayfa açık kaldıkça güncellenmez).

Backlog:
- Gerçek cihaz testi (iOS Safari, Android Chrome, macOS Safari, Firefox) yapılmadı.
- `share` oranları temsili; gerçek istatistikle kalibre edilmedi.
