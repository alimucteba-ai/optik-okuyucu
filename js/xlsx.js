// Ek kütüphane kullanmadan Excel (.xlsx) dosyası üretir.
// .xlsx, içinde birkaç XML dosyası bulunan bir ZIP arşividir. Burada en sade geçerli yapıyı kuruyoruz:
// çalışma sayfaları, kalın başlık biçimi, sütun genişlikleri ve dondurulmuş başlık satırı.

const kodla = new TextEncoder();

// ---------- ZIP (sıkıştırmasız) ----------

const CRC_TABLO = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bayt) {
  let c = 0xffffffff;
  for (let i = 0; i < bayt.length; i++) c = CRC_TABLO[(c ^ bayt[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zipOlustur(dosyalar) {
  const parcalar = [];
  const merkez = [];
  let ofset = 0;
  const simdi = new Date();
  const dosSaat = (simdi.getHours() << 11) | (simdi.getMinutes() << 5) | (simdi.getSeconds() >> 1);
  const dosTarih = ((simdi.getFullYear() - 1980) << 9) | ((simdi.getMonth() + 1) << 5) | simdi.getDate();

  for (const { ad, veri } of dosyalar) {
    const adB = kodla.encode(ad);
    const crc = crc32(veri);
    const yerel = new DataView(new ArrayBuffer(30));
    yerel.setUint32(0, 0x04034b50, true);
    yerel.setUint16(4, 20, true);         // sürüm
    yerel.setUint16(6, 0x0800, true);     // UTF-8 dosya adı
    yerel.setUint16(8, 0, true);          // sıkıştırma yok
    yerel.setUint16(10, dosSaat, true);
    yerel.setUint16(12, dosTarih, true);
    yerel.setUint32(14, crc, true);
    yerel.setUint32(18, veri.length, true);
    yerel.setUint32(22, veri.length, true);
    yerel.setUint16(26, adB.length, true);
    yerel.setUint16(28, 0, true);
    parcalar.push(new Uint8Array(yerel.buffer), adB, veri);

    const m = new DataView(new ArrayBuffer(46));
    m.setUint32(0, 0x02014b50, true);
    m.setUint16(4, 20, true);
    m.setUint16(6, 20, true);
    m.setUint16(8, 0x0800, true);
    m.setUint16(10, 0, true);
    m.setUint16(12, dosSaat, true);
    m.setUint16(14, dosTarih, true);
    m.setUint32(16, crc, true);
    m.setUint32(20, veri.length, true);
    m.setUint32(24, veri.length, true);
    m.setUint16(28, adB.length, true);
    m.setUint32(42, ofset, true);
    merkez.push(new Uint8Array(m.buffer), adB);
    ofset += 30 + adB.length + veri.length;
  }

  const merkezBoyut = merkez.reduce((t, b) => t + b.length, 0);
  const son = new DataView(new ArrayBuffer(22));
  son.setUint32(0, 0x06054b50, true);
  son.setUint16(8, dosyalar.length, true);
  son.setUint16(10, dosyalar.length, true);
  son.setUint32(12, merkezBoyut, true);
  son.setUint32(16, ofset, true);
  return new Blob([...parcalar, ...merkez, new Uint8Array(son.buffer)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

// ---------- XLSX ----------

const xmlKacis = (s) => String(s)
  // XML'de izin verilmeyen kontrol karakterlerini at
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function sutunHarfi(i) {
  let s = '';
  for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
}

/** Excel'in kabul ettiği sayfa adı: en çok 31 karakter, []:*?/\ yok, benzersiz. */
function sayfaAdi(ad, kullanilan) {
  let s = String(ad).replace(/[[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Sayfa';
  let n = 2;
  const kok = s;
  while (kullanilan.has(s.toLowerCase())) s = `${kok.slice(0, 28)} ${n++}`;
  kullanilan.add(s.toLowerCase());
  return s;
}

/**
 * Hücre: string | number | null | { v: string|number, kalin?: true }
 * @param {{ad: string, satirlar: any[][], genislikler?: number[], dondur?: number}[]} sayfalar
 *        dondur: üstte sabit kalacak satır sayısı
 * @returns {Blob}
 */
export function xlsxOlustur(sayfalar) {
  const kullanilan = new Set();
  const adlar = sayfalar.map((s) => sayfaAdi(s.ad, kullanilan));

  const sayfaXml = (s) => {
    const satirlar = s.satirlar.map((satir, r) => {
      const hucreler = satir.map((h, c) => {
        if (h == null || h === '') return '';
        const o = typeof h === 'object' ? h : { v: h };
        const ref = `${sutunHarfi(c)}${r + 1}`;
        const stil = o.kalin ? ' s="1"' : '';
        if (typeof o.v === 'number' && Number.isFinite(o.v)) return `<c r="${ref}"${stil}><v>${o.v}</v></c>`;
        return `<c r="${ref}"${stil} t="inlineStr"><is><t xml:space="preserve">${xmlKacis(o.v)}</t></is></c>`;
      }).join('');
      return `<row r="${r + 1}">${hucreler}</row>`;
    }).join('');
    const sutunlar = s.genislikler?.length
      ? `<cols>${s.genislikler.map((g, i) => `<col min="${i + 1}" max="${i + 1}" width="${g}" customWidth="1"/>`).join('')}</cols>`
      : '';
    const dondur = s.dondur
      ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${s.dondur}" topLeftCell="A${s.dondur + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      : '';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + `${dondur}${sutunlar}<sheetData>${satirlar}</sheetData></worksheet>`;
  };

  const dosyalar = [
    {
      ad: '[Content_Types].xml',
      metin: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        + '<Default Extension="xml" ContentType="application/xml"/>'
        + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
        + sayfalar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
        + '</Types>',
    },
    {
      ad: '_rels/.rels',
      metin: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        + '</Relationships>',
    },
    {
      ad: 'xl/workbook.xml',
      metin: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        + `<sheets>${adlar.map((a, i) => `<sheet name="${xmlKacis(a)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>`
        + '</workbook>',
    },
    {
      ad: 'xl/_rels/workbook.xml.rels',
      metin: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        + sayfalar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
        + `<Relationship Id="rId${sayfalar.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
        + '</Relationships>',
    },
    {
      ad: 'xl/styles.xml',
      metin: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
        + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
        + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
        + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
        + '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
        + '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>'
        + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
        + '</styleSheet>',
    },
    ...sayfalar.map((s, i) => ({ ad: `xl/worksheets/sheet${i + 1}.xml`, metin: sayfaXml(s) })),
  ];

  return zipOlustur(dosyalar.map((d) => ({ ad: d.ad, veri: kodla.encode(d.metin) })));
}
