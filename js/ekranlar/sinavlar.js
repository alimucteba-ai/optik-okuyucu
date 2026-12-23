// "Sınavlar" sekmesi: sınav listesi.
import { sinavlariGetir } from '../db.js';
import { kacis, tarihYaz } from '../ui.js';
import { dosyalariBirak, DOSYA_TURLERI } from './zipgrade.js';

export default {
  baslik: 'Sınavlar',
  async ciz(icerik) {
    const sinavlar = await sinavlariGetir();
    icerik.innerHTML = `
      <a class="btn" href="#/sinav-yeni">➕ Yeni sınav</a>
      <div style="height:10px"></div>
      <button type="button" class="btn btn-secondary" id="zgBtn">📥 ZipGrade'den içe aktar</button>
      <input type="file" id="zgDosya" accept="${DOSYA_TURLERI}" multiple hidden>
      <div style="height:16px"></div>
      <a class="dns-kisayol" href="#/denemeler">🎯 <span><b>LGS / deneme sınavı</b> için Deneme bölümüne gidin.</span> ›</a>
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

    // ZipGrade: dosya burada seçilir, içe aktarma ekranı açılınca okunur
    const girdi = icerik.querySelector('#zgDosya');
    icerik.querySelector('#zgBtn').addEventListener('click', () => girdi.click());
    girdi.addEventListener('change', () => {
      if (!girdi.files.length) return;
      dosyalariBirak(girdi.files);
      location.hash = '#/zipgrade';
    });
  },
};
