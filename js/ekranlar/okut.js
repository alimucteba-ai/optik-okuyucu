// Bir sınavın kâğıtlarını okutma ekranı: canlı kamera (otomatik çekim) veya fotoğraf/galeri.
import { sinavGetir, sinifGetir, ogrencileriGetir, sinavSonuclari, sonucKaydet } from '../db.js';
import { kagitOku, opencvYukle, dosyadanTuval, OkumaHatasi } from '../okuyucu.js';
import { KameraTarayici } from '../kamera.js';
import { sonucPaneli, kayitOlustur } from '../sonuc-panel.js';
import { ozetiGuncelle } from '../puanlama.js';
import { kacis } from '../ui.js';

/** Okunan kâğıt görüntüsünü saklamak için küçük bir JPEG'e çevirir. */
function gorselBlob(tuval, genislik = 600) {
  const c = document.createElement('canvas');
  c.width = genislik;
  c.height = Math.round(tuval.height * genislik / tuval.width);
  c.getContext('2d').drawImage(tuval, 0, 0, c.width, c.height);
  return new Promise((coz) => c.toBlob(coz, 'image/jpeg', 0.75));
}

export default {
  baslik: 'Kâğıt Okut',
  tarayici: null,

  kapat() {
    this.tarayici?.durdur();
    this.tarayici = null;
    document.removeEventListener('visibilitychange', this.gorunurluk);
  },

  async ciz(icerik, param) {
    const sinav = await sinavGetir(Number(param));
    if (!sinav) {
      icerik.innerHTML = `<div class="card empty"><h2>Sınav bulunamadı</h2><a class="btn btn-secondary" href="#/tara">Geri dön</a></div>`;
      return;
    }
    const sinif = await sinifGetir(sinav.sinifId);
    const ogrenciler = sinif ? await ogrencileriGetir(sinif.id) : [];
    document.getElementById('baslik').textContent = sinav.ad;

    icerik.innerHTML = `
      <a class="geri" href="#/sinav/${sinav.id}">‹ ${kacis(sinav.ad)}</a>
      <div class="okut-ust">
        <span>${sinif ? kacis(sinif.ad) : 'silinmiş sınıf'}</span>
        <span id="sayac" class="sayac"></span>
      </div>
      <div id="kameraAlani" class="kamera-kap">
        <video class="kamera-video" playsinline muted></video>
        <canvas class="kamera-katman"></canvas>
        <div class="kamera-ipucu" id="ipucu">Okuyucu hazırlanıyor…</div>
      </div>
      <div id="sonucAlani" class="card sonuc-panel" hidden></div>
      <div class="card" id="digerYollar">
        <div class="iki-dugme">
          <button class="btn btn-secondary" id="cekBtn">📷 Fotoğraf çek</button>
          <button class="btn btn-secondary" id="secBtn">🖼️ Galeriden seç</button>
        </div>
        <input type="file" id="kameraDosya" accept="image/*" capture="environment" hidden>
        <input type="file" id="galeri" accept="image/*" multiple hidden>
        <p class="muted small">Canlı kamera açılmazsa ya da önceden çekilmiş fotoğraflarınız varsa bunları kullanın.</p>
      </div>`;

    const $ = (s) => icerik.querySelector(s);
    const kameraAlani = $('#kameraAlani');
    const sonucAlani = $('#sonucAlani');
    const ipucuEl = $('#ipucu');
    const ipucu = (m, tur = '') => { ipucuEl.textContent = m; ipucuEl.className = `kamera-ipucu ${tur}`; };

    const sayacGuncelle = async () => {
      const sonuclar = await sinavSonuclari(sinav.id);
      const okutulan = new Set(sonuclar.filter((s) => s.ogrenciId != null).map((s) => s.ogrenciId)).size;
      const eslesmeyen = sonuclar.filter((s) => s.ogrenciId == null).length;
      const el = $('#sayac');
      if (el) el.textContent = `${okutulan}/${ogrenciler.length} okutuldu${eslesmeyen ? ` · ${eslesmeyen} eşleşmeyen` : ''}`;
    };
    await sayacGuncelle();

    // ----- Sıra: kameradan ya da dosyadan gelen kâğıtlar tek tek işlenir -----
    const kuyruk = [];
    let mesgul = false;
    let kameraVar = false;

    const kamerayaDon = (kaldirilmali = true) => {
      sonucAlani.hidden = true;
      sonucAlani.innerHTML = '';
      if (kameraVar) {
        kameraAlani.hidden = false;
        this.tarayici?.devam(kaldirilmali);
      }
    };

    const siradaki = async () => {
      if (mesgul) return;
      const is = kuyruk.shift();
      if (!is) { kamerayaDon(true); return; }
      mesgul = true;
      try {
        const tuval = is.tuval ?? await dosyadanTuval(is.dosya);
        const okuma = await kagitOku(tuval);
        const kayit = kayitOlustur(sinav, okuma, ogrenciler, await gorselBlob(okuma.gorsel));
        // Aynı öğrenci zaten okutulduysa kaydetmeden önce sor (panel uyarıyı gösterir)
        const onceki = kayit.ogrenciId != null
          && (await sinavSonuclari(sinav.id)).some((s) => s.ogrenciId === kayit.ogrenciId);
        if (!onceki) kayit.id = await sonucKaydet(ozetiGuncelle(kayit, sinav));
        if (onceki) navigator.vibrate?.([80, 60, 80]);

        kameraAlani.hidden = true;
        sonucAlani.hidden = false;
        await sonucPaneli(sonucAlani, {
          sinav, kayit, ogrenciler, mod: 'okut',
          olaylar: {
            sonraki: () => { mesgul = false; sayacGuncelle(); siradaki(); },
            tekrar: () => { mesgul = false; sayacGuncelle(); if (is.tuval) kamerayaDon(false); else siradaki(); },
            silindi: () => { mesgul = false; sayacGuncelle(); siradaki(); },
            degisti: () => sayacGuncelle(),
          },
        });
        sonucAlani.scrollIntoView({ block: 'start', behavior: 'smooth' });
        await sayacGuncelle();
      } catch (e) {
        console.error(e);
        mesgul = false;
        const mesaj = e.message + (e instanceof OkumaHatasi && e.ipucu ? ` ${e.ipucu}` : '');
        if (is.tuval && kameraVar) {
          // Kameradan geldiyse kısa bir uyarı verip taramaya devam et
          ipucu(`Okunamadı: ${e.message} Tekrar deneniyor…`, 'hata');
          setTimeout(() => this.tarayici?.devam(false), 1500);
        } else {
          kameraAlani.hidden = true;
          sonucAlani.hidden = false;
          sonucAlani.innerHTML = `
            <h2 class="hata-baslik">⚠️ Okunamadı</h2>
            <p class="muted small">${kacis(is.dosya?.name ?? '')}</p>
            <p>${kacis(mesaj)}</p>
            <button class="btn" id="hataTamam">Tamam</button>`;
          sonucAlani.querySelector('#hataTamam').addEventListener('click', () => siradaki());
        }
      }
    };

    // ----- Dosyadan -----
    const dosyaEkle = (input) => {
      const dosyalar = [...input.files];
      input.value = '';
      if (!dosyalar.length) return;
      this.tarayici?.duraklat();
      kuyruk.push(...dosyalar.map((dosya) => ({ dosya })));
      siradaki();
    };
    $('#cekBtn').addEventListener('click', () => $('#kameraDosya').click());
    $('#secBtn').addEventListener('click', () => $('#galeri').click());
    $('#kameraDosya').addEventListener('change', (e) => dosyaEkle(e.target));
    $('#galeri').addEventListener('change', (e) => dosyaEkle(e.target));

    // ----- Canlı kamera -----
    try {
      await opencvYukle();
    } catch (e) {
      ipucu(e.message, 'hata');
      return;
    }
    if (!KameraTarayici.destekleniyor() && !window.__testKameraAkisi) {
      ipucu(window.isSecureContext
        ? 'Bu tarayıcı canlı kamerayı desteklemiyor. Aşağıdan fotoğraf çekerek devam edin.'
        : 'Canlı kamera yalnızca https:// adreslerinde çalışır. Aşağıdan fotoğraf çekerek devam edin.', 'hata');
      return;
    }
    const baslatKamera = async () => {
      if (!icerik.contains(kameraAlani)) return;
      this.tarayici = new KameraTarayici({
        video: $('.kamera-video'),
        katman: $('.kamera-katman'),
        ipucu,
        yakala: async (tuval) => {
          this.tarayici.duraklat();
          kuyruk.push({ tuval });
          await siradaki();
        },
      });
      ipucu('Kamera açılıyor…');
      try {
        await this.tarayici.baslat();
        kameraVar = true;
        if (!sonucAlani.hidden) this.tarayici.duraklat();
        else ipucu('Kâğıdı kameraya gösterin.');
      } catch (e) {
        console.warn(e);
        this.tarayici = null;
        ipucu(e.name === 'NotAllowedError'
          ? 'Kamera izni verilmedi. Tarayıcı ayarlarından izin verin ya da aşağıdan fotoğraf çekin.'
          : 'Kamera açılamadı. Aşağıdan fotoğraf çekerek devam edebilirsiniz.', 'hata');
      }
    };
    await baslatKamera();

    // Uygulama arka plana alınınca kamerayı kapat, dönünce yeniden aç
    this.gorunurluk = () => {
      if (document.hidden) { this.tarayici?.durdur(); this.tarayici = null; kameraVar = false; }
      else if (!this.tarayici && icerik.contains(kameraAlani)) baslatKamera();
    };
    document.addEventListener('visibilitychange', this.gorunurluk);
  },
};
