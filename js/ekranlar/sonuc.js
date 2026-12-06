// Tek bir okutma sonucunun ayrıntısı ve düzeltilmesi.
import { sonucGetir, sinavGetir, ogrencileriGetir } from '../db.js';
import { sonucPaneli } from '../sonuc-panel.js';

export default {
  baslik: 'Sonuç',
  async ciz(icerik, param) {
    const kayit = await sonucGetir(Number(param));
    const sinav = kayit && await sinavGetir(kayit.sinavId);
    if (!kayit || !sinav) {
      icerik.innerHTML = `<div class="card empty"><h2>Sonuç bulunamadı</h2><a class="btn btn-secondary" href="#/sinavlar">Sınavlara dön</a></div>`;
      return;
    }
    const ogrenciler = await ogrencileriGetir(sinav.sinifId);
    icerik.innerHTML = `
      <a class="geri" href="#/sinav/${sinav.id}">‹ ${sinav.ad.replace(/</g, '&lt;')}</a>
      <div class="card sonuc-panel" id="panel"></div>
      <a class="btn btn-secondary" id="ogrenciSayfa" href="#/ogrenci/${kayit.ogrenciId}" ${kayit.ogrenciId == null ? 'hidden' : ''}>👤 Öğrencinin bütün sınavları ve kazanımları</a>`;
    await sonucPaneli(icerik.querySelector('#panel'), {
      sinav, kayit, ogrenciler, mod: 'detay',
      olaylar: { silindi: () => { location.hash = `#/sinav/${sinav.id}`; } },
    });
  },
};
