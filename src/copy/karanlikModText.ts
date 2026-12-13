export const text = {
  label: 'Karanlık mod',
  how: 'CSS\'in `prefers-color-scheme` sorgusunu `matchMedia` ile sordum ve cihazının saatiyle karşılaştırdım. Tarayıcın, sistemin karanlık mod ayarını her sayfaya açıkça söylüyor.',
  tarayicinRenkTercihini: 'Tarayıcın renk tercihini söylemiyor. Ne karanlık ne aydınlık; gri alanda yaşıyorsun.',
  darkAppleNight: 'Hava kararmış ve karanlık moddasın; mantıklı. Büyük ihtimalle Apple bunu senin yerine "otomatik" ayarla seçti, sen de itiraz etmedin.',
  darkNight: 'Hava kararmış ve karanlık moddasın. Gözlerini korumayı biliyorsun; uykunu korumayı henüz değil.',
  darkDay: 'Güpegündüz karanlık moddasın. Bu bir tercih değil, kimlik.',
  darkValue: 'prefers-color-scheme: dark',
  lightNight: 'Hava kararmış ama ekranın bembeyaz. Yüzün ekranın ışığıyla aydınlanıyor; yanındakiler aynı fikirde olmayabilir.',
  lightDay: 'Gündüz ve açık mod. Ayarlara hiç girmeyenlerdensin, büyük ihtimalle; varsayılanlarla barışıksın.',
  lightValue: 'prefers-color-scheme: light',
} as const;
