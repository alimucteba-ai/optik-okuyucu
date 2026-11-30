// El yazısı (ve basılı) rakam tanıyıcı — internetsiz, küçük bir yapay sinir ağı.
// Tesseract el yazısı rakamlarda çok zayıf ("11" → boş, "26" → "3"); okul numarası listenin
// en önemli bilgisi olduğu için rakamlar ayrıca bu ağla okunur.
// Ağ, tools/rakam-uret.html ile üretilen çok sayıda yapay rakamla (farklı el yazısı stilleri,
// yazı tipleri, kalınlık, eğiklik, bozulma) tools/rakam_egit.py ile eğitilir; ağırlıklar js/rakam-model.js'dedir.

import { MODEL } from './rakam-model.js';

export const BOYUT = 28;
const KUTU = 20;

/**
 * Siyah-beyaz bir rakam parçasını (maske: 1 = yazı) ağın beklediği 28x28 biçime getirir:
 * en uzun kenar 20 piksele sığdırılır, ağırlık merkezi ortaya alınır (MNIST yöntemi).
 * @param {Uint8Array} maske  w*h, 1 = mürekkep
 * @returns {Float32Array} 784 değer, 0 (boş) … 1 (mürekkep)
 */
export function rakamNormalle(maske, w, h) {
  const k = KUTU / Math.max(w, h);
  const yw = Math.max(1, Math.round(w * k)), yh = Math.max(1, Math.round(h * k));
  // Alan ortalamalı küçültme (kenar yumuşatma ile)
  const kucuk = new Float32Array(yw * yh);
  for (let y = 0; y < yh; y++) {
    const sy0 = (y * h) / yh, sy1 = ((y + 1) * h) / yh;
    for (let x = 0; x < yw; x++) {
      const sx0 = (x * w) / yw, sx1 = ((x + 1) * w) / yw;
      let top = 0, alan = 0;
      for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy++) {
        const ay = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
        if (ay <= 0) continue;
        for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx++) {
          const ax = Math.min(sx + 1, sx1) - Math.max(sx, sx0);
          if (ax <= 0) continue;
          top += maske[sy * w + sx] * ax * ay;
          alan += ax * ay;
        }
      }
      kucuk[y * yw + x] = alan ? top / alan : 0;
    }
  }
  // Ağırlık merkezi
  let mx = 0, my = 0, mt = 0;
  for (let y = 0; y < yh; y++) for (let x = 0; x < yw; x++) { const v = kucuk[y * yw + x]; mx += v * x; my += v * y; mt += v; }
  const cx = mt ? mx / mt : yw / 2, cy = mt ? my / mt : yh / 2;
  const ox = Math.round(BOYUT / 2 - 0.5 - cx), oy = Math.round(BOYUT / 2 - 0.5 - cy);
  const cikti = new Float32Array(BOYUT * BOYUT);
  for (let y = 0; y < yh; y++) for (let x = 0; x < yw; x++) {
    const tx = x + ox, ty = y + oy;
    if (tx < 0 || ty < 0 || tx >= BOYUT || ty >= BOYUT) continue;
    cikti[ty * BOYUT + tx] = Math.min(1, kucuk[y * yw + x] * 1.6);
  }
  return cikti;
}

let agirliklar = null;
function cozB64(s) {
  const b = atob(s);
  const a = new Int8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = (b.charCodeAt(i) << 24) >> 24;
  return a;
}
function model() {
  if (!agirliklar) {
    agirliklar = MODEL.katmanlar.map((k) => ({
      giris: k.giris, cikis: k.cikis,
      W: cozB64(k.W), olcek: k.olcek, b: Float32Array.from(k.b),
    }));
  }
  return agirliklar;
}

/** 784 girdili rakam görüntüsü → 10 olasılık. */
export function rakamTahmin(girdi) {
  let x = girdi;
  const katmanlar = model();
  katmanlar.forEach((k, i) => {
    const y = new Float32Array(k.cikis);
    for (let o = 0; o < k.cikis; o++) {
      let t = 0;
      const satir = o * k.giris;
      for (let j = 0; j < k.giris; j++) t += k.W[satir + j] * x[j];
      y[o] = t * k.olcek[o] + k.b[o];
      if (i < katmanlar.length - 1 && y[o] < 0) y[o] = 0; // ReLU
    }
    x = y;
  });
  const enb = Math.max(...x);
  const e = x.map((v) => Math.exp(v - enb));
  const t = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / t);
}

/**
 * Numara hücresindeki bileşenleri rakamlara ayırır ve okur.
 * @param {{px:Int32Array|number[], x0,x1,y0,y1}[]} parcalar  bağlı bileşenler (piksel indeksleri w genişliğinde)
 * @param {number} w  piksel indekslerinin satır genişliği
 * @returns {{metin:string, guven:number, rakamlar:{rakam:number, olasilik:number}[]}}
 */
