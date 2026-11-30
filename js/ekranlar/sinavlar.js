// "Sınavlar" sekmesi: sınav listesi.
import { sinavlariGetir } from '../db.js';
import { kacis, tarihYaz } from '../ui.js';

export default {
  baslik: 'Sınavlar',
  async ciz(icerik) {
    const sinavlar = await sinavlariGetir();
    icerik.innerHTML = `
      <a class="btn" href="#/sinav-yeni">➕ Yeni sınav</a>
      <div style="height:16px"></div>
      ${sinavlar.length ? `
        <div class="liste">
          ${sinavlar.map((s) => `
            <a class="liste-oge" href="#/sinav/${s.id}">
              <span class="liste-ana">
                ${kacis(s.ad)}
                <span class="liste-alt">${tarihYaz(s.tarih)} · ${s.sinifAdi ? kacis(s.sinifAdi) : '<i>silinmiş sınıf</i>'} · ${s.anahtar.A.length} soru${s.kitapcikli ? ' · A/B' : ''}</span>
              </span>
              <span class="ok" aria-hidden="true">›</span>
            </a>`).join('')}
        </div>` : `
        <div class="card empty">
          <div class="big" aria-hidden="true">📋</div>
          <h2>Henüz sınav yok</h2>
          <p class="muted">"Yeni sınav" ile sınavın adını, tarihini, sınıfını ve cevap anahtarını girin.</p>
        </div>`}`;
  },
};
