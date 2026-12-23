// Bir denemenin ana sayfası: durum, işlemler, kâğıt listesi.
import { denemeGetir, denemeOgrencileri, denemeSonuclari, denemeSonucKaydet, denemeSil, siniflariGetir, ogrenciGetir, ogrenciBul } from '../db.js';
import { oturumSoruSayisi, oturumGetir, kagitPuanla, ogrenciEsle } from '../deneme.js';
import { anahtarliSoru } from '../deneme-panel.js';
import { subeCelisir } from '../deneme-form.js';
import { kacis, tarihYaz, puanYaz, bildirim } from '../ui.js';

/** Kuralın okunaklı yazısı. */
const kuralYazisi = (n) => (n ? `${n} yanlış 1 doğruyu götürür` : 'Yanlışlar doğruyu etkilemez');

/** Öğrencisi belli olmayan kâğıtlardan, şimdiki sınıf listesiyle kendiliğinden eşleşebilecekler.
 *  Yanlış öğrenciye yazmamak için kuşkulu olanlar atlanır; onları öğretmen seçer. */
async function eslesebilenler(eslesmeyen, sonuclar, ogrenciler) {
  const dolu = new Set(sonuclar.map((s) => `${s.ogrenciId}-${s.oturum}`));
  const cikti = [];
  for (const s of eslesmeyen) {
    const o = /^\d+$/.test(s.okunanNo ?? '') ? ogrenciEsle(ogrenciler, s.okunanNo, s.okunanSube) : null;
    if (!o || dolu.has(`${o.id}-${s.oturum}`) || subeCelisir(s.okunanSube, o.sinifAdi)) continue;
    // Öğrencisi hâlâ kayıtlı (yalnızca sınıfı denemeden çıkarılmış): kâğıt onun, başkasına verilmez
    if (s.ogrenciId != null && await ogrenciGetir(s.ogrenciId)) continue;
    // Şube okunmamış ve numara başka bir sınıfta da varsa hangisi olduğu bilinemez
    if (!s.okunanSube && (await ogrenciBul(s.okunanNo)).length > 1) continue;
    dolu.add(`${o.id}-${s.oturum}`);
    cikti.push({ ...s, ogrenciId: o.id });
  }
  return cikti;
}

