# SPEC — "Seni Tanıyoruz" (çalışma adı)

> Tek sayfalık site. Ziyaretçi hiçbir şey yazmadan, hiçbir izin vermeden, tarayıcının açıkça verdiği sinyallerden onun hakkında Türkçe, hafif iğneleyici tahminler yapar. Asıl fark: kullanıcı her sinyali **kapatabilir** ve hem o sinyale dayanan cümlenin çöktüğünü hem de "kalabalığın" geri geldiğini görür.
>
> İlham: kuber.studio/cookie (Kuber Mehta). Kod sıfırdan yazılır.
> Özgünlük cümlesi: "Kuber'in sitesi ne bildiğini söylüyor. Bizimki hangi bilginin seni ele verdiğini gösteriyor ve onu kapatmanı sağlıyor."

## Teknik kararlar (jüriye anlatılacak)
- **Vite + TypeScript, framework yok.** Tek sayfa, küçük paket, hızlı açılış. Üçüncü taraf script yok (gizlilik temasıyla tutarlı).
- **Backend yok, bilinçli olarak.** Okunan sinyaller sunucuya gönderilmiyor. DevTools > Network'te sayfa yüklendikten sonra istek olmadığı gösterilebilir. (Söylem: "Sinyallerin hiçbiri sunucuya gitmiyor"; "hiçbir veri cihazdan çıkmıyor" DEME, sayfa yüklemesi de bir istektir.)
- **Sinyal modülü saf fonksiyonlar**, UI'dan ayrı. Her sinyal aynı tipte sonuç döner (aşağıdaki sözleşme).
- **Desteklenmeyen API = espri**, boş alan değil (ör. Safari pil vermez).
- **Temkinli dil**: kesin olmayan çıkarımlar "büyük ihtimalle / sanırım" ile. Yanlış ama kendinden emin cümle en büyük risk.
- **prefers-reduced-motion** açıksa animasyonlar kısalır/kapanır.
- **Yayın: AWS Amplify Hosting** (GitHub bağlı, her push'ta deploy) → bonus puan.

## Ortak sözleşme (`src/types.ts`) — tüm agent'lar buna uyar
```ts
export type Confidence = 'kesin' | 'yuksek' | 'tahmin';
export interface SignalResult {
  id: string;              // 'dil', 'saat-dilimi', ...
  label: string;           // kısa başlık: "Dil"
  supported: boolean;      // API var mı / değer okunabildi mi
  raw: string;             // ham değer, mono fontla gösterilecek: "tr-TR, en-US"
  line: string;            // iğneleyici ana cümle (Türkçe)
  how: string;             // "Bunu nereden bildim?" açıklaması, 1-2 cümle
  confidence: Confidence;
  share: number;           // 0-1, bu değere sahip insanların TEMSİLİ oranı (kalabalık görseli için)
}
```

## Sinyaller (öncelik sırasıyla)
Her biri Safari (iOS + macOS), Chrome ve Firefox'ta test edilecek; desteklenmiyorsa `supported:false` + espri.

| # | Sinyal | API | Örnek cümle |
|---|---|---|---|
| 1 | Dil(ler) | `navigator.languages` | "Tarayıcın Türkçe konuşuyor ama yedekte İngilizce de var. Altyazısız dizi mi izliyorsun?" |
| 2 | Saat dilimi + yerel saat | `Intl...resolvedOptions().timeZone`, `new Date()` | "İstanbul saatindesin, saat 23:40. Yarın sabah dersin yok herhalde." |
| 3 | İşletim sistemi | `navigator.userAgentData?.platform` ↘ UA | "Büyük ihtimalle bir Mac'tesin." |
| 4 | Ekran + piksel yoğunluğu | `screen.*`, `devicePixelRatio` | "Retina ekran. Pahalı zevklerin var." |
| 5 | Pencere / ekran oranı | `innerWidth` vs `screen.availWidth` | "Pencereyi tam açmamışsın; yan tarafta başka bir şey açık." |
| 6 | Karanlık mod | `matchMedia('(prefers-color-scheme: dark)')` | "Karanlık moddasın. Gözlerin mi, karizman mı?" |
| 7 | Dokunmatik / fare | `matchMedia('(pointer: coarse)')`, `(hover: hover)` | "Parmakla geziyorsun, telefondasın." |
| 8 | İşlemci çekirdeği | `navigator.hardwareConcurrency` | "12 çekirdek. Bu siteyi açmak için biraz fazla." |
| 9 | GPU | WebGL `WEBGL_debug_renderer_info` | "Ekran kartın: Apple M4 Pro (öyle diyor)." — maskelenmişse espri |
| 10 | Pil | `navigator.getBattery?.()` | Yoksa: "Safari pilini benden saklıyor. Bu konuda benden öndesin." |
| 11 | Bağlantı | `navigator.connection?.effectiveType` | Yoksa geç |
| 12 | Sekme geçmişi | `history.length` | "Bu sekmede buraya gelmeden önce 4 sayfa gezdin." |
| 13 | Do Not Track / GPC | `navigator.doNotTrack`, `globalPrivacyControl` | "'Beni izleme' demişsin. Kimse dinlemiyor ama nazik bir istek." |
| ★ | Canvas izi (stretch) | gizli canvas çizimi → hash | Görsel olarak çizilip hash'e dönüşür |

**KESİLDİ:** font tespiti, PNG olarak dışa aktarılan kart, yavaş daktilo efekti, konum/kamera/mikrofon (izin gerektiren hiçbir şey).

## Canlı davranış tepkileri (her tarayıcıda çalışır)
Ekranın altında/üstünde kısa "toast" satırı:
- Kaydırma: `wheel` olayında küçük, kesirli `deltaY` değerleri → "Kaydırman çok yumuşak, büyük ihtimalle touchpad." (tahmin dili!)
- `visibilitychange`: geri dönünce → "Nereye gittin? 12 saniye yoktun."
- `resize`: → "Pencereyi küçültmek seni gizlemez."
- `copy`: → "Kopyaladın. Ne kopyaladığını da görebilirdim."
- 20 sn hareketsizlik → "Orada mısın?"

## Sayfa akışı
1. **Açılış (siyah ekran):** "Bir şey yazmadın. Hiçbir şeye tıklamadın. Ama seni tanımaya başladık." → aşağı ok.
2. **Bulgular:** Kartlar hızlıca (harf harf değil, satır satır) beliriyor; tıklayınca/kaydırınca anında tamamlanıyor. Her kart: iğneleyici cümle (büyük), ham değer (küçük mono), "Bunu nereden bildim?" açılır kısmı, **anahtar (toggle)**.
3. **Kalabalık paneli:** 1.000 nokta (canvas). Açık her sinyal, `share` oranına göre noktaları söndürür (oranlar çarpılır). Sonunda tek nokta kalır: "Bu kombinasyonda sen varsın." Sinyal kapatılınca noktalar geri yanar, ilgili kartın cümlesi silikleşip "Artık bunu bilemem." olur. Panelde küçük not: "Oranlar temsilidir." Masaüstünde sağda sabit, mobilde ekranın altında yapışkan şerit.
4. **Kendini koru:** 3-4 kısa madde (fingerprint korumalı tarayıcı, gereksiz eklentiler, vs.).
5. **Kapanış:** "Bu sayfa okuduğu sinyallerin hiçbirini sunucuya göndermedi. İnanmıyorsan DevTools > Network'e bak."

## Tasarım
- Koyu tema; tek vurgu rengi (ör. uyarı turuncusu/neon yeşil — biri seçilsin). Başlıklar için karakterli bir font, ham değerler için mono font.
- Mobil öncelikli; 375px'te kusursuz.
- Animasyonların her biri bir şey anlatır: kart belirmesi = tespit, nokta sönmesi = ayırt edilme, cümlenin silikleşmesi = bilginin kaybolması.

## Zaman planı
- 12:00–12:20 Proje iskeleti + GitHub + **Amplify'a boş sayfayı yayınla**
- 12:20–14:00 Sinyal modülü + kartlar + toggle + kalabalık (paralel agent'lar)
- 14:00–14:45 Animasyon cilası, canlı tepkiler
- 14:45–15:15 iPhone Safari + Android + masaüstü testi
- 15:15–15:40 README (canlı link), son deploy, sunum provası
- 15:40–16:00 Yedek. Bu sürede yeni özellik yok.

## Sunum (4 dk)
0:00 QR kod ekranda, jüri telefondan girer → 0:30 kendi bulgularını görürler → 1:30 bir jüri üyesi "Dil"i kapatır, kalabalık büyür → 2:30 teknik kararlar (backend yok, saf fonksiyonlar, fallback) → 3:30 ilham kaynağı + farkımız.
