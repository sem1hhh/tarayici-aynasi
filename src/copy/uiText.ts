import { choose } from './choose.ts';

export const metadata = {
  title: 'Seni Tanıyoruz',
  description: 'Hiçbir şey yazmadan ve izin vermeden tarayıcının seni nasıl ele verdiğini gör. Okunan sinyaller sunucuya gönderilmez.',
};

export const uiText = {
  toastPrefix: 'Gözlem · ',
  scanInitial: choose('scan:initial', ['Okunuyor…', 'Sinyaller bekleniyor…', 'Kayıtlar hazırlanıyor…', 'Tarama başlıyor…']),
  scanProgress: (shown: number, total: number) => choose('scan:progress', [
    `Okunuyor… ${shown} / ${total}`,
    `Tarama sürüyor · ${shown} / ${total}`,
    `Kayıtlar açılıyor · ${shown} / ${total}`,
    `Dosya açılıyor · ${shown} / ${total}`,
  ]),
  scanDone: (read: number, hidden: number) => hidden
    ? choose('scan:partial', [
      `${read} sinyal okundu, ${hidden} tanesi okunamadı.`,
      `Tarama tamamlandı · ${read} okunabilir, ${hidden} belirsiz.`,
      `${read} sinyal kayda geçti. ${hidden} tanesi boş kaldı.`,
      `Dosyada ${read} sinyal var. ${hidden} sinyal okunamadı.`,
    ])
    : choose('scan:done', [
      `${read} sinyal okundu.`,
      `Tarama tamamlandı · ${read} sinyal.`,
      `${read} sinyal kayda geçti.`,
      `Dosyaya ${read} sinyal eklendi.`,
    ]),
  people: (total: string) => choose('scene:full', [
    `${total} kişi`,
    `Kalabalık · ${total} kişi`,
    `Sahnede ${total} kişi`,
    `${total} kişi sahnede`,
  ]),
  crowdCountParts: (total: string) => choose<readonly [string, string]>('scene:partial', [
    [`${total} kişiden `, ' kişi'],
    ['Kalan ', ` / ${total}`],
    ['', ` kişi kaldı · ${total}`],
    ['Sahnede ', ` / ${total} kişi`],
  ]),
  alone: () => choose('scene:alone', [
    'Bu kombinasyonda sen varsın.',
    'Kalabalıktan geriye sen kaldın.',
    'Kalan tek nokta sensin.',
    'Dosyada son nokta artık senin.',
  ]),
};

