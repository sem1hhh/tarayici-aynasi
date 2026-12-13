# Kontrol raporu (bağımsız denetim, 13:35–14:00)

## 1. Puan: 7/10
Safari/Firefox yedek yolları ve hareket azaltma desteği beklenenden sağlam. Puanı düşüren iki şey var: mobilde (demo cihazı) kart belirme ve kalabalık animasyonu kullanıcı daha açılıştayken şeridin arkasında oynayıp bitiyor, birkaç cümle de kesin olmayan bir çıkarımı kesin dille ve "kesin" rozetiyle söylüyor.

## 2. Bulgular (öncelik sırasıyla)

1. **[P0] Mobilde hikâye sırası bozuk: kartlar ve kalabalık, kullanıcı görmeden "tespit" ediliyor.** `src/ui/index.ts:209-217`, `src/style.css:95-96`, `src/main.ts:34-37`
   - Sorun: Açılış bölümü `100svh - 120px` yüksekliğinde, bu yüzden #bulgular'ın üstü sabit şeridin tam arkasında kalıyor (findingsTop=692 = şerit üstü). IntersectionObserver bunu "görünür" sayıyor ve kartlar kaydırmadan önce sırayla açılıyor: 1,5 sn'de 6/10, 2 sn'de 9/10. Kalabalık da daha açılış ekranındayken 1 noktaya inip "Bu kombinasyonda sen varsın." diyor (ekran görüntüsünde doğrulandı).
   - Etkilenen: Tüm mobil tarayıcılar (375 px Chrome'da doğrulandı; iOS Safari'de de aynı düzen). Jüri QR ile telefondan girdiği için bu demonun ana yolu.
   - Öneri: IO'ya şerit yüksekliği kadar `rootMargin: '0px 0px -120px 0px'` ver ya da gösterimi ilk kaydırma/ok tıklamasıyla başlat. `updateCrowd()`'u da gösterim bittiğinde çağır (ya da her kart belirdikçe o sinyali aktif et). Böylece nokta sönmesi kart tespitiyle eşzamanlı olur.

2. **[P0] `src/signals/ekran.ts:35`: "Telefonunun ekranı gözünden keskin" kesin dille ve `kesin` rozetiyle.**
   - Sorun: `dpr >= 3` yalnız telefonlarda olmaz. Retina Mac'te %150 yakınlaştırma ya da Windows'ta %200 ölçek ile yakınlaştırma da 3x verir. Cümle cihazı "telefon" diye kesinleştiriyor, kart rozeti de "kesin".
   - Etkilenen: Yakınlaştırılmış masaüstü Chrome/Edge (sunum sırasında projeksiyonda zoom yapmak çok olası).
   - Öneri: "Piksel yoğunluğu 3x; büyük ihtimalle bir telefondasın…" gibi temkinli yaz ya da `isMobile` benzeri bir kontrolle dala gir.

3. **[P1] Firefox'un bulanıklaştırılmış GPU adı bozuk ve "kesin" görünüyor.** `src/signals/gpu.ts:32-45, 58, 67-68`
   - Sorun: Firefox/Windows'ta renderer `ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar` biçiminde geliyor. Sondaki ", or similar" yüzünden `^ANGLE \((.*)\)$` eşleşmiyor ve `Direct3D…` temizliği "or similar"ı da kesiyor. Kart şunu yazıyor: "Ekran kartın: ANGLE (NVIDIA, NVIDIA GeForce GTX 980 (öyle diyor). Bu siteyi oyun sanmadın umarım." Parantez yarım kalıyor, rozet "kesin" (Node'da ve CDP simülasyonunda doğrulandı).
   - Etkilenen: Firefox (Windows ve Linux ANGLE yolu).
   - Öneri: "or similar" kontrolünü `cleanRenderer`'dan ÖNCE ham metin üzerinde yap ve ", or similar" ekini temizlemeden önce sök. Sonra ANGLE ayrıştırmasını uygula.

4. **[P1] `src/signals/pencere.ts:14-16, 32-33`: iPad'e "Telefonda pencere zaten tam ekran" deniyor.**
   - Sorun: `isMobile()` `isIOSLike()` içerdiği için iPad (masaüstü modunda bile) ve Android tabletler bu dala düşüyor. iPad'de Split View veya Stage Manager varken pencere tam ekran DEĞİL. Rozet "yüksek".
   - Etkilenen: iPadOS Safari, Android tablet (iPad simülasyonunda doğrulandı).
   - Öneri: Metni "Telefon/tablette pencere genelde tam ekran…" yap. iPad'de `innerWidth/screen.width` oranı belirgin küçükse "yan yana" dalına izin ver.

