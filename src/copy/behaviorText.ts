import { choose } from './choose';

export const text = {
  idle: (seconds: number) => choose('idle', [
    `${seconds} saniyedir hareket yok. Orada mısın?`,
    `${seconds} saniye sessizlik. Dosyayı masada mı unuttun?`,
    `Son hareketin ${seconds} saniye önce. Dosya hâlâ açık.`,
    `${seconds} saniye kimse dokunmadı. Dosya tek başına kaldı.`,
  ]),
  touchpad: (delta: number) => choose('wheel-touchpad', [
    `Son kaydırma adımı ${delta} px. Büyük ihtimalle touchpad kullanıyorsun.`,
    `Kaydırma ${delta} piksellik adımlarla geldi. Büyük ihtimalle iki parmak mesaisi.`,
    `Son kaydırma adımı ${delta} px kadar küçük. Büyük ihtimalle elin touchpad'de.`,
    `Kaydırma kaydında son adım ${delta} px. Büyük ihtimalle bir touchpad imzası.`,
  ]),
  mouse: () => choose('wheel-mouse', [
    'Tık tık kaydırıyorsun. Büyük ihtimalle klasik bir fare tekerleği.',
    'Kaydırma tam adım adım geliyor. Büyük ihtimalle bir fare tekerleği var.',
    'Büyük ihtimalle fare tekerleği çevirdin. Kaydırma burada basamak basamak görünüyor.',
    'Kaydırma çizelgesinde tam adımlar var. Büyük ihtimalle elin farede.',
  ]),
  away: (amount: number, unit: 'second' | 'minute' | 'hour') => {
    const elapsed = `${amount} ${({ second: 'saniye', minute: 'dakika', hour: 'saat' })[unit]}`;
    return choose('away', [
      `Nereye gittin? ${elapsed} yoktun.`,
      `Dosya ${elapsed} arka planda kaldı. Şimdi yine başrolde.`,
      `Yoklama kaydında ${elapsed} boşluk var. Tekrar hoş geldin.`,
      `Sekmeye ${elapsed} sonra döndün. Dosya burada bekliyordu.`,
    ]);
  },
  rotate: (width: number, height: number) => choose('rotate', [
    `Cihazı çevirdin. Ekran alanı şimdi ${width}×${height}.`,
    `Dosya döndü, yeni çerçeve ${width}×${height}.`,
    `Ekranın yönü değişti. Dosyanın yeni ölçüsü ${width}×${height}.`,
    `Şimdi ${width}×${height} bir alandan bakıyorsun. Dosya kendine yeni kenarlar buldu.`,
  ]),
  zoom: (dpr: number, closer: boolean) => closer ? choose('zoom:closer', [
    `Piksel oranı ${dpr}× oldu. Büyük ihtimalle yakınlaştırdın.`,
    `Yeni oran ${dpr}×. Büyük ihtimalle yazıyı daha yakından inceliyorsun.`,
    `Dosyanın piksel oranı ${dpr}× değerine çıktı. Büyük ihtimalle büyüteç devrede.`,
    `Pikseller ${dpr}× oranına yükseldi. Büyük ihtimalle dosyaya biraz yaklaştın.`,
  ]) : choose('zoom:further', [
    `Piksel oranı ${dpr}× oldu. Büyük ihtimalle uzaklaştırdın.`,
    `Yeni oran ${dpr}×. Büyük ihtimalle bütün dosyayı bir arada görmek istedin.`,
    `Dosyanın piksel oranı ${dpr}× değerine indi. Büyük ihtimalle ölçeği küçülttün.`,
    `Pikseller ${dpr}× oranına indi. Büyük ihtimalle dosyayı masanın öbür ucuna çektin.`,
  ]),
  resize: (width: number, height: number, grew: boolean) => grew ? choose('resize:grew', [
    `Görünen pencere ${width}×${height} oldu. Dosyaya biraz daha yer açıldı.`,
    `Pencere büyüdü. Şimdi dosyanın payı ${width}×${height}.`,
    `Dosya artık ${width}×${height} alana yayılıyor. Masada yer açılmış.`,
    `Pencere ölçüsü ${width}×${height} değerine çıktı. Raporun koltuğu büyüdü.`,
  ]) : choose('resize:shrank', [
    `Görünen pencere ${width}×${height} oldu. Dosya dar alana da sığıyor.`,
    `Dosyayı ${width}×${height} bir yere sıkıştırdın. Ben hâlâ buradayım.`,
    `Pencere ${width}×${height} ölçüsüne indi. Dar alanda da tutanak tutuluyor.`,
    `Dosyanın alanı ${width}×${height} oldu. Köşeye çekildim, sayfa hâlâ açık.`,
  ]),
  copy: () => choose('copy', [
    'Kopyaladın. Dosyada sadece hareketin kaydı var.',
    'Bir kopya aldın. Tutanak kopyalama olayıyla sınırlı.',
    'Kopyalama komutu geldi. Dosyadan ayrılan içerik gizli.',
    'Kopyalama tuşu çalıştı. Rapora kaydın kendisi düştü.',
  ]),
};
