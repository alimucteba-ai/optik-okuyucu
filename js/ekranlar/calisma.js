// Kişisel çalışma planı. #/calisma/12 → bir öğrenci, #/calisma/s3 → 3 numaralı sınıfın tamamı.
import { ogrenciGetir, ogrenciGecmisi, ogrencilerinGecmisi, ogrencileriGetir, sinifGetir } from '../db.js';
import { planOlustur, HAFTALAR, HEDEF } from '../calisma-plani.js';
import { kazanimParcala, kazanimVar } from '../kazanim.js';
import { kacis, puanYaz, tarihYaz, bugun, oku, yaz } from '../ui.js';

const ILK = 6; // ekranda açık gösterilen eksik sayısı
const DUZEY = { oncelikli: ['Öncelikli', 'zayif'], gelisecek: ['Geliştirilmeli', 'orta'], tekrar: ['Kısa tekrar', 'iyi'] };
const konuAdi = (k) => kacis(kazanimParcala(k.kazanim).ad);
const yanlislar = (k) => k.sinavlar.map((s) => `${kacis(s.sinavAd.replace(/^Mozaik Fen Bilimleri 32 HİT\s*[–-]\s*/, 'Mozaik '))}: ${s.sorular.join(', ')}. soru`).join(' · ');
const haftaOku = () => { const h = oku('calismaHafta', 2); return HAFTALAR.includes(h) ? h : 2; };
const haftaSecici = (hafta) => `
  <div class="field"><label for="hafta">Plan süresi</label>
    <select id="hafta">${HAFTALAR.map((h) => `<option value="${h}" ${h === hafta ? 'selected' : ''}>${h} hafta</option>`).join('')}</select>
    <span class="muted small">Haftada 5 gün, günde 30–40 dakika.</span></div>`;

function yazdir(html) {
  document.getElementById('yazdirAlani').innerHTML = html;
  window.print();
}

export default {
  baslik: 'Çalışma planı',
  async ciz(icerik, param) {
    const hafta = haftaOku();
    if (String(param).startsWith('s')) await sinifCiz(icerik, Number(String(param).slice(1)), hafta);
    else await ogrenciCiz(icerik, Number(param), hafta);
    icerik.querySelector('#hafta')?.addEventListener('change', (e) => {
      yaz('calismaHafta', Number(e.target.value));
      this.ciz(icerik, param);
    });
  },
  /** Başka ekrana geçince planlar yazdırma alanında kalmasın. */
  kapat() {
    document.getElementById('yazdirAlani')?.querySelectorAll('.cp-kagit').forEach((x) => x.remove());
  },
};

