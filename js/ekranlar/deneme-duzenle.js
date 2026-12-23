// Deneme oluşturma / düzenleme ve cevap anahtarı girişi.
//   #/deneme-yeni · #/deneme-duzenle/5 (ayarlar) · #/deneme-duzenle/5-anahtar (cevap anahtarı)
import { denemeGetir, denemeKaydet, denemeSonuclari, denemeOgrencileri, siniflariGetir } from '../db.js';
import { SABLONLAR, EN_COK_OTURUM, harfler, eksikAnahtarlar } from '../deneme.js';
import { sigmaSorunu } from '../deneme-form.js';
import { anahtarCoz } from '../anahtar.js';
import { oturumSeridi, sikSec } from '../deneme-panel.js';
import { kacis, bugun, oku, yaz, bildirim } from '../ui.js';

const EN_COK_SORU = 60;
const kopya = (x) => JSON.parse(JSON.stringify(x));

/** Anahtarları soru sayısına uydurur, olmayan şıkları boşaltır. */
function anahtarlariUydur(deneme) {
  const h = harfler(deneme);
  for (const o of deneme.oturumlar) for (const d of o.dersler) {
    d.anahtar = Array.from({ length: d.soru }, (_, i) => (h.includes(d.anahtar?.[i]) ? d.anahtar[i] : ''));
  }
}

/** Anahtar ekranında henüz işlenmemiş yazıları kaydeder (ekrandan çıkarken çağrılır). */
let bekleyenleriKaydet = null;

export default {
  baslik: 'Deneme Ayarları',
  kapat() {
    bekleyenleriKaydet?.();
    bekleyenleriKaydet = null;
  },
  async ciz(icerik, param) {
    const [id, bolum] = String(param ?? '').split('-');
    if (!id) return ayarlar(icerik, null);
    const deneme = await denemeGetir(Number(id));
    if (!deneme) {
      icerik.innerHTML = '<div class="card empty"><h2>Deneme bulunamadı</h2><a class="btn btn-secondary" href="#/denemeler">Denemelere dön</a></div>';
      return undefined;
    }
    return bolum === 'anahtar' ? anahtarGirisi(icerik, deneme) : ayarlar(icerik, deneme);
  },
};

// ==================== Ayarlar ====================

