// Öğrenci listesini Excel (.xlsx) veya CSV dosyasından okur.
// Ek kütüphane kullanmaz: .xlsx aslında içinde XML dosyaları olan bir ZIP arşividir.

import { FORM } from './layout.js';

// ---------- Okul numarası ----------

/**
 * Okul numarasını kâğıttaki biçime getirir: "58" → "0058".
 * @returns {{no?:string, hata?:string}}
 */
export function noDuzelt(ham) {
  let s = String(ham ?? '').trim().replace(/\s+/g, '');
  if (!s) return { hata: 'Okul no boş' };
  if (/^\d+[.,]0+$/.test(s)) s = s.replace(/[.,]0+$/, ''); // Excel'in "58.0" yazması
  if (!/^\d+$/.test(s)) return { hata: `Okul no sayı değil: "${String(ham).trim()}"` };
  s = s.replace(/^0+(?=\d)/, '');
  if (s.length > FORM.haneSayisi) return { hata: `Okul no ${FORM.haneSayisi} haneden uzun: ${s}` };
  return { no: s.padStart(FORM.haneSayisi, '0') };
}

// ---------- Dosya okuma ----------

/** Dosyayı satırlara (her satır bir hücre dizisi) çevirir. */
export async function dosyaSatirlari(dosya) {
  const ad = dosya.name.toLowerCase();
  const bayt = new Uint8Array(await dosya.arrayBuffer());
  if (ad.endsWith('.xls')) {
    throw new Error('Eski Excel biçimi (.xls) desteklenmiyor. Dosyayı Excel\'de açıp "Farklı Kaydet" ile ".xlsx" veya "CSV" olarak kaydedin.');
  }
  // .xlsx dosyaları "PK" ile başlar (ZIP)
  if (ad.endsWith('.xlsx') || (bayt[0] === 0x50 && bayt[1] === 0x4b)) return xlsxOku(bayt);
  return csvOku(bayt);
}

// ---------- CSV ----------

function metneCevir(bayt) {
  // Önce UTF-8 dene; olmazsa Türkçe Windows kodlaması (Excel'in Türkçe CSV'si genelde böyledir).
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bayt).replace(/^﻿/, '');
  } catch {
    return new TextDecoder('windows-1254').decode(bayt);
  }
}

export function csvOku(bayt) {
  const metin = typeof bayt === 'string' ? bayt : metneCevir(bayt);
  const ilkSatir = metin.split(/\r?\n/).find((s) => s.trim()) || '';
  const ayirici = [';', '\t', ','].map((a) => [a, ilkSatir.split(a).length]).sort((x, y) => y[1] - x[1])[0][0];

  const satirlar = [];
  let satir = [], hucre = '', tirnak = false;
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i];
    if (tirnak) {
      if (c === '"' && metin[i + 1] === '"') { hucre += '"'; i++; }
      else if (c === '"') tirnak = false;
      else hucre += c;
    } else if (c === '"') tirnak = true;
    else if (c === ayirici) { satir.push(hucre); hucre = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && metin[i + 1] === '\n') i++;
      satir.push(hucre); satirlar.push(satir); satir = []; hucre = '';
    } else hucre += c;
  }
  if (hucre || satir.length) { satir.push(hucre); satirlar.push(satir); }
  return satirlar;
}

// ---------- XLSX ----------

