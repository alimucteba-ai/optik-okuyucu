// Cevap kâğıdını SVG olarak çizer. Ölçüler layout.js'den gelir (mm).
import { formDuzeni, KAGIT, A4 } from './layout.js';

const SIYAH = '#000';
const kacis = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const yazi = (x, y, metin, { boyut = 2.6, kalin = false, hiza = 'start', renk = SIYAH } = {}) =>
  `<text x="${x}" y="${y}" font-size="${boyut}" font-weight="${kalin ? 700 : 400}" text-anchor="${hiza}" fill="${renk}">${kacis(metin)}</text>`;

// Baloncuk: tam siyah, belirgin çerçeve; içindeki harf/rakam orta gri
// (yazıcıda net çıkar ama doldurulmuş baloncukla karışmaz).
const balon = (b, etiket) =>
  `<circle cx="${b.x}" cy="${b.y}" r="${b.r}" fill="none" stroke="${SIYAH}" stroke-width="0.32"/>` +
  `<text x="${b.x}" y="${b.y + 0.78}" font-size="2.2" font-weight="700" text-anchor="middle" fill="#6e6e6e">${kacis(etiket)}</text>`;

/** Tek bir cevap kâğıdının içeriği (105 x 148.5 mm koordinatlarında). */
function kagitIcerigi(baslik) {
  const d = formDuzeni();
  const p = [];

  p.push(`<rect width="${KAGIT.w}" height="${KAGIT.h}" fill="#fff"/>`);

  for (const k of d.kose) {
    p.push(`<rect x="${k.x - k.boyut / 2}" y="${k.y - k.boyut / 2}" width="${k.boyut}" height="${k.boyut}" fill="${SIYAH}"/>`);
  }
  const yi = d.yonIsareti;
  p.push(`<rect x="${yi.x - yi.boyut / 2}" y="${yi.y - yi.boyut / 2}" width="${yi.boyut}" height="${yi.boyut}" fill="${SIYAH}"/>`);

  p.push(yazi(KAGIT.w / 2 + 3, 11.4, (baslik || 'CEVAP KÂĞIDI').slice(0, 34), { boyut: 3.6, kalin: true, hiza: 'middle' }));

  // Ad Soyad / Sınıf / Sınav alanları
  for (const a of d.alanlar) {
    p.push(yazi(a.x, a.y, a.etiket, { boyut: 2.8, kalin: true }));
    const bas = a.x + a.etiket.length * 1.75 + 1.5;
    p.push(`<line x1="${bas}" y1="${a.y + 0.6}" x2="${a.bitis}" y2="${a.y + 0.6}" stroke="${SIYAH}" stroke-width="0.25"/>`);
  }

  // Öğrenci numarası
  const nk = d.noKutusu;
  p.push(yazi(nk.x + nk.w / 2, nk.baslikY, 'ÖĞRENCİ NO', { boyut: 2.5, kalin: true, hiza: 'middle' }));
  p.push(`<rect x="${nk.x}" y="${nk.y}" width="${nk.w}" height="${nk.h}" fill="none" stroke="${SIYAH}" stroke-width="0.3" rx="1.2"/>`);
  for (const sutun of d.ogrenciNo) {
    const x = sutun[0].x;
    p.push(`<rect x="${x - 2.4}" y="${nk.yaziKutusuY - 3}" width="4.8" height="6" fill="none" stroke="${SIYAH}" stroke-width="0.22"/>`);
    sutun.forEach((b) => p.push(balon(b, b.deger)));
  }

  // Kitapçık türü
  const kb = d.kitapcik.baloncuklar;
  p.push(yazi((kb[0].x + kb[1].x) / 2, d.kitapcik.baslikY, 'KİTAPÇIK', { boyut: 2.5, kalin: true, hiza: 'middle' }));
  kb.forEach((b) => p.push(balon(b, b.harf)));

  // Sorular
  for (const sb of d.sutunBasliklari) {
    sb.harfler.forEach((h) => p.push(yazi(h.x, sb.y, h.harf, { boyut: 2.8, kalin: true, hiza: 'middle' })));
  }
  for (const s of d.sorular) {
    p.push(yazi(s.etiketX, s.y + 0.95, `${s.no}.`, { boyut: 2.7, kalin: true, hiza: 'end' }));
    s.baloncuklar.forEach((b) => p.push(balon(b, b.harf)));
  }

  // Doldurma örneği
  p.push(yazi(KAGIT.w / 2, 126.5, 'Kurşun kalemle yuvarlağı tamamen doldurunuz.', { boyut: 2.4, hiza: 'middle' }));
  const oy = 131.5;
  p.push(yazi(30, oy + 0.8, 'Doğru:', { boyut: 2.4, kalin: true, hiza: 'end' }));
  p.push(`<circle cx="33.5" cy="${oy}" r="2.2" fill="${SIYAH}"/>`);
  p.push(yazi(52, oy + 0.8, 'Yanlış:', { boyut: 2.4, kalin: true, hiza: 'end' }));
  const bos = (cx) => `<circle cx="${cx}" cy="${oy}" r="2.2" fill="none" stroke="${SIYAH}" stroke-width="0.32"/>`;
  p.push(bos(55.5) + `<path d="M54 ${oy - 1.5} L57 ${oy + 1.5} M57 ${oy - 1.5} L54 ${oy + 1.5}" stroke="${SIYAH}" stroke-width="0.45"/>`);
  p.push(bos(61.5) + `<path d="M60.3 ${oy} L61.2 ${oy + 1.1} L62.8 ${oy - 1.2}" fill="none" stroke="${SIYAH}" stroke-width="0.45"/>`);
  p.push(bos(67.5) + `<path d="M67.5 ${oy - 2.2} A2.2 2.2 0 0 1 67.5 ${oy + 2.2} Z" fill="${SIYAH}"/>`);

  return p.join('');
}

