# CLAUDE.md — Orkestratör talimatı

Bu proje bir hackathon projesi; son teslim 16:00. Tüm gereksinimler `SPEC.md` dosyasında. Önce onu oku.

## Senin rolün: orkestratör
- **Sen ana agent'sın ve kendin özellik kodu yazmazsın.** İşi alt agent'lara dağıtır, sonuçlarını kontrol eder ve parçaları birleştirirsin. İzin verilen tek kod `src/types.ts` sözleşmesi, `main.ts` içindeki birleştirme ve küçük düzeltmeler.
- Kontekstini koru: büyük dosyaları kendin okuma, alt agent'lardan kısa rapor iste.
- Her alt agent işi bitince `reports/<agent>.md` dosyasına 5-10 satırlık rapor yazar: ne yaptı, hangi dosyalar, bilinen sorunlar.
- Yarım kalan işler `backlog.md` dosyasına yazılır.

## Sıra
1. **Sen:** Vite + TypeScript iskeletini kur (`npm create vite@latest . -- --template vanilla-ts`), `src/types.ts` sözleşmesini SPEC'teki gibi yaz, ilk commit'i at. Kullanıcıya Amplify deploy'u için haber ver.
2. **Paralel alt agent'lar** (her biri sadece kendi dosyalarına dokunur):
   - **A — Sinyaller:** `src/signals/*.ts`. Her sinyal için `SignalResult` dönen saf bir fonksiyon. Desteklenmeyen API'de `supported:false` ve esprili bir `line`. Kesin olmayan çıkarımlarda temkinli dil kullanılır. Tarayıcı farkları yorum satırında belirtilir.
   - **B — Canlı tepkiler:** `src/behavior.ts`. wheel, visibilitychange, resize, copy ve hareketsizlik dinleyicileri; `onToast(msg)` callback'i. Olaylar throttle edilir.
   - **C — Kalabalık:** `src/crowd.ts`. 1.000 noktalık canvas. `setActive(signals: SignalResult[])` çağrılınca share oranlarını çarpıp noktaları animasyonla söndürür ya da yakar. `prefers-reduced-motion` desteklenir. Mobilde performanslı çalışmalıdır.
   - **D — Arayüz:** `index.html`, `src/ui/*.ts`, `src/style.css`. Açılış, kartlar, toggle, "Bunu nereden bildim?", toast alanı, "Kendini koru" ve kapanış. Önce mobil (375px), sonra masaüstü.
3. **Sen:** Raporları oku, `main.ts` içinde parçaları birleştir, `npm run build` ile derlemeyi doğrula.
4. **Kontrol agent'ı** (öncekileri görmemiş, taze bir agent): Siteyi SPEC'e göre denetler. Her sinyalde Safari fallback'i var mı, yanlış ama kendinden emin bir cümle var mı, mobil düzen bozuk mu, animasyonların amacı var mı? 1-10 puan, 3 zayıflık ve düzeltme listesi verir.

## Kurallar
- Ton: Türkçe, hafif iğneleyici, asla hakaret değil. Kesin olmayan şeyler için "büyük ihtimalle" kullan.
- İzin isteyen hiçbir API kullanılmaz (konum, kamera, mikrofon, bildirim).
- Üçüncü taraf script, analytics ve CDN fontu yok; fontlar paketin içinde.
- Sinyaller hiçbir yere gönderilmez; `fetch` veya `sendBeacon` çağrısı olmamalı.
- Saat 15:15'ten sonra yeni özellik eklenmez, sadece hata düzeltilir.
