import type { SignalResult } from '../types';
import { choose } from './choose';

type VariantSet = {
  read?: [(raw: string) => string, (raw: string) => string, (raw: string) => string];
  missing: [string, string, string];
  off: [string, string, string];
};

const bank: Record<string, VariantSet> = {
  dil: {
    read: [
      (value) => `Dil ve klavye kaydın ${value}. Tarayıcı daha selam vermeden ayarlarını anlattı.`,
      (value) => `Tarayıcının dil hanesinde ${value} yazıyor. Menüleri nasıl açtığın da dosyaya girdi.`,
      (value) => `${value}. Dil ayarların bu dosyaya kendi altyazısını ekledi.`,
    ],
    missing: ['Tarayıcı dil listesini boş bıraktı. Tanışma faslı kısa sürdü.', 'Dil ayarından tek kelime çıkmadı. Bayağı ketum.', 'Dil hanesine bir şey düşmedi. Dosya bu satırda sessiz.'],
    off: ['Dil listen arşivden çıktı. Bu dosyanın altyazısını sen kapattın.', 'Klavye ve dil kaydını unuttum. Şimdi hangi dilde sorsam bilemem.', 'Tarayıcının dilini sildim. Bu kez son söz sende.'],
  },
  'saat-dilimi': {
    read: [
      (value) => `Saat kaydında ${value} var. Beni kaçta okuduğunu saatinden öğrendim.`,
      (value) => `${value}. Dosyanın zaman damgasını kendi saatin bastı.`,
      (value) => `Saat ve bölge hanesi doldu: ${value}. Tarayıcın dakik çalışıyor.`,
    ],
    missing: ['Saat dilimi hanesi boş kaldı. Tarayıcın bu dosyaya saat takmadı.', 'Saat dilimini sordum, boş döndü. Ajandan sende kalsın.', 'Tarayıcı saat diliminin adını vermedi. Bu satır zaman aşımında.'],
    off: ['Saatini dosyadan sildim. Ne zaman okuduğun artık senden sorulur.', 'Bu dosyada saat durdu. Takvim sayfan da kapandı.', 'Saat dilimi kaydın kapandı. Bir sonraki alarm beni ilgilendirmiyor.'],
  },
  'isletim-sistemi': {
    read: [
      (value) => `Tarayıcının sistem kaydı ${value}. Açılışta kimlik kartını kendi uzattı.`,
      (value) => `${value}. Uygulamalar konuşmadan önce sistem konuştu.`,
      (value) => `Sistem ve tarayıcı hanesi şöyle doldu: ${value}. İsmini sormam gerekmedi.`,
    ],
    missing: ['Tarayıcı sistemin adını vermedi. Donanım dosyası burada kapalı.', 'Sistem kimliği belirsiz. Bu turda logodan fazlası yok.', 'İşletim sistemi hanesi boş. Tarayıcın arşivciyi oyaladı.'],
    off: ['Sistemin adını sildim. Başlat menüsüyle Dock aynı sisin içinde.', 'İşletim sistemi dosyadan çıktı. Marka tartışması da dağıldı.', 'Sistem kimliğin kapandı. Bilgisayarın bu dosyada isimsiz.'],
  },
  ekran: {
    read: [
      (value) => `Ekran ölçün ${value}. Büyük ihtimalle cihaz ailesini ele veren ilk şey bu.`,
      (value) => `Ekran kaydı ${value}. Cetvelime bu kadar ayrıntı yeter.`,
      (value) => `Sayfayı ${value} bilgisiyle açtın. Cihazın ölçüyü kendi verdi.`,
    ],
    missing: ['Ekran ölçülerini alamadım. Bu dosya cetvelsiz kaldı.', 'Ekranın boyutu bildirilmedi. Cihaz tahmini şimdilik rafa kalktı.', 'Çözünürlük hanesi boş. Ekran kalabalığa karıştı.'],
    off: ['Ekran ölçünü dosyadan aldım. Cetvel masadan kalktı.', 'Cihaz tahminini kapattın. Model numarası sende kalsın.', 'Ekranın boyutu kapandı. Aynı satır artık her cihaza sığıyor.'],
  },
  pencere: {
    read: [
      (value) => `Pencere ve ekran oranı ${value}. Sayfanın masadaki payını biliyorum.`,
      (value) => `${value}. Tarayıcının kendi çerçevesi de tutanağa girdi.`,
      (value) => `Pencere ölçüsü ${value}. Büyük ihtimalle bu sekmeye ayırdığın alan bir tercih.`,
    ],
    missing: ['Pencere ölçüleri yok. Perdeler gayet iyi çalışıyor.', 'Pencerenin boyu dosyaya düşmedi. Çerçeve sende kalsın.', 'Pencere oranını okuyamadım. Camın arkasından ses gelmedi.'],
    off: ['Pencere kaydı kapandı. Perdeyi tek hamlede indirdin.', 'Bana ayırdığın ekran alanı artık sır. Pencereyi istediğin gibi böl.', 'Çerçeve ölçülerini dosyadan sildim. Kalanı sana kalmış.'],
  },
  'karanlik-mod': {
    read: [
      (value) => `Renk tercihin ${value}. Dosyanın ışığını açık bırakıp bırakmadığını biliyorum.`,
      (value) => `${value}. Renk paletin kendini dosyaya kaydettirdi.`,
      (value) => `Tarayıcı tema hanesine ${value} yazdı. Bu kararın rengi belli.`,
    ],
    missing: ['Tarayıcı tema tercihini yazmadı. Dosyanın ışığı kendi halinde.', 'Renk tercihi gelmedi. Bu haneyi loş bırakıyorum.', 'Tema sorgusu boş döndü. Işık düğmesi sende kalsın.'],
    off: ['Işık düğmesini dosyadan söktün. Renk tercihin artık görünmüyor.', 'Teman kapandı. İstersen ışıkları aç, rapor değişmez.', 'Karanlık ve aydınlık kaydını sildim. Bu satır artık gölgede.'],
  },
  dokunmatik: {
    read: [
      (value) => `İşaretçi ve dokunma kaydın ${value}. Dosyayı nasıl çevirdiğin de bir ipucu.`,
      (value) => `${value}. Ekrana uzanma biçimin kendi tutanağını yazdı.`,
      (value) => `Tarayıcı giriş araçlarını şöyle bildirdi: ${value}. Bir işaret yeterliymiş.`,
    ],
    missing: ['İşaretçi hanesi boş. Nasıl gezdiğin cebinde kalsın.', 'Fareyi ve dokunmayı sorguladım. İkisi de imzadan kaçtı.', 'Tarayıcı giriş aracını bildirmedi. Kapıyı hangi elle açtın, sır.'],
    off: ['Fare ve parmak dosyadan çıktı. İkisi de iz bırakmadan ayrıldı.', 'İşaretçi tipini kapattın. Ekrana nasıl ulaştığını artık göremiyorum.', 'Dokunma kaydı gitti. Fare de arkasından kaçtı.'],
  },
  islemci: {
    read: [
      (value) => `İşlemci dosyasında ${value} yazıyor. Bu sayfa o kadar kalabalık ekip istememişti.`,
      (value) => `Tarayıcının payına ${value} düşüyor. Bu raporu kaldırır, büyük ihtimalle.`,
      (value) => `${value}. Birkaç satırlık dosyaya donanım kadrosuyla gelmişsin.`,
    ],
    missing: ['Çekirdek sayısı bildirilmedi. İşlemci personel listesini sakladı.', 'Tarayıcı kaç çekirdek kullandığını söylemedi. Kadro gizli.', 'İşlemci hanesi boş. Kim kaç kişi çalışıyor, dosyadan çıkmıyor.'],
    off: ['Çekirdek sayısını sildim. Donanım kadrosu artık kayıt dışında.', 'İşlemci bilgisini kapattın. Makinen bundan sonra sessiz sedasız çalışsın.', 'Çekirdek listen arşivden çıktı. Bu sayfa dar kadroyla da açılıyor.'],
  },
  gpu: {
    read: [
      (value) => `Grafik sürücüsü kendini “${value}” diye tanıttı. Görüştüğümüzü inkâr edebilir.`,
      (value) => `WebGL dosyasına “${value}” yazıldı. Grafik tarafı imzayı erken attı.`,
      (value) => `Tarayıcı grafik adı olarak “${value}” verdi. Sürücüye bir kartvizit yeterliymiş.`,
    ],
    missing: ['WebGL model adı vermedi. Grafik tarafının rozetini okuyamadım.', 'Ekran kartının adı dosyaya girmedi. Modeli iyi kamufle edilmiş.', 'Grafik sorgusu cevapsız kaldı. Ekran kartı görüşme istemiyor.'],
    off: ['Grafik sürücüsünün kartvizitini sildim. Oyuna dönmek serbest.', 'WebGL kaydı kapandı. Ekran kartı sahneden çekildi.', 'Grafik hanesini kararttın. Modeli artık doğrudan ekrana bakarak bilemem.'],
  },
  pil: {
    read: [
      (value) => `Pil kaydın ${value}. Cihaz şarj durumunu senden önce anlattı.`,
      (value) => `Şarj tutanağı: ${value}. Prizle arandaki ilişkiye küçük bir bakış.`,
      (value) => `${value}. Batarya kalan mesaisini dosyaya bildirdi.`,
    ],
    missing: ['Pil durumu ulaşmadı. Prizle ilişkin şimdilik gizli.', 'Tarayıcı pil bilgisine imza atmadı. Yüzde hanesi boş.', 'Batarya konuşmadı. Ne kadar vaktin kaldığı dosyada yazmıyor.'],
    off: ['Pil yüzdesini sildim. Dosyanın şarj göstergesi kapandı.', 'Şarj kaydın kapandı. Priz arasan da bana belli olmaz.', 'Batarya tutanağı çıktı. Kapanış saatini artık sana bırakıyorum.'],
  },
  ziyaret: {
    read: [
      (value) => `Ziyaret notun ${value}. Tarayıcının çekmecesinde küçük bir defter var.`,
      (value) => `Bu tarayıcıda ${value} kaydı kalmış. Hafızasına güveniyor.`,
      (value) => `${value}. Eski ziyaretlere ait not arşivden çıktı.`,
    ],
    missing: ['Tarayıcı ziyaret defterini açmadı. Geldiğin günü bu yoldan bilmiyorum.', 'Yerel not kutusuna ulaşamadım. Ziyaret çizelgesi boş.', 'Geliş sayısı saklı. Arşiv bu defa kendi geçmişini okuyamadı.'],
    off: ['Ziyaret kaydı gizlendi. Dosya seni ilk kez görüyormuş gibi yapıyor.', 'Geliş sayısını bu ekrandan aldım. Karşılamayı baştan oynarız.', 'Ziyaret hafızasını dosyada kapattın. Her gelişin burada yeni bir sayfa.'],
  },
  referrer: {
    read: [
      (value) => `Yönlendirme hanesi “${value}”. Linkin geçtiği kapı ya da açık kalan boşluk, dosyaya böyle düştü.`,
      (value) => `Tarayıcı kaynak olarak “${value}” bildirdi. Davetiye fişi bu kadar.`,
      (value) => `Kaynak kaydı “${value}”. Link de bazen arkasında bir kâğıt bırakıyor.`,
    ],
    missing: ['Yönlendirme notu okunamadı. Geldiğin kapının adı sende kalsın.', 'Kaynak bilgisine erişemedim. Link bu kez iz bırakmamış.', 'Tarayıcının gönderdiği kaynak notu çözülemedi. Zarf kapalı.'],
    off: ['Geldiğin adresi dosyadan sildim. Linkin rotası artık sana ait.', 'Yönlendirme hanesi kapandı. Geldiğin kapıyı unutmuş gibi yapıyorum.', 'Davetiye fişini çıkardın. Dosyada geliş yolun kalmadı.'],
  },
  ses: {
    read: [
      (value) => `Sentetik ses listesi ${value}. Tarayıcının küçük bir kadrosu varmış.`,
      (value) => `Sesli okuma fişine ${value} yazıldı. Mikrofonu açmak gerekmedi.`,
      (value) => `${value}. Tarayıcı oyuncu listesini konuşmadan teslim etti.`,
    ],
    missing: ['Sentetik ses listesi gelmedi. Dosyanın sesli sürümü askıda.', 'Tarayıcı ses kadrosunu gizledi. Ses çıkarmadan işe yaradı.', 'Ses listesi elimde yok. Bu turu altyazıyla geçiyoruz.'],
    off: ['Ses kadrosunu dosyadan susturdun. Anlatıcı aradan çekildi.', 'Sentetik ses listesi kapandı. Bu dosya artık sessiz modda.', 'Sesleri arşivden çıkardım. Kimlerin okuyabileceği sende kalsın.'],
  },
  cihazlar: {
    read: [
      (value) => `Medya listesi ${value}. Yalnızca tarayıcının gösterdiği türleri gördüm.`,
      (value) => `Görünen bağlantılar ${value}. Dosya kamerayı ya da mikrofonu çalıştırmadan oluştu.`,
      (value) => `${value}. Kameranın ve mikrofonun tarayıcıya görünen kısmı bu kadar.`,
    ],
    missing: ['Kamera ve mikrofon listesi okunmadı. Görüşme daveti çıkmadı.', 'Tarayıcı medya aygıtlarını göstermedi. Bu dosya çekim yapmıyor.', 'Medya türü listesi boş kaldı. Varlıklarını bu kayıttan çıkaramam.'],
    off: ['Kamera ve mikrofon hanesini sildim. Çekim defteri kapandı.', 'Görünen medya türlerini dosyadan çıkardın. Ekipman çantası sende.', 'Kamera ve ses bağlantısı kaydı kapandı. Bu satırda set dağıldı.'],
  },
  konum: {
    read: [
      (value) => `IP kaydında ${value} görünüyor. Büyük ihtimalle civardasın; bağlantı başka şehirden çıkabilir.`,
      (value) => `Bağlantının dosyaya düşürdüğü adres tahmini ${value}. Haritada kapı numarasına kadar gitmedim.`,
      (value) => `Ağ konumu olarak ${value} döndü. Bu, internet çıkışının adresi olabilir.`,
    ],
    missing: ['IP konum tahmini gelmedi. Haritayı açmadan dosyaya döndüm.', 'Ağ sağlayıcısı konumu doğrulamadı. Haritada iğne yok.', 'Konum kaydı boş kaldı. Bağlantının nereye çıktığı belirsiz.'],
    off: ['IP konum kaydını sildim. Haritadaki iğne düştü.', 'Şehir tahmini artık kapalı. Dosya seni bir yere yerleştiremiyor.', 'Bağlantının konum satırını kapattın. Şehir hanesi boşaldı.'],
  },
  'guvenli-alan': {
    missing: ['Ekran kenarı tarayıcıda boşluk göstermedi. Çentik hakkında sessizlik.', 'Güvenli alan payı bildirilmedi. Kenarın biçimini bu kayıttan çıkaramam.', 'Boşluk kaydı ipucu vermedi. Ekran kesisi dosyada belirsiz.'],
    off: ['Kenar ölçülerini kapattın. Çentik ya da ada artık dosya dışında.', 'Güvenli alanı sildim. Ekran çizgisi kendi halinde kalsın.', 'Ekranın kenar payı artık saklı. Dosya o çizgiyi geçemiyor.'],
  },
  'uygulama-ici': {
    missing: ['Uygulama adı bildirilmedi. Linki kimin açtığı dosyada boş.', 'Tarayıcı imzasında uygulama izi yok. Linkin geldiği yol belirsiz.', 'User-Agent bir uygulama adı vermedi. Kurye bu kez fiş bırakmadı.'],
    off: ['Açan uygulamanın etiketini dosyadan söktün. Link yalnız kaldı.', 'Uygulama adı gizlendi. Linkin geldiği kapıyı artık ayıramıyorum.', 'Uygulama imzan arşivden çıktı. Bu dosyada sıradan bir bağlantı kaldı.'],
  },
  'sistem-yazi': {
    missing: ['Sistem puntosunu ölçemedim. Bu satır aynı boyda kaldı.', 'Tarayıcı sistem yazısını ölçülebilir göstermedi. Punto hanesi boş.', 'iOS yazı ölçüsü bu sayfaya düşmedi. Metin boyunu dosyaya bağlayamadım.'],
    off: ['Sistem fontunun ölçüsünü kapattın. Puntoyu artık sana sormam gerekir.', 'Yazı boyutu kaydı silindi. Dosya kenarına bakıp tahmin edemem.', 'iOS yazı ölçüsü dosya dışı. Harfler büyüse de küçülse de sır sende.'],
  },
  'mobil-surum': {
    missing: ['Mobil sistem sürümünü vermedi. Bu dosya güncelleme gününü bilmiyor.', 'Sürüm numarası saklı. Telefonda hangi güncellemenin olduğu belirsiz.', 'Sistem adının yanında numara yok. Telefon özgeçmişinin bu satırını sakladı.'],
    off: ['Sürüm numaranı sildim. Güncelleme defteri artık okunmuyor.', 'Mobil sürüm gizlendi. Sistem dosyada numarasız.', 'Güncelleme kaydını kapattın. Telefonun sürüm sırası artık sır.'],
  },
  tutus: {
    missing: ['El tahmini için dokunma kaydı yok. Telefonu nasıl tuttuğun sır.', 'Henüz dağılım sayacak kadar dokunmadın. Sağ ve sol eşit derecede gizemli.', 'Dokunma örnekleri yetersiz kaldı. Bu dosya el seçmiyor.'],
    off: ['Sağ ve sol kayıtlarını sildim. Telefon el değiştirse de dosya sessiz.', 'Dokunma dağılımını kapattın. Başparmaklar bu satırdan çıktı.', 'Hangi elin ağır bastığı artık kayıtta yok. İkisi de rahat edebilir.'],
  },
  okuma: {
    missing: ['Kaydırma örneği yetmedi. Dosyanın okuma temposu belirsiz.', 'Sayfa hızını çıkaracak kadar mesafe yok. Kronometre beklemede.', 'Kaydırma kaydı henüz oluşmadı. Bu satırı ne hızda geçtiğin belirsiz.'],
    off: ['Kaydırma hızını dosyadan aldım. Artık acele edip etmediğin sır.', 'Okuma temposunu kapattın. Kronometreyi masadan kaldırdım.', 'Kaydırma ölçümü silindi. Sayfayı nasıl çevireceğin sana kaldı.'],
  },
  yazma: {
    read: [
      (value) => `Yazma fişinde ${value} var. Klavyen cümlenin dışında da bir şeyler söylemiş.`,
      (value) => `Yazma testi ${value} olarak kayda geçti. Fişte metnin yerine ölçüleri kaldı.`,
      (value) => `${value}. Bir cümleden çıkarabildiğim yazma kaydı bu.`,
    ],
    missing: ['Yazma ölçümü oluşmadı. Klavyenin dosyası boş.', 'Test için yazma verisi yok. Kalemin kapağı kapalı.', 'Yazım örneği ölçülemedi. Cümle dosyada sahibini bekliyor.'],
    off: ['Yazma fişini kapattın. Klavyenin sicili bu satırdan çıktı.', 'Harf ve hız kaydını dosyadan sildim. Cümle burada dosyaya girmiyor.', 'Yazma ölçülerini gizledin. Klavyenin ritmi artık bu dosyada duyulmuyor.'],
  },
};

export function variantSignal(signal: SignalResult): SignalResult {
  const set = bank[signal.id];
  if (!set) return signal;
  const { id, raw, supported, line, offLine } = signal;
  return {
    ...signal,
    line: supported
      ? set.read ? choose(`${id}:read`, [() => line.includes(raw) ? line : `${line} Kayıt: ${raw}.`, ...set.read])(raw) : line
      : choose(`${id}:missing`, [line, ...set.missing]),
    offLine: choose(`${id}:off`, [offLine, ...set.off]),
  };
}
