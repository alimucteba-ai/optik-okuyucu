// Kişisel çalışma planı. #/calisma/12 → bir öğrenci, #/calisma/s3 → 3 numaralı sınıfın tamamı.
import { ogrenciGetir, sinifDurumu, sinifGetir } from '../db.js';
import { planOlustur, gunMetni, gunYazisi, haftalaraBol, aralikHatasi, kisaSinavAdi, yanlisYazisi, HEDEF, VARSAYILAN_TARIH, PLANSIZ_SINIR } from '../calisma-plani.js';
import { planLinki, telefonDuzelt, whatsappLinki } from '../calisma-link.js';
import { karekodSvg } from '../karekod.js';
import { testSorulari, soruOnizleme, testKagidi, anahtarKagidi } from '../soru-testi.js';
import { kazanimParcala, kazanimVar } from '../kazanim.js';
import { kacis, puanYaz, tarihYaz, oku, yaz, bildirim } from '../ui.js';

const ILK = 6; // ekranda açık gösterilen eksik sayısı
const DUZEY = { oncelikli: ['Öncelikli', 'zayif'], gelisecek: ['Geliştirilmeli', 'orta'], tekrar: ['Kısa tekrar', 'iyi'] };
const konuAdi = (k) => kacis(kazanimParcala(k.kazanim).ad);
const adlar = (l) => l.map((s) => kacis(kisaSinavAdi(s.ad))).join(', ');

function ayarOku() {
  const a = { ...VARSAYILAN_TARIH, tel: '', ...oku('calismaAyar', {}) };
  return aralikHatasi(a.bas, a.bit) ? { ...a, ...VARSAYILAN_TARIH } : a;
}
const ayarKarti = (a) => `
  <details class="card" id="planAyar"><summary><b>⚙️ Plan ayarları</b> <span class="muted small">${tarihYaz(a.bas)} – ${tarihYaz(a.bit)}</span></summary>
    <div class="row">
      <div class="field"><label for="pBas">Başlangıç</label><input type="date" id="pBas" value="${a.bas}"></div>
      <div class="field"><label for="pBit">Bitiş</label><input type="date" id="pBit" value="${a.bit}"></div>
    </div>
    <div class="field"><label for="pTel">Haftalık durumun geleceği WhatsApp numaranız</label>
      <input type="tel" id="pTel" inputmode="tel" autocomplete="off" placeholder="05xx xxx xx xx" value="${kacis(a.tel ? `0${a.tel.slice(2)}` : '')}">
      <span class="muted small">Numara linkin ve karekodun içine girer, öğrenciler görür. Boş bırakırsanız öğrenci sizi rehberinden seçer.</span></div>
    <button type="button" class="btn btn-secondary" id="ayarKaydet">Kaydet</button>
  </details>
  ${a.tel ? '' : '<div class="uyari-kutu">📱 WhatsApp numaranız girilmemiş. Öğrencilerin haftalık durumu doğrudan size gelsin istiyorsanız, planları dağıtmadan önce <b>Plan ayarları</b>ndan yazın.</div>'}`;

function ayarBagla(icerik, yenile) {
  icerik.querySelector('#ayarKaydet').addEventListener('click', () => {
    const [bas, bit] = [icerik.querySelector('#pBas').value, icerik.querySelector('#pBit').value];
    const tel = telefonDuzelt(icerik.querySelector('#pTel').value);
    const hata = aralikHatasi(bas, bit) || (tel == null ? 'Cep numarasını 05xx xxx xx xx biçiminde yazın.' : '');
    if (hata) return bildirim(hata, 'hata');
    yaz('calismaAyar', { bas, bit, tel });
    bildirim('Plan ayarları kaydedildi.');
    yenile();
  });
}

function yazdir(html) {
  document.getElementById('yazdirAlani').innerHTML = html;
  window.print();
}
const linkVer = (o, sinifAdi, plan, ayar) => planLinki({ ad: o.ad, soyad: o.soyad, no: o.no, sinif: sinifAdi, tel: ayar.tel, bas: ayar.bas, bit: ayar.bit, gunler: plan.gunler });

