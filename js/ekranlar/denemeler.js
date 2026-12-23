// "Deneme" sekmesi: deneme sınavları listesi.
import { denemeleriGetir, denemeSonuclari } from '../db.js';
import { denemeSoruSayisi } from '../deneme.js';
import { kacis, tarihYaz } from '../ui.js';

/** Liste satırının altındaki kısa bilgi (Tara ekranında da kullanılır). */
export const denemeOzeti = (d, kagit) =>
  `${tarihYaz(d.tarih)} · ${d.oturumlar.length > 1 ? `${d.oturumlar.length} oturum · ` : ''}${denemeSoruSayisi(d)} soru · ${kagit} kâğıt okutuldu`;

export default {
  baslik: 'Deneme Sınavları',
  async ciz(icerik) {
    const denemeler = await denemeleriGetir();
    const sayilar = await Promise.all(denemeler.map(async (d) => (await denemeSonuclari(d.id)).length));
    icerik.innerHTML = `
      <a class="btn" href="#/deneme-yeni">➕ Yeni deneme</a>
      <div style="height:16px"></div>
      ${denemeler.length ? `
        <div class="liste">
          ${denemeler.map((d, i) => `
            <a class="liste-oge" href="#/deneme/${d.id}">
              <span class="liste-ana">${kacis(d.ad)}
                <span class="liste-alt">${denemeOzeti(d, sayilar[i])}</span>
              </span>
              <span class="ok" aria-hidden="true">›</span>
            </a>`).join('')}
        </div>` : `
        <div class="card">
          <h2>LGS denemesi nasıl yapılır?</h2>
          <ol class="dns-adimlar">
            <li><b>Denemeyi oluşturun.</b> "LGS" türü hazır gelir: Sözel 50, Sayısal 40 soru.</li>
            <li><b>Optik formları basın.</b> Her oturumun kâğıdı ayrıdır; PDF olarak indirin ya da yazdırın.</li>
            <li><b>Sınıfları ve cevap anahtarını ekleyin.</b> İkisini de sınavdan sonra girebilirsiniz.</li>
            <li><b>Kâğıtları okutun, raporu alın.</b> İki oturumun kâğıtları karışık okutulabilir.</li>
          </ol>
        </div>`}`;
  },
};