async function ogrenciCiz(icerik, id, hafta) {
  const o = await ogrenciGetir(id);
  if (!o) {
    icerik.innerHTML = '<div class="card empty"><h2>Öğrenci bulunamadı</h2><a class="btn btn-secondary" href="#/siniflar">Sınıflara dön</a></div>';
    return;
  }
  const { kayitlar } = await ogrenciGecmisi(id);
  const plan = planOlustur(kayitlar, hafta);
  const eksikSinav = kayitlar.filter((k) => !kazanimVar(k.sinav));
  const konuOge = (k) => `
    <li class="cp-konu">
      <div class="cp-konu-ust"><b>${konuAdi(k)}</b><span class="${DUZEY[k.duzey][1]}-yazi">%${puanYaz(k.yuzde)}</span></div>
      <p class="muted small">${DUZEY[k.duzey][0]} · ${k.toplam} sorudan ${k.dogru} doğru${k.azSoru ? ' · az soru, kesin değil' : ''}</p>
      <p>${kacis(k.oneri)}</p>
      <p class="small"><b>Yeniden çöz:</b> ${yanlislar(k)}</p>
    </li>`;

  icerik.innerHTML = `
    <a class="geri" href="#/ogrenci/${o.id}">‹ ${kacis(o.ad)} ${kacis(o.soyad)}</a>
    <div class="card">
      <h2 class="sinif-ad">${kacis(o.ad)} ${kacis(o.soyad)}</h2>
      <p class="muted small">No ${kacis(o.no)} · ${kacis(o.sinifAdi ?? '')} · ${plan.sinavSayisi} sınavın kazanımlarına göre</p>
      ${plan.haftalar.length ? `${haftaSecici(hafta)}<button class="btn" id="yazdirBtn">🖨️ Planı yazdır</button>` : ''}
    </div>
    ${eksikSinav.length ? `<div class="uyari-kutu">⚠️ Kazanımları girilmemiş ${eksikSinav.length} sınav plana katılmadı:
      ${eksikSinav.map((k) => `<a href="#/kazanim-eslestir/${k.sinav.id}">${kacis(k.sinav.ad)}</a>`).join(', ')}</div>` : ''}
    ${!plan.sinavSayisi ? '<div class="card empty"><h2>Plan için veri yok</h2><p class="muted">Öğrencinin kazanımları girilmiş en az bir sınavı okutulmuş olmalı.</p></div>' : `
    ${plan.haftalar.length ? `
      ${plan.eksikler.length ? `<div class="card"><h2>Eksikleri (${plan.eksikler.length})</h2>
        <p class="muted small">Başarısı %${HEDEF}’in altında kalan kazanımlar; en önemlisi üstte.</p>
        <ul class="cp-konular">${plan.eksikler.slice(0, ILK).map(konuOge).join('')}</ul>
        ${plan.eksikler.length > ILK ? `<details><summary><b>Diğer eksikleri (${plan.eksikler.length - ILK})</b></summary><ul class="cp-konular">${plan.eksikler.slice(ILK).map(konuOge).join('')}</ul></details>` : ''}</div>` : ''}
      ${plan.tekrarlar.length ? `<div class="card"><details><summary><b>Kısa tekrar yetecekler (${plan.tekrarlar.length})</b></summary>
        <ul class="cp-konular">${plan.tekrarlar.map(konuOge).join('')}</ul></details></div>` : ''}
      <div class="card"><h2>Gün gün plan</h2>
        ${plan.haftalar.map((h) => `<h3 class="ara-baslik">${h.no}. hafta</h3><dl class="cp-gunler">${h.gunler.map((g) => `
          <dt>${g.gun}</dt><dd>${g.konu ? `<b>${konuAdi(g.konu)}</b><br>` : ''}${g.is}</dd>`).join('')}</dl>`).join('')}
        ${plan.sonraki.length ? `<p class="muted small"><b>Bu süreye sığmayanlar:</b> ${plan.sonraki.map(konuAdi).join('; ')}</p>` : ''}
      </div>` : '<div class="card"><p class="tamam-yazi">Kazanımı girilmiş sınavlarda hiç hatası yok; çalışma planı gerekmiyor.</p></div>'}
    ${plan.iyi.length ? `<div class="card"><h2>İyi olduğu konular</h2><p>${plan.iyi.map(konuAdi).join('; ')}</p></div>` : ''}`}`;

  icerik.querySelector('#yazdirBtn')?.addEventListener('click', () => yazdir(planKagidi(o, o.sinifAdi, plan)));
}