async function zipAc(bayt) {
  const v = new DataView(bayt.buffer, bayt.byteOffset, bayt.byteLength);
  let eocd = -1;
  for (let i = bayt.length - 22; i >= Math.max(0, bayt.length - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Dosya okunamadı (geçerli bir Excel dosyası değil).');
  const adet = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dosyalar = new Map();
  const cozucu = new TextDecoder();
  for (let i = 0; i < adet; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const yontem = v.getUint16(p + 10, true);
    const sikisikBoyut = v.getUint32(p + 20, true);
    const adUz = v.getUint16(p + 28, true);
    const ekUz = v.getUint16(p + 30, true);
    const yorumUz = v.getUint16(p + 32, true);
    const yerel = v.getUint32(p + 42, true);
    const ad = cozucu.decode(bayt.subarray(p + 46, p + 46 + adUz));
    dosyalar.set(ad, { yontem, sikisikBoyut, yerel });
    p += 46 + adUz + ekUz + yorumUz;
  }
  return async (ad) => {
    const g = dosyalar.get(ad);
    if (!g) return null;
    const bas = g.yerel + 30 + v.getUint16(g.yerel + 26, true) + v.getUint16(g.yerel + 28, true);
    const veri = bayt.subarray(bas, bas + g.sikisikBoyut);
    if (g.yontem === 0) return cozucu.decode(veri);
    if (g.yontem !== 8) throw new Error('Excel dosyası desteklenmeyen biçimde sıkıştırılmış.');
    const akis = new Blob([veri]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(akis).text();
  };
}

const xml = (metin) => new DOMParser().parseFromString(metin, 'application/xml');
const etiketler = (d, ad) => Array.from(d.getElementsByTagNameNS('*', ad));

function sutunNo(ref) {
  const harf = ref.replace(/\d+$/, '');
  let n = 0;
  for (const c of harf) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

export async function xlsxOku(bayt) {
  const oku = await zipAc(bayt);

  // İlk çalışma sayfasının dosya yolunu bul
  let sayfaYolu = 'xl/worksheets/sheet1.xml';
  const wb = await oku('xl/workbook.xml');
  const rels = await oku('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const ilk = etiketler(xml(wb), 'sheet')[0];
    const rid = ilk && (ilk.getAttribute('r:id') || ilk.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
    const hedef = etiketler(xml(rels), 'Relationship').find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target');
    if (hedef) sayfaYolu = hedef.startsWith('/') ? hedef.slice(1) : `xl/${hedef}`;
  }

  const paylasilan = [];
  const ss = await oku('xl/sharedStrings.xml');
  if (ss) {
    for (const si of etiketler(xml(ss), 'si')) {
      paylasilan.push(etiketler(si, 't').map((t) => t.textContent).join(''));
    }
  }

  const sayfa = await oku(sayfaYolu);
  if (!sayfa) throw new Error('Excel dosyasında çalışma sayfası bulunamadı.');
  const satirlar = [];
  for (const row of etiketler(xml(sayfa), 'row')) {
    const satir = [];
    for (const c of etiketler(row, 'c')) {
      const ref = c.getAttribute('r');
      const sutun = ref ? sutunNo(ref) : satir.length;
      const tur = c.getAttribute('t');
      const v = etiketler(c, 'v')[0]?.textContent ?? '';
      let deger;
      if (tur === 's') deger = paylasilan[Number(v)] ?? '';
      else if (tur === 'inlineStr') deger = etiketler(c, 't').map((t) => t.textContent).join('');
      else deger = v;
      satir[sutun] = deger;
    }
    satirlar.push(Array.from(satir, (h) => h ?? ''));
  }
  return satirlar;
}

// ---------- Satırlardan öğrenci listesine ----------

const sadelestir = (s) => String(s ?? '')
  .toLocaleLowerCase('tr')
  .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
  .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
  .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

const BASLIK = {
  no: /^(okul ?no|okul ?numarasi|ogrenci ?no|ogrenci ?numarasi|numara|numarasi|no|okul ?nu)$/,
  ad: /^(ad|adi|isim|ismi|ogrenci ?adi)$/,
  soyad: /^(soyad|soyadi|soy ?ad|soy ?adi|soyisim|soyismi)$/,
  adSoyad: /^(ad ?soyad|adi ?soyadi|ad ?soyadi|adi ?soyad|isim ?soyisim|ogrenci ?adi ?soyadi)$/,
};

function basligiBul(satirlar) {
  for (let i = 0; i < Math.min(15, satirlar.length); i++) {
    const s = satirlar[i].map(sadelestir);
    const bul = (re) => s.findIndex((h) => re.test(h));
    const no = bul(BASLIK.no);
    if (no < 0) continue;
    const adSoyad = bul(BASLIK.adSoyad);
    const ad = bul(BASLIK.ad);
    const soyad = bul(BASLIK.soyad);
    if (ad >= 0 && soyad >= 0) return { satir: i, no, ad, soyad };
    if (adSoyad >= 0) return { satir: i, no, adSoyad };
  }
  return null;
}

/**
 * @returns {{ogrenciler:{no,ad,soyad,satir}[], hatalar:{satir:number,mesaj:string}[], basliksiz:boolean}}
 */
export function ogrencileriCoz(satirlar) {
  const baslik = basligiBul(satirlar);
  const sutun = baslik || { satir: -1, no: 0, ad: 1, soyad: 2 };
  const ogrenciler = [];
  const hatalar = [];
  const gorulen = new Map();

  for (let i = sutun.satir + 1; i < satirlar.length; i++) {
    const s = satirlar[i];
    const satirNo = i + 1; // Excel'deki satır numarası
    if (!s.some((h) => String(h).trim())) continue; // boş satır

    let ad, soyad;
    if (sutun.adSoyad != null) {
      const parcalar = String(s[sutun.adSoyad] ?? '').trim().split(/\s+/).filter(Boolean);
      soyad = parcalar.length > 1 ? parcalar.pop() : '';
      ad = parcalar.join(' ');
    } else {
      ad = String(s[sutun.ad] ?? '').trim().replace(/\s+/g, ' ');
      soyad = String(s[sutun.soyad] ?? '').trim().replace(/\s+/g, ' ');
    }

    const n = noDuzelt(s[sutun.no]);
    // Başlık bulunamadıysa ve ilk satır sayı değilse, o satır başlıktır: atla.
    if (!baslik && i === 0 && n.hata) continue;
    if (n.hata) { hatalar.push({ satir: satirNo, mesaj: n.hata }); continue; }
    if (!ad && !soyad) { hatalar.push({ satir: satirNo, mesaj: `${n.no} numaralı öğrencinin adı yok` }); continue; }
    if (gorulen.has(n.no)) {
      hatalar.push({ satir: satirNo, mesaj: `${n.no} numarası ${gorulen.get(n.no)}. satırda da var` });
      continue;
    }
    gorulen.set(n.no, satirNo);
    ogrenciler.push({ no: n.no, ad, soyad, satir: satirNo });
  }
  return { ogrenciler, hatalar, basliksiz: !baslik };
}
