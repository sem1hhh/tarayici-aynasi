export const text = {
  label: 'Konum (IP)',
  how: 'Bunu öğrenmek için tek bir istek attık; sitenin yaptığı tek ağ isteği bu. IP adresinden şehir ve internet sağlayıcısı tahmin ediliyor.',
  off: 'Konumunu unuttum. Artık dünyanın herhangi bir yerinde olabilirsin; ben de öyle varsayıyorum.',
  baglantinSunucularindanCikiyor: (name: string | number, city: string | number) => `Bağlantın ${name} sunucularından çıkıyor; büyük ihtimalle VPN ya da iCloud Özel Geçiş kullanıyorsun. ${city} dediğim yer senin değil, sunucunun şehri olabilir. Tebrikler.`,
  ipNSeni: (deger1: string | number, city: string | number) => `IP'n seni ${deger1}, ${city} civarında gösteriyor. Ya gerçekten oradasın ya da büyük ihtimalle bir VPN arkasındasın.`,
  uzerindenBaglaniyorsunBuyuk: (name: string | number, city: string | number) => `${name} üzerinden bağlanıyorsun; büyük ihtimalle bir üniversite kampüsündesin, belki de tam bu salonda. IP seni ${city} civarına koyuyor ama üniversite ağlarında şehir tahmini sık sık şaşar.`,
  hattindasinBuyukIhtimalle: (name: string | number, city: string | number) => `${name} hattındasın, büyük ihtimalle mobil veriyle bağlanıyorsun. IP'n seni ${city} civarına koyuyor ama mobil hatlarda bu tahmin başka şehre kayabilir.`,
  ileSanirimSaglayicini: (name: string | number, deger2: string | number) => `${name} ile ${deger2} sanırım. Sağlayıcını bilmek kolaydı; şehir ise IP'den tahmin, komşu ilçeyi de gösterebilir.`,
  sanirimIpAdresin: (deger1: string | number) => `${deger1} sanırım. IP adresin bunu fısıldadı; şehir düzeyinde yanılma payı var.`,
} as const;
