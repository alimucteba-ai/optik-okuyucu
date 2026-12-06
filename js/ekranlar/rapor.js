// Sınav raporu: özet, öğrenci tablosu, soru analizi ve Excel indirme.
import { sinavGetir, sinifGetir, ogrencileriGetir, sinavSonuclari } from '../db.js';
import { raporHesapla, raporExcel, dosyaAdi } from '../rapor.js';
import { FORM } from '../layout.js';
import { yanlisKuraliYazisi } from '../puanlama.js';
import { kacis, puanYaz, tarihYaz, dosyaIndir, dosyaPaylas, bildirim, oku, yaz } from '../ui.js';

const yuzdeYaz = (y) => (y == null ? '–' : `%${puanYaz(y)}`);
const basariSinifi = (y) => (y == null ? '' : y >= 70 ? 'iyi' : y < 40 ? 'zayif' : 'orta');

export default {
  baslik: 'Rapor',
  async ciz(icerik, param) {
    const sinav = await sinavGetir(Number(param));
    if (!sinav) {
      icerik.innerHTML = `<div class="card empty"><h2>Sınav bulunamadı</h2><a class="btn btn-secondary" href="#/sinavlar">Sınavlara dön</a></div>`;
      return;
    }
    const sinif = await sinifGetir(sinav.sinifId);
    const ogrenciler = sinif ? await ogrencileriGetir(sinif.id) : [];
    const rapor = raporHesapla(sinav, await sinavSonuclari(sinav.id), ogrenciler);
    const { satirlar, ozet, analiz, kitapciklar, kazanimlar } = rapor;
    const acikSorular = new Set();
    const ciftVar = satirlar.some((r) => r.coklu);
    let siralama = oku('raporSiralama', 'no');
    let analizKitapcik = 'A';
    document.getElementById('baslik').textContent = `Rapor: ${sinav.ad}`;

    if (!satirlar.length) {
      icerik.innerHTML = `
        <a class="geri" href="#/sinav/${sinav.id}">‹ ${kacis(sinav.ad)}</a>
        <div class="card empty">
          <div class="big" aria-hidden="true">📊</div>
          <h2>Henüz okutulmuş kâğıt yok</h2>
          <p class="muted">Rapor, kâğıtlar okutulduktan sonra oluşur.</p>
          <a class="btn" href="#/okut/${sinav.id}">📷 Kâğıtları okut</a>
        </div>`;
      return;
    }

    const kisiler = (liste) => liste.map((r) => `${kacis(r.ad)} ${kacis(r.soyad)}`).join(', ');

    icerik.innerHTML = `
      <a class="geri" href="#/sinav/${sinav.id}">‹ ${kacis(sinav.ad)}</a>
      <p class="muted small">${sinif ? kacis(sinif.ad) : 'silinmiş sınıf'} · ${tarihYaz(sinav.tarih)}</p>

      <div class="ozet-izgara">
        <div class="ozet-kutu"><span class="ozet-etiket">Ortalama</span><b>${puanYaz(ozet.ortalama)}</b><span class="ozet-alt">${yuzdeYaz(ozet.ortalamaYuzde)} · ${puanYaz(ozet.toplamPuan)} üzerinden</span></div>
        <div class="ozet-kutu"><span class="ozet-etiket">En yüksek</span><b>${puanYaz(ozet.enYuksek)}</b><span class="ozet-alt">${kisiler(ozet.enYuksekler)}</span></div>
        <div class="ozet-kutu"><span class="ozet-etiket">En düşük</span><b>${puanYaz(ozet.enDusuk)}</b><span class="ozet-alt">${kisiler(ozet.enDusukler)}</span></div>
        <div class="ozet-kutu"><span class="ozet-etiket">Okutulan</span><b>${ozet.okutulan}<small>/${ozet.sinifMevcudu}</small></b><span class="ozet-alt">öğrenci</span></div>
      </div>
      ${ozet.disarida ? `<p class="uyari-yazi small">⚠️ Öğrencisi belirlenmemiş ${ozet.disarida} kâğıt rapora dahil edilmedi. <a href="#/sinav/${sinav.id}">Öğrenci seçmek için sınav sayfasına gidin.</a></p>` : ''}

      <div class="iki-dugme">
        <button class="btn" id="excelBtn">📥 Excel indir</button>
        <button class="btn btn-secondary" id="paylasBtn">📤 Paylaş</button>
      </div>

      <div class="card">
        <div class="baslik-satir">
          <h2>Öğrenci sonuçları</h2>
          <div class="bolumlu kucuk" id="siralama">
            <button data-s="no">No</button><button data-s="puan">Puan</button>
          </div>
        </div>
        <div class="tablo-kap tablo-genis">
          <table class="tablo rapor-tablo">
            <thead><tr><th>No</th><th>Ad Soyad</th>${sinav.kitapcikli ? '<th>Kit.</th>' : ''}<th class="sag">D</th><th class="sag">Y</th><th class="sag">B</th>${ciftVar ? '<th class="sag">Ç</th>' : ''}${ozet.netVar ? '<th class="sag">Net</th>' : ''}<th class="sag">Puan</th><th class="sag">%</th></tr></thead>
            <tbody id="ogrenciGovde"></tbody>
          </table>
        </div>
        <p class="muted small">D: doğru · Y: yanlış · B: boş${ciftVar ? ' · Ç: çift işaret' : ''}${ozet.netVar ? ` · ${kacis(yanlisKuraliYazisi(sinav))}` : ''}. Bir satıra dokunarak kâğıdı açabilirsiniz.</p>
      </div>

      <div class="card">
        <div class="baslik-satir">
          <h2>Soru analizi</h2>
          ${sinav.kitapcikli ? `<div class="bolumlu kucuk" id="analizKitapcik"><button data-k="A">A</button><button data-k="B">B</button></div>` : ''}
        </div>
        <p class="muted small" id="analizNot"></p>
        <div class="tablo-kap tablo-genis">
          <table class="tablo analiz-tablo">
            <thead><tr><th>Soru</th>${FORM.harfler.map((h) => `<th class="sag">${h}</th>`).join('')}<th class="sag">Boş</th><th class="sag">Çift</th><th>Doğru</th></tr></thead>
            <tbody id="analizGovde"></tbody>
          </table>
        </div>
        <p class="muted small">Her hücre o şıkkı işaretleyen öğrenci sayısıdır; doğru şık yeşil gösterilir. Doğru yapılma oranı %40'ın altındaki sorular kırmızıdır.
        <b>Bir soruya dokunun:</b> hangi şıkkı hangi öğrencilerin işaretlediği açılır.</p>
      </div>

      ${kazanimlar.length ? `
      <div class="card">
        <h2>Kazanım analizi</h2>
        <p class="muted small">En düşük başarılı kazanım en üstte. Bir kazanıma dokunun: o kazanımda hata yapan öğrenciler ve soru numaraları açılır.</p>
        <div class="kazanim-liste">
          ${kazanimlar.map((g) => `
            <details class="kazanim-oge">
              <summary>
                <span class="kazanim-ad">${kacis(g.kazanim)}<span class="liste-alt">Soru ${g.sorular.join(', ')} · ${g.dogru} D · ${g.yanlis} Y · ${g.bos} B</span></span>
                <span class="basari ${basariSinifi(g.yuzde)}"><span class="cubuk"><span style="width:${g.yuzde ?? 0}%"></span></span><span>${yuzdeYaz(g.yuzde)}</span></span>
              </summary>
              ${g.hataYapanlar.length ? `<ul class="kisi-liste">${g.hataYapanlar.map((h) => `
                <li><span>${kacis(h.no)} ${kacis(h.ad)} ${kacis(h.soyad)}</span><span class="muted small">soru ${kacis(h.sorular.join(', '))}</span></li>`).join('')}</ul>`
                : '<p class="tamam-yazi small">Bu kazanımda herkes doğru yaptı.</p>'}
            </details>`).join('')}
        </div>
      </div>` : `
      <p class="muted small">💡 Sınava soru kazanımlarını girerseniz (Sınavı düzenle → Kazanımlar) burada kazanım analizi ve öğrenci bazında kazanım hataları görünür.</p>`}`;

    const $ = (s) => icerik.querySelector(s);

    const ogrenciTablosu = () => {
      const liste = [...satirlar].sort((a, b) => (siralama === 'puan' ? b.puan - a.puan || a.no.localeCompare(b.no) : a.no.localeCompare(b.no)));
      $('#ogrenciGovde').innerHTML = liste.map((r) => `
        <tr data-id="${r.sonucId}" tabindex="0">
          <td>${kacis(r.no)}</td><td><a class="kisi-link" href="#/ogrenci/${r.ogrenciId}">${kacis(r.ad)} ${kacis(r.soyad)}</a></td>${sinav.kitapcikli ? `<td>${r.kitapcik}</td>` : ''}
          <td class="sag">${r.dogru}</td><td class="sag">${r.yanlis}</td><td class="sag">${r.bos}</td>${ciftVar ? `<td class="sag">${r.coklu}</td>` : ''}${ozet.netVar ? `<td class="sag">${puanYaz(r.net)}</td>` : ''}
          <td class="sag"><b>${puanYaz(r.puan)}</b></td><td class="sag">${puanYaz(r.yuzde)}</td>
        </tr>`).join('');
      $('#siralama').querySelectorAll('button').forEach((b) => b.classList.toggle('secili', b.dataset.s === siralama));
    };

    const analizTablosu = () => {
      const a = analiz[analizKitapcik];
      $('#analizNot').textContent = sinav.kitapcikli
        ? `${analizKitapcik} kitapçığı: ${a.ogrenciSayisi} öğrenci. Kitapçıklarda soru sırası farklı olduğu için ayrı gösterilir.`
        : `${a.ogrenciSayisi} öğrenci.`;
      const kisiYaz = (liste) => (liste?.length
        ? liste.map((k) => `<a href="#/ogrenci/${k.ogrenciId}">${kacis(k.ad)} ${kacis(k.soyad)}</a>`).join(', ')
        : '<span class="muted">—</span>');
      const kimDetay = (s) => `
        <tr class="kim-satir"><td colspan="${FORM.harfler.length + 4}">
          ${s.kazanim ? `<p class="small"><b>Kazanım:</b> ${kacis(s.kazanim)}</p>` : ''}
          <dl class="kim-liste">
            ${FORM.harfler.map((h) => `<dt class="${h === s.dogruCevap ? 'dogru-sik' : ''}">${h}${h === s.dogruCevap ? ' ✓' : ''} (${s.sayi[h]})</dt><dd>${kisiYaz(s.kisiler[h])}</dd>`).join('')}
            <dt>Boş (${s.bos})</dt><dd>${kisiYaz(s.kisiler.bos)}</dd>
            ${s.coklu ? `<dt>Çift (${s.coklu})</dt><dd>${kisiYaz(s.kisiler.coklu)}</dd>` : ''}
          </dl>
        </td></tr>`;
      $('#analizGovde').innerHTML = a.sorular.map((s) => `
        <tr class="soru-satir${acikSorular.has(s.no) ? ' acik' : ''}" data-soru="${s.no}" tabindex="0" aria-expanded="${acikSorular.has(s.no)}">
          <td><b>${s.no}</b> <span class="ac-ok" aria-hidden="true">▾</span></td>
          ${FORM.harfler.map((h) => `<td class="sag${h === s.dogruCevap ? ' dogru-sik' : ''}">${s.sayi[h]}</td>`).join('')}
          <td class="sag">${s.bos}</td><td class="sag">${s.coklu}</td>
          <td class="basari ${basariSinifi(s.dogruYuzde)}">
            <span class="cubuk"><span style="width:${s.dogruYuzde ?? 0}%"></span></span>
            <span>${yuzdeYaz(s.dogruYuzde)}</span>
          </td>
        </tr>${acikSorular.has(s.no) ? kimDetay(s) : ''}`).join('');
      $('#analizKitapcik')?.querySelectorAll('button').forEach((b) => b.classList.toggle('secili', b.dataset.k === analizKitapcik));
    };

    ogrenciTablosu();
    analizTablosu();

    $('#siralama').addEventListener('click', (e) => {
      const s = e.target.closest('button')?.dataset.s;
      if (!s) return;
      siralama = s;
      yaz('raporSiralama', s);
      ogrenciTablosu();
    });
    $('#analizKitapcik')?.addEventListener('click', (e) => {
      const k = e.target.closest('button')?.dataset.k;
      if (!k) return;
      analizKitapcik = k;
      acikSorular.clear();
      analizTablosu();
    });
    const soruAc = (e) => {
      if (e.target.closest('a')) return;
      const tr = e.target.closest('tr[data-soru]');
      if (!tr || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      const no = Number(tr.dataset.soru);
      if (acikSorular.has(no)) acikSorular.delete(no); else acikSorular.add(no);
      analizTablosu();
    };
    $('#analizGovde').addEventListener('click', soruAc);
    $('#analizGovde').addEventListener('keydown', soruAc);
    $('#ogrenciGovde').addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      const tr = e.target.closest('tr[data-id]');
      if (tr) location.hash = `#/sonuc/${tr.dataset.id}`;
    });

    const excelAd = `${dosyaAdi(`${sinav.ad} - ${sinif?.ad ?? ''}`)}.xlsx`;
    const excel = () => raporExcel(sinav, sinif?.ad ?? '', rapor);
    $('#excelBtn').addEventListener('click', () => {
      dosyaIndir(excel(), excelAd);
      bildirim('Excel dosyası indirildi.');
    });
    const paylasBtn = $('#paylasBtn');
    const ornek = new File([''], 'x.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    if (!navigator.canShare?.({ files: [ornek] })) paylasBtn.hidden = true;
    paylasBtn.addEventListener('click', async () => {
      try {
        if (!(await dosyaPaylas(excel(), excelAd))) bildirim('Bu cihaz dosya paylaşmayı desteklemiyor; "Excel indir"i kullanın.', 'hata');
      } catch (e) {
        bildirim(`Paylaşılamadı: ${e.message}`, 'hata');
      }
    });
  },
};
