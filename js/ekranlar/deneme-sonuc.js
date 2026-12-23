// Tek bir deneme kâğıdının ayrıntısı ve düzeltilmesi.
import { denemeSonucGetir, denemeGetir, denemeOgrencileri } from '../db.js';
import { oturumGetir } from '../deneme.js';
import { denemePaneli } from '../deneme-panel.js';
import { kacis } from '../ui.js';

export default {
  baslik: 'Deneme Kâğıdı',
  async ciz(icerik, param) {
    const kayit = await denemeSonucGetir(Number(param));
    const deneme = kayit && await denemeGetir(kayit.denemeId);
    if (!deneme || !oturumGetir(deneme, kayit.oturum)) {
      icerik.innerHTML = '<div class="card empty"><h2>Kâğıt bulunamadı</h2><a class="btn btn-secondary" href="#/denemeler">Denemelere dön</a></div>';
      return;
    }
    const ogrenciler = await denemeOgrencileri(deneme);
    icerik.innerHTML = `
      <a class="geri" href="#/deneme/${deneme.id}">‹ ${kacis(deneme.ad)}</a>
      <div class="card sonuc-panel" id="panel"></div>
      <a class="btn btn-secondary" id="karne">👤 Öğrencinin deneme karnesi</a>`;
    const karne = icerik.querySelector('#karne');
    const karneGuncelle = (k) => {
      karne.hidden = !ogrenciler.some((o) => o.id === k.ogrenciId);
      karne.href = `#/deneme-ogrenci/${deneme.id}-${k.ogrenciId}`;
    };
    karneGuncelle(kayit);
    await denemePaneli(icerik.querySelector('#panel'), {
      deneme, kayit, ogrenciler, mod: 'detay',
      olaylar: { silindi: () => { location.hash = `#/deneme/${deneme.id}`; }, degisti: karneGuncelle },
    });
  },
};
