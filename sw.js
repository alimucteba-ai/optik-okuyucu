// Service worker: uygulamanın internetsiz çalışmasını sağlar.
// Yeni bir sürüm yayınladığınızda SURUM değerini bir artırın.
const SURUM = 'v20';
const ONBELLEK = `optik-${SURUM}`;

const KABUK = [
  './',
  'index.html',
  'plan.html',
  'manifest.webmanifest',
  'css/style.css',
  'css/deneme-rapor.css',
  'js/app.js',
  'js/android.js',
  'js/layout.js',
  'js/form-sheet.js',
  'js/pdf.js',
  'js/db.js',
  'js/import.js',
  'js/ui.js',
  'js/ekranlar/form.js',
  'js/ekranlar/siniflar.js',
  'js/ekranlar/sinif.js',
  'js/ekranlar/tara.js',
  'js/ekranlar/sinavlar.js',
  'js/ekranlar/sinav.js',
  'js/ekranlar/sinav-duzenle.js',
  'js/ekranlar/zipgrade.js',
  'js/zipgrade.js',
  'js/anahtar.js',
  'js/puanlama.js',
  'js/kamera.js',
  'js/sonuc-panel.js',
  'js/ekranlar/okut.js',
  'js/ekranlar/okut-sec.js',
  'js/ekranlar/sonuc.js',
  'js/ekranlar/rapor.js',
  'js/ekranlar/ayarlar.js',
  'js/ekranlar/ogrenci.js',
  'js/deneme.js',
  'js/deneme-form.js',
  'js/deneme-panel.js',
  'js/deneme-rapor.js',
  'js/ekranlar/denemeler.js',
  'js/ekranlar/deneme.js',
  'js/ekranlar/deneme-duzenle.js',
  'js/ekranlar/deneme-form.js',
  'js/ekranlar/deneme-okut.js',
  'js/ekranlar/deneme-sonuc.js',
  'js/ekranlar/deneme-rapor.js',
  'js/ekranlar/deneme-ogrenci.js',
  'js/ekranlar/calisma.js',
  'js/ekranlar/kazanim-eslestir.js',
  'js/calisma-plani.js',
  'js/calisma-link.js',
  'js/karekod.js',
  'js/ornek-sorular.js',
  'js/soru-testi.js',
  'js/plan-sayfasi.js',
  'js/calisma-onerileri.js',
  'js/kazanim.js',
  'js/kazanim-hazir.js',
  'js/rapor.js',
  'js/xlsx.js',
  'js/yedek.js',
  'js/okuyucu.js',
  'vendor/opencv.js',
  // Yazı tanıma (fotoğraftan cevap anahtarı ve sınıf listesi). SIMD'siz eski cihaz çekirdeği
  // (tesseract-core-lstm.wasm.js) yalnızca gerekirse ilk kullanımda indirilip önbelleğe alınır.
  'js/ocr.js',
  'js/liste-oku.js',
  'js/claude-liste.js',
  'js/isimler.js',
  'js/rakam.js',
  'js/rakam-model.js',
  'vendor/tesseract/tesseract.min.js',
  'vendor/tesseract/worker.min.js',
  'vendor/tesseract/tesseract-core-simd-lstm.wasm.js',
  'vendor/tesseract/tur.traineddata.gz',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' → tarayıcının HTTP önbelleği atlanır. Aksi hâlde (GitHub Pages dosyaları 10 dk
  // önbellekte tutulabilir diye işaretler) yeni sürümün önbelleğine eski dosyalar karışabilirdi.
  e.waitUntil(caches.open(ONBELLEK).then((c) => c.addAll(KABUK.map((u) => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((anahtarlar) =>
      Promise.all(anahtarlar.filter((a) => a !== ONBELLEK).map((a) => caches.delete(a)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const istek = e.request;
  if (istek.method !== 'GET') return;
  const url = new URL(istek.url);
  if (url.origin !== self.location.origin) return;

  // Büyük kütüphaneler (vendor/) önce önbellekten: her açılışta yeniden indirilmez.
  if (url.pathname.includes('/vendor/')) {
    e.respondWith(
      caches.match(istek).then((kayit) => kayit || fetch(istek).then((yanit) => {
        const kopya = yanit.clone();
        caches.open(ONBELLEK).then((c) => c.put(istek, kopya));
        return yanit;
      }))
    );
    return;
  }

  // Diğer dosyalar: önce internetten (güncel kalsın), internet yoksa önbellekten.
  // cache: 'no-cache' → her seferinde sunucuya "değişti mi?" diye sorulur (değişmediyse 304, çok küçük);
  // böylece yeni sürüm yayınlanınca eski ve yeni dosyalar karışmaz.
  const ag = istek.mode === 'navigate'
    ? fetch(istek.url, { cache: 'no-cache', credentials: 'same-origin' })
    : fetch(istek, { cache: 'no-cache' });
  e.respondWith(
    ag
      .then((yanit) => {
        if (yanit.ok) {
          const kopya = yanit.clone();
          caches.open(ONBELLEK).then((c) => c.put(istek, kopya));
        }
        return yanit;
      })
      .catch(() => caches.match(istek).then((k) => k || caches.match('index.html')))
  );
});
