// "Tara" sekmesi: hangi sınavın ya da denemenin kâğıtlarının okutulacağını seçme.
import { sinavlariGetir, sinavSonuclari, denemeleriGetir, denemeSonuclari } from '../db.js';
import { denemeOzeti } from './denemeler.js';
import { kacis, tarihYaz } from '../ui.js';

export default {
  baslik: 'Kâğıt Okut',
  async ciz(icerik) {
    const sinavlar = await sinavlariGetir();
    const sayilar = await Promise.all(sinavlar.map(async (s) => (await sinavSonuclari(s.id)).length));
    const denemeler = await denemeleriGetir();
    const denemeSayilari = await Promise.all(denemeler.map(async (d) => (await denemeSonuclari(d.id)).length));
    icerik.innerHTML = `
      ${denemeler.length ? `
        <h2 class="ara-baslik">Denemeler</h2>
        <div class="liste">
          ${denemeler.map((d, i) => `
            <a class="liste-oge" href="#/deneme-okut/${d.id}">
              <span class="liste-ana">${kacis(d.ad)}
                <span class="liste-alt">${denemeOzeti(d, denemeSayilari[i])}</span>
              </span>
              <span class="ok" aria-hidden="true">📷</span>
            </a>`).join('')}
        </div>
        ${sinavlar.length ? '<h2 class="ara-baslik">Sınavlar</h2>' : ''}` : ''}
      ${sinavlar.length ? `
        <p class="muted">Hangi sınavın kâğıtlarını okutacaksınız?</p>
        <div class="liste">
          ${sinavlar.map((s, i) => `
            <a class="liste-oge" href="#/okut/${s.id}">
              <span class="liste-ana">${kacis(s.ad)}
                <span class="liste-alt">${tarihYaz(s.tarih)} · ${s.sinifAdi ? kacis(s.sinifAdi) : 'silinmiş sınıf'} · ${sayilar[i]} kâğıt okutuldu</span>
              </span>
              <span class="ok" aria-hidden="true">📷</span>
            </a>`).join('')}
        </div>` : denemeler.length ? '' : `
        <div class="card empty">
          <div class="big" aria-hidden="true">📷</div>
          <h2>Önce bir sınav oluşturun</h2>
          <p class="muted">Kâğıtlar bir sınavın cevap anahtarıyla puanlanır.</p>
          <a class="btn" href="#/sinav-yeni">➕ Yeni sınav</a>
          <div style="height:10px"></div>
          <a class="btn btn-secondary" href="#/denemeler">🎯 Deneme sınavı</a>
        </div>`}
      <p class="small"><a href="#/dene">Sınav seçmeden örnek bir kâğıt okut (kaydedilmez)</a></p>`;
  },
};
