// Uygulamanın ana dosyası: ekranlar arası geçiş ve PWA kurulumu.
import formEkrani from './ekranlar/form.js';
import siniflarEkrani from './ekranlar/siniflar.js';
import sinifEkrani from './ekranlar/sinif.js';
import taraEkrani from './ekranlar/tara.js';
import sinavlarEkrani from './ekranlar/sinavlar.js';
import sinavEkrani from './ekranlar/sinav.js';
import sinavDuzenleEkrani from './ekranlar/sinav-duzenle.js';
import okutSecEkrani from './ekranlar/okut-sec.js';
import okutEkrani from './ekranlar/okut.js';
import sonucEkrani from './ekranlar/sonuc.js';
import raporEkrani from './ekranlar/rapor.js';
import ayarlarEkrani from './ekranlar/ayarlar.js';
import zipgradeEkrani from './ekranlar/zipgrade.js';
import ogrenciEkrani from './ekranlar/ogrenci.js';
import calismaEkrani from './ekranlar/calisma.js';
import kazanimEslestirEkrani from './ekranlar/kazanim-eslestir.js';
import denemelerEkrani from './ekranlar/denemeler.js';
import denemeEkrani from './ekranlar/deneme.js';
import denemeDuzenleEkrani from './ekranlar/deneme-duzenle.js';
import denemeFormEkrani from './ekranlar/deneme-form.js';
import denemeOkutEkrani from './ekranlar/deneme-okut.js';
import denemeSonucEkrani from './ekranlar/deneme-sonuc.js';
import denemeRaporEkrani from './ekranlar/deneme-rapor.js';
import denemeOgrenciEkrani from './ekranlar/deneme-ogrenci.js';

const icerik = document.getElementById('icerik');
const baslik = document.getElementById('baslik');

// Adres (#/...) → ekran. "sekme": alttaki menüde hangisinin seçili görüneceği.
const ekranlar = {
  sinavlar: { ...sinavlarEkrani, sekme: 'sinavlar' },
  sinav: { ...sinavEkrani, sekme: 'sinavlar' },
  zipgrade: { ...zipgradeEkrani, sekme: 'sinavlar' },
  'sinav-yeni': { ...sinavDuzenleEkrani, sekme: 'sinavlar' },
  'sinav-duzenle': { ...sinavDuzenleEkrani, sekme: 'sinavlar' },
  siniflar: { ...siniflarEkrani, sekme: 'siniflar' },
  sinif: { ...sinifEkrani, sekme: 'siniflar' },
  ogrenci: { ...ogrenciEkrani, sekme: 'siniflar' },
  'kazanim-eslestir': { ...kazanimEslestirEkrani, sekme: 'sinavlar' },
  calisma: { ...calismaEkrani, sekme: 'siniflar' },
  tara: { ...okutSecEkrani, sekme: 'tara' },
  okut: { ...okutEkrani, sekme: 'tara' },
  dene: { ...taraEkrani, sekme: 'tara' },
  sonuc: { ...sonucEkrani, sekme: 'sinavlar' },
  rapor: { ...raporEkrani, sekme: 'sinavlar' },
  ayarlar: { ...ayarlarEkrani, sekme: null },
  form: { ...formEkrani, sekme: 'form' },
  denemeler: { ...denemelerEkrani, sekme: 'denemeler' },
  deneme: { ...denemeEkrani, sekme: 'denemeler' },
  'deneme-yeni': { ...denemeDuzenleEkrani, sekme: 'denemeler' },
  'deneme-duzenle': { ...denemeDuzenleEkrani, sekme: 'denemeler' },
  'deneme-form': { ...denemeFormEkrani, sekme: 'denemeler' },
  'deneme-okut': { ...denemeOkutEkrani, sekme: 'denemeler' },
  'deneme-sonuc': { ...denemeSonucEkrani, sekme: 'denemeler' },
  'deneme-rapor': { ...denemeRaporEkrani, sekme: 'denemeler' },
  'deneme-ogrenci': { ...denemeOgrenciEkrani, sekme: 'denemeler' },
};

let sayac = 0;
let aktif = null;
async function git() {
  const [ad, param] = location.hash.replace(/^#\/?/, '').split('/');
  const ekran = ekranlar[ad] || ekranlar.sinavlar;
  const bu = ++sayac;
  // Önceki ekranın açık kaynaklarını (ör. kamera) kapat
  try { aktif?.kapat?.call(aktif); } catch (e) { console.warn(e); }
  aktif = ekran;
  document.querySelectorAll('dialog.pencere').forEach((d) => d.remove());
  baslik.textContent = ekran.baslik;
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === ekran.sekme));
  try {
    await ekran.ciz.call(ekran, icerik, param);
  } catch (e) {
    console.error(e);
    if (bu === sayac) {
      icerik.innerHTML = `<div class="card empty"><h2>Bir hata oluştu</h2><p class="muted">${String(e.message || e)}</p></div>`;
    }
  }
  if (bu === sayac) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', git);
git();

// ---------- PWA: internetsiz çalışma ve "Uygulamayı yükle" düğmesi ----------
// Android uygulamasında dosyalar zaten telefonda; service worker gerekmez (eski sürüm önbellekte kalmasın).
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !window.OptikAndroid) {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker kaydedilemedi:', e));
}

let kurulumOlayi = null;
const kurBtn = document.getElementById('kurBtn');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  kurulumOlayi = e;
  kurBtn.hidden = false;
});
kurBtn.addEventListener('click', async () => {
  if (!kurulumOlayi) return;
  kurulumOlayi.prompt();
  await kurulumOlayi.userChoice;
  kurulumOlayi = null;
  kurBtn.hidden = true;
});
window.addEventListener('appinstalled', () => { kurBtn.hidden = true; });
