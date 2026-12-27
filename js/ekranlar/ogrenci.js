// Öğrenci sayfası: girdiği bütün sınavların sonuçları ve kazanım bazında hataları.
import { ogrenciGetir, ogrenciGecmisi } from '../db.js';
import { puanla, yanlisOrani } from '../puanlama.js';
import { ogrenciKazanimAnalizi, kazanimVar } from '../kazanim.js';
import { kacis, puanYaz, tarihYaz } from '../ui.js';

const yuvarla = (x) => Math.round(x * 10) / 10;
const yuzdeYaz = (y) => (y == null ? '–' : `%${puanYaz(y)}`);
const basariSinifi = (y) => (y == null ? '' : y >= 70 ? 'iyi' : y < 40 ? 'zayif' : 'orta');
const toplamPuan = (sinav) => sinav.puanlar.reduce((a, b) => a + b, 0);

export default {
  baslik: 'Öğrenci',
  async ciz(icerik, param) {
    const ogrenci = await ogrenciGetir(Number(param));
    if (!ogrenci) {
      icerik.innerHTML = `<div class="card empty"><h2>Öğrenci bulunamadı</h2><a class="btn btn-secondary" href="#/siniflar">Sınıflara dön</a></div>`;
      return;
    }
    document.getElementById('baslik').textContent = `${ogrenci.ad} ${ogrenci.soyad}`;
    const { sinavlar, kayitlar } = await ogrenciGecmisi(ogrenci.id);

    // Her sınav için: öğrencinin sonucu, sınıf ortalaması ve sırası
    const satirlar = kayitlar.map(({ sinav, sonuc, tumu }) => {
      const p = puanla(sinav, sonuc.secimler, sonuc.kitapcik);
      const tp = toplamPuan(sinav);
      const puanlar = tumu.filter((s) => s.ogrenciId != null).map((s) => s.puan ?? puanla(sinav, s.secimler, s.kitapcik).puan);
      const ort = puanlar.length ? puanlar.reduce((a, b) => a + b, 0) / puanlar.length : null;
      return {
        sinav, sonuc, p,
        yuzde: tp ? yuvarla((p.puan / tp) * 100) : 0,
        sinifYuzde: ort != null && tp ? yuvarla((ort / tp) * 100) : null,
        sira: 1 + puanlar.filter((x) => x > p.puan).length,
        kisi: puanlar.length,
        netVar: yanlisOrani(sinav).oran > 0,
      };
    }).sort((a, b) => (b.sinav.tarih || '').localeCompare(a.sinav.tarih || '') || b.sinav.id - a.sinav.id);

    const girdigi = new Set(kayitlar.map((k) => k.sinav.id));
    const girmedigi = sinavlar.filter((s) => s.sinifId === ogrenci.sinifId && !girdigi.has(s.id))
      .sort((a, b) => (b.tarih || '').localeCompare(a.tarih || ''));
    const ortYuzde = satirlar.length ? yuvarla(satirlar.reduce((t, r) => t + r.yuzde, 0) / satirlar.length) : null;
    const netVar = satirlar.some((r) => r.netVar);

    const kazanimlar = ogrenciKazanimAnalizi(kayitlar);
    const hatali = kazanimlar.filter((g) => g.hatalar.length);
    const tamam = kazanimlar.filter((g) => !g.hatalar.length);
    const kazanimsizSinav = kayitlar.filter((k) => !kazanimVar(k.sinav)).length;
    const harf = (s) => (s ? s.split('').join('+') : '');
    const hataYaz = (h) => `<li><a href="#/sinav/${h.sinavId}">${kacis(h.sinavAd)}</a> · ${h.soru}. soru:
      ${h.durum === 'bos' ? 'boş bıraktı' : h.durum === 'coklu' ? `çift işaret (${harf(h.secim)})` : `<b>${kacis(h.secim)}</b> işaretledi`}
      <span class="muted">(doğrusu ${kacis(h.dogruCevap)})</span></li>`;
    const kazanimOge = (g, acik = false) => `
      <details class="kazanim-oge" ${acik ? 'open' : ''}>
        <summary>
          <span class="kazanim-ad">${kacis(g.kazanim)}<span class="liste-alt">${g.toplam} soru · ${g.dogru} D · ${g.yanlis} Y · ${g.bos} B</span></span>
          <span class="basari ${basariSinifi(g.yuzde)}"><span class="cubuk"><span style="width:${g.yuzde ?? 0}%"></span></span><span>${yuzdeYaz(g.yuzde)}</span></span>
        </summary>
        ${g.hatalar.length ? `<ul class="hata-detay">${g.hatalar.map(hataYaz).join('')}</ul>` : '<p class="tamam-yazi small">Bu kazanımdaki bütün soruları doğru yaptı.</p>'}
      </details>`;

    icerik.innerHTML = `
      <a class="geri" href="#/sinif/${ogrenci.sinifId}">‹ ${kacis(ogrenci.sinifAdi ?? 'Sınıf')}</a>
      <div class="card">
        <div class="baslik-satir">
          <div>
            <h2 class="sinif-ad">${kacis(ogrenci.ad)} ${kacis(ogrenci.soyad)}</h2>
            <span class="muted small">No ${kacis(ogrenci.no)} · ${kacis(ogrenci.sinifAdi ?? '')}</span>
          </div>
        </div>
        ${kazanimlar.length ? `<a class="btn" href="#/calisma/${ogrenci.id}">📝 Eksikleri ve çalışma planı</a>` : ''}
      </div>

      ${satirlar.length ? `
      <div class="ozet-izgara">
        <div class="ozet-kutu"><span class="ozet-etiket">Girdiği sınav</span><b>${satirlar.length}</b><span class="ozet-alt">${girmedigi.length ? `${girmedigi.length} sınava girmedi` : 'hepsine girdi'}</span></div>
        <div class="ozet-kutu"><span class="ozet-etiket">Ortalama başarı</span><b>${yuzdeYaz(ortYuzde)}</b><span class="ozet-alt">bütün sınavlarda</span></div>
        <div class="ozet-kutu"><span class="ozet-etiket">Son sınav</span><b>${yuzdeYaz(satirlar[0].yuzde)}</b><span class="ozet-alt">${kacis(satirlar[0].sinav.ad)}</span></div>
        ${hatali.length ? `<div class="ozet-kutu"><span class="ozet-etiket">En zayıf kazanım</span><b>${yuzdeYaz(hatali[0].yuzde)}</b><span class="ozet-alt">${kacis(hatali[0].kazanim)}</span></div>` : ''}
      </div>

      <div class="card">
        <h2>Sınav sonuçları</h2>
        <div class="tablo-kap tablo-genis">
          <table class="tablo rapor-tablo">
            <thead><tr><th>Tarih</th><th>Sınav</th><th class="sag">D</th><th class="sag">Y</th><th class="sag">B</th>${netVar ? '<th class="sag">Net</th>' : ''}<th class="sag">Puan</th><th class="sag">%</th><th class="sag">Sınıf %</th><th class="sag">Sıra</th></tr></thead>
            <tbody id="sinavGovde">
              ${satirlar.map((r) => `
                <tr data-id="${r.sonuc.id}" tabindex="0">
                  <td>${tarihYaz(r.sinav.tarih)}</td><td>${kacis(r.sinav.ad)}</td>
                  <td class="sag">${r.p.dogru}</td><td class="sag">${r.p.yanlis + r.p.coklu}</td><td class="sag">${r.p.bos}</td>
                  ${netVar ? `<td class="sag">${r.netVar ? puanYaz(r.p.net) : '–'}</td>` : ''}
                  <td class="sag"><b>${puanYaz(r.p.puan)}</b><small class="muted">/${puanYaz(toplamPuan(r.sinav))}</small></td>
                  <td class="sag ${basariSinifi(r.yuzde)}-yazi">${puanYaz(r.yuzde)}</td>
                  <td class="sag">${r.sinifYuzde == null ? '–' : puanYaz(r.sinifYuzde)}</td>
                  <td class="sag">${r.sira}/${r.kisi}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <p class="muted small">Y: yanlış (çift işaretler dahil) · Sınıf %: o sınavın sınıf ortalaması · Sıra: sınavı okutulanlar arasında. Bir satıra dokunarak kâğıdı açabilirsiniz.</p>
        ${girmedigi.length ? `<details class="okutulmayan"><summary>Girmediği / okutulmamış sınavlar (${girmedigi.length})</summary>
          <p>${girmedigi.map((s) => `<a href="#/sinav/${s.id}">${kacis(s.ad)}</a> <span class="muted small">${tarihYaz(s.tarih)}</span>`).join('<br>')}</p></details>` : ''}
      </div>

      <div class="card">
        <h2>Kazanımlar</h2>
        ${kazanimlar.length ? `
          <p class="muted small">Bütün sınavlarındaki sorular kazanımlarına göre toplandı; en zayıf kazanım en üstte. Dokunun: hangi sınavın hangi sorusunda ne işaretlediği açılır.</p>
          ${hatali.length ? `<h3 class="ara-baslik">Hata yaptığı kazanımlar (${hatali.length})</h3><div class="kazanim-liste">${hatali.map((g, i) => kazanimOge(g, i === 0)).join('')}</div>` : ''}
          ${tamam.length ? `<details class="okutulmayan"><summary>Tamamen doğru yaptığı kazanımlar (${tamam.length})</summary><div class="kazanim-liste">${tamam.map((g) => kazanimOge(g)).join('')}</div></details>` : ''}
          ${kazanimsizSinav ? `<p class="muted small">${kazanimsizSinav} sınavın kazanımları girilmediği için bu tabloya katılmadı.</p>` : ''}`
        : `<p class="muted">Girdiği sınavlara kazanım girilmemiş. Sınavı açıp <b>✏️ Düzenle → Kazanımlar</b> bölümünden girin; Mozaik denemeleri için hazır listeler var.</p>`}
      </div>` : `
      <div class="card empty">
        <div class="big" aria-hidden="true">📄</div>
        <h2>Henüz sonucu yok</h2>
        <p class="muted">Bu öğrencinin okutulmuş kâğıdı yok.</p>
      </div>`}`;

    icerik.querySelector('#sinavGovde')?.addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-id]');
      if (tr) location.hash = `#/sonuc/${tr.dataset.id}`;
    });
  },
};