async function ayarlar(icerik, kayitli) {
  const siniflar = await siniflariGetir();
  const sonuclar = kayitli ? await denemeSonuclari(kayitli.id) : [];
  const kilitli = sonuclar.length > 0;
  let sablonId = SABLONLAR[0].id;
  let kimlikSayac = 0;
  /** Sıra değişikliğini fark edebilmek için derslere geçici kimlik verir (kaydedilmez). */
  const kimlikle = (t) => { t.oturumlar.forEach((o) => o.dersler.forEach((d) => { d.kimlik ??= ++kimlikSayac; })); return t; };
  const t = kimlikle(kayitli ? kopya(kayitli) : {
    ad: '', okul: oku('denemeOkul', ''), tarih: bugun(), sinifIds: [], formSurum: 1, ...SABLONLAR[0].uret(),
  });
  const yapi = () => JSON.stringify([t.sikSayisi, t.oturumlar.map((o) => o.dersler.map((d) => [d.kimlik, d.soru]))]);
  let ilkYapi = yapi();
  const acik = new Set(); // açık duran oturum bölümleri
  const kapa = kilitli ? 'disabled' : '';

  document.getElementById('baslik').textContent = kayitli ? 'Deneme Ayarları' : 'Yeni Deneme';
  const kural = (v, ad, alt) => `
    <label class="secenek"><input type="radio" name="kural" value="${v}" ${t.yanlisGoturur === v ? 'checked' : ''}><span><b>${ad}</b><small>${alt}</small></span></label>`;

  icerik.innerHTML = `
    <a class="geri" href="${kayitli ? `#/deneme/${kayitli.id}` : '#/denemeler'}">‹ ${kayitli ? kacis(kayitli.ad) : 'Denemeler'}</a>
    ${kilitli ? `<div class="uyari-kutu">🔒 Bu denemede ${sonuclar.length} kâğıt okutulmuş. Oturumlar, ders sırası, soru ve şık sayısı artık değiştirilemez; adları, katsayıları ve sınıfları değiştirebilirsiniz.</div>` : ''}
    <div class="card">
      <div class="field"><label for="dAd">Denemenin adı</label>
        <input id="dAd" maxlength="80" placeholder="Örn. LGS Denemesi 1" value="${kacis(t.ad)}"></div>
      <div class="field"><label for="dOkul">Okul adı (isteğe bağlı)</label>
        <input id="dOkul" maxlength="80" value="${kacis(t.okul)}"></div>
      <div class="field"><label for="dTarih">Tarih</label>
        <input id="dTarih" type="date" value="${kacis(t.tarih)}"></div>
      <small class="muted">Deneme adı ve okul adı optik formun üstüne yazılır.</small>
    </div>
    ${kayitli ? '' : `
      <div class="card"><h2>Deneme türü</h2>
        <div class="secenekler">${SABLONLAR.map((s) => `
          <label class="secenek"><input type="radio" name="sablon" value="${s.id}" ${s.id === sablonId ? 'checked' : ''}><span><b>${kacis(s.ad)}</b></span></label>`).join('')}
        </div>
      </div>`}
    <div class="card"><h2>Giren sınıflar</h2>
      <p class="muted small">${siniflar.length ? 'Şimdi seçmek zorunda değilsiniz; sonradan da ekleyebilirsiniz.' : 'Henüz sınıf yok. Denemeyi kaydedin, sınıfları "Sınıflar" sekmesinden ekleyip sonra burada seçin.'}</p>
      <div class="secenekler">${siniflar.map((s) => `
        <label class="secenek"><input type="checkbox" name="sinif" value="${s.id}" ${t.sinifIds.includes(s.id) ? 'checked' : ''}><span><b>${kacis(s.ad)}</b><small>${s.ogrenciSayisi} öğrenci</small></span></label>`).join('')}
      </div>
    </div>
    <div class="card"><h2>Yanlış cevaplar</h2>
      <div class="secenekler">
        ${kural(3, '3 yanlış 1 doğruyu götürür', 'LGS kuralı')}
        ${kural(4, '4 yanlış 1 doğruyu götürür', 'YKS kuralı')}
        ${kural(0, 'Etkisiz', 'Yanlışlar neti düşürmez')}
      </div>
    </div>
    <div class="card"><h2>Oturumlar ve dersler</h2>
      <div class="kitapcik-satir"><span>Şık sayısı:</span>
        <div class="bolumlu" id="sik">${[4, 5].map((n) => `<button type="button" data-n="${n}" ${kapa} class="${t.sikSayisi === n ? 'secili' : ''}">${n} (A-${'ABCDE'[n - 1]})</button>`).join('')}</div>
      </div>
      <div id="oturumlar"></div>
    </div>
    <p id="hata" class="hata-yazi" role="alert"></p>
    <button class="btn" id="kaydet">${kayitli ? 'Kaydet' : 'Denemeyi oluştur'}</button>`;

  const $ = (s) => icerik.querySelector(s);
  const kap = $('#oturumlar');

  const gecerliSoru = (n) => Number.isInteger(n) && n >= 1 && n <= EN_COK_SORU;
  const ozet = (o) => `${o.dersler.reduce((s, d) => s + (d.soru || 0), 0)} soru${o.sure ? ` · ${o.sure} dk` : ''} · ${o.dersler.map((d) => `${kacis(d.kisa || d.ad)} ${d.soru || '?'}`).join(', ')}`;
  const sorunYaz = (o) => (o.dersler.every((d) => gecerliSoru(d.soru)) ? sigmaSorunu(o) ?? '' : `Soru sayıları 1 ile ${EN_COK_SORU} arasında olmalı.`);

  const oturumlariCiz = () => {
    kap.innerHTML = t.oturumlar.map((o, i) => `
      <details class="dns-duzen" data-o="${i}" ${acik.has(o) ? 'open' : ''}>
        <summary><b>${o.no}. oturum: <span class="oturum-ad">${kacis(o.ad)}</span></b><small class="muted ozet">${ozet(o)}</small></summary>
        <div class="row">
          <div class="field"><label>Oturum adı<input data-alan="ad" maxlength="40" value="${kacis(o.ad)}"></label></div>
          <div class="field"><label>Süre (dakika)<input data-alan="sure" type="number" inputmode="numeric" min="1" max="600" value="${o.sure ?? ''}"></label></div>
        </div>
        ${o.dersler.map((d, j) => `
          <div class="dns-ders" data-d="${j}">
            <div class="field"><label>${j + 1}. ders<input data-alan="ad" maxlength="50" value="${kacis(d.ad)}"></label></div>
            <div class="dns-ders-sayilar">
              <label>Kısa ad<input data-alan="kisa" maxlength="5" value="${kacis(d.kisa)}"></label>
              <label>Soru<input data-alan="soru" type="number" inputmode="numeric" min="1" max="${EN_COK_SORU}" value="${d.soru ?? ''}" ${kapa}></label>
              <label>Katsayı<input data-alan="katsayi" type="number" inputmode="decimal" min="0.1" step="any" value="${d.katsayi ?? ''}"></label>
            </div>
            ${kilitli ? '' : `<div class="ikon-dugmeler">
              <button type="button" class="ikon-btn" data-is="yukari" aria-label="${kacis(d.ad)} dersini yukarı taşı" ${j ? '' : 'disabled'}>▲</button>
              <button type="button" class="ikon-btn" data-is="asagi" aria-label="${kacis(d.ad)} dersini aşağı taşı" ${j < o.dersler.length - 1 ? '' : 'disabled'}>▼</button>
              <button type="button" class="ikon-btn" data-is="dersSil" aria-label="${kacis(d.ad)} dersini sil" ${o.dersler.length > 1 ? '' : 'disabled'}>🗑️</button>
            </div>`}
          </div>`).join('')}
        ${kilitli ? '' : `<div class="iki-dugme">
          <button type="button" class="btn btn-secondary" data-is="dersEkle">➕ Ders ekle</button>
          ${t.oturumlar.length > 1 ? '<button type="button" class="btn btn-secondary" data-is="oturumSil">🗑️ Oturumu sil</button>' : ''}
        </div>`}
        <p class="hata-yazi sigma"></p>
      </details>`).join('') + (kilitli || t.oturumlar.length >= EN_COK_OTURUM ? '' : '<button type="button" class="btn btn-secondary" data-is="oturumEkle">➕ Oturum ekle</button>');
    kap.querySelectorAll('.dns-duzen').forEach((el) => {
      const o = t.oturumlar[el.dataset.o];
      el.querySelector('.sigma').textContent = sorunYaz(o);
      el.addEventListener('toggle', () => (el.open ? acik.add(o) : acik.delete(o)));
    });
  };
  oturumlariCiz();

  kap.addEventListener('input', (e) => {
    const alan = e.target.dataset.alan;
    if (!alan) return;
    const el = e.target.closest('.dns-duzen');
    const o = t.oturumlar[el.dataset.o];
    const dersEl = e.target.closest('.dns-ders');
    const hedef = dersEl ? o.dersler[dersEl.dataset.d] : o;
    hedef[alan] = ['soru', 'katsayi', 'sure'].includes(alan) ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value;
    el.querySelector('.ozet').innerHTML = ozet(o);
    el.querySelector('.oturum-ad').textContent = o.ad;
    el.querySelector('.sigma').textContent = sorunYaz(o);
  });

  kap.addEventListener('click', (e) => {
    const b = e.target.closest('[data-is]');
    if (!b) return;
    const is = b.dataset.is;
    const o = t.oturumlar[b.closest('.dns-duzen')?.dataset.o];
    const j = Number(b.closest('.dns-ders')?.dataset.d);
    if (is === 'yukari' || is === 'asagi') {
      const [d] = o.dersler.splice(j, 1);
      o.dersler.splice(j + (is === 'yukari' ? -1 : 1), 0, d);
    } else if (is === 'dersSil') {
      if (!confirm(`${o.dersler[j].ad || 'Bu ders'} silinsin mi?`)) return;
      o.dersler.splice(j, 1);
    } else if (is === 'dersEkle') {
      o.dersler.push({ ad: '', kisa: '', soru: 10, katsayi: 1, anahtar: [] });
    } else if (is === 'oturumSil') {
      if (!confirm(`${o.no}. oturum (${o.ad}) dersleriyle birlikte silinsin mi?`)) return;
      t.oturumlar.splice(t.oturumlar.indexOf(o), 1);
      t.oturumlar.forEach((x, i) => { x.no = i + 1; });
    } else if (is === 'oturumEkle') {
      const yeni = { no: t.oturumlar.length + 1, ad: `${t.oturumlar.length + 1}. Bölüm`, sure: 60, dersler: [{ ad: '', kisa: '', soru: 20, katsayi: 1, anahtar: [] }] };
      t.oturumlar.push(yeni);
      acik.add(yeni);
    }
    kimlikle(t);
    oturumlariCiz();
  });

  const sikGoster = () => $('#sik').querySelectorAll('button').forEach((x) => x.classList.toggle('secili', Number(x.dataset.n) === t.sikSayisi));
  $('#sik').addEventListener('click', (e) => {
    if (!e.target.dataset.n) return;
    t.sikSayisi = Number(e.target.dataset.n);
    sikGoster();
  });
  icerik.querySelectorAll('[name="kural"]').forEach((r) => r.addEventListener('change', () => { t.yanlisGoturur = Number(r.value); }));
  icerik.querySelectorAll('[name="sablon"]').forEach((r) => r.addEventListener('change', () => {
    if (yapi() !== ilkYapi && !confirm('Tür değişince oturum ve derslerde yaptığınız değişiklikler silinir. Devam edilsin mi?')) {
      icerik.querySelector(`[name="sablon"][value="${sablonId}"]`).checked = true;
      return;
    }
    sablonId = r.value;
    Object.assign(t, SABLONLAR.find((s) => s.id === sablonId).uret());
    kimlikle(t);
    ilkYapi = yapi();
    acik.clear();
    sikGoster();
    icerik.querySelector(`[name="kural"][value="${t.yanlisGoturur}"]`).checked = true;
    oturumlariCiz();
  }));

  /** İlk sorunu bulur: { mesaj, oturum? } */
  const denetle = () => {
    if (!t.ad) return { mesaj: 'Denemeye bir ad verin.' };
    for (const o of t.oturumlar) {
      const hata = (mesaj) => ({ mesaj: `${o.no}. oturum: ${mesaj}`, oturum: o });
      if (o.sure != null && !(o.sure > 0)) return hata('süre geçersiz.');
      for (const [j, d] of o.dersler.entries()) {
        if (!d.ad.trim()) return hata(`${j + 1}. dersin adını yazın.`);
        if (!gecerliSoru(d.soru)) return hata(`${d.ad} için soru sayısı 1 ile ${EN_COK_SORU} arasında olmalı.`);
        if (!(d.katsayi > 0)) return hata(`${d.ad} için katsayı 0'dan büyük olmalı.`);
      }
      const sorun = sigmaSorunu(o);
      if (sorun) return { mesaj: sorun, oturum: o };
    }
    return null;
  };

  $('#kaydet').addEventListener('click', async () => {
    t.ad = $('#dAd').value.trim();
    t.okul = $('#dOkul').value.trim();
    t.tarih = $('#dTarih').value;
    t.sinifIds = [...icerik.querySelectorAll('[name="sinif"]:checked')].map((x) => Number(x.value));
    const sorun = denetle();
    $('#hata').textContent = sorun?.mesaj ?? '';
    if (sorun) {
      if (sorun.oturum) { acik.add(sorun.oturum); oturumlariCiz(); } else $('#dAd').focus();
      return;
    }
    if (kayitli && !kilitli && yapi() !== ilkYapi
      && !confirm('Oturum, ders, soru ya da şık sayısı değişti. Daha önce bastığınız formlar artık OKUNMAZ; formları yeniden basmanız gerekir. Kaydedilsin mi?')) return;
    if (kilitli) {
      const kalan = new Set((await denemeOgrencileri(t)).map((o) => o.id));
      const once = new Set((await denemeOgrencileri(kayitli)).map((o) => o.id));
      const kopan = sonuclar.filter((s) => once.has(s.ogrenciId) && !kalan.has(s.ogrenciId)).length;
      if (kopan && !confirm(`Çıkardığınız sınıfın okutulmuş ${kopan} kâğıdı var; bunlar "öğrencisi listede yok" diye görünecek. Devam edilsin mi?`)) return;
    }
    const kayit = kopya(t);
    for (const o of kayit.oturumlar) {
      o.ad = o.ad.trim() || `${o.no}. Bölüm`;
      for (const d of o.dersler) {
        delete d.kimlik;
        d.ad = d.ad.trim();
        d.kisa = d.kisa.trim() || d.ad.slice(0, 3).toLocaleUpperCase('tr');
      }
    }
    anahtarlariUydur(kayit);
    $('#kaydet').disabled = true; // çift dokunma iki deneme oluşturmasın
    const id = await denemeKaydet(kayit);
    yaz('denemeOkul', kayit.okul);
    bildirim(kayitli ? 'Değişiklikler kaydedildi.' : 'Deneme oluşturuldu. Şimdi formları basabilirsiniz.');
    location.hash = `#/deneme/${id}`;
  });
}

