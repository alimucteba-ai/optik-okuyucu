// Sınıf listesi okuma testi: gerçek örnek fotoğraflar + yapay el yazısı/basılı listeler.
import { listeFotoOku, TESHIS } from '../js/liste-oku.js';

const p = new URLSearchParams(location.search);
const durum = document.getElementById('durum');
const sonucEl = document.getElementById('sonuc');
const ozetEl = document.getElementById('ozet');
window.TESHIS = TESHIS;

function rastgele(tohum) {
  let s = tohum >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const kucuk = (s) => (s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();

function benzerlik(a, b) {
  a = kucuk(a); b = kucuk(b);
  if (!a && !b) return 1;
  const d = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[a.length][b.length] / Math.max(a.length, b.length);
}

// ---------- Yapay liste üretimi ----------

const AD_HAVUZU = ['Ahmet Can', 'Selin', 'Burak', 'Merve Nur', 'Emir', 'İrem', 'Mehmet Ali', 'Yusuf', 'Ömer Faruk',
  'Kerem', 'Ecrin', 'Göktuğ', 'Şeyma', 'İbrahim', 'Çağla', 'Ufuk', 'Melisa', 'Arda', 'Rümeysa', 'Talha', 'Defne', 'Berat',
  'Gülizar', 'Nehir', 'Tuana', 'Kuzey', 'Aras', 'Öykü', 'Sıla', 'Doruk', 'Ece Naz', 'Emine', 'Büşra', 'Hilal Su',
  'Kübra', 'Esma', 'Sena', 'Eylül'];
const SOYAD_HAVUZU = ['Kaya', 'Çetin', 'Kara', 'Ekinci', 'Aksoy', 'Turan', 'Yavuz', 'Kaplan', 'Duman', 'Korkmaz', 'Ünal',
  'Öztürk', 'Şahin', 'Güneş', 'Kılıç', 'Aydın', 'Çelik', 'Arslan', 'Doğan', 'Koç', 'Kurt', 'Özdemir', 'Yıldız',
  'Erdoğan', 'Karaca', 'Polat', 'Ateş', 'Bozkurt', 'Gündüz', 'Sarıkaya', 'Yalçın', 'Bulut'];

const YAZI_TIPLERI = {
  el: ['Ink Free', 'Segoe Print', 'Segoe Script', 'Comic Sans MS'],
  basili: ['Arial', 'Times New Roman', 'Calibri'],
};

/** Liste kâğıdı çizer (yüksek çözünürlük), beklenen öğrencileri döndürür. */
function kagitCiz(o) {
  const rnd = rastgele(o.tohum);
  const W = 1000, H = 1500;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = o.kagit || '#f7f7f2';
  x.fillRect(0, 0, W, H);
  const satirH = o.satirH || 52;
  const ustY = 230;
  const sol = 40, noSag = 170, adSag = 760, sag = 960;
  x.strokeStyle = '#555'; x.lineWidth = 2.5;
  if (o.cizgi !== 'yok') {
    x.strokeRect(sol, 60, sag - sol, H - 100);
    x.beginPath();
    x.moveTo(sol, ustY); x.lineTo(sag, ustY);
    x.moveTo(sol, 120); x.lineTo(sag, 120);
    for (const xx of [noSag, adSag, adSag + 70, adSag + 140]) { x.moveTo(xx, 120); x.lineTo(xx, H - 40); }
    x.stroke();
    x.fillStyle = '#555';
    x.font = '30px Arial';
    x.fillText('ÖĞRENCİNİN', 260, 105);
    x.fillText('ADI ve SOYADI', 340, 190);
    x.save(); x.translate(115, 200); x.rotate(-Math.PI / 2); x.fillText('NO', 0, 0); x.restore();
  }
  const n = o.adet;
  const ogrenciler = [];
  let no = 5 + Math.floor(rnd() * 10);
  for (let i = 0; i < n; i++) {
    no += 1 + Math.floor(rnd() * 6);
    const ad = AD_HAVUZU[Math.floor(rnd() * AD_HAVUZU.length)];
    const soyad = SOYAD_HAVUZU[Math.floor(rnd() * SOYAD_HAVUZU.length)];
    ogrenciler.push({ no: String(no), ad, soyad });
  }
  // Satır çizgileri
  const toplamSatir = Math.floor((H - 60 - ustY) / satirH);
  for (let i = 1; i <= toplamSatir; i++) {
    const y = ustY + i * satirH;
    if (o.cizgi === 'noktali') {
      x.fillStyle = '#666';
      for (let xx = sol; xx < sag; xx += 7) x.fillRect(xx, y - 1, 2.5, 2.5);
    } else if (o.cizgi === 'duz') {
      x.strokeStyle = '#777'; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(sol, y); x.lineTo(sag, y); x.stroke();
    }
  }
  // Yazı
  const tipler = YAZI_TIPLERI[o.tur];
  ogrenciler.forEach((og, i) => {
    const tabanY = ustY + (i + 1) * satirH - satirH * 0.22;
    const tip = tipler[(o.tohum + i) % tipler.length];
    const boy = satirH * (o.tur === 'el' ? 0.62 + rnd() * 0.15 : 0.5);
    x.fillStyle = o.murekkep || '#2347b8';
    const yaz = (metin, bx) => {
      if (o.tur === 'basili') { x.font = `${boy}px "${tip}"`; x.fillText(metin, bx, tabanY); return; }
      // El yazısı: harf harf, küçük kayma ve dönme
      let cx = bx;
      for (const ch of metin) {
        x.save();
        x.font = `${boy * (0.92 + rnd() * 0.16)}px "${tip}"`;
        x.translate(cx, tabanY + (rnd() - 0.5) * boy * 0.12);
        x.rotate((rnd() - 0.5) * 0.12);
        x.fillText(ch, 0, 0);
        const gen = x.measureText(ch).width;
        x.restore();
        cx += gen * (0.98 + rnd() * 0.1);
      }
    };
    if (o.cizgi === 'yok') {
      yaz(`${og.no}  ${og.ad} ${og.soyad}`, 70);
    } else {
      yaz(og.no, 70 + rnd() * 20);
      yaz(`${og.ad} ${og.soyad}`, 190 + rnd() * 30);
      x.fillStyle = o.murekkep || '#2347b8';
      x.font = `${boy}px "${tipler[0]}"`;
      x.fillText('+', adSag + 25, tabanY); x.fillText('+', adSag + 95, tabanY);
    }
  });
  return { kagit: c, ogrenciler };
}

/** Kâğıdı "telefon fotoğrafına" çevirir: eğiklik, ışık farkı, gölge, bulanıklık, küçültme. */
function fotograf(kagit, o) {
  const rnd = rastgele(o.tohum * 7 + 1);
  const W = Math.round(kagit.width * (o.olcek || 0.9) + 120), H = Math.round(kagit.height * (o.olcek || 0.9) + 120);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#6b5a48';
  x.fillRect(0, 0, W, H);
  x.save();
  x.translate(W / 2, H / 2);
  x.rotate(((o.aci || 0) * Math.PI) / 180);
  const k = o.olcek || 0.9;
  if (o.bulanik) x.filter = `blur(${o.bulanik}px)`;
  x.drawImage(kagit, (-kagit.width * k) / 2, (-kagit.height * k) / 2, kagit.width * k, kagit.height * k);
  x.restore();
  // Işık: bir köşeden diğerine parlaklık farkı + yumuşak gölge
  if (o.isik) {
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, `rgba(255,240,200,${0.0})`);
    g.addColorStop(1, `rgba(40,30,10,${o.isik})`);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  if (o.golge) {
    const g = x.createRadialGradient(W * 0.8, H * 0.3, 10, W * 0.8, H * 0.3, W * 0.7);
    g.addColorStop(0, `rgba(0,0,0,${o.golge})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  // Gürültü
  const v = x.getImageData(0, 0, W, H);
  for (let i = 0; i < v.data.length; i += 4) {
    const n = (rnd() - 0.5) * (o.gurultu || 12);
    v.data[i] += n; v.data[i + 1] += n; v.data[i + 2] += n;
  }
  x.putImageData(v, 0, 0);
  return c;
}

// ---------- Karşılaştırma ----------

function karsilastir(beklenen, okunan) {
  // Numaraya göre eşleştir; numara yanlışsa sıraya göre
  let noDogru = 0, tamDogru = 0, benz = 0;
  const satirlar = beklenen.map((b, i) => {
    const o = okunan.find((x) => x.no === b.no) ?? okunan[i];
    if (!o) return { b, o: null };
    const noOk = o.no === b.no;
    const isimOk = kucuk(`${o.ad} ${o.soyad}`) === kucuk(`${b.ad} ${b.soyad}`);
    if (noOk) noDogru++;
    if (noOk && isimOk) tamDogru++;
    const bz = benzerlik(`${o.ad} ${o.soyad}`, `${b.ad} ${b.soyad}`);
    benz += bz;
    return { b, o, noOk, isimOk, bz };
  });
  return { satirlar, noDogru, tamDogru, benzerlik: benz / Math.max(1, beklenen.length) };
}

function rapor(baslik, beklenen, sonuc, gorsel, sure) {
  const k = karsilastir(beklenen, sonuc.ogrenciler);
  const satirSayisiOk = sonuc.ogrenciler.length === beklenen.length;
  const el = document.createElement('section');
  el.innerHTML = `<h3>${baslik} — <span class="${satirSayisiOk ? 'ok' : 'hata'}">${sonuc.ogrenciler.length}/${beklenen.length} satır</span>,
    numara ${k.noDogru}/${beklenen.length}, tam isim ${k.tamDogru}/${beklenen.length}, benzerlik %${Math.round(k.benzerlik * 100)} (${(sure / 1000).toFixed(1)} sn)</h3>
    <table><tr><th>Satır görüntüsü</th><th>Beklenen</th><th>Okunan</th><th>Güven</th></tr>
    ${k.satirlar.map(({ b, o, noOk, isimOk }) => `<tr><td>${o ? `<img src="${o.gorsel}">` : ''}</td>
      <td>${b.no} ${b.ad} ${b.soyad}</td>
      <td>${o ? `<span class="${noOk ? 'ok' : 'hata'}">${o.no || '∅'}</span> <span class="${isimOk ? 'ok' : 'hata'}">${o.ad} ${o.soyad}</span>` : '<span class="hata">YOK</span>'}</td>
      <td>${o?.guven ?? ''}</td></tr>`).join('')}
    ${sonuc.ogrenciler.filter((o) => !k.satirlar.some((s) => s.o === o)).map((o) => `<tr><td><img src="${o.gorsel}"></td><td class="hata">FAZLA</td><td>${o.no} ${o.ad} ${o.soyad}</td><td>${o.guven}</td></tr>`).join('')}
    </table>`;
  if (gorsel) { gorsel.className = 'kucuk'; el.prepend(gorsel); }
  sonucEl.appendChild(el);
  return { baslik, satir: sonuc.ogrenciler.length, beklenen: beklenen.length, no: k.noDogru, tam: k.tamDogru, benzerlik: k.benzerlik };
}

async function gorselYukle(url) {
  const r = await fetch(url);
  if (!r.ok) return null;
  return r.blob();
}

async function csvYukle(url) {
  const r = await fetch(url);
  if (!r.ok) return null;
  const satirlar = (await r.text()).trim().split(/\r?\n/).slice(1);
  return satirlar.map((s) => { const [no, ad, soyad] = s.split(';'); return { no, ad, soyad }; });
}

const ozet = [];
window.OZET = ozet;

async function calistir() {
  if (p.get('gercek') !== '0') {
    for (const ad of (p.get('dosyalar') || 'el-yazisi-1').split(',')) {
      const blob = await gorselYukle(`test-veri/${ad}.jpg`);
      const beklenen = await csvYukle(`test-veri/${ad}.csv`);
      if (!blob || !beklenen) continue;
      durum.textContent = `${ad} okunuyor…`;
      const t0 = performance.now();
      const s = await listeFotoOku(blob, (o, m) => { durum.textContent = `${ad}: ${m}`; });
      ozet.push(rapor(`Gerçek: ${ad}`, beklenen, s, null, performance.now() - t0));
    }
  }
  if (p.get('yapay') !== '0') {
    const senaryolar = [
      { ad: 'el-noktali', tur: 'el', cizgi: 'noktali', adet: 12 },
      { ad: 'el-noktali-golge-aci', tur: 'el', cizgi: 'noktali', adet: 14, aci: 2.5, golge: 0.45, isik: 0.35 },
      { ad: 'el-duz-siyah', tur: 'el', cizgi: 'duz', adet: 16, murekkep: '#222', aci: -1.5 },
      { ad: 'el-cizgisiz', tur: 'el', cizgi: 'yok', adet: 10, aci: 1 },
      { ad: 'el-karanlik-bulanik', tur: 'el', cizgi: 'noktali', adet: 12, isik: 0.55, bulanik: 1.2, gurultu: 25 },
      { ad: 'basili-duz', tur: 'basili', cizgi: 'duz', adet: 18, murekkep: '#111' },
      { ad: 'basili-golge-aci', tur: 'basili', cizgi: 'duz', adet: 15, murekkep: '#111', aci: -3, golge: 0.5 },
      { ad: 'basili-cizgisiz', tur: 'basili', cizgi: 'yok', adet: 12, murekkep: '#111' },
      { ad: 'el-kucuk-uzak', tur: 'el', cizgi: 'noktali', adet: 12, olcek: 0.55 },
    ];
    const sadece = p.get('senaryo');
    for (const [i, s] of senaryolar.entries()) {
      if (sadece && !sadece.split(',').includes(s.ad)) continue;
      const o = { tohum: 100 + i * 17 + Number(p.get('kaydir') || 0), ...s };
      const { kagit, ogrenciler } = kagitCiz(o);
      const foto = fotograf(kagit, o);
      durum.textContent = `${s.ad} okunuyor…`;
      const t0 = performance.now();
      const sonuc = await listeFotoOku(foto, (x, m) => { durum.textContent = `${s.ad}: ${m}`; });
      const kopya = document.createElement('canvas');
      kopya.width = foto.width; kopya.height = foto.height;
      kopya.getContext('2d').drawImage(foto, 0, 0);
      ozet.push(rapor(`Yapay: ${s.ad}`, ogrenciler, sonuc, kopya, performance.now() - t0));
    }
  }
  ozetEl.innerHTML = `<table><tr><th>Test</th><th>Satır</th><th>Numara</th><th>Tam isim</th><th>Benzerlik</th></tr>
    ${ozet.map((z) => `<tr><td>${z.baslik}</td><td class="${z.satir === z.beklenen ? 'ok' : 'hata'}">${z.satir}/${z.beklenen}</td>
      <td>${z.no}/${z.beklenen}</td><td>${z.tam}/${z.beklenen}</td><td>%${Math.round(z.benzerlik * 100)}</td></tr>`).join('')}</table>`;
  durum.textContent = 'Bitti';
  window.BITTI = true;
}

calistir().catch((e) => { console.error(e); durum.textContent = `HATA: ${e.message}`; window.BITTI = 'hata'; });