/** Sınıfta uygulanmış sınavlardan öğrencinin kâğıdı olmayanlar. */
const girmedikleri = (durum, id) => {
  const girdigi = new Set((durum.gecmis.get(id) ?? []).map((k) => k.sinav.id));
  return durum.uygulanan.filter((s) => !girdigi.has(s.id)).map((s) => ({ id: s.id, ad: s.ad }));
};
const eslesmeyenUyarisi = (durum) => (durum.eslesmeyen.length ? `<div class="uyari-kutu">⚠️ Öğrencisi belirlenmemiş kâğıtlar var; sahipleri burada "girmedi" görünür. Önce bunları eşleştirin:
  ${durum.eslesmeyen.map((x) => `<a href="#/sinav/${x.sinav.id}">${kacis(kisaSinavAdi(x.sinav.ad))} (${x.adet})</a>`).join(', ')}</div>` : '');

export default {
  baslik: 'Çalışma planı',
  async ciz(icerik, param) {
    const ayar = ayarOku();
    const yenile = () => this.ciz(icerik, param);
    if (String(param).startsWith('s')) await sinifCiz(icerik, Number(String(param).slice(1)), ayar, yenile);
    else await ogrenciCiz(icerik, Number(param), ayar, yenile);
  },
  /** Başka ekrana geçince planlar yazdırma alanında kalmasın. */
  kapat() {
    document.getElementById('yazdirAlani')?.querySelectorAll('.cp-kagit, .os-kagit').forEach((x) => x.remove());
  },
};