/**
 * Bir A4 sayfanın SVG'si.
 * @param {'dortlu'|'tekli'} duzen  4'lü (2x2, kesim çizgili) veya 1'li (büyütülmüş)
 * @param {string} baslik           kâğıdın üstündeki başlık (boşsa "CEVAP KÂĞIDI")
 * @param {object} boyut            { genislik, yukseklik } SVG'nin dış boyutu (varsayılan: gerçek A4)
 */
export function sayfaSvg(duzen, baslik, boyut = { genislik: '210mm', yukseklik: '297mm' }) {
  const ic = kagitIcerigi(baslik);
  const p = [];
  p.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${A4.w} ${A4.h}" width="${boyut.genislik}" height="${boyut.yukseklik}" font-family="Arial, Helvetica, sans-serif">`);
  p.push(`<rect width="${A4.w}" height="${A4.h}" fill="#fff"/>`);

  if (duzen === 'tekli') {
    p.push(`<g transform="scale(${A4.w / KAGIT.w})">${ic}</g>`);
  } else {
    for (const [x, y] of [[0, 0], [KAGIT.w, 0], [0, KAGIT.h], [KAGIT.w, KAGIT.h]]) {
      p.push(`<g transform="translate(${x} ${y})">${ic}</g>`);
    }
    // Kesim çizgileri
    const cizgi = 'stroke="#888" stroke-width="0.25" stroke-dasharray="2 1.5"';
    p.push(`<line x1="${KAGIT.w}" y1="0" x2="${KAGIT.w}" y2="${A4.h}" ${cizgi}/>`);
    p.push(`<line x1="0" y1="${KAGIT.h}" x2="${A4.w}" y2="${KAGIT.h}" ${cizgi}/>`);
    p.push(yazi(KAGIT.w + 1.2, 4.5, '✂', { boyut: 4, renk: '#888' }));
    p.push(yazi(3, KAGIT.h - 1.2, '✂', { boyut: 4, renk: '#888' }));
  }

  p.push('</svg>');
  return p.join('');
}
