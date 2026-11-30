// "Tara" sekmesi: hangi sınavın kâğıtlarının okutulacağını seçme.
import { sinavlariGetir, sinavSonuclari } from '../db.js';
import { kacis, tarihYaz } from '../ui.js';

export default {
  baslik: 'Kâğıt Okut',
  async ciz(icerik) {
    const sinavlar = await sinavlariGetir();
    const sayilar = await Promise.all(sinavlar.map(async (s) => (await sinavSonuclari(s.id)).length));
    icerik.innerHTML = `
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
        </div>` : `
        <div class="card empty">
          <div class="big" aria-hidden="true">📷</div>
          <h2>Önce bir sınav oluşturun</h2>
          <p class="muted">Kâğıtlar bir sınavın cevap anahtarıyla puanlanır.</p>
          <a class="btn" href="#/sinav-yeni">➕ Yeni sınav</a>
        </div>`}
      <p class="small"><a href="#/dene">Sınav seçmeden deneme okuması yap</a></p>`;
  },
};
