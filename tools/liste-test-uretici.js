// Sınıf listesi fotoğraf okuma için yapay test fotoğrafları üretir ve ölçer (tarayıcıda çalışır).
//
// Kullanım (uygulama localhost'ta açıkken tarayıcı konsolunda):
//   const t = await import('/tools/liste-test-uretici.js');
//   const sonuc = await t.hepsiniOlc((satirlar) => ocr.ogrenciSatirlariCikar(satirlar), okuFn);
//
// Biçimler:
//   'eokul' : S.No | Okul No | Adı | Soyadı | Cinsiyeti   (isimler BÜYÜK harf, e-Okul çıktısı gibi)
//   'basit' : Okul No | Adı Soyadı                         (karışık harf)
// Senaryolar: düz, eğik (±°), gölge, bulanık, karma ve uzak (küçük yazı) çekim.

import { noDuzelt } from '../js/import.js';

export const ISIMLER = [
  ['Ayşe', 'Yılmaz'], ['Mehmet Ali', 'Kaya'], ['Zeynep', 'Çelik'], ['Mustafa', 'Şahin'], ['Elif', 'Öztürk'],
  ['Yusuf', 'Aydın'], ['Büşra', 'Doğan'], ['İbrahim', 'Arslan'], ['Gülşen', 'Koç'], ['Ömer Faruk', 'Kılıç'],
  ['Şevval', 'Erdoğan'], ['Çağrı', 'Güneş'], ['Hüseyin', 'Yıldırım'], ['Ecrin', 'Özdemir'],
];
export const NOLAR = ['7', '19', '58', '96', '112', '215', '330', '402', '871', '1043', '1188', '1502', '2034', '2391'];

export const SENARYOLAR = [
  ['temiz', {}],
  ['aci2', { aci: 2 }],
  ['aci-4', { aci: -4 }],
  ['golge', { golge: 0.45 }],
  ['bulanik', { bulanik: 1.3 }],
  ['karma', { aci: 3, golge: 0.35, bulanik: 1 }],
  ['uzak', { olcek: 0.5, aci: 1 }],
];

/** Beklenen öğrenciler (okul no 4 haneye tamamlanmış). */
export function beklenen(bicim) {
  const buyuk = (s) => (bicim === 'eokul' ? s.toLocaleUpperCase('tr') : s);
  return ISIMLER.map(([ad, soyad], i) => ({ no: noDuzelt(NOLAR[i]).no, ad: buyuk(ad), soyad: buyuk(soyad) }));
}

/** Düz, beyaz bir A4 liste sayfası çizer (1240×1754 px ≈ 150 DPI). */
export function tablo(bicim) {
  const c = document.createElement('canvas');
  c.width = 1240; c.height = 1754;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#000'; g.strokeStyle = '#000';
  g.font = 'bold 34px Arial';
  g.fillText(bicim === 'eokul' ? '8/A SINIFI ÖĞRENCİ LİSTESİ' : '8-B Sınıf Listesi', 120, 120);
  const sutunlar = bicim === 'eokul'
    ? [['S.No', 90], ['Okul No', 140], ['Adı', 330], ['Soyadı', 300], ['Cinsiyeti', 150]]
    : [['Okul No', 180], ['Adı Soyadı', 640]];
  const x0 = 110, y0 = 180, h = 70;
  const genislik = sutunlar.reduce((a, s) => a + s[1], 0);
  const n = ISIMLER.length;
  g.lineWidth = 2;
  g.font = 'bold 26px Arial';
  for (let i = 0; i <= n + 1; i++) { g.beginPath(); g.moveTo(x0, y0 + i * h); g.lineTo(x0 + genislik, y0 + i * h); g.stroke(); }
  let x = x0;
  for (const [ad, w] of sutunlar) {
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + (n + 1) * h); g.stroke();
    g.fillText(ad, x + 10, y0 + 45);
    x += w;
  }
  g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + (n + 1) * h); g.stroke();
  g.font = '28px Arial';
  ISIMLER.forEach(([ad, soyad], i) => {
    const y = y0 + (i + 1) * h + 46;
    let xx = x0;
    const hucre = bicim === 'eokul'
      ? [String(i + 1), NOLAR[i], ad.toLocaleUpperCase('tr'), soyad.toLocaleUpperCase('tr'), i % 2 ? 'Erkek' : 'Kız']
      : [NOLAR[i], `${ad} ${soyad}`];
    hucre.forEach((v, j) => { g.fillText(v, xx + 12, y); xx += sutunlar[j][1]; });
  });
  return c;
}

