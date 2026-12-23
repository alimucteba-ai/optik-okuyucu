// Deneme kâğıtlarını okutma ekranı: canlı kamera (otomatik çekim) veya fotoğraf/galeri.
// Oturum kâğıttaki kareden anlaşılır; iki oturumun kâğıtları karışık okutulabilir.
import { denemeGetir, denemeOgrencileri, denemeSonuclari, denemeSonucKaydet } from '../db.js';
import { denemeCercevesi, denemeDuzeni, sigmaSorunu } from '../deneme-form.js';
import { oturumGetir } from '../deneme.js';
import { kagitOku, opencvYukle, dosyadanTuval, OkumaHatasi } from '../okuyucu.js';
import { KameraTarayici } from '../kamera.js';
import { denemePaneli, denemeKaydiOlustur, ciftKagit, anahtarliSoru } from '../deneme-panel.js';
import { kacis, oku, yaz, pencere, bildirim } from '../ui.js';

const OTOMATIK_SURE = 1500; // ms: sorunsuz kâğıtta panelin ekranda kalma süresi
const GORSEL_GENISLIK = 800;

/** Ekrandan çıkıldığı için okunmayan/kaydedilmeyen kâğıtlar: deneme id → [{ ad, neden }]. Dönünce gösterilir. */
const yarimKalan = new Map();

/** Okunan kâğıt görüntüsünü saklamak için küçük bir JPEG'e çevirir. */
function gorselBlob(tuval) {
  const c = document.createElement('canvas');
  c.width = GORSEL_GENISLIK;
  c.height = Math.round(tuval.height * GORSEL_GENISLIK / tuval.width);
  c.getContext('2d').drawImage(tuval, 0, 0, c.width, c.height);
  return new Promise((coz) => c.toBlob(coz, 'image/jpeg', 0.7));
}

