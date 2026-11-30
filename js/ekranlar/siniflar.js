// "Sınıflar" sekmesi: sınıf listesi ve yeni sınıf ekleme.
import { siniflariGetir, sinifEkle } from '../db.js';
import { kacis, bildirim } from '../ui.js';

export default {
  baslik: 'Sınıflar',
  async ciz(icerik) {
    const siniflar = await siniflariGetir();

    icerik.innerHTML = `
      <div class="card">
        <h2>Yeni sınıf</h2>
        <form id="yeniSinif" class="satir-form">
          <input id="sinifAd" maxlength="30" placeholder="Örn. 8-A" autocomplete="off" required aria-label="Sınıf adı">
          <button class="btn btn-auto" type="submit">Ekle</button>
        </form>
      </div>

      ${siniflar.length ? `
        <div class="liste">
          ${siniflar.map((s) => `
            <a class="liste-oge" href="#/sinif/${s.id}">
              <span class="liste-ana">${kacis(s.ad)}</span>
              <span class="muted small">${s.ogrenciSayisi} öğrenci</span>
              <span class="ok" aria-hidden="true">›</span>
            </a>`).join('')}
        </div>` : `
        <div class="card empty">
          <div class="big" aria-hidden="true">🏫</div>
          <h2>Henüz sınıf yok</h2>
          <p class="muted">Yukarıdan bir sınıf ekleyin, sonra öğrencileri Excel'den aktarın.</p>
        </div>`}`;

    icerik.querySelector('#yeniSinif').addEventListener('submit', async (e) => {
      e.preventDefault();
      const ad = icerik.querySelector('#sinifAd').value.trim().replace(/\s+/g, ' ');
      if (!ad) return;
      if (siniflar.some((s) => s.ad.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr'))) {
        bildirim(`"${ad}" adında bir sınıf zaten var.`, 'hata');
        return;
      }
      const id = await sinifEkle(ad);
      location.hash = `#/sinif/${id}`;
    });
  },
};