export function numaraOku(parcalar, w, satirH, beklenenHane = 0) {
  if (!parcalar.length) return { metin: '', guven: 0, rakamlar: [] };
  const enYuksek = Math.max(...parcalar.map((p) => p.y1 - p.y0 + 1));
  // Gürültü: çok kısa ve küçük parçalar (nokta, leke). Rakamın kopmuş parçası olabilir: ancak yatayda
  // başka bir parçayla örtüşüyorsa ona eklenir.
  const sirali = [...parcalar].sort((a, b) => a.x0 - b.x0);
  const gruplar = [];
  for (const p of sirali) {
    const yuk = p.y1 - p.y0 + 1, gen = p.x1 - p.x0 + 1;
    const son = gruplar[gruplar.length - 1];
    const ortusme = son ? Math.min(son.x1, p.x1) - Math.max(son.x0, p.x0) : -1;
    if (son && ortusme > Math.min(gen, son.x1 - son.x0 + 1) * 0.4) {
      son.p.push(p); son.x0 = Math.min(son.x0, p.x0); son.x1 = Math.max(son.x1, p.x1);
      son.y0 = Math.min(son.y0, p.y0); son.y1 = Math.max(son.y1, p.y1);
    } else if (yuk < enYuksek * 0.3 && p.px.length < enYuksek * enYuksek * 0.03) {
      continue; // leke
    } else {
      gruplar.push({ p: [p], x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1 });
    }
  }
  // Yüksekliği tam rakam boyunda olmayan gruplar (ör. yalnızca bir çizik) atılır
  const tam = gruplar.filter((g) => g.y1 - g.y0 + 1 >= enYuksek * 0.45);
  // Rakam kopuk yazılmışsa (4'ün iki çizgisi, 5'in şapkası) beklenenden fazla parça çıkar:
  // en yakın iki komşu parçayı, birleşince bir rakam genişliğini aşmıyorsa birleştir.
  while (beklenenHane && tam.length > beklenenHane) {
    let en = -1, enBosluk = Infinity;
    for (let i = 0; i + 1 < tam.length; i++) {
      const a = tam[i], b = tam[i + 1];
      const gen = Math.max(a.x1, b.x1) - Math.min(a.x0, b.x0) + 1;
      const yuk = Math.max(a.y1, b.y1) - Math.min(a.y0, b.y0) + 1;
      if (gen > yuk * 1.0) continue;
      const bosluk = b.x0 - a.x1;
      if (bosluk < enBosluk) { enBosluk = bosluk; en = i; }
    }
    if (en < 0) break;
    const a = tam[en], b = tam[en + 1];
    tam.splice(en, 2, { p: [...a.p, ...b.p], x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1) });
  }
  // Bitişik yazılmış rakamlar: genişliği yüksekliğinin ~1.15 katından fazla olan grubu böl
  const parcala = [];
  const enGenis = tam.reduce((a, g) => (!a || (g.x1 - g.x0) / (g.y1 - g.y0 + 1) > (a.x1 - a.x0) / (a.y1 - a.y0 + 1) ? g : a), null);
  for (const g of tam) {
    const gw = g.x1 - g.x0 + 1, gh = g.y1 - g.y0 + 1;
    // Listedeki numaraların çoğu aynı hane sayısındaysa (beklenenHane) ve bu numara daha az parçaya
    // ayrıldıysa, geniş grup bitişik yazılmış rakamlardır.
    let adet = gw > gh * 1.15 ? Math.min(4, Math.round(gw / (gh * 0.7))) : 1;
    if (beklenenHane) {
      // Hane sayısı biliniyorsa yalnızca eksik kadar bölünür; geniş yazılmış tek rakam (8, 0) bölünmez
      const eksik = Math.max(0, beklenenHane - tam.length);
      adet = g === enGenis && eksik > 0 && gw > gh * 0.8 ? Math.min(eksik + 1, 4) : 1;
    }
    const maske = new Uint8Array(gw * gh);
    for (const p of g.p) for (const i of p.px) {
      const y = ((i / w) | 0) - g.y0, x = (i % w) - g.x0;
      maske[y * gw + x] = 1;
    }
    if (adet <= 1) { parcala.push({ maske, w: gw, h: gh }); continue; }
    // Kesim yerleri: beklenen konum çevresinde en az mürekkepli sütun
    const sutun = new Float32Array(gw);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) sutun[x] += maske[y * gw + x];
    const kesimler = [0];
    for (let k = 1; k < adet; k++) {
      const hedef = Math.round((gw * k) / adet), r = Math.round(gw / adet / 3);
      let en = hedef;
      for (let x = hedef - r; x <= hedef + r; x++) if (x > 0 && x < gw && sutun[x] < sutun[en]) en = x;
      kesimler.push(en);
    }
    kesimler.push(gw);
    for (let k = 0; k + 1 < kesimler.length; k++) {
      const a = kesimler[k], b = kesimler[k + 1];
      const pw = b - a;
      const pm = new Uint8Array(pw * gh);
      let y0 = gh, y1 = -1;
      for (let y = 0; y < gh; y++) for (let x = 0; x < pw; x++) {
        const v = maske[y * gw + a + x];
        pm[y * pw + x] = v;
        if (v) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      }
      if (y1 < 0) continue;
      parcala.push({ maske: pm.slice(y0 * pw, (y1 + 1) * pw), w: pw, h: y1 - y0 + 1 });
    }
  }
  const rakamlar = parcala.map(({ maske, w: pw, h: ph }) => {
    const girdi = rakamNormalle(maske, pw, ph);
    const ol = rakamTahmin(girdi);
    let r = 0;
    for (let i = 1; i < 10; i++) if (ol[i] > ol[r]) r = i;
    return { rakam: r, olasilik: ol[r], girdi };
  });
  const guven = rakamlar.reduce((a, r) => a * r.olasilik, 1);
  return { metin: rakamlar.map((r) => r.rakam).join(''), guven, rakamlar };
}