// Statik iskelet: sinyal verisi içermez, sinyaller daima textContent ile yazılır.
export const skeleton = `
<canvas class="crowd-canvas" aria-hidden="true"></canvas>
<span class="crowd-self" aria-hidden="true"></span>
<main class="page">
  <section class="intro" aria-labelledby="intro-title">
    <div class="file-head">
      <span class="stamp stamp--secret">Gizli</span>
      <dl class="file-meta">
        <div><dt>Dosya no</dt><dd data-file-no>—</dd></div>
        <div><dt>Açılış</dt><dd><time data-opened>—</time></dd></div>
      </dl>
    </div>
    <h1 class="intro-title" id="intro-title">
      <span>Bir şey yazmadın.</span>
      <span>Hiçbir şeye tıklamadın.</span>
      <span class="intro-accent">Ama seni tanımaya başladık.</span>
    </h1>
    <a class="intro-arrow" href="#bulgular" aria-label="Bulgulara in">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M12 4v15m0 0-6.5-6.5M12 19l6.5-6.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/>
      </svg>
    </a>
  </section>

  <section class="section findings" id="bulgular" aria-labelledby="bulgular-title">
    <p class="kicker">Bulgular</p>
    <h2 id="bulgular-title">Tarayıcın seni anlatıyor</h2>
    <dl class="subject">
      <div><dt>Konu</dt><dd>Bu tarayıcının sahibi (adı henüz bilinmiyor)</dd></div>
      <div><dt>Kaynak</dt><dd>Tarayıcının kendisi. İzin istenmedi.</dd></div>
    </dl>
    <p class="lead">
      Bunların hiçbirini sormadık; tarayıcın kendiliğinden verdi. Her kaydın anahtarını kapatabilirsin.
      Arka planda her nokta bir kişi. Açık her sinyal seni kalabalıktan biraz daha ayırır.
    </p>
    <p class="combination redact" hidden aria-live="polite"></p>
    <p class="scan-status" role="status" aria-live="polite" aria-busy="true">${uiText.scanInitial}</p>
    <ol class="cards"></ol>
  </section>

  <section class="section typing" id="yazma"></section>

  <section class="section protect" aria-labelledby="koru-title">
    <p class="kicker">Kendini koru</p>
    <h2 id="koru-title">Buradaki anahtarlar gerçek hayatta yok</h2>
    <p class="lead">Siteler bu sinyalleri izin istemeden okur. Tamamen kaçamazsın ama işlerini zorlaştırabilirsin:</p>
    <ol class="tips">
      <li>
        <strong>Parmak izine karşı korumalı bir tarayıcı kullan.</strong>
        Brave ve Tor Browser bu tür sinyalleri bulanıklaştırır ya da herkeste aynı gösterir.
        Firefox'un “Sıkı” izleme koruması bilinen parmak izi betiklerini engeller; daha ileri giden
        <code>privacy.resistFingerprinting</code> ayarı bazı siteleri bozabilir. Safari de gizli pencerelerde
        gelişmiş parmak izi korumasını açar.
      </li>
      <li>
        <strong>Gereksiz eklentileri kaldır.</strong>
        Her eklenti seni kalabalıktan ayıran bir iz daha olabilir; bazıları da girdiğin her sayfayı okuyabilir.
      </li>
      <li>
        <strong>İşler için ayrı tarayıcı profili aç.</strong>
        Çerezler ve oturumlar profiller arasında taşınmaz. Dürüst olalım: ekran, işlemci, ekran kartı gibi
        donanım sinyalleri her profilde aynı kalır.
      </li>
      <li>
        <strong>Ayarları tek tek kurcalama, kalabalıkta kaybol.</strong>
        Ne kadar sıra dışı ayar yaparsan o kadar nadir olursun; “Beni izleme” bile seni biraz daha ayırt edilebilir
        yapabilir. Korumayı herkese aynı uygulayan bir tarayıcı, tek tek ayarlardan iyidir.
      </li>
    </ol>
  </section>

  <footer class="section outro">
    <p class="kicker kicker--plain">Dosya kapanışı</p>
    <p class="outro-text">
      Bu sayfa sinyallerinin hiçbirini sunucuya göndermedi; sadece konum için bir istek attı.
      <span class="outro-dare">İnanmıyorsan <code>DevTools &gt; Network</code>'e bak.</span>
    </p>
    <a class="outro-top" href="#intro-title">Başa dön ↑</a>
  </footer>
</main>

<aside class="crowd" aria-labelledby="crowd-title">
  <div class="crowd-head">
    <p class="crowd-tag">Ek A · Kalabalık</p>
    <h2 class="crowd-title" id="crowd-title">Senin gibi kaç kişi var?</h2>
    <p class="crowd-desc">Her nokta bir kişi. Açık her sinyal, sana benzemeyenleri söndürür.</p>
  </div>
  <div class="crowd-meta">
    <p class="crowd-count" aria-hidden="true"></p>
    <p class="crowd-note">Oranlar temsilidir.</p>
  </div>
  <p class="sr-only" aria-live="polite" data-crowd-live></p>
</aside>

<div class="toast" role="status" aria-live="polite" aria-atomic="true"><span class="toast-prefix">${uiText.toastPrefix}</span><span data-toast-message></span></div>
`;
