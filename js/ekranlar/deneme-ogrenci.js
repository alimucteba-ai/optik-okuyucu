// Bir öğrencinin deneme karnesi: ders netleri, ortalamalarla karşılaştırma, hatalı sorular, gelişim ve yazdırma.
import { denemeGetir, denemeleriGetir, denemeSonuclari } from '../db.js';
import { ogrenciKarnesi, ozetHesapla, netKurali, PUAN_NOTU } from '../deneme-rapor.js';
import { denemeRaporuYukle, anahtarUyarisi, basariCubugu, sayiYaz, yuzdeYaz, secimYaz } from './deneme-rapor.js';
import { kacis, tarihYaz } from '../ui.js';

const oturumYok = (liste) => liste.map((n) => `${n}. oturum yok`).join(', ');
const siraYaz = (sira, kisi) => (sira == null ? '–' : `${sira}/${kisi}`);

/** Öğrencinin kâğıdı olan bütün denemeler, eskiden yeniye. */
async function gelisimGetir(ogrenciId, buRapor) {
  const liste = [];
  for (const d of await denemeleriGetir()) {
    let r = buRapor;
    if (d.id !== buRapor.deneme.id) {
      const kayitlar = await denemeSonuclari(d.id);
      if (!kayitlar.some((k) => k.ogrenciId === ogrenciId)) continue;
      r = await denemeRaporuYukle(d, kayitlar);
    }
    const satir = r.satirlar.find((s) => s.id === ogrenciId);
    if (satir) liste.push({ deneme: d, satir, dersler: r.dersler, ozet: ozetHesapla(r), toplam: r.toplamGecerli });
  }
  return liste.reverse();
}

