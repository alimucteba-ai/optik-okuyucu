// Bir sınıfın öğrenci listesi: elle ekleme/düzenleme ve Excel/CSV'den aktarma.
import {
  sinifGetir, sinifAdiDegistir, sinifSil,
  ogrencileriGetir, ogrenciKaydet, ogrenciSil, ogrencileriAktar, mevcutNumaralar,
} from '../db.js';
import { dosyaSatirlari, ogrencileriCoz, noDuzelt } from '../import.js';
import { kacis, pencere, bildirim } from '../ui.js';
import { gorselSec, ilerlemePenceresi } from '../ocr.js';
import { listeFotoOku } from '../liste-oku.js';
import { onlineHazir, claudeIleOku, anahtarPenceresi, OnlineHata } from '../claude-liste.js';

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
        <button class="btn btn-secondary" id="fotoAktarBtn">📷 Listeyi fotoğraftan oku</button>
        ${ogrenciler.length ? `<a class="btn btn-secondary" href="#/calisma/s${sinifId}">📝 Eksikler ve çalışma planları</a>` : ''}
        <input type="file" id="dosya" accept=".xlsx,.csv,.txt,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
        <p class="muted small">Excel (.xlsx) veya CSV dosyasında <b>Okul No</b>, <b>Ad</b>, <b>Soyad</b> sütunları olmalı. 4 haneden kısa numaraların başına sıfır eklenir (58 → 0058).
        <b>📷 Fotoğraftan okuma</b> (el yazısı ya da basılı liste) internet ve Claude API anahtarı ister; okunanları aktarmadan önce kontrol edip düzeltebilirsiniz.</p>
      </div>

      ${ogrenciler.length ? `
        ${ogrenciler.length > 8 ? `<input class="arama" id="ara" type="search" placeholder="Ad veya numara ile ara" aria-label="Öğrenci ara">` : ''}
        <div class="liste" id="liste">
          ${ogrenciler.map((o) => `
            <div class="liste-oge ogrenci-oge" data-ara="${kacis(`${o.no} ${o.ad} ${o.soyad}`.toLocaleLowerCase('tr'))}">
              <a class="ogrenci-link" href="#/ogrenci/${o.id}">
                <span class="no-rozet">${kacis(o.no)}</span>
                <span class="liste-ana">${kacis(o.ad)} ${kacis(o.soyad)}</span>
                <span class="ok" aria-hidden="true">›</span>
              </a>
              <button class="ikon-btn" type="button" data-duzenle="${o.id}" title="Düzenle" aria-label="${kacis(o.ad)} ${kacis(o.soyad)} bilgilerini düzenle">✏️</button>
            </div>`).join('')}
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
        if (!confirm(`${o.ad} ${o.soyad} (${o.no}) silinsin mi? Okutulmuş sınav ve deneme kâğıtları sahipsiz kalır, sıralamaya girmez.`)) return;
        await ogrenciSil(o.id);
        kapat();
        bildirim('Öğrenci silindi.');
        yenidenCiz();
      });
    };

    icerik.querySelector('#ekleBtn').addEventListener('click', () => duzenle(null));
    icerik.querySelectorAll('#liste [data-duzenle]').forEach((b) => {
      b.addEventListener('click', () => duzenle(ogrenciler.find((o) => o.id === Number(b.dataset.duzenle))));
    });

    // ----- Dosyadan aktar -----
    const dosyaInput = icerik.querySelector('#dosya');
    icerik.querySelector('#aktarBtn').addEventListener('click', () => dosyaInput.click());

    // ----- Fotoğraftan liste okuma -----
    // Fotoğraftan liste okuma yalnızca online (Claude API) yapılır. Anahtar yoksa istenir; girmek
    // istemeyen öğretmen listeyi dosyadan aktarır ya da elle girer.
    icerik.querySelector('#fotoAktarBtn').addEventListener('click', async () => {
      if (!onlineHazir() && !(await anahtarPenceresi())) return;
      const dosya = await gorselSec('Sınıf listesinin fotoğrafı');
      if (!dosya) return;
      await fotoOku(dosya);
    });

    const fotoOku = async (dosya) => {
      const ip = ilerlemePenceresi('Sınıf listesi okunuyor');
      // Online okuma ile aynı anda, internetsiz okuyucu yalnızca satırların fotoğraf şeritlerini hazırlar
      // (kontrol kolaylığı için; satır sayıları tutmazsa şerit gösterilmez).
      const seritler = listeFotoOku(dosya, () => {}, { yalnizSerit: true }).catch(() => null);
      let online;
      try {
        online = await claudeIleOku(dosya, (o, m) => ip.guncelle(o, m));
      } catch (e) {
        console.error(e);
        ip.kapat();
        if (e instanceof OnlineHata && e.kalici) {
          if (await anahtarPenceresi({ neden: e.message })) await fotoOku(dosya);
          return;
        }
        pencere(`<div class="pencere-ic"><h2>Liste okunamadı</h2><p>${kacis(e.message)}</p>
          <p class="muted small">Tekrar deneyebilir ya da listeyi <b>📥 Dosyadan aktar</b> veya <b>➕ Elle ekle</b> ile girebilirsiniz.</p>
          <button class="btn" data-kapat>Tamam</button></div>`);
        return;
      }
      ip.guncelle(1, 'Satır görüntüleri hazırlanıyor…');
      const yerel = await seritler;
      ip.kapat();
      // Şeritler ancak satırlar gerçekten hizalıysa gösterilir: sayılar eşit VE numaraların çoğu aynı sırada
      // örtüşüyor olmalı (aksi hâlde yanlış satırın görüntüsü gösterilip öğretmen yanıltılabilir).
      const yo = yerel?.ogrenciler || [];
      const ayniNo = (a, b) => a && b && a.replace(/^0+/, '') === b.replace(/^0+/, '');
      // Üstte fazladan (başlık) ya da eksik satır olabilir: numaraların en çok örtüştüğü kaydırma aranır
      let enKaydir = 0, enOrtusen = -1;
      for (let k = -2; k <= 2; k++) {
        const ortusen = online.filter((o, i) => yo[i + k] && ayniNo(o.no, yo[i + k].no)).length;
        if (ortusen > enOrtusen) { enOrtusen = ortusen; enKaydir = k; }
      }
      const gorseller = online.length && enOrtusen >= online.length * 0.5 ? online.map((_, i) => yo[i + enKaydir]?.gorsel) : [];
      const satirlar = online.map((o, i) => ({ ...o, guven: o.emin ? 95 : 50, gorsel: gorseller[i] }));
      fotoOnizleme(satirlar, '', dosya, !gorseller.some(Boolean));
    };

    const fotoOnizleme = (satirlar, hamMetin, dosya, fotoAcik = false) => {
      // Her öğrenci ayrı bir <tbody>: üstte fotoğraftaki satırın görüntüsü, altında düzenlenebilir alanlar.
      // Yazı tanıma (özellikle el yazısında) hata yapabilir; öğretmen görüntüye bakarak düzeltir.
      const supheli = (o) => o.guven != null && (!o.no || !o.ad || o.guven < 60);
      // İsim çok düşük güvenle okunduysa (çoğu el yazısında) kutuya yazılmaz, yalnızca soluk ipucu olur:
      // böylece yanlış isim fark edilmeden aktarılamaz ("ad boş" uyarısı çıkar).
      const zayif = (o) => o.gorsel && o.guven < 30;
      const satirHtml = (o = { no: '', ad: '', soyad: '' }) => `
        <tbody class="ogr${supheli(o) ? ' kontrol' : ''}">
          ${o.gorsel ? `<tr class="satir-gorsel"><td colspan="4"><img src="${o.gorsel}" alt="Fotoğraftaki satır"></td></tr>` : ''}
          <tr>
            <td><input class="t-no" inputmode="numeric" maxlength="6" value="${kacis(o.no)}" aria-label="Okul no" placeholder="No"></td>
            <td><input class="t-ad" value="${zayif(o) ? '' : kacis(o.ad)}" aria-label="Ad" placeholder="${zayif(o) && o.ad ? kacis(`${o.ad}?`) : 'Ad'}"></td>
            <td><input class="t-soyad" value="${zayif(o) ? '' : kacis(o.soyad)}" aria-label="Soyad" placeholder="${zayif(o) && o.soyad ? kacis(`${o.soyad}?`) : 'Soyad'}"></td>
            <td><button type="button" class="satir-sil" aria-label="Satırı sil">✕</button></td>
          </tr>
        </tbody>`;
      const kontrolSayisi = satirlar.filter(supheli).length;
      const zayifSayisi = satirlar.filter(zayif).length;
      const gorselUrl = URL.createObjectURL(dosya);
      const { el, kapat } = pencere(`
        <div class="pencere-ic pencere-genis">
          <h2>Fotoğraftan okunan liste</h2>
          ${satirlar.length
            ? `<p><b>${satirlar.length} öğrenci satırı</b> bulundu. ${fotoAcik ? 'Numara ve isimleri yukarıdaki fotoğrafla' : 'Her satırın üstünde fotoğraftaki hâli var: numara ve isimleri ona bakarak'}
                kontrol edin, yanlışları düzeltin.${zayifSayisi ? ` <span class="kontrol-not">${zayifSayisi} satırda isim (muhtemelen el yazısı) güvenle okunamadı: boş kutulara fotoğrafa bakarak yazın.</span>`
                : kontrolSayisi ? ` <span class="kontrol-not">Sarı işaretli ${kontrolSayisi} satır özellikle kontrol edilmeli.</span>` : ''}</p>`
            : '<p><b>Fotoğrafta öğrenci satırı bulunamadı.</b> Listeyi düz tutup iyi ışıkta, sayfayı kadraja sığdırarak çekin ya da aşağıya elle ekleyin.</p>'}
          <details class="ham-metin"${fotoAcik ? ' open' : ''}><summary>Fotoğrafın tamamını göster</summary>
            <img src="${gorselUrl}" alt="Okutulan liste" class="okunan-gorsel">${hamMetin.trim() ? `<pre>${kacis(hamMetin.trim())}</pre>` : ''}</details>
          <div class="tablo-kap">
            <table class="tablo duzenle-tablo">
              <thead><tr><th>Okul No</th><th>Ad</th><th>Soyad</th><th></th></tr></thead>
              ${satirlar.map(satirHtml).join('')}
            </table>
          </div>
          <button type="button" class="metin-btn" id="satirEkle">➕ Satır ekle</button>
          <ul class="hata-liste" id="tHatalar" hidden></ul>
          <div class="iki-dugme">
            <button class="btn" id="tAktar">Aktar</button>
            <button class="btn btn-secondary" data-kapat>Vazgeç</button>
          </div>
        </div>`);
      el.addEventListener('close', () => URL.revokeObjectURL(gorselUrl));
      const tablo = el.querySelector('.duzenle-tablo');
      const ogrSatirlari = () => [...tablo.querySelectorAll('tbody.ogr')];
      const sayac = () => { el.querySelector('#tAktar').textContent = `Aktar (${ogrSatirlari().length})`; };
      sayac();
      tablo.addEventListener('click', (e) => {
        if (e.target.closest('.satir-sil')) { e.target.closest('tbody').remove(); sayac(); }
      });
      // Yanlış okunmuş yazının üzerine doğrudan yazılabilsin: alana girince içerik seçilir
      tablo.addEventListener('focusin', (e) => { if (e.target.matches('input')) e.target.select(); });
      tablo.addEventListener('input', (e) => e.target.closest('tbody')?.classList.remove('kontrol'));
      el.querySelector('#satirEkle').addEventListener('click', () => {
        tablo.insertAdjacentHTML('beforeend', satirHtml());
        tablo.lastElementChild.querySelector('input').focus();
        sayac();
      });
      el.querySelector('#tAktar').addEventListener('click', async () => {
        const hatalar = [];
        const liste = [];
        const gorulen = new Map();
        ogrSatirlari().forEach((tr, i) => {
          tr.classList.remove('hatali');
          const n = noDuzelt(tr.querySelector('.t-no').value);
          const ad = tr.querySelector('.t-ad').value.trim().replace(/\s+/g, ' ');
          const soyad = tr.querySelector('.t-soyad').value.trim().replace(/\s+/g, ' ');
          let hata = n.hata ?? (!ad ? 'ad boş' : null);
          if (!hata && gorulen.has(n.no)) hata = `${n.no} numarası ${gorulen.get(n.no)}. satırda da var`;
          if (hata) { hatalar.push(`${i + 1}. satır: ${hata}`); tr.classList.add('hatali'); return; }
          gorulen.set(n.no, i + 1);
          liste.push({ no: n.no, ad, soyad });
        });
        const hl = el.querySelector('#tHatalar');
        hl.hidden = !hatalar.length;
        hl.innerHTML = hatalar.map((h) => `<li>${kacis(h)}</li>`).join('');
        if (hatalar.length) return;
        if (!liste.length) { bildirim('Aktarılacak öğrenci yok.', 'hata'); return; }
        const s = await ogrencileriAktar(sinifId, liste);
        kapat();
        bildirim(`${s.eklenen} öğrenci eklendi${s.guncellenen ? `, ${s.guncellenen} güncellendi` : ''}.`);
        yenidenCiz();
      });
    };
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
      if (!confirm(`"${sinif.ad}" sınıfı ve içindeki ${ogrenciler.length} öğrenci silinsin mi? Bu öğrencilerin okutulmuş sınav ve deneme kâğıtları sahipsiz kalır, sıralamaya girmez. Bu işlem geri alınamaz.`)) return;
      await sinifSil(sinifId);
      bildirim('Sınıf silindi.');
      location.hash = '#/siniflar';
    });
  },
};