5. **[P1] "kesin" rozeti temkinli çıkarımlarla çelişiyor.** `src/ui/cards.ts:98`, `src/signals/ekran.ts:37,51`, `src/signals/pil.ts:53`, `src/signals/islemci.ts:22,29`
   - Sorun: Rozetin title metni "Bu çıkarımdan ne kadar eminim" diyor, ama "Büyük ihtimalle pahalı zevklerin var", "Büyük ihtimalle prize yakın bir yerde oturuyorsun" ve "Ya cihazın emektar ya da tarayıcın gerçek sayıyı saklıyor" (Firefox RFP'de 2 çekirdek) cümleleri `kesin` rozetiyle çıkıyor.
   - Etkilenen: Tüm tarayıcılar.
   - Öneri: Rozeti "ham değer kesin" anlamına çek (title: "Bu değeri tarayıcın açıkça verdi") ya da bu dallarda confidence'ı `yuksek`/`tahmin` yap.

6. **[P1] Masaüstünde "sen" noktasının parıltısı ve halkası canvas kenarında yarıya kesiliyor.** `src/crowd.ts:154-165, 216-236`
   - Sorun: Izgara hücreleri kenara dayalı, `selfIndex` 1280 px düzeninde en sağ sütuna düşüyor. `rr + radius*1.6` halkası ile `shadowBlur` canvas dışına taşıyor (d1280 ekran görüntüsünde net görünüyor).
   - Etkilenen: Masaüstü (≥960 px), muhtemelen her tarayıcı.
   - Öneri: `layout()`'ta kenarlara `radius*4` kadar iç boşluk bırak ya da "sen" noktasını kenar olmayan bir hücreden seç.

7. **[P1] Masaüstünde zoom ve DevTools yanlış toast üretiyor.** `src/behavior.ts:136-168`
   - Sorun: Ctrl/Cmd + ile yakınlaştırmak ya da DevTools'u açmak `innerWidth`'i değiştiriyor. Kullanıcı pencereye dokunmadığı halde kesin dille "Pencereyi küçültmek seni gizlemez." çıkıyor. Sunumda projeksiyon için zoom yapılırsa canlı görünür.
   - Etkilenen: Chrome, Edge, Firefox masaüstü.
   - Öneri: `devicePixelRatio` değiştiyse resize'ı yut ya da "Yakınlaştırdın" diye ayrı bir cümle kur. Resize cümlesini "Pencere küçüldü; büyük ihtimalle…" diye temkinli yap.

8. **[P2] `src/behavior.ts:152`: "Telefonu çevirdin."** Tablette de tetikleniyor. "Cihazı çevirdin" yeterli.

9. **[P2] `src/behavior.ts:79-81`: Tarayıcı zoom'u fare tekerleğinin deltaY'sini kesirli yapıyor (100/1.1).** Fare kullanıcısına "büyük ihtimalle touchpad" deniyor. Dil temkinli olduğu için yalnızca not.

10. **[P2] `src/signals/dokunmatik.ts:24-26`: Destek kontrolü yalnız `matchMedia` yoksa devreye giriyor.** `pointer` sorgusunu bilmeyen eski motorlar false döner ve "kalem ya da kumanda" dalına düşer. `dokunmatik.ts:36` "Klasik bir masaüstü insanısın" dizüstü kullanıcısı için de kesin; "sanırım" eklenebilir.

11. **[P2] `src/signals/ekran.ts:43,45`.** Firefox RFP'de dpr=1 maskeli olduğu halde "dürüst bir ekran" deniyor. 45. satır `Math.max(w,h)`'yi "genişlik" diye adlandırıyor; dikey monitörde bu değer yükseklik.

12. **[P2] `src/signals/gpu.ts:56`: "Safari modeli saklıyor".** iOS'taki Chrome/Firefox (WebKit) için de çıkıyor. "Tarayıcın modeli saklıyor" daha doğru.

13. **[P2] `src/signals/pil.ts:6`: HOW "Safari ve Firefox bunu gizlilik için kapattı".** Safari API'yi hiç yayınlamadı. "Safari hiç vermedi, Firefox kapattı" daha doğru. `pil.ts:22` "bütün tarayıcılar Safari motoruyla" AB'deki iOS 17.4+ istisnası dışında doğru.

14. **[P2] `src/crowd.ts:290`: Sayaç animasyonu beklemiyor.** Sayı hemen son değere atlıyor, noktalar 1 sn boyunca sönüyor. Küçük ama "nokta sönmesi = ayırt edilme" anlatısını zayıflatıyor.

15. **[P2] `src/ui/index.ts:232`: "Bu kombinasyonda sen varsın."** Doğrusal ölçek yüzünden her ziyaretçide garanti çıkıyor. "Oranlar temsilidir." notu var ama cümle kesin bir istatistik gibi okunuyor. "Bu kombinasyonda büyük ihtimalle tek sensin." CLAUDE.md tonuna daha uygun.

16. **[P2] `src/ui/index.ts:49,146`: `aria-live` durum satırı her kartta güncelleniyor** ("Okunuyor… 3 / 10"). Ekran okuyucuda 10 ardışık duyuru çıkıyor. Ara güncellemelerde live'ı kapat, yalnız son durumu duyur.

17. **[P2] `public/favicon.svg`: Vite'ın varsayılan mor logosu duruyor.** Sekmede görünüyor, tek renk turuncu bir ikonla değiştir.

18. **[P2] Bundle'da tek bir `fetch(` var.** Vite'ın modulepreload polyfill'i, yalnız aynı kökenden JS çekiyor, sinyal göndermiyor. Jüri "fetch yok" iddiasını grep'le denerse kafa karıştırabilir. `build.modulePreload: { polyfill: false }` ile temizlenebilir.

19. **[P2] SPEC'teki 11-13. sinyaller (bağlantı, history.length, DNT/GPC) yok.** Kapsam notu; "Kendini koru" 4. madde DNT'den bahsediyor ama sayfada DNT sinyali yok.

## 3. En önemli 3 zayıflık
1. **Mobil anlatı sırası:** Ana demo cihazında "kart belirmesi = tespit" ve "nokta sönmesi = ayırt edilme" kullanıcı açılıştayken, şeridin arkasında oynanıp bitiyor. Bu, sitenin en güçlü anının boşa gitmesi demek.
2. **Kesinlik dili ile rozet tutarsız:** Birkaç dal (ekran 3x = telefon, resize toast'u, "kesin" rozetli "büyük ihtimalle" cümleleri) SPEC'in "yanlış ama kendinden emin cümle en büyük risk" kuralına takılıyor.
3. **Firefox GPU ayrıştırma hatası:** Yarım parantezli teknik metin ve "kesin" rozeti çıkıyor. Kullanıcıya görünen tek "teknik hata görünümlü" yol bu.

## 4. Doğrulananlar ve doğrulanamayanlar

**Çalıştırarak doğruladıklarım** (`tsc` + `vite build` scratch klasörüne yapıldı, repo'daki `dist/` değiştirilmedi; `vite preview :4180` + headless Chrome CDP kullanıldı):
- Derleme temiz; yatay taşma yok (375 px'te `scrollWidth`=375).
- Toast şeridin üstünde (toast alt kenarı 680, şerit üstü 692). Sayfa sonunda içerik şeridin altında kalmıyor ("Başa dön" alt kenarı 620).
- Dokunma hedefleri ≥44 px (switch 93×44, summary 313×44, ok 48×48).
- Toggle: "Dil" kapatınca `is-off` sınıfı geliyor, `aria-checked=false` oluyor, "Artık bunu bilemem." opaklığı 1, kalabalık 1 → 216.
- `supported:false` kartta toggle gizli ve rozet "okunamadı".
- Reduce modu (`Emulation.setEmulatedMedia`): açılış animasyonu `none`, `scroll-behavior: auto`, kartlar anında 10/10 ve `card--enter` yok, cümle ve toast geçişi 0.01 ms. Kalabalık için `finishNow` yolu koddan doğrulandı, piksel karşılaştırması yapılmadı.
- Hareket açıkken mobilde kartların ve kalabalığın kaydırmadan önce tetiklendiği (Bulgu 1) ölçüldü. Masaüstünde "sen" halkasının kesildiği ekran görüntüsünde görüldü.
- Safari/Firefox **simülasyonu**: Chrome'da UA değiştirildi, `getBattery`/`userAgentData` silindi, WebGL renderer sahte "Apple GPU" ya da Firefox ANGLE metni döndürdü, `hardwareConcurrency` ve `maxTouchPoints` sahte değerlere ayarlandı. iPhone, iPad masaüstü modu, macOS Safari ve Firefox RFP benzeri profillerde her kartta esprili bir cümle ve pil için `supported:false` çıktı. Hiçbir kart boş değildi, teknik hata mesajı yalnız Firefox GPU'da görüldü.
- Yasaklar: `src`'de fetch/sendBeacon/XHR/WebSocket ve izin isteyen API yok. Fontlar `@fontsource` ile paketin içinde, bundle'da dış URL yok. Kapanış metni SPEC sınırında: "Bu sayfa okuduğu sinyallerin hiçbirini sunucuya göndermedi." "Hiçbir veri cihazdan çıkmıyor" iddiası yok, meta description da uyumlu.

**Doğrulayamadıklarım** (koddan çıkarım):
- Gerçek Safari (macOS/iOS) ve gerçek Firefox'ta test edilmedi, yukarıdakiler simülasyon.
- Safari'nin `hardwareConcurrency` için gerçek sınır değerleri, Safari 17+ gizli penceredeki gelişmiş parmak izi korumasının `screen.*` ve çekirdek sayısına etkisi bilinmiyor.
- iOS Safari'de pinch-zoom'un `resize` tetikleyip yanlış "Pencereyi küçültmek…" toast'u üretip üretmediği denenmedi.
- iOS'ta `100svh`, safe-area ve yapışkan şerit davranışı denenmedi.
- Gerçek wheel delta değerleri (touchpad/fare) denenmedi.
- Kontrast koddan hesaplandı (muted #a3a3ab / #121214 ≈ 7:1, kesin rozeti siyah/turuncu yeterli). Ölçüm aracı kullanılmadı.
