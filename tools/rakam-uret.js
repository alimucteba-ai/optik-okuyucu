// Yapay rakam üretici: el yazısı kalem hareketi şablonları + bilgisayardaki el yazısı/basılı yazı tipleri,
// rastgele eğiklik, kalınlık, en-boy, bozulma ile. Çıktı, uygulamanın kullandığı 28x28 biçimindedir
// (rakamNormalle ile aynı işlem) — böylece eğitim ve kullanım aynı görüntüyü görür.
import { rakamNormalle, BOYUT } from '../js/rakam.js';

const p = new URLSearchParams(location.search);
const ADET = Number(p.get('adet') || 6000);
const durum = document.getElementById('durum');

let s = Number(p.get('tohum') || 12345) >>> 0;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const ara = (a, b) => a + rnd() * (b - a);
const normal = () => { let t = 0; for (let i = 0; i < 6; i++) t += rnd(); return (t - 3) / 1.0; };

// ---- Kalem şablonları (birim kutu: x 0..1, y 0..1 aşağı doğru) ----
const yay = (cx, cy, rx, ry, a0, a1, n = 14) => Array.from({ length: n }, (_, i) => {
  const a = ((a0 + ((a1 - a0) * i) / (n - 1)) * Math.PI) / 180;
  return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
});
const SABLON = {
  0: [
    [yay(0.5, 0.5, 0.3, 0.46, -90, 275, 20)],
    [yay(0.5, 0.5, 0.25, 0.46, -100, 260, 20)],
    [yay(0.5, 0.5, 0.36, 0.42, -80, 290, 20)],
  ],
  1: [
    [[[0.5, 0.03], [0.5, 0.97]]],
    [[[0.28, 0.28], [0.52, 0.03], [0.52, 0.97]]],
    [[[0.25, 0.3], [0.52, 0.03], [0.52, 0.97]], [[0.28, 0.97], [0.76, 0.97]]],
    [[[0.55, 0.03], [0.45, 0.97]]],
    [[[0.35, 0.2], [0.55, 0.03], [0.5, 0.97]]],
  ],
  2: [
    [[...yay(0.5, 0.3, 0.3, 0.26, -170, 25, 12), [0.2, 0.95], [0.85, 0.95]]],
    [[...yay(0.5, 0.3, 0.28, 0.27, -160, 40, 12), [0.18, 0.93], [0.4, 0.86], [0.62, 0.95], [0.85, 0.92]]],
    [[...yay(0.48, 0.28, 0.3, 0.25, -190, 10, 12), [0.55, 0.6], [0.15, 0.95], [0.8, 0.95]]],
  ],
  3: [
    [[...yay(0.45, 0.27, 0.28, 0.23, -160, 90, 12), ...yay(0.45, 0.73, 0.32, 0.25, -90, 160, 12)]],
    [[[0.2, 0.05], [0.75, 0.05], [0.42, 0.42], ...yay(0.45, 0.7, 0.32, 0.27, -80, 160, 12)]],
    [[...yay(0.48, 0.27, 0.3, 0.24, -170, 80, 12), [0.38, 0.5], ...yay(0.46, 0.72, 0.33, 0.26, -95, 150, 12)]],
    [[...yay(0.5, 0.22, 0.25, 0.18, -170, 90, 10), ...yay(0.48, 0.66, 0.32, 0.31, -90, 165, 12)]],
    [[...yay(0.45, 0.3, 0.27, 0.27, -180, 85, 12), ...yay(0.45, 0.76, 0.28, 0.2, -95, 170, 10)]],
    [[[0.25, 0.08], [0.55, 0.0], [0.72, 0.18], [0.45, 0.45], [0.75, 0.62], [0.68, 0.9], [0.4, 0.98], [0.2, 0.85]]],
  ],
  4: [
    [[[0.68, 0.97], [0.68, 0.03], [0.12, 0.68], [0.88, 0.68]]],
    [[[0.3, 0.03], [0.18, 0.62], [0.85, 0.62]], [[0.7, 0.15], [0.68, 0.97]]],
    [[[0.25, 0.05], [0.22, 0.45], [0.35, 0.6], [0.55, 0.6], [0.72, 0.48]], [[0.75, 0.05], [0.74, 0.97]]],
    [[[0.25, 0.05], [0.2, 0.5], [0.4, 0.62], [0.75, 0.55], [0.75, 0.05], [0.75, 0.97]]],
    [[[0.22, 0.05], [0.22, 0.55], [0.8, 0.55]], [[0.7, 0.05], [0.7, 0.97]]],
    // Açık "4" (sol kol uzun, sağ kol kısa) ve "u" biçimli 4 — Türkiye'de yaygın el yazısı
    [[[0.3, 0.0], [0.22, 0.72], [0.35, 0.8], [0.85, 0.74]], [[0.7, 0.42], [0.72, 1.0]]],
    [[[0.25, 0.0], [0.22, 0.85], [0.45, 0.82], [0.7, 0.7]], [[0.72, 0.45], [0.74, 1.0]]],
    [[[0.2, 0.0], [0.22, 0.75], [0.45, 0.95], [0.7, 0.85], [0.78, 0.6], [0.78, 0.25]]],
    [[[0.2, 0.05], [0.2, 0.7], [0.45, 0.92], [0.72, 0.8], [0.78, 0.35], [0.8, 1.0]]],
    [[[0.22, 0.1], [0.25, 0.75], [0.5, 0.82], [0.8, 0.6]], [[0.78, 0.2], [0.78, 0.9]]],
  ],
  5: [
    [[[0.3, 0.05], [0.25, 0.45], ...yay(0.48, 0.68, 0.3, 0.27, -140, 150, 12)], [[0.3, 0.05], [0.8, 0.05]]],
    [[[0.78, 0.05], [0.3, 0.05], [0.25, 0.43], ...yay(0.48, 0.69, 0.32, 0.27, -130, 155, 12)]],
    [[[0.3, 0.08], [0.28, 0.45], ...yay(0.5, 0.68, 0.3, 0.27, -150, 140, 12)], [[0.32, 0.07], [0.78, 0.03]]],
  ],
  6: [
    [[[0.72, 0.05], [0.45, 0.22], [0.24, 0.55], ...yay(0.5, 0.72, 0.27, 0.24, 180, 530, 16)]],
    [[[0.65, 0.03], [0.3, 0.4], [0.24, 0.72], [0.4, 0.95], [0.65, 0.92], [0.75, 0.72], [0.55, 0.52], [0.28, 0.65]]],
    [[[0.55, 0.03], [0.3, 0.45], [0.28, 0.85], [0.5, 0.95], [0.72, 0.8], [0.62, 0.58], [0.35, 0.62]]],
    // "b" gibi yazılan 6: dik sol kol, altta küçük halka
    [[[0.35, 0.0], [0.25, 0.5], [0.25, 0.9], [0.45, 0.98], [0.7, 0.85], [0.65, 0.6], [0.4, 0.6], [0.27, 0.75]]],
    [[[0.4, 0.0], [0.3, 0.45], [0.28, 0.95], [0.6, 0.97], [0.75, 0.75], [0.55, 0.55], [0.3, 0.65]]],
    [[[0.3, 0.02], [0.28, 0.95], [0.55, 0.95], [0.72, 0.78], [0.6, 0.6], [0.32, 0.7]]],
  ],
  7: [
    [[[0.15, 0.05], [0.85, 0.05], [0.4, 0.97]]],
    [[[0.15, 0.05], [0.85, 0.05], [0.45, 0.97]], [[0.32, 0.5], [0.78, 0.5]]],
    [[[0.15, 0.2], [0.18, 0.05], [0.85, 0.05], [0.5, 0.97]]],
    [[[0.15, 0.08], [0.82, 0.05], [0.62, 0.5], [0.55, 0.97]]],
  ],
  8: [
    [[[0.5, 0.5], [0.25, 0.3], [0.48, 0.04], [0.74, 0.27], [0.5, 0.5], [0.22, 0.73], [0.5, 0.96], [0.78, 0.73], [0.5, 0.5]]],
    [yay(0.5, 0.26, 0.22, 0.22, 0, 365, 14), yay(0.5, 0.72, 0.28, 0.25, -90, 270, 14)],
    [[[0.7, 0.12], [0.45, 0.04], [0.28, 0.22], [0.7, 0.68], [0.55, 0.96], [0.28, 0.8], [0.68, 0.32], [0.62, 0.1]]],
  ],
  9: [
    [[...yay(0.5, 0.3, 0.28, 0.26, 0, 365, 16), [0.78, 0.6], [0.72, 0.97]]],
    [[...yay(0.48, 0.28, 0.27, 0.24, 10, 370, 16), [0.75, 0.65], [0.6, 0.92], [0.35, 0.95]]],
    [yay(0.48, 0.28, 0.28, 0.25, 0, 360, 16), [[0.76, 0.2], [0.74, 0.97]]],
  ],
};

