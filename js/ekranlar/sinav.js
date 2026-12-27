// Bir sınavın ayrıntısı: bilgiler ve cevap anahtarı.
import { sinavGetir, sinifGetir, ogrencileriGetir, sinavSonuclari, sinavKaydet } from '../db.js';
import { kacis, tarihYaz, puanYaz, bildirim } from '../ui.js';
import { kazanimVar } from '../kazanim.js';
import { hazirBul } from '../kazanim-hazir.js';
import { yanlisKuraliYazisi } from '../puanlama.js';

export function anahtarIzgarasi(cevaplar, puanlar) {
  const esit = puanlar.every((p) => p === puanlar[0]);
  return `
    <div class="cevap-izgara">
      ${cevaplar.map((h, i) => `
        <div class="cevap tamam">
          <span class="cevap-no">${i + 1}${esit ? '' : `<small class="cevap-puan">${puanYaz(puanlar[i])} p</small>`}</span>
          <span class="cevap-harf">${h}</span>
        </div>`).join('')}
    </div>`;
}

export default {
  baslik: 'Sınav',
  async ciz(icerik, param) {
    const sinav = await sinavGetir(Number(param));
    if (!sinav) {
      icerik.innerHTML = `<div class="card empty"><h2>Sınav bulunamadı</h2><a class="btn btn-secondary" href="#/sinavlar">Sınavlara dön</a></div>`;
      return;
    }
    document.getElementById('baslik').textContent = sinav.ad;
    const sinif = await sinifGetir(sinav.sinifId);
    const ogrenciler = sinif ? await ogrencileriGetir(sinif.id) : [];
    const ogrenciSayisi = ogrenciler.length;
    const sonuclarHtml = sonucListesi(sinav, await sinavSonuclari(sinav.id), ogrenciler);
    const toplam = sinav.puanlar.reduce((a, b) => a + b, 0);
    const esit = sinav.puanlar.every((p) => p === sinav.puanlar[0]);
    const hazir = hazirBul(sinav);

    icerik.innerHTML = `
      <a class="geri" href="#/sinavlar">‹ Sınavlar</a>
      <div class="card">
        <div class="baslik-satir">
          <div>
            <h2 class="sinif-ad">${kacis(sinav.ad)}</h2>
            <span class="muted small">${tarihYaz(sinav.tarih)}</span>
          </div>
          <a class="ikon-btn" href="#/sinav-duzenle/${sinav.id}" title="Düzenle" aria-label="Sınavı düzenle">✏️</a>
        </div>
        <dl class="bilgi">
          <dt>Sınıf</dt><dd>${sinif ? `${kacis(sinif.ad)} <span class="muted">(${ogrenciSayisi} öğrenci)</span>` : '<i>silinmiş sınıf</i>'}</dd>
          <dt>Soru</dt><dd>${sinav.anahtar.A.length}</dd>
          <dt>Puan</dt><dd>${esit ? `Her soru ${puanYaz(sinav.puanlar[0])} puan · ` : 'Sorulara göre değişiyor · '}toplam <b>${puanYaz(toplam)}</b></dd>
          <dt>Yanlışlar</dt><dd>${kacis(yanlisKuraliYazisi(sinav))}</dd>
          <dt>Kitapçık</dt><dd>${sinav.kitapcikli ? 'A ve B (ayrı anahtar)' : 'Tek anahtar'}</dd>
          <dt>Kazanım</dt><dd>${kazanimVar(sinav) ? `${new Set(sinav.kazanimlar.A.filter(Boolean)).size} kazanım` : '<span class="muted">girilmemiş</span>'}</dd>
        </dl>
        ${!kazanimVar(sinav) && hazir ? `<div class="bilgi-kutu">Bu sınavın cevap anahtarı <b>${kacis(hazir.ad)}</b> ile aynı.
          <button type="button" class="btn btn-secondary btn-ince" id="hazirEkle">Kazanımlarını ekle</button></div>` : ''}
        <a class="btn btn-secondary" href="#/kazanim-eslestir/${sinav.id}">🧩 Kazanımları eşleştir</a>
      </div>

      ${sonuclarHtml}

      <div class="card">
        <h2>${sinav.kitapcikli ? 'A kitapçığı cevap anahtarı' : 'Cevap anahtarı'}</h2>
        ${anahtarIzgarasi(sinav.anahtar.A, sinav.puanlar)}
      </div>
      ${sinav.kitapcikli ? `
        <div class="card">
          <h2>B kitapçığı cevap anahtarı</h2>
          ${anahtarIzgarasi(sinav.anahtar.B, sinav.puanlar)}
        </div>` : ''}`;

    icerik.querySelector('#hazirEkle')?.addEventListener('click', async () => {
      await sinavKaydet({ ...sinav, kazanimlar: { A: [...hazir.kazanimlar] } });
      bildirim(`${hazir.ad} kazanımları eklendi.`);
      this.ciz(icerik, param);
    });
  },
};