export default {
  baslik: 'Deneme',
  async ciz(icerik, param) {
    const deneme = await denemeGetir(Number(param));
    if (!deneme) {
      icerik.innerHTML = '<div class="card empty"><h2>Deneme bulunamadı</h2><a class="btn btn-secondary" href="#/denemeler">Denemelere dön</a></div>';
      return;
    }
    document.getElementById('baslik').textContent = deneme.ad;
    const [ogrenciler, sonuclar, tumSiniflar] = await Promise.all([denemeOgrencileri(deneme), denemeSonuclari(deneme.id), siniflariGetir()]);
    const siniflar = tumSiniflar.filter((s) => deneme.sinifIds.includes(s.id));
    const ogrenciIdler = new Set(ogrenciler.map((o) => o.id));
    const eslesmeyen = sonuclar.filter((s) => !ogrenciIdler.has(s.ogrenciId));
    const kagit = new Map(sonuclar.map((s) => [`${s.ogrenciId}-${s.oturum}`, s]));
    const oturumlar = deneme.oturumlar.map((o) => ({
      o, soru: oturumSoruSayisi(o), anahtarli: anahtarliSoru(o),
      eksikler: ogrenciler.filter((x) => !kagit.has(`${x.id}-${o.no}`)),
      eslesmeyen: eslesmeyen.filter((s) => s.oturum === o.no).length,
    }));
    const toplamSoru = oturumlar.reduce((t, x) => t + x.soru, 0);
    const toplamAnahtar = oturumlar.reduce((t, x) => t + x.anahtarli, 0);
    const anahtarYazi = !toplamAnahtar ? 'Henüz girilmedi' : toplamAnahtar < toplamSoru ? `${toplamSoru - toplamAnahtar} soru eksik` : 'Tamam ✓';
    const eslesebilir = await eslesebilenler(eslesmeyen, sonuclar, ogrenciler);
    const net = (s) => (oturumlar.find((x) => x.o.no === s.oturum)?.anahtarli ? puanYaz(kagitPuanla(deneme, s.oturum, s.secimler).toplam.net) : null);

    const buyuk = (href, ikon, ad, alt, sinif = '') => `
      <a class="dns-buyuk ${sinif}" href="${href}"><span class="dns-buyuk-ikon" aria-hidden="true">${ikon}</span><b>${ad}</b><small>${alt}</small></a>`;

    const ogrenciSatiri = (o) => {
      const kagitlari = deneme.oturumlar.map((x) => [x, kagit.get(`${o.id}-${x.no}`)]);
      const ad = `<span class="no-rozet">${kacis(o.no)}</span><span class="liste-ana">${kacis(o.ad)} ${kacis(o.soyad)}</span>`;
      return `
        <div class="liste-oge dns-ogrenci">
          ${kagitlari.some(([, s]) => s) ? `<a class="dns-ogrenci-ad" href="#/deneme-ogrenci/${deneme.id}-${o.id}">${ad}</a>` : `<span class="dns-ogrenci-ad">${ad}</span>`}
          <span class="dns-rozetler">${kagitlari.map(([x, s]) => (s
            ? `<a class="dns-rozet dns-o${x.no}" href="#/deneme-sonuc/${s.id}" aria-label="${x.no}. oturum kâğıdı">${x.no}. ${net(s) ?? '✓'}</a>`
            : `<span class="dns-rozet yok" aria-label="${x.no}. oturum okutulmadı">${x.no}. –</span>`)).join('')}</span>
        </div>`;
    };

    icerik.innerHTML = `
      <a class="geri" href="#/denemeler">‹ Denemeler</a>
      <div class="card">
        <div class="baslik-satir">
          <div>
            <h2 class="sinif-ad">${kacis(deneme.ad)}</h2>
            <span class="muted small">${tarihYaz(deneme.tarih)}${deneme.okul ? ` · ${kacis(deneme.okul)}` : ''}</span>
          </div>
          <a class="ikon-btn" href="#/deneme-duzenle/${deneme.id}" title="Düzenle" aria-label="Denemeyi düzenle">✏️</a>
        </div>
        <dl class="bilgi">
          <dt>Sınıflar</dt><dd>${siniflar.length
            ? `${siniflar.map((s) => kacis(s.ad)).join(', ')} <span class="muted">(${ogrenciler.length} öğrenci)</span>`
            : `<span class="uyari-yazi">Henüz seçilmedi.</span> <a href="#/deneme-duzenle/${deneme.id}">Sınıf ekle</a>`}</dd>
          <dt>Yanlışlar</dt><dd>${kuralYazisi(deneme.yanlisGoturur)}</dd>
        </dl>
      </div>

      <div class="dns-oturumlar">
        ${oturumlar.map(({ o, soru, anahtarli, eksikler, eslesmeyen: e }) => `
          <div class="card dns-oturum-kart">
            <div class="dns-serit dns-o${o.no}"><b>${o.no}. OTURUM</b><span>${kacis(o.ad)}</span></div>
            <div class="dns-sayi"><b>${ogrenciler.length - eksikler.length}</b> / ${ogrenciler.length} <span class="muted small">öğrenci okutuldu${e ? ` · <span class="uyari-yazi">${e} eşleşmeyen</span>` : ''}</span></div>
            <div class="small ${anahtarli === soru ? 'iyi-yazi' : 'uyari-yazi'}">${anahtarli === soru ? `✓ Cevap anahtarı tamam (${soru} soru)` : anahtarli ? `⚠️ Anahtarda ${soru - anahtarli} soru eksik` : '⚠️ Cevap anahtarı girilmedi'}</div>
          </div>`).join('')}
      </div>

      <div class="dns-dugmeler">
        ${buyuk(`#/deneme-form/${deneme.id}`, '🖨️', 'Formları bas', 'PDF ya da yazıcı')}
        ${buyuk(`#/deneme-duzenle/${deneme.id}-anahtar`, '🔑', 'Cevap anahtarı', anahtarYazi, toplamAnahtar < toplamSoru ? 'eksik' : '')}
        ${buyuk(`#/deneme-okut/${deneme.id}`, '📷', 'Formları okut', `${sonuclar.length} kâğıt okutuldu`, 'ana')}
        ${buyuk(`#/deneme-rapor/${deneme.id}`, '📊', 'Rapor', 'Netler ve sıralama')}
      </div>

      ${eslesmeyen.length ? `
        <p class="uyari-yazi">⚠️ ${eslesmeyen.length} kâğıdın öğrencisi belli değil. Dokunup öğrenciyi seçin.</p>
        ${eslesebilir.length ? `<div class="bilgi-kutu">Şimdiki sınıf listesine göre bunların <b>${eslesebilir.length}</b> tanesi numarasından bulunabiliyor.
          <br><button class="btn btn-small-koyu" id="eslestir">Kendiliğinden eşleştir</button></div>` : ''}
        <div class="liste">${eslesmeyen.map((s) => `
          <a class="liste-oge" href="#/deneme-sonuc/${s.id}">
            <span class="no-rozet uyari-rozet">${kacis(s.okunanNo || '?')}</span>
            <span class="liste-ana">${s.ogrenciId == null ? 'Öğrencisi seçilmedi' : 'Öğrencisi listede yok'}
              <span class="liste-alt">${kacis(oturumGetir(deneme, s.oturum)?.ad ?? '')}${s.okunanSube ? ` · ${kacis(s.okunanSube)} şubesi` : ''} · ${new Date(s.zaman).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span></span>
            <span class="dns-rozet dns-o${s.oturum}">${s.oturum}. ${net(s) ?? '✓'}</span>
          </a>`).join('')}</div>` : ''}

      ${sonuclar.length ? oturumlar.filter((x) => x.eksikler.length).map(({ o, eksikler }) => `
        <details class="card okutulmayan">
          <summary>${o.no}. oturumu okutulmayanlar (${eksikler.length})</summary>
          <p>${eksikler.map((x) => `${kacis(x.no)} ${kacis(x.ad)} ${kacis(x.soyad)} <span class="small">(${kacis(x.sinifAdi)})</span>`).join('<br>')}</p>
        </details>`).join('') : ''}

      ${siniflar.map((s) => {
        const liste = ogrenciler.filter((o) => o.sinifId === s.id);
        return `
        <details class="dns-sinif" ${sonuclar.length ? 'open' : ''}>
          <summary>${kacis(s.ad)} <span class="muted small">${liste.length} öğrenci${toplamAnahtar && sonuclar.length ? ' · rozetlerde net' : ''}</span></summary>
          ${liste.length ? `<div class="liste">${liste.map(ogrenciSatiri).join('')}</div>` : '<p class="muted small">Bu sınıfta henüz öğrenci yok. Sınıflar sekmesinden ekleyin.</p>'}
        </details>`;
      }).join('')}

      <button class="btn btn-tehlike" id="silBtn">Denemeyi sil</button>`;

    icerik.querySelector('#eslestir')?.addEventListener('click', async () => {
      for (const s of eslesebilir) await denemeSonucKaydet(s);
      bildirim(`${eslesebilir.length} kâğıt öğrencisiyle eşleştirildi.`);
      this.ciz(icerik, param);
    });
    icerik.querySelector('#silBtn').addEventListener('click', async () => {
      if (!confirm(`"${deneme.ad}" silinsin mi?${sonuclar.length ? ` Okutulmuş ${sonuclar.length} kâğıt da silinecek.` : ''} Bu işlem geri alınamaz.`)) return;
      await denemeSil(deneme.id);
      bildirim('Deneme silindi.');
      location.hash = '#/denemeler';
    });
  },
};
