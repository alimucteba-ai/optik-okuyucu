// "Tara" sekmesi: fotoğraftan cevap kâğıdı okuma.
import { kagitOku, opencvYukle, dosyadanTuval, OkumaHatasi } from '../okuyucu.js';
import { ogrenciBul } from '../db.js';
import { kacis } from '../ui.js';

export default {
  baslik: 'Kâğıt Oku',
  ciz(icerik) {
    icerik.innerHTML = `
      <div class="card">
        <h2>Cevap kâğıdı oku</h2>
        <div class="iki-dugme">
          <button class="btn" id="cekBtn">📷 Fotoğraf çek</button>
          <button class="btn btn-secondary" id="secBtn">🖼️ Galeriden seç</button>
        </div>
        <input type="file" id="kamera" accept="image/*" capture="environment" hidden>
        <input type="file" id="galeri" accept="image/*" multiple hidden>
        <details class="ipucu">
          <summary>İyi bir fotoğraf için</summary>
          <ul>
            <li>Kâğıdı düz ve koyu renkli bir zemine koyun.</li>
            <li>Dört köşedeki siyah kare fotoğrafta tam görünsün.</li>
            <li>Telefonu kâğıdın tam üstünde tutun; elinizin gölgesi düşmesin.</li>
            <li>4'lü basılan kâğıtları kesin; her fotoğrafta tek kâğıt olsun.</li>
          </ul>
        </details>
        <p class="muted small" id="taraDurum"></p>
      </div>
      <div id="sonuclar"></div>`;

    const durum = icerik.querySelector('#taraDurum');
    const sonuclar = icerik.querySelector('#sonuclar');

    // Okuyucuyu arka planda hazırla (ilk seferde birkaç saniye sürer)
    durum.textContent = 'Okuyucu hazırlanıyor…';
    opencvYukle()
      .then(() => { if (durum.isConnected) durum.textContent = 'Okuyucu hazır.'; })
      .catch((e) => { durum.textContent = e.message; });

    const kamera = icerik.querySelector('#kamera');
    const galeri = icerik.querySelector('#galeri');
    icerik.querySelector('#cekBtn').addEventListener('click', () => kamera.click());
    icerik.querySelector('#secBtn').addEventListener('click', () => galeri.click());

    const isle = async (input) => {
      const dosyalar = [...input.files];
      input.value = '';
      for (const [i, dosya] of dosyalar.entries()) {
        durum.textContent = dosyalar.length > 1 ? `Okunuyor… (${i + 1}/${dosyalar.length})` : 'Okunuyor…';
        const kart = document.createElement('div');
        kart.className = 'card sonuc-kart';
        sonuclar.prepend(kart);
        try {
          const tuval = await dosyadanTuval(dosya);
          const sonuc = await kagitOku(tuval);
          await sonucuCiz(kart, sonuc, dosya.name);
        } catch (e) {
          console.error(e);
          kart.classList.add('sonuc-hata');
          kart.innerHTML = `
            <h2>⚠️ Okunamadı</h2>
            <p class="muted small">${kacis(dosya.name)}</p>
            <p><b>${kacis(e.message)}</b></p>
            ${e instanceof OkumaHatasi && e.ipucu ? `<p>${kacis(e.ipucu)}</p>` : ''}`;
        }
      }
      durum.textContent = dosyalar.length ? 'Bitti. Yeni bir kâğıt okutabilirsiniz.' : durum.textContent;
    };
    kamera.addEventListener('change', () => isle(kamera));
    galeri.addEventListener('change', () => isle(galeri));
  },
};

async function sonucuCiz(kart, s, dosyaAdi) {
  // Öğrenci
  let ogrenciHtml;
  const noMetni = s.haneler.map((h) => h.deger ?? '?').join('');
  if (s.ogrenciNo) {
    const bulunan = await ogrenciBul(s.ogrenciNo);
    if (bulunan.length === 1) {
      const o = bulunan[0];
      ogrenciHtml = `<span class="no-rozet">${o.no}</span> <b>${kacis(o.ad)} ${kacis(o.soyad)}</b> <span class="muted">· ${kacis(o.sinifAdi)}</span>`;
    } else if (bulunan.length > 1) {
      ogrenciHtml = `<span class="no-rozet">${s.ogrenciNo}</span> Bu numara birden fazla sınıfta var: ${bulunan.map((o) => `${kacis(o.ad)} ${kacis(o.soyad)} (${kacis(o.sinifAdi)})`).join(', ')}`;
    } else {
      ogrenciHtml = `<span class="no-rozet">${s.ogrenciNo}</span> <span class="uyari-yazi">Bu numara sınıf listelerinde yok.</span>`;
    }
  } else {
    const sorun = s.haneler.some((h) => h.durum === 'coklu') ? 'bir hanede birden fazla rakam işaretli' : 'bazı haneler boş';
    ogrenciHtml = `<span class="no-rozet uyari-rozet">${noMetni}</span> <span class="uyari-yazi">Numara okunamadı: ${sorun}.</span>`;
  }

  const bos = s.cevaplar.filter((c) => c.durum === 'bos').length;
  const coklu = s.cevaplar.filter((c) => c.durum === 'coklu').length;
  const supheli = s.cevaplar.filter((c) => c.supheli).length;

  kart.innerHTML = `
    <div class="sonuc-ogrenci">${ogrenciHtml}</div>
    <p class="small">Kitapçık: ${s.kitapcik.durum === 'tamam' ? `<b>${s.kitapcik.deger}</b>`
      : s.kitapcik.durum === 'coklu' ? '<span class="uyari-yazi">A ve B ikisi de işaretli</span>' : '<span class="muted">işaretlenmemiş</span>'}</p>
    <p class="muted small">${kacis(dosyaAdi)}${s.ters ? ' · kâğıt ters çekilmiş, düzeltildi' : ''}</p>
    <div class="cevap-izgara">
      ${s.cevaplar.map((c) => `
        <div class="cevap ${c.durum}${c.supheli ? ' supheli' : ''}" title="${c.supheli ? 'Emin olunamadı, kontrol edin' : ''}">
          <span class="cevap-no">${c.soru}</span>
          <span class="cevap-harf">${c.durum === 'bos' ? '–' : c.secilen.join('+')}</span>
        </div>`).join('')}
    </div>
    <p class="small">
      ${s.cevaplar.length - bos - coklu} işaretli · ${bos} boş${coklu ? ` · <span class="uyari-yazi">${coklu} soruda çift işaret</span>` : ''}
      ${supheli ? ` · <span class="uyari-yazi">${supheli} soru kontrol edilmeli</span>` : ''}
    </p>
    <details class="gorsel-ac">
      <summary>Okunan kâğıdı göster</summary>
    </details>
    <p class="muted small">Bu bir deneme okumasıdır, kaydedilmez ve puanlanmaz. Puanlamak için <a href="#/tara">Tara</a> sekmesinden bir sınav seçin.</p>`;
  s.gorsel.className = 'okunan-gorsel';
  kart.querySelector('.gorsel-ac').append(s.gorsel);
}