/**
 * Sayfayı koyu bir zemine koyup "telefon fotoğrafı" yapar.
 * @param {HTMLCanvasElement} kagit
 * @param {{aci?:number, golge?:number, bulanik?:number, olcek?:number}} o
 *   aci: derece · golge: 0-1 köşeden köşeye karartma · bulanik: px · olcek: kâğıdın kadrajdaki büyüklüğü
 * @returns {Promise<File>} JPEG
 */
export function foto(kagit, { aci = 0, golge = 0, bulanik = 0, olcek = 0.75 } = {}) {
  const c = document.createElement('canvas');
  c.width = 1500; c.height = 2000;
  const g = c.getContext('2d');
  g.fillStyle = '#6b5a48'; g.fillRect(0, 0, c.width, c.height);
  g.save();
  g.translate(c.width / 2, c.height / 2);
  g.rotate((aci * Math.PI) / 180);
  g.filter = bulanik ? `blur(${bulanik}px)` : 'none';
  const w = kagit.width * olcek * 1.4, hh = kagit.height * olcek * 1.4 * 0.82;
  g.drawImage(kagit, -w / 2, -hh / 2, w, hh);
  g.restore();
  if (golge) {
    const gr = g.createLinearGradient(0, 0, c.width, c.height);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, `rgba(0,0,0,${golge})`);
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
  }
  return new Promise((r) => c.toBlob((b) => r(new File([b], 'liste.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.85));
}

/**
 * Okunan listeyi beklenenle karşılaştırır.
 * @param {{no:string, ad:string, soyad:string}[]} okunan
 */
export function karsilastir(bicim, okunan) {
  const bek = beklenen(bicim);
  const norm = okunan.map((o) => ({ no: noDuzelt(o.no).no ?? String(o.no), ad: o.ad, soyad: o.soyad }));
  const ayni = (n, b) => n.no === b.no && n.ad === b.ad && n.soyad === b.soyad;
  return {
    tam: bek.filter((b) => norm.some((n) => ayni(n, b))).length,
    numara: bek.filter((b) => norm.some((n) => n.no === b.no)).length,
    toplam: bek.length,
    hatalar: bek.filter((b) => !norm.some((n) => ayni(n, b))).map((b) => {
      const n = norm.find((x) => x.no === b.no) || norm.find((x) => x.soyad === b.soyad);
      return `${b.no} ${b.ad} ${b.soyad} → ${n ? `${n.no} ${n.ad} ${n.soyad}` : 'YOK'}`;
    }),
    fazla: norm.filter((n) => !bek.some((b) => b.no === n.no)).map((n) => `${n.no} ${n.ad} ${n.soyad}`),
  };
}

/**
 * Tüm biçim × senaryoları ölçer.
 * @param {(dosya: File) => Promise<{no,ad,soyad}[]>} oku  fotoğraftan öğrenci listesi döndüren işlev
 */
export async function hepsiniOlc(oku, { bicimler = ['eokul', 'basit'], senaryolar = SENARYOLAR } = {}) {
  const sonuclar = [];
  for (const bicim of bicimler) {
    const kagit = tablo(bicim);
    for (const [ad, o] of senaryolar) {
      const t0 = performance.now();
      try {
        const liste = await oku(await foto(kagit, o));
        sonuclar.push({ bicim, senaryo: ad, sn: Math.round((performance.now() - t0) / 100) / 10, ...karsilastir(bicim, liste) });
      } catch (e) {
        sonuclar.push({ bicim, senaryo: ad, hata: String(e.message || e) });
      }
    }
  }
  const tam = sonuclar.reduce((a, s) => a + (s.tam || 0), 0);
  const toplam = sonuclar.reduce((a, s) => a + (s.toplam || ISIMLER.length), 0);
  return { ozet: `${tam}/${toplam} öğrenci tam doğru`, sonuclar };
}

// Örnek: şu anki uygulama kodunu ölçmek
//   const ocr = await import('/js/ocr.js');
//   const t = await import('/tools/liste-test-uretici.js');
//   await t.hepsiniOlc(async (f) => ocr.ogrenciSatirlariCikar(
//     (await ocr.yaziOku(f, () => {}, { karakterler: ocr.KARAKTERLER.liste })).satirlar));