async function ogrenciCiz(icerik, id, ayar, yenile) {
  const o = await ogrenciGetir(id);
  if (!o) {
    icerik.innerHTML = '<div class="card empty"><h2>Öğrenci bulunamadı</h2><a class="btn btn-secondary" href="#/siniflar">Sınıflara dön</a></div>';
    return;
  }
  const durum = await sinifDurumu(o.sinifId);
  const kayitlar = durum.gecmis.get(id) ?? [];
  const girmedigi = girmedikleri(durum, id);
  const plan = planOlustur(kayitlar, { ...ayar, girmedigi });
  const eksikSinav = kayitlar.filter((k) => !kazanimVar(k.sinav));
  const konuOge = (k) => `
    <li class="cp-konu">
      <div class="cp-konu-ust"><b>${konuAdi(k)}</b><span class="${DUZEY[k.duzey][1]}-yazi">%${puanYaz(k.yuzde)}</span></div>
      <p class="muted small">${DUZEY[k.duzey][0]} · ${k.toplam} sorudan ${k.dogru} doğru${k.azSoru ? ' · az soru, kesin değil' : ''}</p>
      <p>${kacis(k.oneri)}</p>
      <p class="small"><b>Yeniden çöz:</b> ${kacis(yanlisYazisi(k.sinavlar))}</p>
    </li>`;
  const sorular = testSorulari(plan);
  const link = plan.plansiz ? '' : linkVer(o, o.sinifAdi, plan, ayar);

  icerik.innerHTML = `
    <a class="geri" href="#/ogrenci/${o.id}">‹ ${kacis(o.ad)} ${kacis(o.soyad)}</a>
    <div class="card">
      <h2 class="sinif-ad">${kacis(o.ad)} ${kacis(o.soyad)}</h2>
      <p class="muted small">No ${kacis(o.no)} · ${kacis(o.sinifAdi ?? '')} · ${plan.sinavSayisi} sınavın kazanımlarına göre</p>
      <p><b>Girmediği deneme:</b> ${girmedigi.length ? `${girmedigi.length} (${adlar(girmedigi)})` : 'yok'}</p>
      ${plan.plansiz ? `<p class="uyari-yazi">${PLANSIZ_SINIR} veya daha fazla denemeye girmediği için plan hazırlanmadı.</p>` : `
        <button class="btn" id="yazdirBtn">🖨️ Planı yazdır</button>
        <div class="iki-dugme">
          <a class="btn btn-secondary" target="_blank" rel="noopener" href="${kacis(whatsappLinki(`Merhaba ${o.ad}, fen çalışma planın hazır. Yaptıklarını işaretle, her pazar durumunu bana gönder:\n${link}`))}">📤 WhatsApp’tan gönder</a>
          <button class="btn btn-secondary" id="kopyalaBtn">🔗 Linki kopyala</button>
        </div>`}
    </div>
    ${sorular.length ? `<div class="card"><h2>Eksiklerinden örnek sorular</h2>
      <p class="muted small">En önemli eksiklerinden başlayarak ${sorular.length} soru. Öğrenci kâğıdında cevap yoktur.</p>
      <div class="iki-dugme"><button class="btn" id="testBtn">📝 Testi yazdır</button>
        <button class="btn btn-secondary" id="anahtarBtn">🔑 Cevap anahtarı</button></div>
      <details><summary><b>Soruları gör</b></summary>${soruOnizleme(sorular)}</details></div>` : ''}
    ${plan.plansiz ? '' : ayarKarti(ayar)}
    ${eslesmeyenUyarisi(durum)}
    ${eksikSinav.length ? `<div class="uyari-kutu">⚠️ Kazanımları girilmemiş ${eksikSinav.length} sınav plana katılmadı:
      ${eksikSinav.map((k) => `<a href="#/kazanim-eslestir/${k.sinav.id}">${kacis(k.sinav.ad)}</a>`).join(', ')}</div>` : ''}
    ${plan.gunler.length ? `<div class="card"><h2>Gün gün plan</h2>
      ${haftalaraBol(plan.gunler).map((h) => `<h3 class="ara-baslik">${h.no}. hafta</h3><dl class="cp-gunler">${h.gunler.map((g) => {
        const m = gunMetni(g);
        return `<dt>${gunYazisi(g.tarih, true)}</dt><dd><b>${kacis(m.konu)}</b><br>${m.is}</dd>`;
      }).join('')}</dl>`).join('')}
      ${plan.sigmayanUnite.length ? `<p class="uyari-yazi small">⚠️ Bu süreye sığmayan 4. ünite konuları: ${plan.sigmayanUnite.map((u) => kacis(u.ad)).join('; ')}. Süreyi uzatın.</p>` : ''}
      ${plan.sigmayanDeneme.length ? `<p class="uyari-yazi small">⚠️ Bu süreye sığmayan denemeler: ${plan.sigmayanDeneme.map(kacis).join(', ')}</p>` : ''}
      ${plan.sonraki.length ? `<p class="muted small"><b>Bu süreye sığmayan eksikleri:</b> ${plan.sonraki.map(konuAdi).join('; ')}</p>` : ''}</div>` : ''}
    ${plan.eksikler.length ? `<div class="card"><h2>Eksikleri (${plan.eksikler.length})</h2>
      <p class="muted small">Başarısı %${HEDEF}’in altında kalan kazanımlar; en önemlisi üstte.</p>
      <ul class="cp-konular">${plan.eksikler.slice(0, ILK).map(konuOge).join('')}</ul>
      ${plan.eksikler.length > ILK ? `<details><summary><b>Diğer eksikleri (${plan.eksikler.length - ILK})</b></summary><ul class="cp-konular">${plan.eksikler.slice(ILK).map(konuOge).join('')}</ul></details>` : ''}</div>` : ''}
    ${plan.tekrarlar.length ? `<div class="card"><details><summary><b>Kısa tekrar yetecekler (${plan.tekrarlar.length})</b></summary>
      <ul class="cp-konular">${plan.tekrarlar.map(konuOge).join('')}</ul></details></div>` : ''}
    ${plan.iyi.length ? `<div class="card"><h2>İyi olduğu konular</h2><p>${plan.iyi.map(konuAdi).join('; ')}</p></div>` : ''}`;

  if (plan.plansiz) return;
  ayarBagla(icerik, yenile);
  icerik.querySelector('#yazdirBtn').addEventListener('click', () => yazdir(planKagidi(o, o.sinifAdi, plan, ayar)));
  icerik.querySelector('#testBtn')?.addEventListener('click', () => yazdir(testKagidi(o, o.sinifAdi, sorular)));
  icerik.querySelector('#anahtarBtn')?.addEventListener('click', () => yazdir(anahtarKagidi(o.sinifAdi ?? '', [{ o, sorular }])));
  icerik.querySelector('#kopyalaBtn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(link); bildirim('Link kopyalandı.'); } catch { prompt('Linki buradan kopyalayın:', link); }
  });
}