function catmull(noktalar, adim = 6) {
  if (noktalar.length < 3) return noktalar;
  const c = [];
  for (let i = 0; i < noktalar.length - 1; i++) {
    const p0 = noktalar[Math.max(0, i - 1)], p1 = noktalar[i], p2 = noktalar[i + 1], p3 = noktalar[Math.min(noktalar.length - 1, i + 2)];
    for (let k = 0; k < adim; k++) {
      const t = k / adim, t2 = t * t, t3 = t2 * t;
      c.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  c.push(noktalar[noktalar.length - 1]);
  return c;
}

const TUVAL = 96;
const tuval = document.createElement('canvas');
tuval.width = tuval.height = TUVAL;
const ctx = tuval.getContext('2d', { willReadFrequently: true });

function donusum() {
  // Eğiklik (italik), dönme, en-boy, ölçek
  const aci = normal() * 0.12, egik = ara(-0.35, 0.25), en = ara(0.55, 1.25), boy = ara(48, 66);
  return { aci, egik, en, boy };
}

function sablonCiz(rakam) {
  const stiller = SABLON[rakam];
  const stil = stiller[Math.floor(rnd() * stiller.length)];
  const d = donusum();
  // Yumuşak rastgele bozulma alanı
  const f = [1, 2].map(() => ({ ax: normal() * 0.03, ay: normal() * 0.03, fx: ara(2, 5), fy: ara(2, 5), px: rnd() * 6, py: rnd() * 6 }));
  const boz = ([x, y]) => [x + f.reduce((t, q) => t + q.ax * Math.sin(q.fy * y + q.py), 0), y + f.reduce((t, q) => t + q.ay * Math.sin(q.fx * x + q.px), 0)];
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, TUVAL, TUVAL);
  ctx.save();
  ctx.translate(TUVAL / 2, TUVAL / 2);
  ctx.rotate(d.aci);
  ctx.transform(1, 0, d.egik, 1, 0, 0);
  ctx.scale(d.boy * d.en * 0.75, d.boy);
  ctx.translate(-0.5, -0.5);
  ctx.strokeStyle = '#000';
  ctx.lineWidth = ara(0.05, 0.24);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const cizgi of stil) {
    const seyrek = cizgi.length < 12;
    const nk = cizgi.map(([x, y]) => (seyrek ? [x + normal() * 0.035, y + normal() * 0.03] : [x, y])).map(boz);
    const egri = seyrek ? catmull(nk) : nk;
    ctx.beginPath();
    egri.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  // Kopukluk: fotoğrafta soluk kalan ya da çizgi silinirken kesilen kalem izi
  if (rnd() < 0.25) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = ara(0.03, 0.07);
    const x = ara(0.1, 0.9), y = ara(0.1, 0.9), a = rnd() * Math.PI;
    ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 0.15, y - Math.sin(a) * 0.15); ctx.lineTo(x + Math.cos(a) * 0.15, y + Math.sin(a) * 0.15); ctx.stroke();
  }
  ctx.restore();
}

