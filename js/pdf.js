// Cevap kâğıdından PDF dosyası üretir (internet ve ek kütüphane gerekmez).
// Sayfa 300 DPI gri tonlu bir görüntü olarak çizilir ve PDF'e kayıpsız gömülür.
// Aynı sayfa birden fazla kez istenirse görüntü PDF içinde bir kez saklanır.

const DPI = 300;
const MM_PT = 72 / 25.4; // 1 mm = 2.8346 pt

/** SVG metnini verilen piksel boyutunda gri tonlu bayt dizisine çevirir. */
async function svgGriPiksel(svgMetni, w, h) {
  const url = URL.createObjectURL(new Blob([svgMetni], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const tuval = document.createElement('canvas');
    tuval.width = w;
    tuval.height = h;
    const ctx = tuval.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const veri = ctx.getImageData(0, 0, w, h).data;
    const gri = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < gri.length; i++, j += 4) {
      gri[i] = (veri[j] * 299 + veri[j + 1] * 587 + veri[j + 2] * 114) / 1000;
    }
    tuval.width = tuval.height = 0; // belleği bırak
    return gri;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function sikistir(bayt) {
  if (typeof CompressionStream === 'undefined') return null;
  const akis = new Blob([bayt]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(akis).arrayBuffer());
}

/**
 * @param {(boyut:{genislik:string,yukseklik:string}) => string} svgUret  sayfa SVG'sini üreten fonksiyon
 * @param {number} sayfaSayisi  PDF'teki (aynı) sayfa sayısı
 * @param {{w:number,h:number}} sayfaMm  sayfa boyutu (mm)
 * @returns {Promise<Blob>}
 */
export async function pdfUret(svgUret, sayfaSayisi, sayfaMm) {
  const wPx = Math.round((sayfaMm.w / 25.4) * DPI);
  const hPx = Math.round((sayfaMm.h / 25.4) * DPI);
  const gri = await svgGriPiksel(svgUret({ genislik: `${wPx}`, yukseklik: `${hPx}` }), wPx, hPx);
  const sikisik = await sikistir(gri);

  const wPt = (sayfaMm.w * MM_PT).toFixed(2);
  const hPt = (sayfaMm.h * MM_PT).toFixed(2);
  const kodla = new TextEncoder();
  const parcalar = [];
  const ofsetler = [];
  let uzunluk = 0;
  const ekle = (x) => {
    const b = typeof x === 'string' ? kodla.encode(x) : x;
    parcalar.push(b);
    uzunluk += b.length;
  };
  const nesne = (no, govde) => {
    ofsetler[no] = uzunluk;
    ekle(`${no} 0 obj\n`);
    govde();
    ekle('\nendobj\n');
  };

  const ilkSayfa = 5;
  const sayfaNolari = Array.from({ length: sayfaSayisi }, (_, i) => ilkSayfa + i);

  ekle('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  nesne(1, () => ekle('<< /Type /Catalog /Pages 2 0 R >>'));
  nesne(2, () => ekle(`<< /Type /Pages /Kids [${sayfaNolari.map((n) => `${n} 0 R`).join(' ')}] /Count ${sayfaSayisi} >>`));
  nesne(3, () => {
    const veri = sikisik || gri;
    const filtre = sikisik ? ' /Filter /FlateDecode' : '';
    ekle(`<< /Type /XObject /Subtype /Image /Width ${wPx} /Height ${hPx} /ColorSpace /DeviceGray /BitsPerComponent 8${filtre} /Length ${veri.length} >>\nstream\n`);
    ekle(veri);
    ekle('\nendstream');
  });
  const icerik = `q ${wPt} 0 0 ${hPt} 0 0 cm /Im0 Do Q`;
  nesne(4, () => ekle(`<< /Length ${icerik.length} >>\nstream\n${icerik}\nendstream`));
  for (const n of sayfaNolari) {
    nesne(n, () => ekle(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 3 0 R >> >> /Contents 4 0 R >>`));
  }

  const xrefOfset = uzunluk;
  const toplam = ilkSayfa + sayfaSayisi;
  let xref = `xref\n0 ${toplam}\n0000000000 65535 f \n`;
  for (let i = 1; i < toplam; i++) xref += `${String(ofsetler[i]).padStart(10, '0')} 00000 n \n`;
  ekle(xref);
  ekle(`trailer\n<< /Size ${toplam} /Root 1 0 R >>\nstartxref\n${xrefOfset}\n%%EOF\n`);

  return new Blob(parcalar, { type: 'application/pdf' });
}
