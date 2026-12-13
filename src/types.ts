// Ortak sözleşme — tüm modüller buna uyar. Değiştirmek orkestratörün işidir.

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
  offLine: string;         // sinyal kapatılınca gösterilen, o sinyale özel esprili cümle
  network?: boolean;       // true: bu sinyal için ağ isteği atıldı (yalnızca konum)
}