const EL_TIPLERI = ['Ink Free', 'Segoe Print', 'Segoe Script', 'Comic Sans MS', 'Bradley Hand ITC', 'Freestyle Script',
  'French Script MT', 'Gigi', 'Kristen ITC', 'Juice ITC', 'Lucida Handwriting', 'Mistral', 'Viner Hand ITC', 'Tempus Sans ITC',
  'Script MT Bold', 'Edwardian Script ITC'];
const BASILI = ['Arial', 'Calibri', 'Times New Roman', 'Verdana', 'Georgia', 'Segoe UI', 'Tahoma', 'Courier New', 'Consolas', 'Cambria'];

function varMi(tip) {
  const c = document.createElement('canvas').getContext('2d');
  const olc = (f) => { c.font = `40px ${f}`; return c.measureText('0123456789').width; };
  return olc(`"${tip}", monospace`) !== olc('monospace') || olc(`"${tip}", serif`) !== olc('serif');
}

let TIPLER = [];
function yaziCiz(rakam) {
  const tip = TIPLER[Math.floor(rnd() * TIPLER.length)];
  const d = donusum();
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, TUVAL, TUVAL);
  ctx.save();
  ctx.translate(TUVAL / 2, TUVAL / 2);
  ctx.rotate(d.aci * 0.7);
  ctx.transform(1, 0, d.egik * 0.6, 1, 0, 0);
  ctx.scale(d.en * 0.9 + 0.2, 1);
  ctx.font = `${d.boy * 1.1}px "${tip}"`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  ctx.fillText(String(rakam), 0, 0);
  if (rnd() < 0.5) { ctx.strokeStyle = '#000'; ctx.lineWidth = ara(1, 9); ctx.strokeText(String(rakam), 0, 0); }
  ctx.restore();
}

