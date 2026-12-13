export const text = {
  label: 'Dokunmatik / fare',
  how: 'CSS\'in `pointer` ve `hover` sorgularıyla ana işaretçinin parmak mı fare mi olduğunu, `navigator.maxTouchPoints` ile de ekranın kaç dokunuşu aynı anda algıladığını okudum; ekran genişliği ve işletim sistemiyle birleştirdim.',
  neyleGezindiginiAnlayamadim: 'Neyle gezindiğini anlayamadım. Belki de sesle komut veriyorsun.',
  pointerHoverDokunma: (deger1: string | number, deger2: string | number, touch: string | number) => `pointer: ${deger1} · hover: ${deger2} · ${touch} dokunma`,
  parmaklaGeziyorsunVe: 'Parmakla geziyorsun ve ekran avuç içi kadar. Büyük ihtimalle bu cümleye başparmağınla kaydırarak geldin.',
  parmaklaGeziyorsunAma: 'Parmakla geziyorsun ama ekran geniş: büyük ihtimalle bir tablet. Kanepe ve dizi de yakında olabilir.',
  dokunmatikEkranVe: 'Dokunmatik ekran ve trackpad bir arada: iPad\'e klavye takmışsın, büyük ihtimalle. "Bu artık benim bilgisayarım" diyorsun.',
  windowsHybrid: 'Hem fare/touchpad hem dokunmatik ekran: büyük ihtimalle katlanabilen ya da dokunmatik bir Windows dizüstü. Ekranda parmak izi var mı, bakmayalım.',
  hybrid: 'Hem fare/touchpad var hem dokunmatik ekran, sanırım. Ekranda parmak izi var mı, bakmayalım.',
  dokunmatikEkranYok: "Dokunmatik ekran yok, fare ya da trackpad var. Mac'te büyük ihtimalle trackpad; iki parmakla kaydırıp üç parmakla uygulama değiştiriyorsun.",
  fareYaDa: 'Fare ya da touchpad var, dokunmatik ekran yok. Klasik bir masa başı insanısın; ekranında parmak izi bırakmazsın.',
  isaretcinKararsizNe: 'İşaretçin kararsız: ne tam dokunmatik ne tam fare. Sanırım kalem ya da kumanda gibi alışılmadık bir şey.',
} as const;
