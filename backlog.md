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