function ornek(rakam) {
  if (rnd() < 0.55) sablonCiz(rakam); else yaziCiz(rakam);
  const v = ctx.getImageData(0, 0, TUVAL, TUVAL).data;
  const esik = ara(90, 190);
  let x0 = TUVAL, y0 = TUVAL, x1 = -1, y1 = -1;
  const m = new Uint8Array(TUVAL * TUVAL);
  for (let i = 0; i < TUVAL * TUVAL; i++) if (v[i * 4] < esik) {
    m[i] = 1;
    const x = i % TUVAL, y = (i / TUVAL) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return null;
  // Küçük lekeler / kopukluk
  if (rnd() < 0.15) for (let k = 0; k < 3; k++) { const x = x0 + Math.floor(rnd() * (x1 - x0 + 1)), y = y0 + Math.floor(rnd() * (y1 - y0 + 1)); m[y * TUVAL + x] = 1; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const kirp = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) kirp[y * w + x] = m[(y0 + y) * TUVAL + x0 + x];
  return rakamNormalle(kirp, w, h);
}

async function calistir() {
  await document.fonts.ready;
  TIPLER = [...EL_TIPLERI, ...BASILI].filter(varMi);
  durum.textContent = `Yazı tipleri: ${TIPLER.join(', ')}`;
  const n = ADET * 10;
  const X = new Uint8Array(n * BOYUT * BOYUT);
  const Y = new Uint8Array(n);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const r = i % 10;
    const g = ornek(r);
    if (!g) continue;
    for (let j = 0; j < g.length; j++) X[k * 784 + j] = Math.round(g[j] * 255);
    Y[k] = r;
    k++;
    if (i % 5000 === 0) { durum.textContent = `${i}/${n}`; await new Promise((c) => setTimeout(c)); }
  }
  // Önizleme
  const on = document.createElement('canvas');
  on.width = 28 * 40; on.height = 28 * 10;
  const oc = on.getContext('2d');
  const img = oc.createImageData(on.width, on.height);
  for (let r = 0; r < 10; r++) for (let c = 0; c < 40; c++) {
    const idx = c * 10 + r;
    for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) {
      const v = 255 - X[idx * 784 + y * 28 + x];
      const o = ((r * 28 + y) * on.width + c * 28 + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = v; img.data[o + 3] = 255;
    }
  }
  oc.putImageData(img, 0, 0);
  on.style.width = '1120px';
  document.getElementById('ornek').appendChild(on);
  if (p.get('kaydet') !== '0') {
    const govde = new Uint8Array(k * 785);
    for (let i = 0; i < k; i++) { govde[i * 785] = Y[i]; govde.set(X.subarray(i * 784, (i + 1) * 784), i * 785 + 1); }
    const r = await fetch(`/__kaydet?ad=${p.get('ad') || 'rakamlar.bin'}`, { method: 'POST', body: govde });
    durum.textContent = `${k} örnek kaydedildi: ${await r.text()} — yazı tipleri: ${TIPLER.length}`;
  } else durum.textContent = `${k} örnek (kaydedilmedi)`;
  window.BITTI = true;
}
calistir().catch((e) => { durum.textContent = `HATA ${e.message}`; console.error(e); window.BITTI = 'hata'; });
