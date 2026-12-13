# T — Türkçe yazma testi

- **API:** `mountTypingTest(container, onResult)` → `src/typing/index.ts`. Boş `<section>` içine başlık, hedef cümle (Türkçe harfler vurgulu), input (16px, autocorrect/capitalize kapalı, `enterkeyhint=done`), Bitir/Atla kurar. Bitiş: Enter (form submit), Bitir, ya da cümle uzunluğu + 1 sn duraksama. Atla → `onResult` çağrılmaz; "Yine de dene" / "Tekrar dene" ile yeniden ölçülür (aynı `id: 'yazma'` ile tekrar çağrılır).
- **Saf analiz:** `src/typing/analyze.ts` — `buildOutcome(text, events, {touch})`. Levenshtein hizalama (Türkçe harf↔ASCII değişimi 0.3 maliyet), harf bazlı ok/ascii/diğer/eksik; WPM (5 krk = 1 kelime), CV ritmi (≤800ms aralıklar), silme (`delete*` ya da uzunluk azalması), >800ms duraksama, `insertFromPaste` / `insertReplacementText` tespiti. Ölçüm `input` olayına dayanır (mobil `key:'Unidentified'` notu yorumda).
- **Stil:** `src/typing/typing.css` (dossier: keskin köşe, ince çizgi, mono ölçümler, `var(--accent)`, başlık `font-family: inherit`). Sonuç satırları `.redact` ile render edilir, 200ms arayla `is-revealed`; reduced-motion'da hepsi anında.
- **Doğrulama:** `tsc --noEmit` typing dosyalarında hatasız (main.ts'teki `./signals/extra` hatası başka agent'ın). Headless Chrome 375px ekran görüntüleri: scratchpad `t/harness/{start,mixed,ascii}.png` — taşma yok.
- **Bilinen:** Global `.redact` CSS'i henüz `style.css`'te yok; o gelene kadar şerit görünmez (içerik yine okunur). Büyük `I`/`İ` ayrımı ölçülmüyor (ı'nın büyüğü ASCII I). `main.ts`'e bağlanmadı (orkestratör).

## Test çıktıları (line / raw)
- Tam doğru → "Büyük ihtimalle Türkçe klavye kullanıyorsun ve üşenmiyorsun." · `Türkçe harf 7/7` · share 0.4
- Tamamen ASCII → "Türkçe klavye kullanmıyorsun ya da üşeniyorsun. 'Sofore cabucak guvendi' yazan biri olarak seni tanıdık." · `ı→i ×2, ğ→g, ş→s, ç→c, ö→o, ü→u` · 0.3
- Karışık (ı ve ö ASCII) → "ğ'yi, ş'yi, ç'yi ve ü'yü bildin ama ı'yı hep i ve ö'yü o yazdın — sanırım o tuşları aramaya üşeniyorsun." · 0.15
- Karışık, dokunmatik → "… ı'yı hep i yazdın — büyük ihtimalle telefonda uzun basmaya üşeniyorsun."
- Hatalı + eksik ("Pjamali hasta yagız şofre güvendi") → "ş'yi ve ü'yü bildin ama ğ'yi g yazdın, ı'da kararsız kaldın — …" (ç/ö eksik → yok sayıldı)
- Boş / "Pi" → "Neredeyse hiçbir şey yazmadın. Sanırım gizemli kalmayı seçtin; bu da bir bilgi." · 0.5
- Alakasız metin → "Bu o cümle değildi. Sanırım talimatları okumak senlik değil." · 0.2
- Yapıştırma → "Yapıştırdın, ayıp. Klavyen hakkında bildiğim tek şey: yapıştırmayı biliyor." · 0.05

## Backlog
- Gerçek iOS/Android cihazda test edilmedi (yalnızca sentetik InputEvent ile headless Chrome).
