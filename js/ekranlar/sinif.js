// Bir sınıfın öğrenci listesi: elle ekleme/düzenleme ve Excel/CSV'den aktarma.
import {
  sinifGetir, sinifAdiDegistir, sinifSil,
  ogrencileriGetir, ogrenciKaydet, ogrenciSil, ogrencileriAktar, mevcutNumaralar,
} from '../db.js';
import { dosyaSatirlari, ogrencileriCoz, noDuzelt } from '../import.js';
import { kacis, pencere, bildirim } from '../ui.js';

export default {
  baslik: 'Sınıf',
  async ciz(icerik, param) {
    const sinifId = Number(param);
    const sinif = await sinifGetir(sinifId);
    if (!sinif) {
      icerik.innerHTML = `<div class="card empty"><h2>Sınıf bulunamadı</h2><a class="btn btn-secondary" href="#/siniflar">Sınıflara dön</a></div>`;
      return;
    }
    document.getElementById('baslik').textContent = sinif.ad;
    const ogrenciler = await ogrencileriGetir(sinifId);
    const yenidenCiz = () => this.ciz(icerik, param);

    icerik.innerHTML = `
      <a class="geri" href="#/siniflar">‹ Sınıflar</a>
      <div class="card">
        <div class="baslik-satir">
          <div>
            <h2 class="sinif-ad">${kacis(sinif.ad)}</h2>
            <span class="muted small">${ogrenciler.length} öğrenci</span>
          </div>
          <div class="ikon-dugmeler">
            <button class="ikon-btn" id="adDegistir" title="Adını değiştir" aria-label="Sınıfın adını değiştir">✏️</button>
            <button class="ikon-btn" id="sinifSilBtn" title="Sınıfı sil" aria-label="Sınıfı sil">🗑️</button>
          </div>
        </div>
        <div class="iki-dugme">
          <button class="btn" id="ekleBtn">➕ Elle ekle</button>
          <button class="btn btn-secondary" id="aktarBtn">📥 Dosyadan aktar</button>
        </div>
        <input type="file" id="dosya" accept=".xlsx,.csv,.txt,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
        <p class="muted small">Excel (.xlsx) veya CSV dosyasında <b>Okul No</b>, <b>Ad</b>, <b>Soyad</b> sütunları olmalı. 4 haneden kısa numaraların başına sıfır eklenir (58 → 0058).</p>
      </div>

      ${ogrenciler.length ? `
        ${ogrenciler.length > 8 ? `<input class="arama" id="ara" type="search" placeholder="Ad veya numara ile ara" aria-label="Öğrenci ara">` : ''}
        <div class="liste" id="liste">
          ${ogrenciler.map((o) => `
            <button class="liste-oge" data-id="${o.id}" data-ara="${kacis(`${o.no} ${o.ad} ${o.soyad}`.toLocaleLowerCase('tr'))}">
              <span class="no-rozet">${kacis(o.no)}</span>
              <span class="liste-ana">${kacis(o.ad)} ${kacis(o.soyad)}</span>
              <span class="ok" aria-hidden="true">›</span>
            </button>`).join('')}
        </div>` : `
        <div class="card empty">
          <div class="big" aria-hidden="true">👩‍🎓</div>
          <h2>Bu sınıfta öğrenci yok</h2>
          <p class="muted">Öğrencileri Excel'den aktarın veya tek tek ekleyin.</p>
        </div>`}`;

    // ----- Arama -----
    icerik.querySelector('#ara')?.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLocaleLowerCase('tr');
      icerik.querySelectorAll('#liste .liste-oge').forEach((b) => { b.hidden = q && !b.dataset.ara.includes(q); });
    });

    // ----- Öğrenci ekle / düzenle -----
    const duzenle = (o) => {
      const yeni = !o;
      const { el, kapat } = pencere(`
        <form method="dialog" class="pencere-ic">
          <h2>${yeni ? 'Öğrenci ekle' : 'Öğrenciyi düzenle'}</h2>
          <div class="field">
            <label for="oNo">Okul No</label>
            <input id="oNo" inputmode="numeric" autocomplete="off" maxlength="6" required value="${kacis(o?.no ?? '')}">
          </div>
          <div class="field">
            <label for="oAd">Ad</label>
            <input id="oAd" autocomplete="off" maxlength="60" required value="${kacis(o?.ad ?? '')}">
          </div>
          <div class="field">
            <label for="oSoyad">Soyad</label>
            <input id="oSoyad" autocomplete="off" maxlength="60" value="${kacis(o?.soyad ?? '')}">
          </div>
          <p class="hata-yazi" id="oHata" hidden></p>
          <div class="iki-dugme">
            <button class="btn" type="submit">Kaydet</button>
            <button class="btn btn-secondary" type="button" data-kapat>Vazgeç</button>
          </div>
          ${yeni ? '' : '<button class="btn btn-tehlike" type="button" id="oSil">Öğrenciyi sil</button>'}
        </form>`);
      const hata = (m) => { const h = el.querySelector('#oHata'); h.textContent = m; h.hidden = false; };
      if (yeni) el.querySelector('#oNo').focus();

      el.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const n = noDuzelt(el.querySelector('#oNo').value);
        if (n.hata) return hata(n.hata);
        const ad = el.querySelector('#oAd').value.trim().replace(/\s+/g, ' ');
        const soyad = el.querySelector('#oSoyad').value.trim().replace(/\s+/g, ' ');
        if (!ad) return hata('Ad boş olamaz.');
        try {
          await ogrenciKaydet({ id: o?.id, sinifId, no: n.no, ad, soyad });
        } catch (err) {
          return hata(err.message);
        }
        kapat();
        bildirim(yeni ? `${ad} ${soyad} eklendi (${n.no}).` : 'Kaydedildi.');
        yenidenCiz();
      });

      el.querySelector('#oSil')?.addEventListener('click', async () => {
        if (!confirm(`${o.ad} ${o.soyad} (${o.no}) silinsin mi?`)) return;
        await ogrenciSil(o.id);
        kapat();
        bildirim('Öğrenci silindi.');
        yenidenCiz();
      });
    };

    icerik.querySelector('#ekleBtn').addEventListener('click', () => duzenle(null));
    icerik.querySelectorAll('#liste .liste-oge').forEach((b) => {
      b.addEventListener('click', () => duzenle(ogrenciler.find((o) => o.id === Number(b.dataset.id))));
    });

    // ----- Dosyadan aktar -----
    const dosyaInput = icerik.querySelector('#dosya');
    icerik.querySelector('#aktarBtn').addEventListener('click', () => dosyaInput.click());
    dosyaInput.addEventListener('change', async () => {
      const dosya = dosyaInput.files[0];
      dosyaInput.value = '';
      if (!dosya) return;
      let sonuc;
      try {
        sonuc = ogrencileriCoz(await dosyaSatirlari(dosya));
      } catch (err) {
        console.error(err);
        pencere(`<div class="pencere-ic"><h2>Dosya okunamadı</h2><p>${kacis(err.message)}</p>
          <button class="btn" data-kapat>Tamam</button></div>`);
        return;
      }
      aktarimOnizleme(dosya.name, sonuc);
    });

    const aktarimOnizleme = async (dosyaAdi, { ogrenciler: liste, hatalar, basliksiz }) => {
      const mevcut = await mevcutNumaralar(sinifId);
      const yeniSayisi = liste.filter((o) => !mevcut.has(o.no)).length;
      const { el, kapat } = pencere(`
        <div class="pencere-ic">
          <h2>Aktarım önizlemesi</h2>
          <p class="muted small">${kacis(dosyaAdi)}</p>
          ${liste.length ? `
            <p><b>${liste.length} öğrenci</b> bulundu: ${yeniSayisi} yeni${liste.length - yeniSayisi ? `, ${liste.length - yeniSayisi} tanesi zaten listede (adı güncellenir)` : ''}.</p>`
            : '<p><b>Dosyada aktarılabilecek öğrenci bulunamadı.</b></p>'}
          ${basliksiz ? `<p class="uyari">Başlık satırı bulunamadı. 1. sütun Okul No, 2. sütun Ad, 3. sütun Soyad kabul edildi; aşağıdan kontrol edin.</p>` : ''}
          ${hatalar.length ? `
            <details class="uyari" ${liste.length ? '' : 'open'}>
              <summary>${hatalar.length} satır atlanacak</summary>
              <ul>${hatalar.map((h) => `<li>Satır ${h.satir}: ${kacis(h.mesaj)}</li>`).join('')}</ul>
            </details>` : ''}
          ${liste.length ? `
            <div class="tablo-kap">
              <table class="tablo">
                <thead><tr><th>No</th><th>Ad</th><th>Soyad</th></tr></thead>
                <tbody>${liste.map((o) => `<tr${mevcut.has(o.no) ? '' : ' class="yeni"'}><td>${o.no}</td><td>${kacis(o.ad)}</td><td>${kacis(o.soyad)}</td></tr>`).join('')}</tbody>
              </table>
            </div>` : ''}
          <div class="iki-dugme">
            ${liste.length ? `<button class="btn" id="aktarOnay">Aktar (${liste.length})</button>` : ''}
            <button class="btn btn-secondary" data-kapat>Vazgeç</button>
          </div>
        </div>`);
      el.querySelector('#aktarOnay')?.addEventListener('click', async () => {
        const s = await ogrencileriAktar(sinifId, liste);
        kapat();
        const parca = [`${s.eklenen} öğrenci eklendi`];
        if (s.guncellenen) parca.push(`${s.guncellenen} güncellendi`);
        bildirim(parca.join(', ') + '.');
        yenidenCiz();
      });
    };

    // ----- Sınıf adı / silme -----
    icerik.querySelector('#adDegistir').addEventListener('click', async () => {
      const ad = prompt('Sınıfın yeni adı:', sinif.ad)?.trim().replace(/\s+/g, ' ');
      if (!ad || ad === sinif.ad) return;
      await sinifAdiDegistir(sinifId, ad);
      yenidenCiz();
    });
    icerik.querySelector('#sinifSilBtn').addEventListener('click', async () => {
      if (!confirm(`"${sinif.ad}" sınıfı ve içindeki ${ogrenciler.length} öğrenci silinsin mi? Bu işlem geri alınamaz.`)) return;
      await sinifSil(sinifId);
      bildirim('Sınıf silindi.');
      location.hash = '#/siniflar';
    });
  },
};
