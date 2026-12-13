# Tarayıcı Aynası

Tarayıcı Aynası, tarayıcının izin istemeden verdiği sinyallerden Türkçe çıkarımlar yapar ve her sinyali kapattığında kalabalığın nasıl değiştiğini gösterir.

- Ana canlı link (AWS Amplify): [https://tarayici-aynasi.amplify.app](https://tarayici-aynasi.amplify.app)
- Yedek (Vercel): [https://tarayici-aynasi.vercel.app](https://tarayici-aynasi.vercel.app)

## Teknolojiler

TypeScript, Vite, HTML, CSS ve Canvas 2D.

## Mimari

- AWS Amplify Hosting üzerinde statik olarak yayınlanıyor (CDN).
- Uygulama statik olarak yayınlanır. Backend ve veritabanı yoktur.
- Konum kartı yaklaşık IP konumu için `ipinfo.io` adresine tek bir istek gönderir. Diğer sinyaller cihazda işlenir.
- Saf hesaplama yardımcıları arayüzden bağımsızdır. Sinyal modülleri sonuçları ortak `SignalResult` sözleşmesiyle kartlara aktarır.

## İlham kaynağı

[Kuber Mehta’nın Cookie projesi](https://kuber.studio/cookie)