export default {
  baslik: 'Deneme karnesi',
  async ciz(icerik, param) {
    const [denemeId, ogrenciId] = String(param ?? '').split('-').map(Number);
    const deneme = await denemeGetir(denemeId);
    if (!deneme) {
      icerik.innerHTML = '<div class="card empty"><h2>Deneme bulunamadı</h2><a class="btn btn-secondary" href="#/denemeler">Denemelere dön</a></div>';
      return;
    }
    const geri = `<a class="geri" href="#/deneme-rapor/${deneme.id}">‹ ${kacis(deneme.ad)} raporu</a>`;
    const r = await denemeRaporuYukle(deneme);
    const karne = ogrenciKarnesi(r, ogrenciId);
    if (!karne) {
      const o = r.ogrenciler.find((x) => x.id === ogrenciId);
      icerik.innerHTML = `${geri}<div class="card empty"><h2>${o ? `${kacis(o.ad)} ${kacis(o.soyad)}` : 'Öğrenci bulunamadı'}</h2>
        <p class="muted">Bu öğrencinin bu denemede okutulmuş kâğıdı yok.</p>
        ${o ? `<a class="btn" href="#/deneme-okut/${deneme.id}">📷 Kâğıtları okut</a>` : ''}</div>`;
      return;
    }
    const { satir: s, dersler, okulOzet, sinifOzet, guclu, zayif } = karne;
    document.getElementById('baslik').textContent = s.adSoyad;
    const gelisim = await gelisimGetir(ogrenciId, r);

    const cubuk = (ad, net, enCok, sinif) => `
      <div class="dr-cubuk-satir ${sinif}"><span class="dr-cubuk-ad">${ad}</span>
        <span class="dr-cubuk"><span style="width:${net > 0 && enCok ? Math.min(100, (net / enCok) * 100) : 0}%"></span></span>
        <span class="dr-cubuk-deger">${sayiYaz(net)}</span></div>`;
    const hataYaz = (h) => `<li><b>${h.no}.</b> ${h.durum === 'bos' ? '<span class="muted">boş</span>' : kacis(secimYaz(h.secim))} → <b class="iyi-yazi">${kacis(h.dogruCevap)}</b></li>`;
    const degerlendirilen = dersler.filter((d) => d.sonuc && d.sonuc.net != null);
    const dersAdlari = (l) => l.map((d) => `<li>${kacis(d.ders.ad)} <span class="muted">${yuzdeYaz(d.sonuc.yuzde)} başarı, okul ${yuzdeYaz(d.okul.yuzde)}</span></li>`).join('');

    // Gelişim tablosu: denemelerdeki dersler ada göre eşlenir
    const gelisimDersleri = [...new Map(gelisim.flatMap((x) => x.dersler.map((d) => [d.ad, d.kisa]))).entries()];
    const gelisimNet = (x, ad) => {
      const i = x.dersler.findIndex((d) => d.ad === ad);
      return i < 0 ? null : x.satir.dersler[i]?.net;
    };

    icerik.innerHTML = `
      <div id="denemeKarne">
        ${geri}
        <div class="card">
          <h2 class="sinif-ad">${kacis(s.adSoyad)}</h2>
          <span class="muted small">No ${kacis(s.no)} · ${kacis(s.sinifAdi)} · ${tarihYaz(deneme.tarih)}</span>
          ${s.silinmis ? '<p class="uyari-yazi small">⚠️ Bu öğrenci silinmiş; sonuçları ortalamalara katılmıyor. Kâğıdını açıp yeniden öğrenci seçebilirsiniz.</p>' : ''}
          ${s.listeDisi ? '<p class="muted small">Öğrencinin sınıfı bu denemenin sınıfları arasında değil.</p>' : ''}
        </div>
        ${anahtarUyarisi(r)}
        ${s.tamam ? '' : `<div class="uyari-kutu">⚠️ <b>${oturumYok(s.eksikOturumlar)}.</b> Toplam net yalnızca girdiği oturumun netidir; tahmini puan ve sıra hesaplanmadı.</div>`}

        ${s.gecerli ? `<div class="ozet-izgara">
          <div class="ozet-kutu"><span class="ozet-etiket">Toplam net</span><b>${sayiYaz(s.net)}<small>/${s.gecerli}</small></b><span class="ozet-alt">${s.dogru} D · ${s.yanlis} Y · ${s.bos} B${s.tamam ? ` · okul ort. ${sayiYaz(okulOzet.ortNet)}` : ''}</span></div>
          <div class="ozet-kutu"><span class="ozet-etiket">Tahmini puan</span><b>${sayiYaz(s.puan)}</b><span class="ozet-alt">MEB puanı değildir</span></div>
          <div class="ozet-kutu"><span class="ozet-etiket">Okul sırası</span><b>${s.okulSira ?? '–'}${s.okulSira ? `<small>/${okulOzet.kisi}</small>` : ''}</b><span class="ozet-alt">toplam nete göre</span></div>
          <div class="ozet-kutu"><span class="ozet-etiket">Sınıf sırası</span><b>${s.sinifSira ?? '–'}${s.sinifSira ? `<small>/${sinifOzet.kisi}</small>` : ''}</b><span class="ozet-alt">${kacis(s.sinifAdi)}</span></div>
        </div>` : ''}

        <div class="iki-dugme">
          <button class="btn" id="karneBtn" ${s.gecerli ? '' : 'disabled'}>🖨️ Karneyi yazdır</button>
          ${s.kagitlar.map((k) => `<a class="btn btn-secondary" href="#/deneme-sonuc/${k.id}">📄 ${k.oturum}. oturum kâğıdı</a>`).join('')}
        </div>

        <div class="card">
          <h2>Ders sonuçları</h2>
          <div class="tablo-kap tablo-genis">
            <table class="tablo dr-tablo">
              <thead><tr><th class="dr-ad">Ders</th><th class="sag">D</th><th class="sag">Y</th><th class="sag">B</th><th class="sag">Net</th><th>Başarı</th><th class="sag">Sınıf ort.</th><th class="sag">Okul ort.</th><th class="sag">Sınıf sırası</th><th class="sag">Okul sırası</th></tr></thead>
              <tbody>${dersler.map((d) => `
                <tr class="${d.sonuc ? '' : 'dr-eksik'}"><th scope="row" class="dr-ad">${kacis(d.ders.ad)}${d.sonuc ? '' : `<span class="dr-rozet">${d.ders.oturumNo}. oturum yok</span>`}</th>
                ${d.sonuc && d.sonuc.net != null ? `<td class="sag">${d.sonuc.dogru}</td><td class="sag">${d.sonuc.yanlis}</td><td class="sag">${d.sonuc.bos}</td><td class="sag"><b>${sayiYaz(d.sonuc.net)}</b></td><td>${basariCubugu(d.sonuc.yuzde)}</td>`
                  : `<td class="sag">–</td><td class="sag">–</td><td class="sag">–</td><td class="sag">–</td><td class="muted small">${d.ders.gecerli ? '–' : 'anahtar yok'}</td>`}
                <td class="sag">${sayiYaz(d.sinif?.net)}</td><td class="sag">${sayiYaz(d.okul.net)}</td>
                <td class="sag">${siraYaz(d.sinifSira, d.sinif?.kisi)}</td><td class="sag">${siraYaz(d.okulSira, d.okul.kisi)}</td></tr>`).join('')}</tbody>
            </table>
          </div>
          <p class="muted small">Y sayısı çift işaretleri içerir. Başarı: doğru / soru sayısı. ${kacis(netKurali(deneme))}.</p>
        </div>

        ${degerlendirilen.length ? `
        <div class="card">
          <h2>Ortalamalarla karşılaştırma</h2>
          ${degerlendirilen.map((d) => `<h3 class="ara-baslik">${kacis(d.ders.ad)}</h3>
            ${cubuk('Öğrenci', d.sonuc.net, d.ders.gecerli, 'dr-kendi')}${d.sinif ? cubuk('Sınıf', d.sinif.net, d.ders.gecerli, 'dr-ort') : ''}${cubuk('Okul', d.okul.net, d.ders.gecerli, 'dr-ort')}`).join('')}
          <p class="muted small">Netler; çubuğun tamamı dersin soru sayısıdır.</p>
        </div>
        <div class="card">
          <h2>Güçlü ve zayıf dersler</h2>
          <h3 class="ara-baslik iyi-yazi">Güçlü</h3>${guclu.length ? `<ul class="dr-liste">${dersAdlari(guclu)}</ul>` : '<p class="muted small">Belirgin biçimde öne çıkan ders yok.</p>'}
          <h3 class="ara-baslik zayif-yazi">Geliştirilmeli</h3>${zayif.length ? `<ul class="dr-liste">${dersAdlari(zayif)}</ul>` : '<p class="muted small">Belirgin biçimde geride kalan ders yok.</p>'}
          <p class="muted small">Güçlü: başarısı okul ortalamasından en az 10 puan yüksek, ya da %70 ve üstü. Geliştirilmeli: en az 10 puan düşük, ya da %40'ın altında.</p>
        </div>
        <div class="card">
          <h2>Yanlış ve boş sorular</h2>
          <p class="muted small">Soru no, işaretlediği → doğru cevap.</p>
          ${degerlendirilen.map((d) => `<h3 class="ara-baslik">${kacis(d.ders.ad)}</h3>
            ${d.hatalar.length ? `<ul class="dr-hatalar">${d.hatalar.map(hataYaz).join('')}</ul>` : '<p class="tamam-yazi small">✓ Hepsi doğru.</p>'}`).join('')}
        </div>` : ''}

        <div class="card">
          <h2>Denemelerdeki gelişimi</h2>
          ${gelisim.length > 1 ? `
          ${gelisim.map((x) => `
            <div class="dr-cubuk-satir dr-gelisim ${x.deneme.id === deneme.id ? 'dr-kendi' : 'dr-ort'}"><span class="dr-cubuk-ad">${kacis(x.deneme.ad)}<span class="liste-alt">${tarihYaz(x.deneme.tarih)}</span></span>
              <span class="dr-cubuk"><span style="width:${x.satir.siralanir && x.satir.ham > 0 ? (x.satir.ham / x.satir.gecerli) * 100 : 0}%"></span></span>
              <span class="dr-cubuk-deger">${x.satir.siralanir ? `${sayiYaz(x.satir.net)}<span class="muted">/${x.satir.gecerli}</span>` : `<span class="muted">${x.satir.tamam || !x.satir.gecerli ? 'anahtar yok' : 'oturum eksik'}</span>`}</span></div>`).join('')}
          <div class="tablo-kap tablo-genis dr-ust-bosluk">
            <table class="tablo dr-tablo">
              <thead><tr><th class="dr-ad">Deneme</th>${gelisimDersleri.map(([ad, kisa]) => `<th class="sag" title="${kacis(ad)}">${kacis(kisa)}</th>`).join('')}<th class="sag">Net</th><th class="sag">Okul ort.</th><th class="sag">Sıra</th><th class="sag" title="Tahmini puan">Tahmini puan</th></tr></thead>
              <tbody>${gelisim.map((x) => `<tr class="${x.satir.siralanir ? '' : 'dr-eksik'}"><th scope="row" class="dr-ad"><a class="kisi-link" href="#/deneme-ogrenci/${x.deneme.id}-${s.id}">${kacis(x.deneme.ad)}</a>${x.satir.tamam ? '' : `<span class="dr-rozet">${oturumYok(x.satir.eksikOturumlar)}</span>`}</th>
                ${gelisimDersleri.map(([ad]) => `<td class="sag">${sayiYaz(gelisimNet(x, ad))}</td>`).join('')}
                <td class="sag"><b>${x.satir.siralanir ? sayiYaz(x.satir.net) : '–'}</b></td><td class="sag">${sayiYaz(x.ozet.ortNet)}</td><td class="sag">${siraYaz(x.satir.okulSira, x.ozet.kisi)}</td><td class="sag">${sayiYaz(x.satir.puan)}</td></tr>`).join('')}</tbody>
            </table>
          </div>` : '<p class="muted small">Öğrencinin sonucu olan başka deneme yok. Yeni denemeler okutulduğunda net gelişimi burada görünür.</p>'}
        </div>
        <p class="muted small">${PUAN_NOTU}</p>
      </div>`;

    icerik.querySelector('#karneBtn').addEventListener('click', () => {
      document.getElementById('yazdirAlani').innerHTML = karneHtml(deneme, r, karne, gelisim);
      window.print();
    });
  },
  /** Başka ekrana geçince karne yazdırma alanında kalmasın. */
  kapat() {
    document.getElementById('yazdirAlani')?.querySelector('.dr-karne')?.remove();
  },
};

