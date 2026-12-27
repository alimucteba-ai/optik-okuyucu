// Küçük karekod (QR) üretici: bayt kipi, L düzeyi hata düzeltme, internetsiz çalışır.
const ECC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
const BLOK = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];

const hamModul = (v) => {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
};
const veriBayt = (v) => Math.floor(hamModul(v) / 8) - ECC[v] * BLOK[v];
const carp = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
function bolen(d) {
  const r = Array(d).fill(0); r[d - 1] = 1;
  let kok = 1;
  for (let i = 0; i < d; i++) { for (let j = 0; j < d; j++) { r[j] = carp(r[j], kok); if (j + 1 < d) r[j] ^= r[j + 1]; } kok = carp(kok, 2); }
  return r;
}
function kalan(veri, bol) {
  const r = bol.map(() => 0);
  for (const b of veri) { const f = b ^ r.shift(); r.push(0); bol.forEach((c, i) => { r[i] ^= carp(c, f); }); }
  return r;
}
function kodla(v, veri) {
  const nb = BLOK[v], el = ECC[v], ham = Math.floor(hamModul(v) / 8), kisaSay = nb - (ham % nb), kisa = Math.floor(ham / nb);
  const bol = bolen(el), bloklar = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = veri.slice(k, k + kisa - el + (i < kisaSay ? 0 : 1));
    k += d.length;
    const e = kalan(d, bol);
    if (i < kisaSay) d.push(0);
    bloklar.push(d.concat(e));
  }
  const s = [];
  for (let i = 0; i < bloklar[0].length; i++) bloklar.forEach((b, j) => { if (i !== kisa - el || j >= kisaSay) s.push(b[i]); });
  return s;
}
const MASKE = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

/** @returns {boolean[][]} true = siyah kare */
export function karekod(metin) {
  const bayt = [...new TextEncoder().encode(metin)];
  let v = 1;
  while (v <= 40 && 4 + (v < 10 ? 8 : 16) + bayt.length * 8 > veriBayt(v) * 8) v++;
  if (v > 40) throw new Error('Karekod için yazı çok uzun.');
  const bit = [];
  const ekle = (s, n) => { for (let i = n - 1; i >= 0; i--) bit.push((s >>> i) & 1); };
  ekle(4, 4); ekle(bayt.length, v < 10 ? 8 : 16); bayt.forEach((b) => ekle(b, 8));
  const kap = veriBayt(v) * 8;
  ekle(0, Math.min(4, kap - bit.length)); ekle(0, (8 - (bit.length % 8)) % 8);
  for (let p = 0xec; bit.length < kap; p ^= 0xec ^ 0x11) ekle(p, 8);
  const veri = [];
  for (let i = 0; i < bit.length; i += 8) veri.push(parseInt(bit.slice(i, i + 8).join(''), 2));

  const n = v * 4 + 17;
  const m = Array.from({ length: n }, () => Array(n).fill(false));
  const sabit = Array.from({ length: n }, () => Array(n).fill(false));
  const koy = (x, y, d) => { m[y][x] = Boolean(d); sabit[y][x] = true; };
  for (let i = 0; i < n; i++) { koy(6, i, i % 2 === 0); koy(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const u = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
      if (x >= 0 && x < n && y >= 0 && y < n) koy(x, y, u !== 2 && u !== 4);
    }
  }
  if (v > 1) {
    const say = Math.floor(v / 7) + 2, adim = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (say * 2 - 2)) * 2;
    const yer = [6];
    for (let p = n - 7; yer.length < say; p -= adim) yer.splice(1, 0, p);
    yer.forEach((cx, i) => yer.forEach((cy, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === say - 1) || (i === say - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) koy(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
  }
  const bicim = (maske) => {
    const d = (1 << 3) | maske; // L düzeyi
    let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, al = (i) => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) koy(8, i, al(i));
    koy(8, 7, al(6)); koy(8, 8, al(7)); koy(7, 8, al(8));
    for (let i = 9; i < 15; i++) koy(14 - i, 8, al(i));
    for (let i = 0; i < 8; i++) koy(n - 1 - i, 8, al(i));
    for (let i = 8; i < 15; i++) koy(8, n - 15 + i, al(i));
    koy(8, n - 8, true);
  };
  bicim(0);
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3), c = Math.floor(i / 3); koy(a, c, (b >>> i) & 1); koy(c, a, (b >>> i) & 1); }
  }
  const kod = kodla(v, veri);
  let i = 0;
  for (let sag = n - 1; sag >= 1; sag -= 2) {
    if (sag === 6) sag = 5;
    for (let d = 0; d < n; d++) for (let j = 0; j < 2; j++) {
      const x = sag - j, y = ((sag + 1) & 2) === 0 ? n - 1 - d : d;
      if (!sabit[y][x] && i < kod.length * 8) { m[y][x] = Boolean((kod[i >>> 3] >>> (7 - (i & 7))) & 1); i++; }
    }
  }
  const maskele = (k) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!sabit[y][x] && MASKE[k](x, y) === 0) m[y][x] = !m[y][x]; };
  let iyi = 0, enAz = Infinity;
  for (let k = 0; k < 8; k++) {
    maskele(k); bicim(k);
    const c = ceza(m, n);
    if (c < enAz) { enAz = c; iyi = k; }
    maskele(k);
  }
  maskele(iyi); bicim(iyi);
  return m;
}
function ceza(m, n) {
  let c = 0, siyah = 0;
  for (const al of [(a, b) => m[a][b], (a, b) => m[b][a]]) {
    for (let a = 0; a < n; a++) {
      let s = '', dizi = 1;
      for (let b = 0; b < n; b++) {
        s += al(a, b) ? '1' : '0';
        if (b && al(a, b) === al(a, b - 1)) { dizi++; if (dizi === 5) c += 3; else if (dizi > 5) c++; } else dizi = 1;
      }
      c += 40 * ((s.match(/(?=00001011101|10111010000)/g) || []).length);
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (m[y][x]) siyah++;
    if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) c += 3;
  }
  return c + 10 * Math.floor(Math.abs((siyah * 20) / (n * n) - 10));
}

/** Karekodu SVG olarak verir (4 karelik beyaz kenarla). */
export function karekodSvg(metin, sinif = '') {
  const m = karekod(metin), n = m.length + 8;
  const yol = m.map((s, y) => s.map((d, x) => (d ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');
  return `<svg class="${sinif}" viewBox="0 0 ${n} ${n}" role="img" aria-label="Plan linkinin karekodu" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${yol}"/></svg>`;
}
