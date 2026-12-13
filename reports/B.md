# Agent B — Canlı tepkiler
- Dosya: `src/behavior.ts`. API: `startBehavior(onToast) => stop()`. stop tüm dinleyicileri, interval'i ve debounce timer'ını temizler. `npx tsc --noEmit` temiz.
- Throttle: aynı tür 8 sn, herhangi iki toast arası 2.5 sn. Fazlası düşürülür, kuyruk yok. Dinleyicilerin hepsi `passive`.
- wheel: art arda 4 "yumuşak" olay (deltaMode 0 ve kesirli ya da |dy|<10) → touchpad cümlesi. Art arda 2 "tam adım" (deltaMode 1 ya da 100/120 katı, |dy|>=50) → fare cümlesi. İkisi de oturumda en fazla bir kez.
- visibilitychange: 2 sn altı sessiz, 60 sn altı "N saniye", sonrası "N dakika", 60 dk üstü ayrı cümle. Dönüşte hareketsizlik sayacı sıfırlanır.
- resize: 500 ms debounce. Dokunmatik cihazda (pointer: coarse) yalnızca genişlik değişimi sayılır (adres çubuğu ve klavye yok sayılır). Masaüstünde genişlik değişimi ya da >%15 yükseklik değişimi sayılır. Büyütme ve küçültme için ayrı cümle var. Döndürme `screen.orientation` change, yoksa `orientationchange` ya da dokunmatikte en-boy oranının tersine dönmesiyle algılanır.
- copy: yalnızca olay dinlenir, pano okunmaz. Hareketsizlik: 1 sn'lik interval, 20 sn eşik. Sekme gizliyken sayılmaz, yeni etkinlik olana kadar tekrar sormaz.
- Bilinen sorunlar: macOS'ta fare tekerleği ivmeyle kesirli değer üretebilir, bu yüzden "büyük ihtimalle touchpad" yanlış çıkabilir (dil temkinli). Hareket bildiren olaylar throttle'a takılırsa düşer; hareketsizlik ve wheel uyarıları ise bir sonraki fırsatta tekrar denenir.
- Backlog: yok.