/** Yazdırılacak karne (A4, tek sayfa). Ekran temasından bağımsız, siyah beyaz okunur. */
export function karneHtml(deneme, r, { satir: s, dersler, okulOzet, sinifOzet, guclu, zayif }, gelisim) {
  const adlar = (l) => l.map((d) => kacis(d.ders.ad)).join(', ') || '–';
  const kutu = (ad, deger) => `<div><span>${ad}</span><b>${deger}</b></div>`;
  const digerleri = gelisim.slice(-6);
  return `
    <article class="dr-karne">
      <header>
        <div><h1>${kacis(deneme.ad)}</h1><p>${[deneme.okul, tarihYaz(deneme.tarih)].filter(Boolean).map(kacis).join(' · ')}</p></div>
        <div class="dr-karne-kisi"><b>${kacis(s.adSoyad)}</b><p>No ${kacis(s.no)} · ${kacis(s.sinifAdi)}</p></div>
      </header>
      <div class="dr-karne-ozet">
        ${kutu(s.tamam ? 'Toplam net' : 'Girdiği oturumun neti', `${sayiYaz(s.net)} / ${s.gecerli}`)}
        ${kutu('Tahmini puan', sayiYaz(s.puan))}
        ${kutu('Sınıf sırası', siraYaz(s.sinifSira, sinifOzet?.kisi))}
        ${kutu('Okul sırası', siraYaz(s.okulSira, okulOzet.kisi))}
      </div>
      ${s.tamam ? '' : `<p><b>${oturumYok(s.eksikOturumlar)}:</b> tahmini puan ve sıra hesaplanmadı.</p>`}
      <table>
        <thead><tr><th>Ders</th><th>Soru</th><th>Doğru</th><th>Yanlış</th><th>Boş</th><th>Net</th><th>Başarı</th><th>Sınıf ort.</th><th>Okul ort.</th><th>Okul sırası</th></tr></thead>
        <tbody>${dersler.map((d) => `<tr><th>${kacis(d.ders.ad)}</th><td>${d.ders.gecerli || '–'}</td>${d.sonuc && d.sonuc.net != null
          ? `<td>${d.sonuc.dogru}</td><td>${d.sonuc.yanlis}</td><td>${d.sonuc.bos}</td><td><b>${sayiYaz(d.sonuc.net)}</b></td><td>${yuzdeYaz(d.sonuc.yuzde)}</td>`
          : `<td colspan="5">${d.sonuc ? 'anahtar girilmemiş' : `${d.ders.oturumNo}. oturum yok`}</td>`}
          <td>${sayiYaz(d.sinif?.net)}</td><td>${sayiYaz(d.okul.net)}</td><td>${siraYaz(d.okulSira, d.okul.kisi)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th>Toplam</th><td>${s.gecerli}</td><td>${s.dogru}</td><td>${s.yanlis}</td><td>${s.bos}</td><td><b>${sayiYaz(s.net)}</b></td><td>${s.gecerli ? yuzdeYaz(Math.round((s.dogru / s.gecerli) * 1000) / 10) : '–'}</td><td>${sayiYaz(sinifOzet?.ortNet)}</td><td>${sayiYaz(okulOzet.ortNet)}</td><td>${siraYaz(s.okulSira, okulOzet.kisi)}</td></tr></tfoot>
      </table>
      <p><b>Güçlü dersler:</b> ${adlar(guclu)}<br><b>Geliştirilmeli:</b> ${adlar(zayif)}</p>
      <h2>Yanlış ve boş sorular <small>(soru no: işaretlenen → doğru cevap; – boş)</small></h2>
      <div class="dr-karne-hatalar">${dersler.filter((d) => d.sonuc && d.sonuc.net != null).map((d) => `<p><b>${kacis(d.ders.ad)}:</b>
        ${d.hatalar.length ? d.hatalar.map((h) => `<span>${h.no}: ${h.secim ? kacis(secimYaz(h.secim)) : '–'}→${kacis(h.dogruCevap)}</span>`).join(' ') : 'hepsi doğru'}</p>`).join('')}</div>
      ${digerleri.length > 1 ? `<h2>Denemelerdeki gelişimi</h2>
      <table><thead><tr><th>Deneme</th><th>Tarih</th><th>Toplam net</th><th>Okul ort.</th><th>Okul sırası</th><th>Tahmini puan</th></tr></thead>
        <tbody>${digerleri.map((x) => `<tr><th>${kacis(x.deneme.ad)}</th><td>${tarihYaz(x.deneme.tarih)}</td><td>${x.satir.siralanir ? `${sayiYaz(x.satir.net)} / ${x.satir.gecerli}` : x.satir.tamam ? 'anahtar yok' : oturumYok(x.satir.eksikOturumlar)}</td><td>${sayiYaz(x.ozet.ortNet)}</td><td>${siraYaz(x.satir.okulSira, x.ozet.kisi)}</td><td>${sayiYaz(x.satir.puan)}</td></tr>`).join('')}</tbody></table>` : ''}
      <footer>${kacis(netKurali(deneme))}; çift işaret yanlış sayılır. ${r.eksikAnahtar.length ? 'Cevap anahtarı olmayan sorular değerlendirme dışıdır. ' : ''}${PUAN_NOTU}</footer>
    </article>`;
}