async function sinifCiz(icerik, sinifId, hafta) {
  const sinif = await sinifGetir(sinifId);
  if (!sinif) {
    icerik.innerHTML = '<div class="card empty"><h2>Sınıf bulunamadı</h2><a class="btn btn-secondary" href="#/siniflar">Sınıflara dön</a></div>';
    return;
  }
  const ogrenciler = await ogrencileriGetir(sinifId);
  const gecmis = await ogrencilerinGecmisi(ogrenciler.map((o) => o.id));
  const liste = ogrenciler.map((o) => ({ o, plan: planOlustur(gecmis.get(o.id), hafta) }));
  const planli = liste.filter((x) => x.plan.haftalar.length);
  const ozet = ({ plan }) => (!plan.sinavSayisi ? 'Kazanımı girilmiş sınavı yok'
    : plan.eksikler.length ? `${plan.eksikler.length} eksik: ${plan.eksikler.slice(0, 3).map(konuAdi).join('; ')}${plan.eksikler.length > 3 ? '…' : ''}`
      : plan.tekrarlar.length ? 'Belirgin eksiği yok, kısa tekrar yeter' : 'Hatası yok');

  icerik.innerHTML = `
    <a class="geri" href="#/sinif/${sinif.id}">‹ ${kacis(sinif.ad)}</a>
    <div class="card">
      <h2 class="sinif-ad">${kacis(sinif.ad)} çalışma planları</h2>
      <p class="muted small">${ogrenciler.length} öğrenciden ${planli.length} tanesi için plan hazır. Bir öğrenciye dokunarak planını açın.</p>
      ${planli.length ? `${haftaSecici(hafta)}<button class="btn" id="yazdirBtn">🖨️ Hepsini yazdır (${planli.length} öğrenci)</button>` : ''}
    </div>
    <div class="liste">${liste.map((x) => `
      <a class="liste-oge" href="#/calisma/${x.o.id}">
        <span class="no-rozet">${kacis(x.o.no)}</span>
        <span class="liste-ana">${kacis(x.o.ad)} ${kacis(x.o.soyad)}<span class="liste-alt">${ozet(x)}</span></span>
        <span class="ok" aria-hidden="true">›</span>
      </a>`).join('')}</div>`;
  icerik.querySelector('#yazdirBtn')?.addEventListener('click', () => yazdir(planli.map((x) => planKagidi(x.o, sinif.ad, x.plan)).join('')));
}

/** Öğrenciye verilecek A4 kâğıt. Yalnızca plana giren konular ayrıntılı yazılır. */
function planKagidi(o, sinifAdi, plan) {
  const planda = [...new Set(plan.haftalar.flatMap((h) => h.gunler).map((g) => g.konu).filter(Boolean))];
  return `
    <article class="cp-kagit ${plan.haftalar.length > 2 ? 'cp-sik' : ''}">
      <header><div><h1>Fen Bilimleri çalışma planım</h1><p>${tarihYaz(bugun())} · ${plan.sinavSayisi} sınavın sonucuna göre</p></div>
        <div class="cp-kisi"><b>${kacis(o.ad)} ${kacis(o.soyad)}</b><p>No ${kacis(o.no)} · ${kacis(sinifAdi ?? '')}</p></div></header>
      <h2>Çalışacağım konular</h2>
      <table><thead><tr><th>Konu</th><th>Başarı</th><th>Ne yapmalıyım?</th><th>Yeniden çözeceğim sorular</th></tr></thead>
        <tbody>${planda.map((k) => `<tr><th>${konuAdi(k)}</th><td class="cp-orta">${k.dogru}/${k.toplam}</td><td>${kacis(k.oneri)}</td><td>${yanlislar(k)}</td></tr>`).join('')}</tbody></table>
      <h2>Gün gün planım</h2>
      <table><thead><tr><th>Hafta</th><th>Gün</th><th>Konu</th><th>Yapılacak iş</th><th>Bitti</th></tr></thead>
        ${plan.haftalar.map((h) => `<tbody>${h.gunler.map((g, i) => `<tr>${i ? '' : `<th rowspan="${h.gunler.length}">${h.no}.</th>`}<td>${g.gun}</td>${g.konu ? `<td>${konuAdi(g.konu)}</td><td>${g.is}</td>` : `<td colspan="2">${g.is}</td>`}<td class="cp-kutu">☐</td></tr>`).join('')}</tbody>`).join('')}</table>
      ${plan.sonraki.length ? `<p><b>Sonra çalışacaklarım:</b> ${plan.sonraki.slice(0, 6).map(konuAdi).join('; ')}</p>` : ''}
      ${plan.iyi.length ? `<p><b>İyi olduğum konular:</b> ${plan.iyi.slice(0, 6).map(konuAdi).join('; ')}</p>` : ''}
    </article>`;
}
