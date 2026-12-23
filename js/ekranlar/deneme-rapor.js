// Deneme raporu: özet ve sıralama, branş analizi, soru analizi, okuma durumu; Excel indirme/paylaşma.
import { denemeGetir, denemeSonuclari, denemeOgrencileri, ogrenciGetir } from '../db.js';
import { harfler } from '../deneme.js';
import {
  denemeRaporHesapla, ozetHesapla, bransAnalizi, sinifKarsilastirma, netDagilimi, soruAnalizi, enCokYanlislar,
  okumaAnalizi, denemeExcel, netKurali, PUAN_NOTU,
} from '../deneme-rapor.js';
import { dosyaAdi } from '../rapor.js';
import { kacis, puanYaz, tarihYaz, dosyaIndir, dosyaPaylas, bildirim, oku, yaz } from '../ui.js';

export const sayiYaz = (x) => (x == null ? '–' : puanYaz(x));
export const yuzdeYaz = (y) => (y == null ? '–' : `%${puanYaz(y)}`);
export const secimYaz = (s) => (s ? s.split('').join('+') : 'boş');
const basariSinifi = (y) => (y == null ? '' : y >= 70 ? 'iyi' : y < 40 ? 'zayif' : 'orta');
export const basariCubugu = (y) => `<span class="basari ${basariSinifi(y)}"><span class="cubuk"><span style="width:${y ?? 0}%"></span></span><span>${yuzdeYaz(y)}</span></span>`;

/** Denemenin raporunu veritabanından hazırlar (öğrenci ekranı da kullanır). */
export async function denemeRaporuYukle(deneme, kayitlar = null) {
  const [kagitlar, ogrenciler] = await Promise.all([
    kayitlar ?? denemeSonuclari(deneme.id),
    denemeOgrencileri({ ...deneme, sinifIds: deneme.sinifIds ?? [] }),
  ]);
  // Denemenin sınıflarından çıkarılmış ama kâğıdı olan öğrenciler de rapora girer
  const listede = new Set(ogrenciler.map((o) => o.id));
  const eksik = [...new Set(kagitlar.map((k) => k.ogrenciId))].filter((id) => id != null && !listede.has(id));
  const ek = (await Promise.all(eksik.map((id) => ogrenciGetir(id)))).filter(Boolean);
  return denemeRaporHesapla(deneme, kagitlar, ogrenciler, ek);
}

/** Anahtarı eksik dersler için uyarı (eksik yoksa boş metin). */
export function anahtarUyarisi(r) {
  if (!r.eksikAnahtar.length) return '';
  const baglanti = `<a href="#/deneme-duzenle/${r.deneme.id}-anahtar">Anahtarı girin</a>`;
  if (r.anahtarYok) return `<div class="uyari-kutu">⚠️ <b>Cevap anahtarı girilmemiş.</b> Net ve puan hesaplanamıyor. ${baglanti}; kâğıtları yeniden okutmanız gerekmez.</div>`;
  return `<div class="uyari-kutu">⚠️ <b>Cevap anahtarı eksik.</b> Şu sorular değerlendirme dışında, netler yalnızca kalan sorulardan hesaplandı:
    ${r.eksikAnahtar.map((e) => `${kacis(e.ders.ad)} (${e.eksik.length === e.ders.soru ? 'hiçbiri girilmemiş' : `soru ${e.eksik.join(', ')}`})`).join('; ')}. ${baglanti}.</div>`;
}

const BOLUMLER = [['ozet', 'Özet'], ['brans', 'Branş'], ['soru', 'Soru'], ['okuma', 'Okuma']];
const kisiAdlari = (liste, enCok = 3) => liste.slice(0, enCok).map((s) => kacis(s.adSoyad)).join(', ')
  + (liste.length > enCok ? ` ve ${liste.length - enCok} kişi daha` : '');

// Öğrenci sayfasına gidip dönünce kullanıcı kaldığı yerde olsun (uygulama açık kaldığı sürece)
const gorunum = new Map();