// ==================== Cevap anahtarı ====================

/** ["C","","A"] → "1C 3A" */
const anahtarYazisi = (d) => d.anahtar.map((h, i) => (h ? `${i + 1}${h}` : '')).filter(Boolean).join(' ');

function anahtarGirisi(icerik, deneme) {
  anahtarlariUydur(deneme);
  const siklar = harfler(deneme);
  const dersler = deneme.oturumlar.flatMap((o) => o.dersler.map((d) => ({ o, d, hatalar: [] })));
  document.getElementById('baslik').textContent = 'Cevap Anahtarı';

  icerik.innerHTML = `
    <a class="geri" href="#/deneme/${deneme.id}">‹ ${kacis(deneme.ad)}</a>
    <p class="muted small">Her dersin anahtarını kutuya yazın ya da yapıştırın: <b>CABB…</b>, <b>1C 2A 3B…</b> ya da alt alta <b>1. C</b>.
      Tek tek girmek veya düzeltmek için alttaki sorulara dokunun. Yazdıklarınız hemen kaydedilir. İptal edilen soruya <b>-</b> yazın ya da numarasını atlayın.</p>
    ${deneme.oturumlar.map((o) => `
      ${oturumSeridi(o)}
      ${o.dersler.map((d) => {
        const n = dersler.findIndex((x) => x.d === d);
        return `
        <div class="card dns-anahtar" data-n="${n}">
          <div class="baslik-satir"><h2>${kacis(d.ad)}</h2><span class="durum small"></span></div>
          <div class="field"><textarea rows="2" spellcheck="false" autocomplete="off" autocapitalize="characters" aria-label="${kacis(d.ad)} cevap anahtarı" placeholder="${siklar.join('')}… ya da 1A 2B…">${kacis(anahtarYazisi(d))}</textarea></div>
          <ul class="hata-liste" role="alert"></ul>
          <div class="cevap-izgara"></div>
        </div>`;
      }).join('')}`).join('')}
    <div id="genelDurum"></div>
    <button class="btn" id="bitti">Kaydet ve dön</button>`;

  const kart = (n) => icerik.querySelector(`.dns-anahtar[data-n="${n}"]`);
  const eksikSay = (d) => d.anahtar.filter((h) => !h).length;

  const goster = (n) => {
    const { d, hatalar } = dersler[n];
    const el = kart(n);
    const eksik = eksikSay(d);
    const durum = el.querySelector('.durum');
    durum.className = `durum small ${eksik ? 'uyari-yazi' : 'iyi-yazi'}`;
    durum.textContent = eksik === d.soru ? `${d.soru} soru, girilmedi` : eksik ? `⚠️ ${eksik} soru eksik` : `✓ ${d.soru} soru tamam`;
    el.querySelector('.hata-liste').innerHTML = hatalar.map((h) => `<li>${kacis(h)}</li>`).join('')
      + (hatalar.length ? '<li>Bu yazı kaydedilmedi; aşağıdaki sorular önceki hâliyle duruyor.</li>' : '');
    el.querySelector('.cevap-izgara').innerHTML = d.anahtar.map((h, i) => `
      <button type="button" class="cevap ${h ? 'tamam' : 'bos'}" data-i="${i}" aria-label="${i + 1}. soru: ${h || 'boş'}">
        <span class="cevap-no">${i + 1}</span><span class="cevap-harf">${h || '–'}</span></button>`).join('');
    const eksikler = eksikAnahtarlar(deneme);
    const toplam = eksikler.reduce((s, x) => s + x.eksik.length, 0);
    icerik.querySelector('#genelDurum').innerHTML = toplam ? `
      <div class="uyari-kutu">⚠️ <b>${toplam} sorunun cevabı girilmedi:</b> ${eksikler.map((x) => `${kacis(x.ders.ad)} (${x.eksik.length === x.ders.soru ? 'tamamı' : x.eksik.join(', ')})`).join('; ')}.
        Boş sorular değerlendirme dışı kalır. Sonradan tamamlayabilirsiniz; sonuçlar kendiliğinden güncellenir.</div>` : '<p class="iyi-yazi">✓ Bütün cevap anahtarı tamam.</p>';
  };

  const kaydet = async () => {
    try {
      await denemeKaydet(deneme);
    } catch (e) {
      console.error(e);
      bildirim(`Cevap anahtarı kaydedilemedi: ${e.message}`, 'hata');
    }
  };

  /** Kutudaki yazıyı işler. Eksik soru serbesttir; anlaşılamayan yazı anahtarı bozmaz. */
  const yaziIsle = async (n) => {
    const x = dersler[n];
    const metin = kart(n)?.querySelector('textarea').value;
    if (metin == null) return;
    const s = metin.trim() ? anahtarCoz(metin, { enFazla: x.d.soru, harfler: siklar, bosIsaretli: true }) : { cevaplar: [], hatalar: [] };
    x.hatalar = s.hatalar.filter((h) => !h.startsWith('Eksik soru'));
    if (!x.hatalar.length) {
      const yeni = Array.from({ length: x.d.soru }, (_, i) => s.cevaplar[i] || '');
      if (yeni.join() !== x.d.anahtar.join()) {
        x.d.anahtar = yeni;
        await kaydet();
      }
    }
    if (kart(n)) goster(n);
  };

  const bekleyen = new Set();
  bekleyenleriKaydet = () => { for (const n of bekleyen) yaziIsle(n); };

  dersler.forEach((x, n) => {
    goster(n);
    const el = kart(n);
    const alan = el.querySelector('textarea');
    let zaman;
    alan.addEventListener('input', () => { clearTimeout(zaman); bekleyen.add(n); zaman = setTimeout(() => { bekleyen.delete(n); yaziIsle(n); }, 500); });
    alan.addEventListener('change', () => { clearTimeout(zaman); bekleyen.delete(n); yaziIsle(n); });
    el.querySelector('.cevap-izgara').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      if (bekleyen.delete(n)) { clearTimeout(zaman); await yaziIsle(n); }
      let i = Number(b.dataset.i);
      // Boş soruya cevap verildikçe sıradaki boş soru sorulur; dolu soru düzeltilince pencere kapanır
      while (i >= 0) {
        const bostu = !x.d.anahtar[i];
        const secim = await sikSec({ baslik: `${x.d.ad} · ${i + 1}. soru`, aciklama: 'Doğru cevap hangisi?', siklar, mevcut: x.d.anahtar[i] });
        if (secim == null) break;
        x.d.anahtar[i] = secim;
        x.hatalar = [];
        alan.value = anahtarYazisi(x.d);
        await kaydet();
        if (!kart(n)) return;
        goster(n);
        if (!bostu || !secim) break;
        const onceki = i;
        i = x.d.anahtar.findIndex((h, j) => j > onceki && !h);
      }
    });
  });

  icerik.querySelector('#bitti').addEventListener('click', async () => {
    for (let n = 0; n < dersler.length; n++) await yaziIsle(n);
    const hatali = dersler.findIndex((x) => x.hatalar.length);
    if (hatali >= 0) {
      kart(hatali).scrollIntoView({ block: 'start' });
      bildirim(`${dersler[hatali].d.ad} anahtarında anlaşılamayan yazı var.`, 'hata');
      return;
    }
    const eksik = dersler.reduce((s, x) => s + eksikSay(x.d), 0);
    if (eksik && !confirm(`${eksik} sorunun cevabı girilmedi. Bu sorular değerlendirme dışı kalır; sonradan tamamlayabilirsiniz. Yine de çıkılsın mı?`)) return;
    bildirim('Cevap anahtarı kaydedildi.');
    location.hash = `#/deneme/${deneme.id}`;
  });
}