function sonucListesi(sinav, sonuclar, ogrenciler) {
  const ogrenciIle = new Map(ogrenciler.map((o) => [o.id, o]));
  const eslesmeyen = sonuclar.filter((s) => s.ogrenciId == null || !ogrenciIle.has(s.ogrenciId));
  const eslesen = sonuclar
    .filter((s) => ogrenciIle.has(s.ogrenciId))
    .sort((a, b) => ogrenciIle.get(a.ogrenciId).no.localeCompare(ogrenciIle.get(b.ogrenciId).no));
  const okutulan = new Set(eslesen.map((s) => s.ogrenciId));
  const okutulmayan = ogrenciler.filter((o) => !okutulan.has(o.id));
  const ortalama = eslesen.length ? eslesen.reduce((t, s) => t + s.puan, 0) / eslesen.length : null;
  const satir = (s, ad, no) => `
    <a class="liste-oge" href="#/sonuc/${s.id}">
      ${no ? `<span class="no-rozet">${kacis(no)}</span>` : '<span class="no-rozet uyari-rozet">?</span>'}
      <span class="liste-ana">${ad}
        <span class="liste-alt">${s.dogru} D · ${s.yanlis} Y · ${s.bos} B${s.coklu ? ` · ${s.coklu} çift` : ''}${sinav.kitapcikli ? ` · ${s.kitapcik} kitapçığı` : ''}</span>
      </span>
      <span class="liste-puan">${puanYaz(s.puan)}</span>
    </a>`;

  return `
    <div class="card">
      <div class="baslik-satir">
        <h2>Sonuçlar</h2>
        <span class="muted small">${okutulan.size}/${ogrenciler.length} okutuldu${ortalama != null ? ` · ort. ${puanYaz(Math.round(ortalama * 10) / 10)}` : ''}</span>
      </div>
      <div class="iki-dugme">
        <a class="btn" href="#/okut/${sinav.id}">📷 Kâğıtları okut</a>
        <a class="btn btn-secondary" href="#/rapor/${sinav.id}">📊 Rapor ve Excel</a>
      </div>
    </div>
    ${eslesmeyen.length ? `
      <p class="uyari-yazi small">⚠️ ${eslesmeyen.length} kâğıdın öğrencisi belirlenemedi. Dokunup öğrenci seçin.</p>
      <div class="liste">${eslesmeyen.map((s) => satir(s, `<i>Numara: ${kacis(s.okunanNo || '?')}</i>`, null)).join('')}</div>` : ''}
    ${eslesen.length ? `<div class="liste">${eslesen.map((s) => {
      const o = ogrenciIle.get(s.ogrenciId);
      return satir(s, `${kacis(o.ad)} ${kacis(o.soyad)}`, o.no);
    }).join('')}</div>` : ''}
    ${okutulmayan.length && sonuclar.length ? `
      <details class="card okutulmayan">
        <summary>Okutulmayan öğrenciler (${okutulmayan.length})</summary>
        <p>${okutulmayan.map((o) => `${kacis(o.no)} ${kacis(o.ad)} ${kacis(o.soyad)}`).join('<br>')}</p>
      </details>` : ''}`;
}