export default {
  baslik: 'Deneme raporu',
  async ciz(icerik, param) {
    const deneme = await denemeGetir(Number(param));
    if (!deneme) {
      icerik.innerHTML = '<div class="card empty"><h2>Deneme bulunamadı</h2><a class="btn btn-secondary" href="#/denemeler">Denemelere dön</a></div>';
      return;
    }
    const r = await denemeRaporuYukle(deneme);
    document.getElementById('baslik').textContent = `Rapor: ${deneme.ad}`;
    const geri = `<a class="geri" href="#/deneme/${deneme.id}">‹ ${kacis(deneme.ad)}</a>`;
    if (!r.kayitlar.length) {
      icerik.innerHTML = `${geri}
        <div class="card empty">
          <div class="big" aria-hidden="true">📊</div>
          <h2>Henüz okutulmuş kâğıt yok</h2>
          <p class="muted">Rapor, kâğıtlar okutulduktan sonra oluşur.</p>
          <a class="btn" href="#/deneme-okut/${deneme.id}">📷 Kâğıtları okut</a>
        </div>`;
      return;
    }

    if (!gorunum.has(deneme.id)) gorunum.set(deneme.id, { bolum: 'ozet', sinif: null, ders: 0, dagilim: 'toplam', acik: new Set() });
    const g = gorunum.get(deneme.id);
    if (!r.siniflar.some((s) => s.id === g.sinif)) g.sinif = null;
    if (!r.dersler[g.ders]) g.ders = 0;
    if (g.dagilim !== 'toplam' && !r.dersler[g.dagilim]) g.dagilim = 'toplam';
    let siralama = oku('denemeRaporSiralama', { alan: 'net', ters: false });
    const H = harfler(deneme);
    const ogrLink = (s, metin = s.adSoyad) => `<a class="kisi-link" href="#/deneme-ogrenci/${deneme.id}-${s.id}">${kacis(metin)}</a>`;
    const cokOturum = deneme.oturumlar.length > 1;
    const sinifYazi = () => (g.sinif == null ? 'bütün sınıflar' : r.siniflar.find((s) => s.id === g.sinif).ad);

    icerik.innerHTML = `
      <div id="denemeRapor">
        ${geri}
        <p class="muted small">${tarihYaz(deneme.tarih)} · ${kacis(netKurali(deneme))}, çift işaret yanlış sayılır</p>
        ${anahtarUyarisi(r)}
        <div class="bolumlu dr-bolumler" role="group" aria-label="Rapor bölümleri">
          ${BOLUMLER.map(([id, ad]) => `<button data-bolum="${id}">${ad}</button>`).join('')}
        </div>
        ${r.siniflar.length > 1 ? `
        <div class="bolumlu kucuk dr-siniflar" role="group" aria-label="Sınıf süzgeci">
          <button data-sinif="">Tümü</button>${r.siniflar.map((s) => `<button data-sinif="${s.id}">${kacis(s.ad)}</button>`).join('')}
        </div>` : ''}
        <div id="drIcerik"></div>
        <div class="iki-dugme">
          <button class="btn" id="excelBtn">📥 Excel indir</button>
          <button class="btn btn-secondary" id="paylasBtn">📤 Paylaş</button>
        </div>
        <p class="muted small" id="excelNot"></p>
      </div>`;
    const kap = icerik.querySelector('#denemeRapor');
    const $ = (s) => kap.querySelector(s);

    // ---------- A) Özet ve sıralama ----------
    const siraDegeri = (s, alan) => {
      if (alan === 'no') return s.no;
      if (alan === 'ad') return s.adSoyad;
      if (alan.startsWith('d')) return s.dersler[Number(alan.slice(1))]?.net ?? null;
      return s.siralanir ? (alan === 'puan' ? s.puan : s.ham) : null;
    };
    const siraliSatirlar = () => {
      const { alan, ters } = siralama;
      const metin = alan === 'no' || alan === 'ad';
      const yon = ters ? -1 : 1;
      return r.satirlar.filter((s) => g.sinif == null || s.sinifId === g.sinif).sort((a, b) => {
        const x = siraDegeri(a, alan), y = siraDegeri(b, alan);
        if (x == null || y == null) return (x == null) - (y == null) || a.adSoyad.localeCompare(b.adSoyad, 'tr'); // değeri olmayan hep sonda
        const f = metin ? x.localeCompare(y, 'tr', { numeric: true }) : y - x;
        return f * yon || a.adSoyad.localeCompare(b.adSoyad, 'tr');
      });
    };
    const rozetler = (s) => [
      ...s.eksikOturumlar.map((n) => `<span class="dr-rozet">${n}. oturum yok</span>`),
      s.silinmis ? '<span class="dr-rozet">silinmiş</span>' : '',
      s.listeDisi ? '<span class="dr-rozet dr-rozet-sade">denemenin sınıflarında değil</span>' : '',
    ].join('');

    const ozetBolumu = () => {
      const o = ozetHesapla(r, g.sinif);
      if (siralama.alan?.startsWith?.('d') && !r.dersler[Number(siralama.alan.slice(1))]) siralama = { alan: 'net', ters: false };
      const liste = siraliSatirlar();
      const baslik = (alan, ad, sinif = 'sag', tam = '') => {
        const secili = siralama.alan === alan;
        const artan = (alan === 'no' || alan === 'ad') !== siralama.ters;
        return `<th class="${sinif}" ${secili ? `aria-sort="${artan ? 'ascending' : 'descending'}"` : ''}><button class="dr-sirala${secili ? ' secili' : ''}" data-sirala="${alan}" title="${kacis(tam || ad)} sütununa göre sırala">${kacis(ad)}${secili ? (artan ? ' ▲' : ' ▼') : ''}</button></th>`;
      };
      const silinmis = r.satirlar.filter((s) => s.silinmis).length;
      const belirsiz = r.kayitlar.filter((k) => k.ogrenciId == null).length;
      return `
        ${r.anahtarYok ? '' : `<div class="ozet-izgara">
          <div class="ozet-kutu"><span class="ozet-etiket">Ortalama net</span><b>${sayiYaz(o.ortNet)}</b><span class="ozet-alt">${r.toplamGecerli} soru üzerinden</span></div>
          <div class="ozet-kutu"><span class="ozet-etiket">Tahmini puan ort.</span><b>${sayiYaz(o.ortPuan)}</b><span class="ozet-alt">MEB puanı değildir</span></div>
          <div class="ozet-kutu"><span class="ozet-etiket">En yüksek net</span><b>${sayiYaz(o.enYuksek)}</b><span class="ozet-alt">${kisiAdlari(o.enYuksekler)}</span></div>
          <div class="ozet-kutu"><span class="ozet-etiket">Sıralanan</span><b>${o.kisi}</b><span class="ozet-alt">${cokOturum ? `bütün oturumlara giren öğrenci${o.eksik ? `; ${o.eksik} öğrencinin oturumu eksik` : ''}` : 'öğrenci'}</span></div>
        </div>`}
        ${belirsiz || silinmis ? `<p class="uyari-yazi small">⚠️ ${[belirsiz ? `Öğrencisi belli olmayan ${belirsiz} kâğıt` : '', silinmis ? `silinmiş ${silinmis} öğrencinin kâğıtları` : ''].filter(Boolean).join(' ve ')} ortalamalara katılmadı. <button class="metin-btn" data-bolum="okuma">Okuma bölümünde göster</button></p>` : ''}
        <div class="card">
          <h2>Öğrenci sıralaması</h2>
          ${liste.length ? `<div class="tablo-kap tablo-genis">
            <table class="tablo dr-tablo">
              <thead><tr><th class="sag" title="Okul sırası">Okul</th><th class="sag" title="Sınıf sırası">Sınıf</th>${baslik('ad', 'Ad Soyad', 'dr-ad')}${baslik('no', 'No', '')}
                ${r.dersler.map((d, i) => baslik(`d${i}`, d.kisa, 'sag', d.ad)).join('')}
                <th class="sag">D</th><th class="sag">Y</th><th class="sag">B</th>${baslik('net', 'Net')}${baslik('puan', 'Puan', 'sag', 'Tahmini puan')}</tr></thead>
              <tbody>${liste.map((s) => `
                <tr class="${s.siralanir ? '' : 'dr-eksik'}">
                  <td class="sag"><b>${s.okulSira ?? '–'}</b></td><td class="sag">${s.sinifSira ?? '–'}</td>
                  <th scope="row" class="dr-ad">${ogrLink(s)}<span class="liste-alt">${kacis(s.sinifAdi)}</span>${rozetler(s)}</th>
                  <td>${kacis(s.no)}</td>
                  ${s.dersler.map((d) => `<td class="sag">${sayiYaz(d?.net)}</td>`).join('')}
                  ${s.gecerli ? `<td class="sag">${s.dogru}</td><td class="sag">${s.yanlis}</td><td class="sag">${s.bos}</td>` : '<td class="sag">–</td>'.repeat(3)}
                  <td class="sag"><b>${s.siralanir ? sayiYaz(s.net) : '–'}</b></td><td class="sag">${s.siralanir ? sayiYaz(s.puan) : '–'}</td>
                </tr>`).join('')}</tbody>
            </table>
          </div>` : '<p class="muted">Bu sınıftan okutulmuş kâğıt yok.</p>'}
          <p class="muted small">Sütun başlığına dokunarak sıralayın, ada dokunarak öğrenci karnesini açın. Sıra toplam nete göredir; eşit netler aynı sırayı alır.${cokOturum ? ' Oturumu eksik öğrenciler sıralamaya ve genel ortalamaya katılmaz.' : ''} Y sayısı çift işaretleri içerir. ${PUAN_NOTU}</p>
        </div>`;
    };

    // ---------- B) Branş ----------
    const cubukSatiri = (ad, deger, enCok, yazi, sinif = '') => `
      <div class="dr-cubuk-satir ${sinif}"><span class="dr-cubuk-ad">${ad}</span>
        <span class="dr-cubuk"><span style="width:${enCok > 0 ? Math.max(0, Math.min(100, (deger ?? 0) / enCok * 100)) : 0}%"></span></span>
        <span class="dr-cubuk-deger">${yazi}</span></div>`;

    const bransBolumu = () => {
      const brans = bransAnalizi(r, g.sinif);
      const kars = sinifKarsilastirma(r);
      const o = ozetHesapla(r, g.sinif);
      const toplamMi = g.dagilim === 'toplam';
      const netler = toplamMi
        ? r.satirlar.filter((s) => s.siralanir && (g.sinif == null || s.sinifId === g.sinif)).map((s) => s.ham)
        : brans[g.dagilim].netler;
      const dilimler = netDagilimi(netler, toplamMi ? r.toplamGecerli : r.dersler[g.dagilim].gecerli);
      const enCokKisi = Math.max(1, ...dilimler.map((d) => d.sayi));
      return `
        <div class="card">
          <h2>Branş ortalamaları <span class="muted small">(${kacis(sinifYazi())})</span></h2>
          <div class="tablo-kap tablo-genis">
            <table class="tablo dr-tablo">
              <thead><tr><th class="dr-ad">Ders</th><th class="sag">Öğr.</th><th class="sag">D</th><th class="sag">Y</th><th class="sag">B</th><th class="sag">Net</th><th>Başarı</th><th class="sag">En yüksek</th><th class="sag">En düşük</th></tr></thead>
              <tbody>${brans.map((b) => `
                <tr><th scope="row" class="dr-ad">${kacis(b.ders.ad)}<span class="liste-alt">${b.ders.gecerli ? `${b.ders.gecerli} soru` : 'anahtar girilmemiş'}</span></th>
                  <td class="sag">${b.kisi}</td><td class="sag">${sayiYaz(b.dogru)}</td><td class="sag">${sayiYaz(b.yanlis)}</td><td class="sag">${sayiYaz(b.bos)}</td>
                  <td class="sag"><b>${sayiYaz(b.net)}</b></td><td>${basariCubugu(b.yuzde)}</td>
                  <td class="sag" title="${kisiAdlari(b.enYuksekler)}">${sayiYaz(b.enYuksek)}</td><td class="sag" title="${kisiAdlari(b.enDusukler)}">${sayiYaz(b.enDusuk)}</td></tr>`).join('')}
              </tbody>
              ${o.kisi ? `<tfoot><tr><th scope="row" class="dr-ad">Toplam</th><td class="sag">${o.kisi}</td><td class="sag">${sayiYaz(o.ortDogru)}</td><td class="sag">${sayiYaz(o.ortYanlis)}</td><td class="sag">${sayiYaz(o.ortBos)}</td><td class="sag"><b>${sayiYaz(o.ortNet)}</b></td><td></td><td class="sag">${sayiYaz(o.enYuksek)}</td><td class="sag">${sayiYaz(o.enDusuk)}</td></tr></tfoot>` : ''}
            </table>
          </div>
          <p class="muted small">Öğrenci başına ortalamalardır. Başarı: ortalama doğru / soru sayısı.${cokOturum ? ' Bir dersin ortalamasına o oturuma giren herkes, toplama yalnızca bütün oturumlara girenler katılır.' : ''}</p>
        </div>
        ${kars.length > 1 && !r.anahtarYok ? `
        <div class="card">
          <h2>Sınıflar arası karşılaştırma</h2>
          <p class="muted small">Ortalama netler; çubuğun tamamı dersin soru sayısıdır. ★ en yüksek ortalama.</p>
          ${[...r.dersler.map((d, i) => ({ ad: d.ad, enCok: d.gecerli, deger: (x) => x.brans[i].net, kisi: (x) => x.brans[i].kisi })),
            { ad: 'Toplam net', enCok: r.toplamGecerli, deger: (x) => x.ozet.ortNet, kisi: (x) => x.ozet.kisi }]
            .filter((d) => d.enCok).map((d) => {
              const enIyi = Math.max(...kars.map((x) => d.deger(x) ?? -Infinity));
              return `<h3 class="ara-baslik">${kacis(d.ad)}</h3>${kars.map((x) => cubukSatiri(kacis(x.sinif.ad), d.deger(x), d.enCok,
                `${sayiYaz(d.deger(x))}${d.deger(x) === enIyi ? ' ★' : ''} <span class="muted">(${d.kisi(x)} öğr.)</span>`, g.sinif != null && x.sinif.id !== g.sinif ? 'soluk' : '')).join('')}`;
            }).join('')}
        </div>` : ''}
        ${r.anahtarYok ? '' : `
        <div class="card">
          <h2>Net dağılımı <span class="muted small">(${kacis(sinifYazi())})</span></h2>
          <select class="dr-secim" id="dagilimSec" aria-label="Net dağılımı dersi">
            <option value="toplam" ${toplamMi ? 'selected' : ''}>Toplam net</option>
            ${r.dersler.map((d, i) => `<option value="${i}" ${g.dagilim === i ? 'selected' : ''} ${d.gecerli ? '' : 'disabled'}>${kacis(d.ad)}</option>`).join('')}
          </select>
          ${netler.length ? dilimler.map((d) => cubukSatiri(d.ad, d.sayi, enCokKisi, `${d.sayi} öğr.`)).join('') : '<p class="muted">Gösterilecek net yok.</p>'}
          <p class="muted small">Her aralığın alt sınırı dahildir; üst sınır bir sonraki aralığa girer.</p>
        </div>`}`;
    };

    // ---------- C) Soru ----------
    let analiz = [];
    const soruDetay = (s) => {
      const kisiler = (l) => (l?.length ? l.map((k) => ogrLink(k.satir, k.secim.length > 1 ? `${k.satir.adSoyad} (${secimYaz(k.secim)})` : k.satir.adSoyad)).join(', ') : '<span class="muted">—</span>');
      return `<tr class="kim-satir"><td colspan="${H.length + 4}"><dl class="kim-liste dr-kim">
        ${H.map((h) => `<dt class="${h === s.dogruCevap ? 'dogru-sik' : ''}">${h}${h === s.dogruCevap ? ' ✓' : ''} (${s.sayi[h]})</dt><dd>${kisiler(s.kisiler[h])}</dd>`).join('')}
        <dt>Boş (${s.bos})</dt><dd>${kisiler(s.kisiler.bos)}</dd>
        ${s.coklu ? `<dt>Çift (${s.coklu})</dt><dd>${kisiler(s.kisiler.coklu)}</dd>` : ''}</dl></td></tr>`;
    };
    const soruBolumu = () => {
      analiz = soruAnalizi(r, g.sinif);
      const a = analiz[g.ders];
      const zorlar = enCokYanlislar(analiz, 10);
      return `
        <div class="card">
          <h2>Soru analizi</h2>
          <select class="dr-secim" id="dersSec" aria-label="Ders">
            ${r.dersler.map((d, i) => `<option value="${i}" ${g.ders === i ? 'selected' : ''}>${kacis(d.ad)}</option>`).join('')}
          </select>
          <p class="muted small">${a.kisi} öğrenci (${kacis(sinifYazi())}). Bir soruya dokunun: kimin neyi işaretlediği açılır.</p>
          <div class="tablo-kap tablo-genis">
            <table class="tablo analiz-tablo">
              <thead><tr><th>Soru</th>${H.map((h) => `<th class="sag">${h}</th>`).join('')}<th class="sag">Boş</th><th class="sag">Çift</th><th>Doğru</th></tr></thead>
              <tbody id="soruGovde">${a.sorular.map((s) => {
                const acik = g.acik.has(`${g.ders}-${s.no}`);
                return `<tr class="soru-satir${acik ? ' acik' : ''}" data-soru="${s.no}" tabindex="0" aria-expanded="${acik}">
                  <td><b>${s.no}</b> <span class="muted">${s.dogruCevap || '?'}</span> <span class="ac-ok" aria-hidden="true">▾</span></td>
                  ${H.map((h) => `<td class="sag${h === s.dogruCevap ? ' dogru-sik' : s.yanlisSiklar.includes(h) ? ' dr-celdirici' : ''}">${s.sayi[h]}</td>`).join('')}
                  <td class="sag">${s.bos}</td><td class="sag">${s.coklu}</td>
                  <td>${s.dogruCevap ? basariCubugu(s.dogruYuzde) : '<span class="muted small">anahtar yok</span>'}</td></tr>${acik ? soruDetay(s) : ''}`;
              }).join('')}</tbody>
            </table>
          </div>
          <p class="muted small">Soru numarasının yanındaki harf doğru cevaptır. Yeşil: doğru şık. Altı çizili: en çok seçilen yanlış şık.</p>
        </div>
        ${zorlar.length ? `
        <div class="card">
          <h2>En çok yanlış yapılan sorular</h2>
          <p class="muted small">Bütün derslerden, yanlış oranı en yüksek ${zorlar.length} soru (boşlar hariç, çift işaretler dahil). Dokununca soru yukarıda açılır.</p>
          <div class="dr-zorlar">${zorlar.map((s) => `
            <button class="liste-oge" data-ders="${s.ders.sira}" data-no="${s.no}">
              <span class="liste-ana">${kacis(s.ders.ad)} ${s.no}. soru
                <span class="liste-alt">Doğrusu <b>${s.dogruCevap}</b>${s.yanlisSiklar.length ? ` · en çok seçilen yanlış <b>${s.yanlisSiklar.join(', ')}</b> (${s.yanlisSikSayi} öğr.)` : ''} · doğru yapan ${yuzdeYaz(s.dogruYuzde)}</span>
                ${s.anahtarSuphesi ? '<span class="dr-rozet">çoğunluk aynı şıkta: anahtarı kontrol edin</span>' : ''}</span>
              <b class="dr-yanlis">${s.yanlis}<span class="muted">/${s.kisi}</span></b>
            </button>`).join('')}</div>
        </div>` : ''}`;
    };

    // ---------- D) Okuma ----------
    const kagitSatiri = (k) => `
      <a class="liste-oge" href="#/deneme-sonuc/${k.id}">
        <span class="liste-ana">${k.satir && !k.satir.silinmis ? kacis(k.satir.adSoyad) : `Okunan no: ${kacis(k.okunanNo || 'okunamadı')}${k.okunanSube ? ` / ${kacis(k.okunanSube)}` : ''}`}
          <span class="liste-alt">${k.satir && !k.satir.silinmis ? `${kacis(k.satir.no)} · ${kacis(k.satir.sinifAdi)} · ` : ''}${k.oturum}. oturum</span>
          ${k.nedenler.map((n) => `<span class="dr-rozet">${kacis(n)}</span>`).join('')}
          ${k.supheli.length ? `<span class="liste-alt">Şüpheli okunan: <b>${kacis(k.supheli.join(', '))}</b></span>` : ''}
        </span><span class="ok" aria-hidden="true">›</span>
      </a>`;
    const okumaBolumu = () => {
      const o = okumaAnalizi(r, g.sinif);
      const duzeltilen = o.kagitlar.filter((k) => k.duzeltilen.length || k.elleEslesen);
      const ciftli = o.kagitlar.filter((k) => k.coklu.length);
      const kagitBasi = (k) => `<a class="kisi-link" href="#/deneme-sonuc/${k.id}">${k.satir && !k.satir.silinmis ? kacis(k.satir.adSoyad) : `No ${kacis(k.okunanNo || '?')}`}</a> <span class="muted">${k.oturum}. oturum</span>`;
      return `
        <div class="card">
          <h2>Kontrol gerektiren kâğıtlar (${o.kontrol.length})</h2>
          ${o.kontrol.length ? `<p class="muted small">Kâğıdı açıp öğrenciyi seçin ya da cevabı düzeltin.${g.sinif != null ? ' Sahibi belli olmayan kâğıtlar her sınıfta gösterilir.' : ''}</p>
            <div class="dr-kagitlar">${o.kontrol.map(kagitSatiri).join('')}</div>` : '<p class="tamam-yazi">✓ Kontrol bekleyen kâğıt yok.</p>'}
        </div>
        ${o.oturumlar.map((x) => `
        <div class="card">
          <h2>${x.oturum.no}. oturum${x.oturum.ad ? `: ${kacis(x.oturum.ad)}` : ''}</h2>
          <dl class="bilgi">
            <dt>Okutulan</dt><dd><b>${x.mevcut ? `${x.okutulan}/${x.mevcut}` : x.listeDisi}</b> öğrenci${x.mevcut && x.listeDisi ? ` + ${x.listeDisi} liste dışı` : ''}</dd>
            <dt>Sahibi belli değil</dt><dd>${x.sahipsiz} kâğıt</dd>
            <dt>Şüpheli okunan</dt><dd>${x.supheliSoru} soru, ${x.supheliKagit} kâğıtta</dd>
            <dt>Elle düzeltilen</dt><dd>${x.duzeltilen} cevap</dd>
            <dt>Çift işaret</dt><dd>${x.coklu} soru</dd>
            <dt>Aşırı boş</dt><dd>${x.asiriBos} kâğıt <span class="muted small">(yarısı ya da fazlası boş)</span></dd>
          </dl>
          ${x.mevcut ? (x.okutulmayan.length ? `<details class="okutulmayan dr-ac" ${x.okutulmayan.length <= 10 ? 'open' : ''}><summary>Okutulmayan öğrenciler (${x.okutulmayan.length})</summary>
            <p>${x.okutulmayan.map((s) => `${kacis(s.no)} ${kacis(s.ad)} ${kacis(s.soyad)} <span class="small">(${kacis(s.sinifAdi)})</span>`).join('<br>')}</p></details>`
            : '<p class="tamam-yazi">✓ Listedeki herkesin kâğıdı okutuldu.</p>')
            : '<p class="muted small">Denemeye sınıf seçilmediği için okutulmayan öğrenciler belirlenemiyor.</p>'}
        </div>`).join('')}
        ${duzeltilen.length ? `<div class="card"><details class="okutulmayan"><summary>Elle düzeltilen kâğıtlar (${duzeltilen.length})</summary>
          <ul class="dr-liste">${duzeltilen.map((k) => `<li>${kagitBasi(k)}: ${[
            ...(k.elleEslesen ? [`öğrenci elle seçildi (okunan no ${kacis(k.okunanNo)})`] : []),
            ...k.duzeltilen.map((d) => `${kacis(d.etiket)} ${kacis(secimYaz(d.eski))} → <b>${kacis(secimYaz(d.yeni))}</b>`)].join(', ')}</li>`).join('')}</ul></details></div>` : ''}
        ${ciftli.length ? `<div class="card"><details class="okutulmayan"><summary>Çift işaret olan kâğıtlar (${ciftli.length})</summary>
          <ul class="dr-liste">${ciftli.map((k) => `<li>${kagitBasi(k)}: ${kacis(k.coklu.join(', '))}</li>`).join('')}</ul></details></div>` : ''}`;
    };

    const CIZIM = { ozet: ozetBolumu, brans: bransBolumu, soru: soruBolumu, okuma: okumaBolumu };
    const cizBolum = () => {
      const kaydirma = $('#drIcerik .tablo-kap')?.scrollLeft ?? 0;
      $('#drIcerik').innerHTML = CIZIM[g.bolum]();
      const t = $('#drIcerik .tablo-kap');
      if (t) t.scrollLeft = kaydirma;
      const isaretle = (b, secili) => { b.classList.toggle('secili', secili); b.setAttribute('aria-pressed', secili); };
      kap.querySelectorAll('.dr-bolumler button').forEach((b) => isaretle(b, b.dataset.bolum === g.bolum));
      kap.querySelectorAll('.dr-siniflar button').forEach((b) => isaretle(b, b.dataset.sinif === String(g.sinif ?? '')));
      $('#excelNot').textContent = `Excel dosyası seçili süzgeci kullanır: ${sinifYazi()}.`;
    };

    const soruAcKapat = (tr) => {
      const no = Number(tr.dataset.soru), anahtar = `${g.ders}-${no}`;
      const ac = !g.acik.has(anahtar);
      if (ac) { g.acik.add(anahtar); tr.insertAdjacentHTML('afterend', soruDetay(analiz[g.ders].sorular[no - 1])); }
      else { g.acik.delete(anahtar); tr.nextElementSibling.remove(); }
      tr.classList.toggle('acik', ac);
      tr.setAttribute('aria-expanded', ac);
    };

    kap.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      const b = e.target.closest('button, tr[data-soru]');
      if (!b) return;
      if (b.dataset.bolum) {
        g.bolum = b.dataset.bolum;
        cizBolum();
        if (!b.closest('.dr-bolumler')) $('.dr-bolumler').scrollIntoView({ block: 'center' });
      } else if (b.dataset.sinif != null) {
        g.sinif = b.dataset.sinif === '' ? null : Number(b.dataset.sinif);
        cizBolum();
      } else if (b.dataset.sirala) {
        const alan = b.dataset.sirala;
        siralama = { alan, ters: siralama.alan === alan ? !siralama.ters : false };
        yaz('denemeRaporSiralama', siralama);
        cizBolum();
        $(`[data-sirala="${alan}"]`).focus({ preventScroll: true });
      } else if (b.dataset.soru) {
        soruAcKapat(b);
      } else if (b.dataset.ders) {
        g.ders = Number(b.dataset.ders);
        g.acik.add(`${g.ders}-${b.dataset.no}`);
        cizBolum();
        $(`tr[data-soru="${b.dataset.no}"]`).scrollIntoView({ block: 'center' });
      }
    });
    kap.addEventListener('keydown', (e) => {
      const tr = e.target.matches('tr[data-soru]') && (e.key === 'Enter' || e.key === ' ') ? e.target : null;
      if (tr) { e.preventDefault(); soruAcKapat(tr); }
    });
    kap.addEventListener('change', (e) => {
      if (e.target.id === 'dersSec') g.ders = Number(e.target.value);
      else if (e.target.id === 'dagilimSec') g.dagilim = e.target.value === 'toplam' ? 'toplam' : Number(e.target.value);
      else return;
      const id = e.target.id;
      cizBolum();
      $(`#${id}`).focus({ preventScroll: true });
    });
    cizBolum();

    // ---------- Excel ----------
    const excelAd = () => `${dosyaAdi(`${deneme.ad} - ${g.sinif == null ? 'rapor' : sinifYazi()}`)}.xlsx`;
    $('#excelBtn').addEventListener('click', () => {
      dosyaIndir(denemeExcel(r, g.sinif), excelAd());
      bildirim('Excel dosyası indirildi.');
    });
    const paylasBtn = $('#paylasBtn');
    const ornek = new File([''], 'x.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    if (!navigator.canShare?.({ files: [ornek] })) paylasBtn.hidden = true;
    paylasBtn.addEventListener('click', async () => {
      try {
        if (!(await dosyaPaylas(denemeExcel(r, g.sinif), excelAd()))) bildirim('Bu cihaz dosya paylaşmayı desteklemiyor; "Excel indir"i kullanın.', 'hata');
      } catch (e) {
        bildirim(`Paylaşılamadı: ${e.message}`, 'hata');
      }
    });
  },
};
