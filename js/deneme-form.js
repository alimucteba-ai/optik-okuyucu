// Deneme sınavı cevap kâğıdı: A4, oturum başına bir sayfa. Geometri (mm) ve SVG çizimi.
//
// UYARI: Kâğıtlar basılıp dağıtıldıktan sonra buradaki ölçüleri değiştirmeyin; eski kâğıtlar okunamaz olur.
// Yeni bir düzen gerekirse yeni bir formSurum ile AYRI fonksiyon ekleyin (deneme.formSurum basılan sürümü saklar).
//
// Kenarlardaki küçük kareler (hizaKareleri) kıvrık kâğıdı ve mercek bükülmesini düzeltmek içindir: okuyucu
// köşelerden sonra bu karelerin gerçek yerini bulur ve aradaki her noktanın kaymasını onlardan hesaplar.
//
// Hangi oturumun kâğıdı olduğu, sağ üstteki 4 kareden hangisinin basılı olduğundan anlaşılır:
// öğrenci bir şey işaretlemez, iki oturumun kâğıtları karışık okutulabilir.
import { A4 } from './layout.js';
import { harfler, oturumSoruSayisi, subeHarfi, EN_COK_OTURUM } from './deneme.js';

export const SATIR = 20;       // bir sütundaki en çok soru
export const EN_COK_SUTUN = 6;
export const SUBELER = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

/** Kâğıtta işaretlenen şube, öğrencinin sınıfıyla çelişiyor mu? (İkisinden biri bilinmiyorsa çelişki sayılmaz.) */
export function subeCelisir(okunanSube, sinifAdi) {
  const h = subeHarfi(sinifAdi);
  return !!okunanSube && SUBELER.includes(h) && h !== okunanSube;
}
const KOSE = 8, R = 2.3;
const UST_Y = 51, UST_ADIM = 6;       // öğrenci no / şube satırları
const CEVAP_Y = 138, CEVAP_ADIM = 7;  // cevap satırları

const sutunSayisi = (oturum) => oturum.dersler.reduce((t, d) => t + Math.ceil(d.soru / SATIR), 0);

/** Oturum kâğıda sığıyor mu? Sığmıyorsa Türkçe açıklama, sığıyorsa null. */
export function sigmaSorunu(oturum) {
  const n = sutunSayisi(oturum);
  return n > EN_COK_SUTUN
    ? `${oturum.no}. oturum bir kâğıda sığmıyor: ${n} sütun gerekiyor, en çok ${EN_COK_SUTUN} olabilir (her ${SATIR} soru bir sütun).`
    : null;
}

/** Bütün deneme kâğıtlarında aynı olan çerçeve: okuyucu önce bunu bulur, sonra oturumu anlar. */
export function denemeCercevesi() {
  return {
    kagit: A4,
    kose: [['sol-ust', 12, 12], ['sag-ust', 198, 12], ['sol-alt', 12, 285], ['sag-alt', 198, 285]]
      .map(([ad, x, y]) => ({ ad, x, y, boyut: KOSE })),
    yonIsareti: { x: 22, y: 12, boyut: 4 },
    hizaKareleri: {
      boyut: 4,
      sol: [51, 90, 129, 168, 207, 246].map((y) => ({ x: 9, y })),
      sag: [51, 90, 129, 168, 207, 246].map((y) => ({ x: 201, y })),
      alt: [58.5, 105, 151.5].map((x) => ({ x, y: 285 })),
      ust: [{ x: 105, y: 12 }],
    },
    oturumKareleri: Array.from({ length: EN_COK_OTURUM }, (_, i) => ({ oturum: i + 1, x: 164 + i * 7, y: 12, boyut: 4 })),
  };
}

export function denemeDuzeni(deneme, oturum) {
  const sorun = sigmaSorunu(oturum);
  if (sorun) throw new Error(sorun);
  const harf = harfler(deneme);

  const ogrenciNo = Array.from({ length: 4 }, (_, h) =>
    Array.from({ length: 10 }, (_, d) => ({ x: 22 + h * 6.8, y: UST_Y + d * UST_ADIM, r: R, deger: d })));
  const sube = SUBELER.map((h, i) => ({ x: 57, y: UST_Y + i * UST_ADIM, r: R, harf: h }));

  // Cevap sütunları: her ders yeni sütunda başlar, 20'den uzun ders yan sütunda sürer.
  const n = sutunSayisi(oturum);
  const gen = Math.min(50, 182 / n);
  const x0 = 105 - (gen * n) / 2;
  const noPay = n > 5 ? 7 : 8.5;
  const adim = Math.min(7, (gen - noPay - 1) / harf.length);
  const r = Math.min(R, adim * 0.42);
  const sorular = [], bloklar = [], sutunlar = [];
  oturum.dersler.forEach((d, dersNo) => {
    for (let bas = 0; bas < d.soru; bas += SATIR) {
      const sx = x0 + sutunlar.length * gen;
      const bx = sx + (gen - (noPay + adim * harf.length)) / 2 + noPay;
      const adet = Math.min(SATIR, d.soru - bas);
      sutunlar.push({ x: sx, w: gen, ders: d, bas, adet, balonX: bx, adim });
      bloklar.push(Array.from({ length: adet }, (_, i) => sorular.length + i));
      for (let i = 0; i < adet; i++) {
        const y = CEVAP_Y + i * CEVAP_ADIM;
        sorular.push({
          no: bas + i + 1, dersNo, y, etiketX: bx - 0.8,
          baloncuklar: harf.map((h, j) => ({ x: bx + (j + 0.5) * adim, y, r, harf: h })),
        });
      }
    }
  });

  return { ...denemeCercevesi(), oturum: oturum.no, harfler: harf, ogrenciNo, sube, sorular, bloklar, sutunlar };
}