async function sinifCiz(icerik, sinifId, ayar, yenile) {
  const sinif = await sinifGetir(sinifId);
  if (!sinif) {
    icerik.innerHTML = '<div class="card empty"><h2>Sınıf bulunamadı</h2><a class="btn btn-secondary" href="#/siniflar">Sınıflara dön</a></div>';
    return;
  }
  const durum = await sinifDurumu(sinifId);
  const liste = durum.ogrenciler.map((o) => {
    const girmedigi = girmedikleri(durum, o.id);
    return { o, girmedigi, plan: planOlustur(durum.gecmis.get(o.id), { ...ayar, girmedigi }) };
  });
  const planli = liste.filter((x) => !x.plan.plansiz);
  const testli = planli.map((x) => ({ ...x, sorular: testSorulari(x.plan) })).filter((x) => x.sorular.length);
  const plansiz = liste.filter((x) => x.plan.plansiz);
  const eksikYazi = ({ plan }) => (!plan.sinavSayisi ? 'Kazanımı girilmiş sınavı yok'
    : plan.eksikler.length ? `${plan.eksikler.length} eksik: ${plan.eksikler.slice(0, 3).map(konuAdi).join('; ')}${plan.eksikler.length > 3 ? '…' : ''}`
      : plan.tekrarlar.length ? 'Belirgin eksiği yok, kısa tekrar yeter' : 'Hatası yok');
  const satir = (x) => `
    <a class="liste-oge" href="#/calisma/${x.o.id}">
      <span class="no-rozet">${kacis(x.o.no)}</span>
      <span class="liste-ana">${kacis(x.o.ad)} ${kacis(x.o.soyad)}
        ${x.girmedigi.length ? `<span class="liste-alt uyari-yazi">Girmediği ${x.girmedigi.length} deneme: ${adlar(x.girmedigi)}</span>` : ''}
        <span class="liste-alt">${eksikYazi(x)}</span></span>
      <span class="ok" aria-hidden="true">›</span>
    </a>`;
  const girmeyenler = durum.uygulanan.map((s) => ({ s, kim: liste.filter((x) => x.girmedigi.some((g) => g.id === s.id)) })).filter((x) => x.kim.length);

  icerik.innerHTML = `
    <a class="geri" href="#/sinif/${sinif.id}">‹ ${kacis(sinif.ad)}</a>
    <div class="card">
      <h2 class="sinif-ad">${kacis(sinif.ad)} çalışma planları</h2>
      <p class="muted small">${liste.length} öğrenciden ${planli.length} tanesi için plan hazır. Linkli kopyayı göndermek için öğrenciye dokunun; yazdırılan kâğıtta aynı link karekod olarak vardır.</p>
      ${planli.length ? `<button class="btn" id="yazdirBtn">🖨️ Hepsini yazdır (${planli.length} öğrenci)</button>` : ''}
    </div>
    ${testli.length ? `<div class="card"><h2>Eksiklerinden örnek sorular</h2>
      <p class="muted small">Her öğrenciye kendi eksik kazanımlarından en çok 12 soru. Cevaplar ayrı kâğıttadır.</p>
      <div class="iki-dugme"><button class="btn" id="testBtn">📝 Testleri yazdır (${testli.length})</button>
        <button class="btn btn-secondary" id="anahtarBtn">🔑 Cevap anahtarı</button></div></div>` : ''}
    ${ayarKarti(ayar)}
    ${eslesmeyenUyarisi(durum)}
    ${girmeyenler.length ? `<details class="card"><summary><b>Denemelere girmeyenler</b> <span class="muted small">${durum.uygulanan.length} sınav uygulandı</span></summary>
      <dl class="cp-girmeyen">${girmeyenler.map(({ s, kim }) => `<dt>${kacis(kisaSinavAdi(s.ad))} (${kim.length})</dt><dd>${kim.map((x) => `${kacis(x.o.ad)} ${kacis(x.o.soyad)}`).join(', ')}</dd>`).join('')}</dl></details>`
    : durum.uygulanan.length ? '<div class="card"><p class="tamam-yazi">✓ Uygulanan sınavlara herkes girmiş.</p></div>' : ''}
    <div class="liste">${planli.map(satir).join('')}</div>
    ${plansiz.length ? `<h2 class="ara-baslik">Plan hazırlanmayanlar (${plansiz.length})</h2>
      <p class="muted small">${PLANSIZ_SINIR} veya daha fazla denemeye girmeyenler.</p>
      <div class="liste">${plansiz.map(satir).join('')}</div>` : ''}`;
  ayarBagla(icerik, yenile);
  icerik.querySelector('#testBtn')?.addEventListener('click', () => yazdir(testli.map((x) => testKagidi(x.o, sinif.ad, x.sorular)).join('')));
  icerik.querySelector('#anahtarBtn')?.addEventListener('click', () => yazdir(anahtarKagidi(`${sinif.ad} · ${testli.length} öğrenci`, testli)));
  icerik.querySelector('#yazdirBtn')?.addEventListener('click', () => yazdir(planli.map((x) => planKagidi(x.o, sinif.ad, x.plan, ayar)).join('')));
}

