// Okuyucu için otomatik test: yapay "telefon fotoğrafları" üretir ve okutur.
import { sayfaSvg } from '../js/form-sheet.js';
import { formDuzeni, FORM, KAGIT as TEKLI_KAGIT } from '../js/layout.js';
import { kagitOku, opencvYukle, dosyadanTuval, ESIKLER } from '../js/okuyucu.js';

// Adres çubuğundan ölçüm yöntemi denenebilir: ?olcum=normal|uyarlamali|karma&c=20
{
  const p = new URLSearchParams(location.search);
  if (p.get('olcum')) ESIKLER.olcum = p.get('olcum');
  if (p.get('c')) ESIKLER.uyarlamaliC = Number(p.get('c'));
  if (p.get('hizala')) ESIKLER.hizala = p.get('hizala') !== '0';
}
window.ESIKLER = ESIKLER;

const TEKLI = formDuzeni();
const durumEl = document.getElementById('durum');

// Tekrarlanabilir rastgele sayı üreteci
function rastgeleUretici(tohum) {
  let s = tohum >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

async function svgTuval(svg, w, h) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const img = new Image();
  img.src = url;
  await img.decode();
  URL.revokeObjectURL(url);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return c;
}

/** Kurşun kalemle doldurulmuş baloncuk taklidi. */
function kalemle(ctx, x, y, r, rnd, koyuluk, kapsama = 0.95) {
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * r * 0.35;
    ctx.fillStyle = `rgba(35,35,42,${koyuluk * (0.35 + rnd() * 0.3)})`;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, r * kapsama * (0.7 + rnd() * 0.3), r * kapsama * (0.7 + rnd() * 0.3), rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Yapay fotoğraf üretir.
 * @param {object} o seçenekler
 */
async function yapayFoto(cv, o) {
  // o.kagit: başka bir kâğıt türü (deneme): { svg, duzen, boyut: {w,h} }; yoksa küçük cevap kâğıdı
  const DUZEN = o.kagit?.duzen ?? TEKLI, KAGIT = o.kagit?.boyut ?? TEKLI_KAGIT, HARFLER = DUZEN.harfler ?? FORM.harfler;
  const rnd = rastgeleUretici(o.tohum);
  const KW = 1240, KH = 1754, mm = KW / KAGIT.w;
  const kagit = await svgTuval(o.kagit?.svg ?? sayfaSvg('tekli', '', { genislik: String(KW), yukseklik: String(KH) }), KW, KH);
  const ctx = kagit.getContext('2d');

  // Öğrenci numarası
  o.no.split('').forEach((d, i) => {
    if (d === '_') return;
    const b = DUZEN.ogrenciNo[i][Number(d)];
    kalemle(ctx, b.x * mm, b.y * mm, b.r * mm, rnd, o.kalem);
  });
  // Kitapçık
  if (o.kitapcik) {
    const b = DUZEN.kitapcik.baloncuklar.find((x) => x.harf === o.kitapcik);
    kalemle(ctx, b.x * mm, b.y * mm, b.r * mm, rnd, o.kalem);
  }
  if (o.sube) {
    const b = DUZEN.sube.find((x) => x.harf === o.sube);
    kalemle(ctx, b.x * mm, b.y * mm, b.r * mm, rnd, o.kalem);
  }
  // Cevaplar
  o.cevaplar.forEach((harfler, i) => {
    for (const h of harfler) {
      const b = DUZEN.sorular[i].baloncuklar[HARFLER.indexOf(h)];
      kalemle(ctx, b.x * mm, b.y * mm, b.r * mm, rnd, o.kalem, o.kapsama ?? 0.95);
    }
  });
  // Silinmiş izler: silgiden sonra kalan hafif gri leke (toplam koyuluk ≈ %20-25)
  for (const [i, h] of o.silinmis || []) {
    const b = DUZEN.sorular[i].baloncuklar[HARFLER.indexOf(h)];
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = `rgba(35,35,42,${o.silgiKoyuluk ?? 0.06})`;
      ctx.beginPath();
      ctx.ellipse(b.x * mm + (rnd() - 0.5) * 4, b.y * mm + (rnd() - 0.5) * 4, b.r * mm * 0.9, b.r * mm * 0.8, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Perspektifle "masaya" yerleştir
  const FW = o.genislik ?? 1500, FH = o.yukseklik ?? 2000;
  const doluluk = o.doluluk ?? 0.8; // kâğıdın kare içinde kapladığı oran
  const kh = FH * doluluk, kw = kh * KAGIT.w / KAGIT.h;
  const ox = (FW - kw) / 2, oy = (FH - kh) / 2;
  const j = () => (rnd() * 2 - 1) * (o.egiklik ?? 0) * kw;
  let hedef = [[ox + j(), oy + j()], [ox + kw + j(), oy + j()], [ox + kw + j(), oy + kh + j()], [ox + j(), oy + kh + j()]];
  if (o.ters) hedef = [hedef[2], hedef[3], hedef[0], hedef[1]];
  if (o.yan) hedef = [hedef[1], hedef[2], hedef[3], hedef[0]];
  const kaynakM = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, KW, 0, KW, KH, 0, KH]);
  const hedefM = cv.matFromArray(4, 1, cv.CV_32FC2, hedef.flat());
  const M = cv.getPerspectiveTransform(kaynakM, hedefM);
  const src = cv.imread(kagit);
  const dst = new cv.Mat();
  cv.warpPerspective(src, dst, M, new cv.Size(FW, FH), cv.INTER_AREA, cv.BORDER_CONSTANT, new cv.Scalar(96, 78, 60, 255));
  // Gerçek telefon fotoğrafında köşelerden hesaplanan perspektif tam oturmaz:
  //  mercek : objektifin fıçı bozulması (kenarların ortası dışarı şişer)
  //  kivrim : kâğıt masada düz durmaz; sağ kenarın ortası kalkık/kıvrık (köşeler düz)
  if (o.mercek || o.kivrim) {
    const mx = new cv.Mat(FH, FW, cv.CV_32FC1), my = new cv.Mat(FH, FW, cv.CV_32FC1);
    const ax = mx.data32F, ay = my.data32F;
    const cx = FW / 2, cy = FH / 2, R = Math.max(FW, FH) / 2;
    for (let y = 0; y < FH; y++) {
      for (let x = 0; x < FW; x++) {
        let sx = x, sy = y;
        if (o.mercek) {
          const nx = (x - cx) / R, ny = (y - cy) / R, f = 1 + o.mercek * (nx * nx + ny * ny);
          sx = cx + (x - cx) * f; sy = cy + (y - cy) * f;
        }
        if (o.kivrim) {
          const u = Math.min(1, Math.max(0, (x - ox) / kw)), v = Math.min(1, Math.max(0, (y - oy) / kh));
          sx -= o.kivrim * kw * u * u * Math.sin(Math.PI * v);
        }
        ax[y * FW + x] = sx; ay[y * FW + x] = sy;
      }
    }
    const bukuk = new cv.Mat();
    cv.remap(dst, bukuk, mx, my, cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar(96, 78, 60, 255));
    bukuk.copyTo(dst);
    [mx, my, bukuk].forEach((m) => m.delete());
  }
  const foto = document.createElement('canvas');
  foto.width = FW; foto.height = FH;
  cv.imshow(foto, dst);
  [kaynakM, hedefM, M, src, dst].forEach((m) => m.delete());

  const fctx = foto.getContext('2d');
  // Işık: bir yandan karanlık gradyan + gölge lekesi
  if (o.golge) {
    const g = fctx.createLinearGradient(0, 0, FW, FH);
    g.addColorStop(0, 'rgb(255,255,255)');
    g.addColorStop(1, `rgb(${255 - o.golge},${255 - o.golge},${255 - o.golge})`);
    fctx.globalCompositeOperation = 'multiply';
    fctx.fillStyle = g;
    fctx.fillRect(0, 0, FW, FH);
    const r = fctx.createRadialGradient(FW * 0.3, FH * 0.7, 10, FW * 0.3, FH * 0.7, FW * 0.45);
    r.addColorStop(0, `rgba(0,0,0,${o.golge / 400})`);
    r.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.fillStyle = r;
    fctx.fillRect(0, 0, FW, FH);
    fctx.globalCompositeOperation = 'source-over';
  }
  // Sert kenarlı gölge (ör. elin ya da telefonun gölgesi): cevapların üstünden çapraz geçen keskin sınır
  if (o.sertGolge) {
    fctx.globalCompositeOperation = 'multiply';
    fctx.fillStyle = `rgb(${255 - o.sertGolge},${255 - o.sertGolge},${255 - o.sertGolge})`;
    fctx.beginPath();
    fctx.moveTo(FW * 0.35, 0); fctx.lineTo(FW, 0); fctx.lineTo(FW, FH * 0.55); fctx.lineTo(FW * 0.1, FH);
    fctx.lineTo(0, FH); fctx.lineTo(0, FH * 0.75);
    fctx.closePath();
    fctx.fill();
    fctx.globalCompositeOperation = 'source-over';
  }
  // Genel karanlık ortam
  if (o.karanlik) {
    fctx.globalCompositeOperation = 'multiply';
    const v = Math.round(255 * (1 - o.karanlik));
    fctx.fillStyle = `rgb(${v},${v},${v})`;
    fctx.fillRect(0, 0, FW, FH);
    fctx.globalCompositeOperation = 'source-over';
  }
  // Parlama: bir bölgede aşırı aydınlık (lamba yansıması)
  if (o.parlama) {
    const r = fctx.createRadialGradient(FW * 0.62, FH * 0.45, 5, FW * 0.62, FH * 0.45, FW * 0.3);
    r.addColorStop(0, `rgba(255,255,255,${o.parlama})`);
    r.addColorStop(1, 'rgba(255,255,255,0)');
    fctx.fillStyle = r;
    fctx.fillRect(0, 0, FW, FH);
  }
  // Sıcak renk tonu (sarı ışık)
  fctx.globalCompositeOperation = 'multiply';
  fctx.fillStyle = 'rgb(255,246,228)';
  fctx.fillRect(0, 0, FW, FH);
  fctx.globalCompositeOperation = 'source-over';
  // Bulanıklık
  if (o.bulanik) {
    const kopya = document.createElement('canvas');
    kopya.width = FW; kopya.height = FH;
    kopya.getContext('2d').drawImage(foto, 0, 0);
    fctx.filter = `blur(${o.bulanik}px)`;
    fctx.drawImage(kopya, 0, 0);
    fctx.filter = 'none';
  }
  // Gürültü
  const veri = fctx.getImageData(0, 0, FW, FH);
  const gurultu = o.gurultu ?? 6;
  for (let i = 0; i < veri.data.length; i += 4) {
    const n = (rnd() - 0.5) * 2 * gurultu;
    veri.data[i] += n; veri.data[i + 1] += n; veri.data[i + 2] += n;
  }
  fctx.putImageData(veri, 0, 0);

  // JPEG sıkıştırması (telefon fotoğrafı gibi)
  const blob = await new Promise((r) => foto.toBlob(r, 'image/jpeg', 0.82));
  return dosyadanTuval(new File([blob], 'foto.jpg', { type: 'image/jpeg' }));
}

function rastgeleSinav(rnd, { bosOran = 0.1, ciftOran = 0.05, bosHane = false } = {}) {
  const cevaplar = Array.from({ length: FORM.soruSayisi }, () => {
    const r = rnd();
    const h = FORM.harfler[Math.floor(rnd() * 4)];
    if (r < bosOran) return '';
    if (r < bosOran + ciftOran) return h + FORM.harfler.filter((x) => x !== h)[Math.floor(rnd() * 3)];
    return h;
  });
  let no = Array.from({ length: 4 }, () => String(Math.floor(rnd() * 10))).join('');
  if (bosHane) no = no.slice(0, 3) + '_';
  const kitapcik = ['A', 'B', ''][Math.floor(rnd() * 3)];
  return { cevaplar, no, kitapcik };
}

const DURUMLAR = [
  { ad: 'Düz, iyi ışık', o: {} },
  { ad: 'Eğik çekim (%8)', o: { egiklik: 0.08 } },
  { ad: 'Çok eğik (%14)', o: { egiklik: 0.14 } },
  { ad: 'Ters tutulmuş', o: { ters: true, egiklik: 0.05 } },
  { ad: 'Güçlü gölge', o: { golge: 120, egiklik: 0.05 } },
  { ad: 'Uzaktan (kâğıt %40)', o: { doluluk: 0.4, egiklik: 0.05 } },
  { ad: 'Açık renk kalem', o: { kalem: 0.55, egiklik: 0.05 } },
  { ad: 'Yarım doldurulmuş', o: { kapsama: 0.6, egiklik: 0.04 } },
  { ad: 'Silinmiş izler', o: { silinmis: [[0, 'B'], [3, 'C'], [7, 'A'], [12, 'D']], egiklik: 0.04 } },
  { ad: 'Kötü silinmiş izler', o: { silinmis: [[1, 'A'], [5, 'B'], [9, 'C'], [15, 'D']], silgiKoyuluk: 0.1, egiklik: 0.04 } },
  { ad: 'Açık kalem + silinmiş izler', o: { kalem: 0.55, silinmis: [[2, 'A'], [6, 'B'], [11, 'C'], [17, 'D']], silgiKoyuluk: 0.06, egiklik: 0.04 } },
  { ad: 'Bulanık', o: { bulanik: 2.5, egiklik: 0.05 } },
  { ad: 'Yatay fotoğraf', o: { genislik: 2000, yukseklik: 1500, doluluk: 0.85, egiklik: 0.05 } },
  { ad: 'Numarada boş hane', o: { egiklik: 0.05 }, s: { bosHane: true } },
  { ad: 'Sert kenarlı gölge', o: { sertGolge: 130, egiklik: 0.05 } },
  { ad: 'Çok koyu sert gölge', o: { sertGolge: 175, egiklik: 0.04 } },
  { ad: 'Karanlık ortam', o: { karanlik: 0.55, gurultu: 12, egiklik: 0.05 } },
  { ad: 'Parlama', o: { parlama: 0.75, egiklik: 0.05 } },
  { ad: 'Karanlık oda + açık kalem', o: { karanlik: 0.6, kalem: 0.5, gurultu: 10, egiklik: 0.05 } },
  { ad: 'Gölge + parlama + açık kalem', o: { sertGolge: 120, parlama: 0.6, kalem: 0.6, egiklik: 0.06, gurultu: 10 } },
  { ad: 'Hepsi bir arada', o: { egiklik: 0.1, golge: 90, kalem: 0.65, bulanik: 1.5, gurultu: 10, doluluk: 0.55 } },
  { ad: 'Mercek bozulması (fıçı)', o: { mercek: 0.1, egiklik: 0.05, doluluk: 0.9 } },
  { ad: 'Kıvrık kâğıt (sağ kenar)', o: { kivrim: 0.03, egiklik: 0.04 } },
  { ad: 'Kıvrık kâğıt + mercek', o: { kivrim: 0.025, mercek: 0.08, egiklik: 0.06, doluluk: 0.9 } },
];

async function calistir() {
  durumEl.textContent = 'OpenCV yükleniyor…';
  const cv = await opencvYukle();
  const satirlar = [];
  const marjlar = { enAzDolu: Infinity, enCokBos: -Infinity };
  let tekrar = Number(new URLSearchParams(location.search).get('tekrar') || 1);
  let toplamDogru = 0, toplamSoru = 0, noDogru = 0, toplamKagit = 0, supheliSayisi = 0;

  for (let t = 0; t < tekrar; t++) {
    for (const [i, d] of DURUMLAR.entries()) {
      durumEl.textContent = `Test ediliyor: ${d.ad} (${t + 1}/${tekrar})`;
      const rnd = rastgeleUretici(1000 * t + i + 1);
      const beklenen = rastgeleSinav(rnd, d.s);
      const foto = await yapayFoto(cv, { tohum: 77 * t + i + 5, kalem: 0.9, ...d.o, ...beklenen });
      const t0 = performance.now();
      let sonuc, hata = null;
      try { sonuc = await kagitOku(foto); } catch (e) { hata = e.message; }
      const ms = Math.round(performance.now() - t0);
      toplamKagit++;
      if (hata) { satirlar.push({ ad: d.ad, hata, ms }); toplamSoru += FORM.soruSayisi; continue; }

      const beklenenNo = beklenen.no.includes('_') ? null : beklenen.no;
      const kitapcikOk = (sonuc.kitapcik.deger ?? '') === beklenen.kitapcik;
      const noOk = sonuc.ogrenciNo === beklenenNo && kitapcikOk;
      if (!kitapcikOk) beklenen.no += ` (kitapçık ${beklenen.kitapcik || '–'}→${sonuc.kitapcik.secilen.join('') || '–'})`;
      if (noOk) noDogru++;
      const yanlislar = [];
      sonuc.cevaplar.forEach((c, k) => {
        const b = beklenen.cevaplar[k];
        const okunan = c.secilen.join('');
        const bSirali = b.split('').sort().join('');
        if (okunan !== bSirali) yanlislar.push(`${k + 1}: ${b || '–'}→${okunan || '–'}`);
        // Marj istatistikleri
        c.secilen; // (okunan)
        const koyu = sonuc.olcumler.cevapKoyu[k];
        koyu.forEach((v, j) => {
          const fark = v - sonuc.olcumler.taban;
          if (b.includes(FORM.harfler[j])) marjlar.enAzDolu = Math.min(marjlar.enAzDolu, fark);
          else marjlar.enCokBos = Math.max(marjlar.enCokBos, fark);
        });
      });
      supheliSayisi += sonuc.cevaplar.filter((c) => c.supheli).length;
      const dogru = FORM.soruSayisi - yanlislar.length;
      toplamDogru += dogru; toplamSoru += FORM.soruSayisi;
      satirlar.push({ ad: d.ad, noOk, no: `${beklenen.no}→${sonuc.ogrenciNo ?? '?'}`, dogru, yanlislar, ters: sonuc.ters, ms });

      if (t === 0) {
        const fig = document.createElement('figure');
        const kucuk = document.createElement('canvas');
        kucuk.width = 360; kucuk.height = Math.round(360 * foto.height / foto.width);
        kucuk.getContext('2d').drawImage(foto, 0, 0, kucuk.width, kucuk.height);
        sonuc.gorsel.style.width = '180px';
        fig.append(kucuk, sonuc.gorsel);
        const cap = document.createElement('figcaption');
        cap.textContent = d.ad;
        fig.append(cap);
        document.getElementById('ornekler').append(fig);
      }
    }
  }

  document.getElementById('sonuc').innerHTML = `
    <p><b>Toplam:</b> ${toplamDogru}/${toplamSoru} soru doğru · öğrenci no ${noDogru}/${toplamKagit} ·
    en zayıf dolu baloncuk farkı ${marjlar.enAzDolu.toFixed(3)} · en koyu boş baloncuk farkı ${marjlar.enCokBos.toFixed(3)}</p>
    <table>
      <tr><th>Durum</th><th>Sonuç</th><th>Öğrenci no</th><th>Doğru</th><th>Hatalı okunanlar</th><th>Süre</th></tr>
      ${satirlar.map((s) => s.hata
        ? `<tr><td>${s.ad}</td><td class="hata">OKUNAMADI</td><td colspan="3">${s.hata}</td><td>${s.ms} ms</td></tr>`
        : `<tr><td>${s.ad}</td><td class="${s.yanlislar.length || !s.noOk ? 'hata' : 'ok'}">${s.yanlislar.length || !s.noOk ? 'HATA' : 'TAMAM'}</td>
           <td class="${s.noOk ? 'ok' : 'hata'}">${s.no}</td><td>${s.dogru}/20</td><td>${s.yanlislar.join(', ')}</td><td>${s.ms} ms</td></tr>`).join('')}
    </table>`;
  window.testSonucu = { toplamDogru, toplamSoru, noDogru, toplamKagit, marjlar, satirlar, supheli: supheliSayisi };
  durumEl.textContent = 'Bitti.';
}

// Konsoldan tek bir durumu yeniden üretmek için: await window.durumUret(adIndeksi, tekrarNo)
window.durumUret = async (i, t = 0) => {
  const cv = await opencvYukle();
  const d = DURUMLAR[i];
  const rnd = rastgeleUretici(1000 * t + i + 1);
  const beklenen = rastgeleSinav(rnd, d.s);
  return yapayFoto(cv, { tohum: 77 * t + i + 5, kalem: 0.9, ...d.o, ...beklenen });
};
window.DURUMLAR = DURUMLAR;
// Konsoldan özel bir yapay fotoğraf üretmek için: await window.yapayFotoUret({ no: '0058', cevaplar: [...], ... })
window.yapayFotoUret = async (o) => yapayFoto(await opencvYukle(), { tohum: 1, kalem: 0.9, ...o });

if (!window.TEST_KUTUPHANE && !new URLSearchParams(location.search).has('calistirma')) calistir().catch((e) => { durumEl.textContent = 'Hata: ' + e.message; console.error(e); });
