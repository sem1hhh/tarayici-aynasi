# Backlog

## Test (öncelikli)
- Gerçek cihaz testi: iOS Safari, Android Chrome, macOS Safari, Firefox (A, D). Hiçbir modül gerçek tarayıcıda elle denenmedi; sadece headless Chrome 375px duman testi yapıldı.
- iOS Safari'de safe-area ve 100svh davranışı (D).
- macOS'ta fare tekerleği kesirli deltaY üretip touchpad sanılabilir; cümle temkinli (B).

## Bilinen kısıtlar
- `share` oranları temsili, gerçek istatistikle kalibre edilmedi (A).
- Throttle'a takılan visibility/resize/copy toast'ları düşüyor, tekrar denenmiyor (B).
- Saate bağlı cümleler sayfa açıkken güncellenmiyor (A).

## Bilinçli olarak eklenmeyenler
- "Sen" noktası için sürekli nabız efekti (rAF boştayken durur) (C).
- Sayaç değişiminde sayı animasyonu (D).

## Orkestratör notu
- Kalabalık hesabı saf çarpımdan "kapalı bit / toplam bit" doğrusal ölçeğine çevrildi (kullanıcı kararı): saf çarpımda tek sinyal kapatmak kalabalığı 1'de bırakıyordu. Dil kapalı → ~197 nokta. Jüriye "temsilidir" diye anlatılmalı.
- Kontrol denetimi (`reports/kontrol.md`, 7/10): P0 ve P1'in tümü düzeltildi (F1, F2 raporları). P2'lerden sadece favicon yapıldı; diğer P2'ler raporda dosya:satır ile duruyor.
- Doğrulanmadı: masaüstünde "sen" noktasının ortaya taşınması (sadece koddan), behavior zoom tespiti (sahte window ile Node'da), tümü gerçek Safari/Firefox'ta.

## Yükseltme turu (14:05) — S1, S2, U, T
- Gerçek cihazda denenmedi: dil+klavye (`getLayoutMap`, yalnız Chromium), ses listesi (iOS Safari / Android), kamera/mikrofon listesi (Safari izinsiz boş dönebilir → kart "desteklenmiyor"), yazma testi (sadece sentetik olaylar).
- Cihaz modeli tablosu yalnızca varsayılan macOS ölçeklerini ve emin olunan iPhone çözünürlüklerini içeriyor; farklı ölçekte genel cümleye düşer (S1).
- Yazma testi büyük I/İ ayrımını ölçmüyor (T).
- Sansür şeridinin satır satır hali `1lh` birimine dayanıyor; iOS Safari < 16.4'te tek siyah blok (U).
- Konum: ipinfo.io, tek istek, 3 sn timeout; kampüs ağında (ULAKNET) şehir yanlış çıkabilir — cümle temkinli (S2).
- CLAUDE.md'deki "fetch olmamalı" kuralı, kullanıcının konum istisnasıyla çelişiyor; kural metni henüz güncellenmedi.

## Devir notu (Codex'e, 14:05)
1. Yayındaki son commit `eb9fcaa` (main, push edildi): gizli dosya kimliği + sansür şeritleri, çıkarım cümleleri, her sinyale özel `offLine`, 4 yeni sinyal, Türkçe yazma testi, ipinfo.io konum kartı (tek ağ isteği).
2. Sözleşme `src/types.ts` (`offLine` zorunlu, `network?`); birleştirme `src/main.ts`'te (yerel sinyaller + `fetchKonum` + `mountTypingTest`, kalabalık yalnız görünen kartlarla daralır, bit oranıyla doğrusal ölçek).
3. Doğrulama: `npm run build` temiz; headless Chrome 375px'te 15 kart, konum kartı ve yazma testi çiziliyor, JS hatası yok. Gerçek iPhone/Android/Safari/Firefox testi YAPILMADI.
4. Başlatılmayanlar: yeni kontrol agent'ı turu; CLAUDE.md'deki "fetch olmamalı" kuralının konum istisnasına göre güncellenmesi (kullanıcı kararı bekliyor).
5. Ajan raporları `reports/` altında (A, B, C, D, kontrol, F1, F2, S1, S2, U, T); bilinen riskler bu dosyanın yukarısında.
