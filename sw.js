// Service worker: uygulamanın internetsiz çalışmasını sağlar.
// Yeni bir sürüm yayınladığınızda SURUM değerini bir artırın.
const SURUM = 'v9';
const ONBELLEK = `optik-${SURUM}`;

const KABUK = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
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
  'js/anahtar.js',
  'js/puanlama.js',
  'js/kamera.js',
  'js/sonuc-panel.js',
  'js/ekranlar/okut.js',
  'js/ekranlar/okut-sec.js',
  'js/ekranlar/sonuc.js',
  'js/ekranlar/rapor.js',
  'js/ekranlar/ayarlar.js',
  'js/rapor.js',
  'js/xlsx.js',
  'js/yedek.js',
  'js/okuyucu.js',
  'vendor/opencv.js',
  // Yazı tanıma (fotoğraftan cevap anahtarı ve sınıf listesi). SIMD'siz eski cihaz çekirdeği
  // (tesseract-core-lstm.wasm.js) yalnızca gerekirse ilk kullanımda indirilip önbelleğe alınır.
  'js/ocr.js',
  'vendor/tesseract/tesseract.min.js',
  'vendor/tesseract/worker.min.js',
  'vendor/tesseract/tesseract-core-simd-lstm.wasm.js',
  'vendor/tesseract/tur.traineddata.gz',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(ONBELLEK).then((c) => c.addAll(KABUK)));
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
  e.respondWith(
    fetch(istek)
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