export default {
  baslik: 'Formları Okut',
  tarayici: null,

  kapat() {
    this.birak?.();
    this.birak = null;
    this.tarayici?.durdur();
    this.tarayici = null;
    clearTimeout(this.otoZaman);
    document.removeEventListener('visibilitychange', this.gorunurluk);
  },

  async ciz(icerik, param) {
    const deneme = await denemeGetir(Number(param));
    if (!deneme) {
      icerik.innerHTML = '<div class="card empty"><h2>Deneme bulunamadı</h2><a class="btn btn-secondary" href="#/tara">Geri dön</a></div>';
      return;
    }
    const sorun = deneme.oturumlar.map(sigmaSorunu).find(Boolean);
    if (sorun) {
      icerik.innerHTML = `<div class="card empty"><h2>Kâğıtlar okutulamaz</h2><p>${kacis(sorun)}</p><a class="btn btn-secondary" href="#/deneme-duzenle/${deneme.id}">Denemeyi düzenle</a></div>`;
      return;
    }
    const ogrenciler = await denemeOgrencileri(deneme);
    const ogrenciIle = new Map(ogrenciler.map((o) => [o.id, o]));
    const secenek = { cerceve: denemeCercevesi(), duzenler: deneme.oturumlar.map((o) => denemeDuzeni(deneme, o)) };
    const anahtarsiz = deneme.oturumlar.filter((o) => !anahtarliSoru(o));
    document.getElementById('baslik').textContent = deneme.ad;

    icerik.innerHTML = `
      <a class="geri" href="#/deneme/${deneme.id}">‹ ${kacis(deneme.ad)}</a>
      <div class="dns-sayaclar" id="sayac"></div>
      ${ogrenciler.length ? '' : `<div class="uyari-kutu">⚠️ Bu denemede öğrenci yok. Kâğıtlar yine kaydedilir; <a href="#/deneme-duzenle/${deneme.id}">sınıfları ekleyince</a> numaradan eşleştirebilirsiniz.</div>`}
      ${anahtarsiz.length ? `<p class="muted small">🔑 ${anahtarsiz.map((o) => `${o.no}. oturumun`).join(' ve ')} cevap anahtarı girilmemiş. Okutmaya devam edebilirsiniz; anahtarı girince kâğıtlar puanlanır.</p>` : ''}
      <div id="kameraAlani" class="kamera-kap">
        <video class="kamera-video" playsinline muted></video>
        <canvas class="kamera-katman"></canvas>
        <div class="kamera-ipucu" id="ipucu">Okuyucu hazırlanıyor…</div>
      </div>
      <div class="bilgi-kutu" id="islem" hidden></div>
      <div class="dns-oto" id="oto" hidden><span>✓ Kaydedildi, sonraki kâğıda geçiliyor…</span><button class="btn btn-small-koyu" id="otoDur">Dur</button></div>
      <div id="sonucAlani" class="card sonuc-panel" hidden></div>
      <div class="card" id="okunamayanlar" hidden></div>
      <div class="card" id="digerYollar">
        <label class="onay"><input type="checkbox" id="otoAyar" ${oku('denemeOtomatik', true) ? 'checked' : ''}><span>Sorunsuz okunan kâğıttan sonra otomatik devam et</span></label>
        <div class="iki-dugme">
          <button class="btn btn-secondary" id="cekBtn">📷 Fotoğraf çek</button>
          <button class="btn btn-secondary" id="secBtn">🖼️ Galeriden seç</button>
        </div>
        <input type="file" id="kameraDosya" accept="image/*" capture="environment" hidden>
        <input type="file" id="galeri" accept="image/*" multiple hidden>
        <p class="muted small">Oturumların kâğıtlarını karışık okutabilirsiniz. Galeriden birden çok fotoğraf seçilebilir.</p>
      </div>
      <div id="sonlar"></div>`;

    const $ = (s) => icerik.querySelector(s);
    const kameraAlani = $('#kameraAlani');
    const sonucAlani = $('#sonucAlani');
    const ipucuEl = $('#ipucu');
    const islemEl = $('#islem');
    const ekranda = () => icerik.contains(kameraAlani);
    const ipucu = (m, tur = '') => { ipucuEl.textContent = m; ipucuEl.className = `kamera-ipucu ${tur}`; };
    $('#otoAyar').addEventListener('change', (e) => yaz('denemeOtomatik', e.target.checked));

    // ----- Sayaç ve son okutulanlar -----
    const sayacGuncelle = async () => {
      const sonuclar = await denemeSonuclari(deneme.id);
      if (!ekranda()) return;
      const eslesmeyen = sonuclar.filter((s) => !ogrenciIle.has(s.ogrenciId)).length;
      $('#sayac').innerHTML = deneme.oturumlar.map((o) => {
        const n = sonuclar.filter((s) => s.oturum === o.no && ogrenciIle.has(s.ogrenciId)).length;
        return `<span class="dns-sayac dns-o${o.no}">${o.no}. ${kacis(o.ad)} <b>${n}/${ogrenciler.length}</b></span>`;
      }).join('') + (eslesmeyen ? `<span class="dns-sayac eslesmeyen">⚠️ ${eslesmeyen} eşleşmeyen</span>` : '');
      const sonlar = sonuclar.slice(-5).reverse();
      $('#sonlar').innerHTML = sonlar.length ? `
        <h3 class="ara-baslik">Son okutulanlar</h3>
        <div class="liste">${sonlar.map((s) => {
          const o = ogrenciIle.get(s.ogrenciId);
          return `<a class="liste-oge" href="#/deneme-sonuc/${s.id}">
            <span class="no-rozet ${o ? '' : 'uyari-rozet'}">${kacis(o?.no ?? (s.okunanNo || '?'))}</span>
            <span class="liste-ana">${o ? `${kacis(o.ad)} ${kacis(o.soyad)}` : 'Öğrencisi seçilmedi'}<span class="liste-alt">${kacis(o?.sinifAdi ?? '')}</span></span>
            <span class="dns-rozet dns-o${s.oturum}">${s.oturum}. oturum</span></a>`;
        }).join('')}</div>` : '';
    };
    await sayacGuncelle();

    // ----- Okunamayan fotoğraflar: diğerlerini durdurmaz, listede birikir -----
    const okunamayan = yarimKalan.get(deneme.id) ?? [];
    yarimKalan.delete(deneme.id);
    const okunamayanCiz = () => {
      const el = $('#okunamayanlar');
      if (!el) return;
      el.hidden = !okunamayan.length;
      el.innerHTML = `
        <h2 class="hata-baslik">⚠️ Okunamayan kâğıt: ${okunamayan.length}</h2>
        <ul class="dns-okunamayan">${okunamayan.map((x) => `<li><b>${kacis(x.ad)}</b><br>${kacis(x.neden)}</li>`).join('')}</ul>
        <button class="btn btn-secondary">Tamam, listeyi kapat</button>`;
      el.querySelector('button').addEventListener('click', () => { okunamayan.length = 0; okunamayanCiz(); });
    };

    if (okunamayan.length) okunamayanCiz();

    // ----- Sıra: kameradan ya da dosyadan gelen kâğıtlar tek tek işlenir -----
    const kuyruk = [];
    let mesgul = false;
    let kameraVar = false;
    let panel = null;
    const kagitAdi = (is) => is.dosya?.name ?? 'Kamerayla çekilen kâğıt';
    let simdiki = null; // işlenmekte ya da panelde olan kâğıt
    const yarimBirak = (liste) => {
      if (!liste.length) return;
      yarimKalan.set(deneme.id, [...(yarimKalan.get(deneme.id) ?? []), ...liste]);
      bildirim(`${liste.length} kâğıt kaydedilmeden ekrandan çıkıldı. Okutma ekranına dönünce listesini görürsünüz.`, 'hata');
    };
    this.birak = () => {
      const kalan = kuyruk.splice(0).map((is) => ({ ad: kagitAdi(is), neden: 'Ekrandan çıkıldığı için okunmadı. Yeniden okutun.' }));
      if (panel && !panel.kayitliMi()) kalan.unshift({ ad: kagitAdi(simdiki), neden: 'Bu öğrencinin kâğıdı zaten vardı; karar verilmeden çıkıldığı için bu kâğıt kaydedilmedi.' });
      yarimBirak(kalan);
    };
    let dosyaToplam = 0, dosyaSira = 0;

    const otoIptal = () => { clearTimeout(this.otoZaman); const el = $('#oto'); if (el) el.hidden = true; };
    $('#otoDur').addEventListener('click', otoIptal);
    sonucAlani.addEventListener('pointerdown', otoIptal); // öğretmen panele dokunduysa bekle

    const paneliKapat = () => {
      otoIptal();
      panel?.temizle();
      panel = null;
      sonucAlani.hidden = true;
      sonucAlani.innerHTML = '';
    };

    const kamerayaDon = (kaldirilmali) => {
      paneliKapat();
      islemEl.hidden = true;
      kameraAlani.hidden = false;
      if (kameraVar) this.tarayici?.devam(kaldirilmali);
    };

    /** Panelden çıkış: sıradaki kâğıda ya da kameraya. */
    const gec = (kaldirilmali = true) => {
      if (!mesgul) return;
      mesgul = false;
      sayacGuncelle();
      if (kuyruk.length) { paneliKapat(); siradaki(); } else kamerayaDon(kaldirilmali);
    };

    const okunamadi = (is, e) => {
      if (!ekranda()) { yarimBirak([{ ad: kagitAdi(is), neden: e.message }]); return; }
      console.warn('Okunamadı:', e);
      mesgul = false;
      const mesaj = e instanceof OkumaHatasi ? `${e.message}${e.ipucu ? ` ${e.ipucu}` : ''}` : `Beklenmeyen hata: ${e.message}`;
      if (is.dosya) {
        okunamayan.push({ ad: is.dosya.name, neden: mesaj });
        okunamayanCiz();
        siradaki();
        return;
      }
      ipucu(mesaj, 'hata'); // kamera: kısa bir uyarıdan sonra taramaya devam
      setTimeout(() => { if (!mesgul) this.tarayici?.devam(false); }, 2000);
      if (kuyruk.length) siradaki();
    };

    const siradaki = async () => {
      if (mesgul) return;
      const is = kuyruk.shift();
      if (!is) {
        dosyaToplam = dosyaSira = 0;
        kamerayaDon(true);
        if (okunamayan.length) $('#okunamayanlar')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      }
      mesgul = true;
      simdiki = is;
      if (is.dosya) {
        kameraAlani.hidden = true;
        islemEl.hidden = false;
        islemEl.textContent = `Fotoğraf okunuyor… ${++dosyaSira} / ${dosyaToplam}`;
        await new Promise((c) => setTimeout(c, 30)); // yazı ekrana gelsin
      }

      let kayit, uyarilar;
      try {
        const okuma = await kagitOku(is.tuval ?? await dosyadanTuval(is.dosya), secenek);
        ({ kayit, uyarilar } = denemeKaydiOlustur(deneme, okuma, ogrenciler, await gorselBlob(okuma.gorsel)));
      } catch (e) {
        okunamadi(is, e);
        return;
      }

      try {
        // Aynı öğrencinin bu oturumda kâğıdı varsa kaydetmeden önce sorulur (panel uyarıyı gösterir)
        const cift = await ciftKagit(kayit);
        if (!cift) kayit.id = await denemeSonucKaydet(kayit);
        const sorunsuz = ogrenciIle.has(kayit.ogrenciId) && !cift && !uyarilar.length && !kayit.supheli.some(Boolean);
        if (!ekranda()) {
          if (cift) yarimBirak([{ ad: kagitAdi(is), neden: 'Bu öğrencinin kâğıdı zaten vardı; bu kâğıt kaydedilmedi.' }]);
          return;
        }
        if (!sorunsuz) navigator.vibrate?.([80, 60, 80]);

        kameraAlani.hidden = true;
        islemEl.hidden = true;
        sonucAlani.hidden = false;
        panel = await denemePaneli(sonucAlani, {
          deneme, kayit, ogrenciler, uyarilar, mod: 'okut',
          olaylar: {
            sonraki: () => gec(),
            tekrar: is.dosya ? null : () => gec(false), // galeriden gelen fotoğraf yeniden çekilemez
            silindi: () => gec(),
            degisti: () => sayacGuncelle(),
          },
        });
        await sayacGuncelle();
        if (!ekranda()) return;
        if (sorunsuz && $('#otoAyar').checked) {
          $('#oto').hidden = false;
          clearTimeout(this.otoZaman);
          this.otoZaman = setTimeout(() => gec(), OTOMATIK_SURE);
        }
        $(sorunsuz && $('#otoAyar').checked ? '#oto' : '#sonucAlani').scrollIntoView({ block: 'start' });
      } catch (e) {
        // Kaydetme hatası (ör. telefonda yer kalmadı) sessizce geçilmez
        console.error(e);
        const o = oturumGetir(deneme, kayit.oturum);
        const { el } = pencere(`<div class="pencere-ic"><h2>⚠️ Kâğıt kaydedilemedi</h2>
          <p>${o.no}. oturum, numara ${kacis(kayit.okunanNo)}. Bu kâğıdı bir kenara ayırıp tekrar okutun.</p>
          <p class="muted small">${kacis(e?.message ?? e)}. Telefonda boş yer kaldığından emin olun.</p><button class="btn" data-kapat>Tamam</button></div>`);
        el.addEventListener('close', () => gec());
      }
    };

    // ----- Dosyadan -----
    const dosyaEkle = (input) => {
      const dosyalar = [...input.files];
      input.value = '';
      if (!dosyalar.length) return;
      this.tarayici?.duraklat();
      dosyaToplam += dosyalar.length;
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
    if (!ekranda()) return;
    if (!KameraTarayici.destekleniyor() && !window.__testKameraAkisi) {
      ipucu(window.isSecureContext
        ? 'Bu tarayıcı canlı kamerayı desteklemiyor. Aşağıdan fotoğraf çekerek devam edin.'
        : 'Canlı kamera yalnızca https:// adreslerinde çalışır. Aşağıdan fotoğraf çekerek devam edin.', 'hata');
      return;
    }
    const baslatKamera = async () => {
      if (!ekranda()) return;
      const t = this.tarayici = new KameraTarayici({
        video: $('.kamera-video'),
        katman: $('.kamera-katman'),
        ipucu,
        cerceve: secenek.cerceve,
        yakala: async (tuval) => {
          t.duraklat();
          kuyruk.push({ tuval });
          await siradaki();
        },
      });
      ipucu('Kamera açılıyor…');
      try {
        await t.baslat();
        // İzin beklenirken ekrandan çıkıldıysa kamera açık kalmasın
        if (this.tarayici !== t || !ekranda()) { t.durdur(); return; }
        kameraVar = true;
        if (mesgul) t.duraklat();
        else ipucu('Kâğıdı kameraya gösterin.');
      } catch (e) {
        if (this.tarayici !== t) return;
        console.warn(e);
        this.tarayici = null;
        ipucu(e.name === 'NotAllowedError'
          ? 'Kamera izni verilmedi. Tarayıcı ayarlarından izin verin ya da aşağıdan fotoğraf çekin.'
          : 'Kamera açılamadı. Aşağıdan fotoğraf çekerek devam edebilirsiniz.', 'hata');
      }
    };

    // Uygulama arka plana alınınca kamerayı kapat, dönünce yeniden aç
    this.gorunurluk = () => {
      if (document.hidden) { this.tarayici?.durdur(); this.tarayici = null; kameraVar = false; }
      else if (!this.tarayici && ekranda()) baslatKamera();
    };
    document.addEventListener('visibilitychange', this.gorunurluk);
    await baslatKamera();
  },
};