// ---------- Çizim ----------

const S = '#000';
const kacis = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const yazi = (x, y, m, { b = 3, k = false, h = 'start', renk = S, sigdir = 0 } = {}) => {
  // Uzun yazı (ders/okul adı) ayrılan genişliğe sığacak kadar küçültülür (Arial ortalama harf ≈ 0.56 × boyut)
  const boyut = sigdir ? Math.min(b, sigdir / (Math.max(1, String(m).length) * (k ? 0.62 : 0.56))) : b;
  return `<text x="${x}" y="${y}" font-size="${boyut.toFixed(2)}" font-weight="${k ? 700 : 400}" text-anchor="${h}" fill="${renk}">${kacis(m)}</text>`;
};
const kare = (k) => `<rect x="${k.x - k.boyut / 2}" y="${k.y - k.boyut / 2}" width="${k.boyut}" height="${k.boyut}" fill="${S}"/>`;
const kutu = (x, y, w, h, kalinlik = 0.3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${S}" stroke-width="${kalinlik}" rx="1.2"/>`;
const balon = (b, e) => `<circle cx="${b.x}" cy="${b.y}" r="${b.r}" fill="none" stroke="${S}" stroke-width="0.3"/>` +
  `<text x="${b.x}" y="${b.y + b.r * 0.36}" font-size="${(b.r * 1.02).toFixed(2)}" font-weight="700" text-anchor="middle" fill="#777">${kacis(e)}</text>`;

/** Ders adını en çok iki satıra böler. */
function ikiSatir(ad, sinir) {
  if (ad.length <= sinir) return [ad];
  const orta = ad.length / 2;
  let en = -1;
  for (let i = 0; i < ad.length; i++) if (ad[i] === ' ' && Math.abs(i - orta) < Math.abs(en - orta)) en = i;
  return en > 0 ? [ad.slice(0, en), ad.slice(en + 1)] : [ad];
}

/**
 * Bir oturumun cevap kâğıdı (A4, tek sayfa).
 * @param {object} boyut { genislik, yukseklik } SVG'nin dış boyutu
 */
export function denemeFormSvg(deneme, oturum, boyut = { genislik: '210mm', yukseklik: '297mm' }) {
  const d = denemeDuzeni(deneme, oturum);
  const p = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="${boyut.genislik}" height="${boyut.yukseklik}" font-family="Arial, Helvetica, sans-serif">`,
    '<rect width="210" height="297" fill="#fff"/>'];

  d.kose.forEach((k) => p.push(kare(k)));
  p.push(kare(d.yonIsareti), kare(d.oturumKareleri[oturum.no - 1]));

  const hk = d.hizaKareleri;
  [...hk.sol, ...hk.sag, ...hk.alt, ...hk.ust].forEach((k) => p.push(kare({ ...k, boyut: hk.boyut })));

  // Başlık
  p.push(yazi(105, 20, deneme.ad || 'DENEME SINAVI', { b: 4.6, k: true, h: 'middle', sigdir: 170 }));
  const cokOturum = deneme.oturumlar.length > 1;
  p.push(yazi(105, 27.2, `${cokOturum ? `${oturum.no}. OTURUM – ` : ''}${oturum.ad.toLocaleUpperCase('tr')} CEVAP KÂĞIDI`, { b: 6, k: true, h: 'middle', sigdir: 180 }));
  p.push(yazi(105, 32.6, [deneme.okul, `${oturumSoruSayisi(oturum)} soru`, oturum.sure ? `${oturum.sure} dakika` : ''].filter(Boolean).join('  ·  '),
    { b: 3.4, h: 'middle', sigdir: 180 }));

  // Öğrenci numarası + şube
  const alt = UST_Y + 9 * UST_ADIM + 4;
  p.push(kutu(15, 36, 34.4, alt - 36), yazi(32.2, 40, 'ÖĞRENCİ NO', { b: 3, k: true, h: 'middle' }));
  for (const sutun of d.ogrenciNo) {
    p.push(`<rect x="${sutun[0].x - 2.9}" y="41.4" width="5.8" height="6" fill="none" stroke="${S}" stroke-width="0.25"/>`);
    sutun.forEach((b) => p.push(balon(b, b.deger)));
  }
  p.push(kutu(51.4, 36, 11.2, alt - 36), yazi(57, 40, 'ŞUBE', { b: 3, k: true, h: 'middle' }));
  p.push(`<rect x="54.1" y="41.4" width="5.8" height="6" fill="none" stroke="${S}" stroke-width="0.25"/>`);
  d.sube.forEach((b) => p.push(balon(b, b.harf)));

  // Elle yazılan alanlar
  const alan = (x, y, w, h, etiket) => p.push(kutu(x, y, w, h), yazi(x + 2, y + 4, etiket, { b: 2.7, k: true }));
  alan(65, 36, 130, 14, 'ADI SOYADI');
  alan(65, 52, 42, 13, 'SINIFI / ŞUBESİ');
  alan(109, 52, 42, 13, 'ÖĞRENCİ NO');
  alan(153, 52, 42, 13, 'İMZA');

  // Açıklama
  p.push(kutu(65, 67, 130, alt - 67));
  p.push(yazi(68, 72.4, 'ÖĞRENCİNİN DİKKATİNE', { b: 3.2, k: true }));
  [
    'Kodlamaları yalnızca siyah kurşun kalemle yapınız.',
    'Öğrenci numaranızı kutulara yazıp altındaki yuvarlakları doldurunuz. Numaranız',
    '4 haneden kısaysa başına 0 koyunuz (Örnek: 58 → 0058).',
    'Her soru için tek yuvarlağı, taşırmadan ve tamamen doldurunuz.',
    'Değiştirmek istediğiniz cevabı iz kalmayacak biçimde siliniz.',
    'Kenarlardaki siyah karelerin üzerine yazmayınız, kâğıdı katlamayınız.',
  ].forEach((m, i) => p.push((i === 2 ? '' : `<circle cx="69" cy="${76.6 + i * 4.6}" r="0.55" fill="${S}"/>`) + yazi(71, 77.6 + i * 4.6, m, { b: 3 })));
  const oy = 105.5;
  const bos = (cx) => `<circle cx="${cx}" cy="${oy}" r="${R}" fill="none" stroke="${S}" stroke-width="0.3"/>`;
  p.push(yazi(68, oy + 1, 'Doğru:', { b: 3, k: true }), `<circle cx="81" cy="${oy}" r="${R}" fill="${S}"/>`);
  p.push(yazi(92, oy + 1, 'Yanlış:', { b: 3, k: true }));
  p.push(bos(107) + `<path d="M105.4 ${oy - 1.6} l3.2 3.2 m0 -3.2 l-3.2 3.2" stroke="${S}" stroke-width="0.45"/>`);
  p.push(bos(114) + `<path d="M112.7 ${oy} l1 1.2 l1.7 -2.4" fill="none" stroke="${S}" stroke-width="0.45"/>`);
  p.push(bos(121) + `<path d="M121 ${oy - R} a${R} ${R} 0 0 1 0 ${2 * R} z" fill="${S}"/>`);
  p.push(bos(128) + `<circle cx="128" cy="${oy}" r="0.8" fill="${S}"/>`);

  // Cevap sütunları
  for (const s of d.sutunlar) {
    const y = 114, ic = s.w - 2;
    p.push(kutu(s.x + 1, y, ic, CEVAP_Y + (s.adet - 1) * CEVAP_ADIM + 4 - y));
    const satirlar = ikiSatir(s.ders.ad.toLocaleUpperCase('tr'), Math.floor(ic / 2.1));
    satirlar.forEach((m, i) => p.push(yazi(s.x + s.w / 2, y + (satirlar.length > 1 ? 4.6 + i * 4 : 6.4), m, { b: 3.4, k: true, h: 'middle', sigdir: ic - 2 })));
    p.push(yazi(s.x + s.w / 2, y + 13.2, `${s.bas + 1} – ${s.bas + s.adet}. sorular`, { b: 2.7, h: 'middle' }));
    p.push(`<line x1="${s.x + 1}" y1="${y + 15}" x2="${s.x + 1 + ic}" y2="${y + 15}" stroke="${S}" stroke-width="0.3"/>`);
    d.harfler.forEach((h, j) => p.push(yazi(s.balonX + (j + 0.5) * s.adim, y + 19.4, h, { b: 3.2, k: true, h: 'middle' })));
  }
  for (const s of d.sorular) {
    p.push(yazi(s.etiketX, s.y + 1.1, `${s.no}.`, { b: 3.2, k: true, h: 'end' }));
    s.baloncuklar.forEach((b) => p.push(balon(b, b.harf)));
  }

  if (cokOturum) p.push(yazi(174, 286.6, `${oturum.no}. OTURUM`, { b: 4, k: true, h: 'middle' }));
  p.push('</svg>');
  return p.join('');
}