/** Öğrenciye verilecek A4 kâğıt; sağ üstteki karekod aynı planın linkli kopyasını açar. */
function planKagidi(o, sinifAdi, plan, ayar) {
  const kisisel = plan.gunler.filter((g) => g.sinavlar?.length);
  return `
    <article class="cp-kagit cp-sik">
      <header><div><h1>Fen Bilimleri çalışma planım</h1>
        <p class="cp-ad"><b>${kacis(o.ad)} ${kacis(o.soyad)}</b> · No ${kacis(o.no)} · ${kacis(sinifAdi ?? '')}</p>
        <p>${tarihYaz(ayar.bas)} – ${tarihYaz(ayar.bit)}</p>
        <p><b>Her pazar:</b> karekodu telefonla okut, yaptıklarını işaretle, <b>Haftamı gönder</b>’e bas.</p></div>
        ${karekodSvg(linkVer(o, sinifAdi, plan, ayar), 'cp-kare')}</header>
      <table><thead><tr><th>Hafta</th><th>Gün</th><th>Konu</th><th>Yapılacak iş</th><th>Bitti</th></tr></thead>
        ${haftalaraBol(plan.gunler).map((h) => `<tbody>${h.gunler.map((g, i) => {
          const m = gunMetni(g);
          return `<tr>${i ? '' : `<th rowspan="${h.gunler.length}">${h.no}.</th>`}<td class="cp-gun">${gunYazisi(g.tarih, true)}</td><td>${kacis(m.konu)}</td><td>${m.is}</td><td class="cp-kutu">☐</td></tr>`;
        }).join('')}</tbody>`).join('')}</table>
      ${kisisel.length ? `<h2>Yeniden çözeceğim sorular</h2>
      <table><thead><tr><th>Konu</th><th>Ne yapmalıyım?</th><th>Sorular</th></tr></thead>
        <tbody>${kisisel.map((g) => { const m = gunMetni(g); return `<tr><th>${kacis(m.konu)}</th><td>${g.tur === 'eksik' ? kacis(m.oneriler[0]) : 'Konuyu çalıştıktan sonra bu soruları yeniden çöz.'}</td><td>${kacis(m.yeniden)}</td></tr>`; }).join('')}</tbody></table>` : ''}
    </article>`;
}
