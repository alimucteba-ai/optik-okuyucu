// ZipGrade'den indirilen sonuç dosyalarını (CSV / Excel) çözer.
//
// ZipGrade'in "Full Format (with student responses)" dışa aktarımının başlığı şöyledir:
//   QuizName, QuizClass, FirstName, LastName, StudentID, CustomID, Earned Points, Possible Points,
//   PercentCorrect, QuizCreated, DataExported, Key Version, Stu1, PriKey1, Points1, Mark1, Stu2, ...
// Sütunlar sabit sıraya göre değil, başlık adlarına göre bulunur; başka adlar da tanınır (aşağıdaki SUTUN).
// Bir dosyada birden çok sınav olabilir: satırlar sınav adı + tarihe göre gruplanır.
// Boş cevap "" olarak, birden çok işaret "BC" gibi gelir (uygulamadaki biçimle aynı).

import { noDuzelt } from './import.js';

/** Başlık hücresini karşılaştırmaya hazırlar: "Earned Points" → "earnedpoints", "Öğrenci No" → "ogrencino". */
const sade = (s) => String(s ?? '')
  .toLocaleLowerCase('tr')
  .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
  .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
  .replace(/[^a-z0-9]/g, '');

const SUTUN = {
  sinavAd: /^(quizname|quiz|quiztitle|examname|testname|sinav|sinavadi)$/,
  sinif: /^(quizclass|class|classname|sinif|sube)$/,
  tarih: /^(quizcreated|quizdate|date|created|examdate|tarih|sinavtarihi)$/,
  ad: /^(firstname|first|givenname|ad|adi|isim)$/,
  soyad: /^(lastname|last|surname|familyname|soyad|soyadi|soyisim)$/,
  adSoyad: /^(name|studentname|fullname|adsoyad|adisoyadi|ogrenci|ogrenciadi)$/,
  no: /^(studentid|zipgradeid|studentnumber|studentno|ogrencino|okulno|numara|no)$/,
  noAlt: /^(customid|externalid|exstudentid)$/,
  puan: /^(earnedpoints|earned|score|points|totalpoints|puan)$/,
  toplam: /^(possiblepoints|possible|maxpoints|outof|toplampuan)$/,
  yuzde: /^(percentcorrect|percent|percentage|pct|yuzde)$/,
  kitapcik: /^(keyversion|version|form|kitapcik|booklet)$/,
};
const CEVAP = /^(stu|q|question|soru|answer|ans|resp|response|cevap)(\d+)$/;
const ANAHTAR = /^(prikey|key|primarykey|correct|correctanswer|anahtar|dogrucevap)(\d+)$/;
const SORU_PUANI = /^(points|pts|puan)(\d+)$/;

const IPUCU = 'ZipGrade\'de sınavı açıp "Full Format (with student responses)" dosyasını (CSV veya XLSX) indirin.';

/** Başlık satırını bulur ve sütunları eşler. */
function basligiBul(satirlar) {
  for (let i = 0; i < Math.min(10, satirlar.length); i++) {
    const h = satirlar[i].map(sade);
    const sorular = { cevap: new Map(), anahtar: new Map(), puan: new Map() };
    h.forEach((x, j) => {
      let m;
      if ((m = x.match(CEVAP))) sorular.cevap.set(Number(m[2]), j);
      else if ((m = x.match(ANAHTAR))) sorular.anahtar.set(Number(m[2]), j);
      else if ((m = x.match(SORU_PUANI))) sorular.puan.set(Number(m[2]), j);
    });
    if (!sorular.cevap.size) continue;
    const s = { satir: i, sorular };
    for (const [ad, re] of Object.entries(SUTUN)) {
      const j = h.findIndex((x) => re.test(x));
      if (j >= 0) s[ad] = j;
    }
    return s;
  }
  return null;
}

/** "2026-11-30", "11/30/2026" (ZipGrade, ABD), "30.11.2026" ya da Excel tarih sayısı → "2026-11-30" ('' anlaşılamazsa). */
export function tarihCoz(v) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  let m;
  const yaz = (y, a, g) => {
    const t = new Date(Date.UTC(y, a - 1, g));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== a - 1 || t.getUTCDate() !== g) return '';
    return `${y}-${String(a).padStart(2, '0')}-${String(g).padStart(2, '0')}`;
  };
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return yaz(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return yaz(+m[3], +m[1], +m[2]);
  if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/))) return yaz(+m[3], +m[2], +m[1]);
  if (/^\d{5}(\.\d+)?$/.test(s)) { // Excel: 1900'den beri gün sayısı
    const t = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000);
    return yaz(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  }
  return '';
}

/** "b", "B,C", "-" → "B", "BC", "" */
const secimDuzelt = (v) => [...new Set(String(v ?? '').toUpperCase().replace(/[^A-Z]/g, ''))].sort().join('');

const sayi = (v) => {
  const s = String(v ?? '').trim().replace(',', '.').replace('%', '');
  return s === '' || Number.isNaN(Number(s)) ? null : Number(s);
};

/** Kısa, sabit bir parmak izi (aynı dosyanın ikinci kez aktarılmasını yakalamak için). */
function imzaAl(metin) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < metin.length; i++) {
    const c = metin.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822519);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

/**
 * Dosya satırlarını sınavlara çevirir.
 * @param {string[][]} satirlar  dosyaSatirlari() çıktısı
 * @param {string} dosyaAdi
 * @returns {{sinavlar: object[], hata?: string}}
 *   her sınav: { ad, tarih, sinif, dosya, soruSayisi, kitapciklar:['A'|'B'...], anahtar:{A?:[],B?:[]},
 *                anahtarEksik:['A',...], puanlar:[], toplam, ogrenciler:[], uyarilar:[], hatalar:[], imza }
 *   her öğrenci: { noHam, no|null, noHata, ad, soyad, kitapcik, secimler, zgPuan, zgToplam, zgYuzde }
 */
export function zipgradeCoz(satirlar, dosyaAdi = '') {
  const b = basligiBul(satirlar);
  if (!b) {
    return { sinavlar: [], hata: `"${dosyaAdi}" dosyasında soru cevap sütunları (Stu1, Q1 …) bulunamadı. ${IPUCU}` };
  }
  const soruSayisi = Math.max(...b.sorular.cevap.keys());
  const hucre = (s, j) => (j == null ? '' : String(s[j] ?? '').trim());

  // Satırları sınav adı + tarihe göre grupla
  const gruplar = new Map();
  for (let i = b.satir + 1; i < satirlar.length; i++) {
    const s = satirlar[i];
    if (!s.some((x) => String(x ?? '').trim())) continue;
    const ad = hucre(s, b.sinavAd);
    const tarihHam = hucre(s, b.tarih);
    const anahtar = `${ad}\u0000${tarihHam}`;
    if (!gruplar.has(anahtar)) gruplar.set(anahtar, { ad, tarihHam, sinif: hucre(s, b.sinif), satirlar: [] });
    gruplar.get(anahtar).satirlar.push({ s, satirNo: i + 1 });
  }
  if (!gruplar.size) return { sinavlar: [], hata: `"${dosyaAdi}" dosyasında öğrenci satırı yok.` };

  const sinavlar = [];
  for (const g of gruplar.values()) {
    const uyarilar = [], hatalar = [];
    const ogrenciler = [];
    const gorulen = new Map(); // no → {ogrenci, imza}
    const anahtarlar = {}; // kitapçık → soru → Set(harf)
    const enYuksekPuan = Array(soruSayisi).fill(0);
    let tekrarSayisi = 0;

    for (const { s, satirNo } of g.satirlar) {
      const secimler = Array.from({ length: soruSayisi }, (_, k) => secimDuzelt(hucre(s, b.sorular.cevap.get(k + 1))));
      // Numara: StudentID; boş ya da 0 ise CustomID
      let noHam = hucre(s, b.no);
      if ((!noHam || /^0+$/.test(noHam)) && hucre(s, b.noAlt)) noHam = hucre(s, b.noAlt);
      // ZipGrade numarası okunamayan kâğıda 0 yazar
      const n = /^0+$/.test(noHam) ? { hata: 'Kâğıtta öğrenci numarası okunmamış (0)' } : noDuzelt(noHam);

      let ad = hucre(s, b.ad), soyad = hucre(s, b.soyad);
      if (b.ad == null && b.soyad == null && b.adSoyad != null) {
        const p = hucre(s, b.adSoyad).split(/\s+/).filter(Boolean);
        soyad = p.length > 1 ? p.pop() : '';
        ad = p.join(' ');
      }
      ad = ad.replace(/\s+/g, ' ');
      soyad = soyad.replace(/\s+/g, ' ');

      const kitapcikHam = hucre(s, b.kitapcik).toUpperCase();
      const kitapcik = kitapcikHam ? kitapcikHam.replace(/[^A-Z]/g, '').charAt(0) || kitapcikHam : 'A';

      // Satırdaki anahtar ve soru puanları
      for (let k = 0; k < soruSayisi; k++) {
        const ah = secimDuzelt(hucre(s, b.sorular.anahtar.get(k + 1)));
        if (ah) ((anahtarlar[kitapcik] ??= Array.from({ length: soruSayisi }, () => new Set()))[k]).add(ah);
        const p = sayi(hucre(s, b.sorular.puan.get(k + 1)));
        if (p != null && p > enYuksekPuan[k]) enYuksekPuan[k] = p;
      }

      const ogrenci = {
        satir: satirNo, noHam, no: n.no ?? null, noHata: n.hata ?? null, ad, soyad, kitapcik, secimler,
        zgPuan: sayi(hucre(s, b.puan)), zgToplam: sayi(hucre(s, b.toplam)), zgYuzde: sayi(hucre(s, b.yuzde)),
      };

      // ZipGrade aynı kâğıdı iki kez dışa aktarabiliyor: aynı numara + aynı cevaplar → bir kez al
      const kimlik = n.no ?? `satir${satirNo}`;
      const icerik = `${kitapcik}|${secimler.join(',')}`;
      const onceki = gorulen.get(kimlik);
      if (onceki) {
        if (onceki.icerik === icerik) { tekrarSayisi++; continue; }
        uyarilar.push(`${n.no} numarası dosyada farklı cevaplarla iki kez var (${onceki.ogrenci.satir}. ve ${satirNo}. satır); ilki alındı.`);
        continue;
      }
      gorulen.set(kimlik, { ogrenci, icerik });
      ogrenciler.push(ogrenci);
    }
    if (tekrarSayisi) uyarilar.push(`Dosyada aynı kâğıt ${tekrarSayisi} kez tekrar ediyor; her öğrenci bir kez alındı.`);

    // Kitapçıklar ve cevap anahtarı
    const kitapciklar = [...new Set(ogrenciler.map((o) => o.kitapcik))].sort();
    const desteksiz = kitapciklar.filter((k) => k !== 'A' && k !== 'B');
    if (desteksiz.length) hatalar.push(`Kitapçık türü desteklenmiyor: ${desteksiz.join(', ')} (yalnızca A ve B).`);
    const anahtar = {}, anahtarEksik = [];
    for (const k of kitapciklar.filter((x) => x === 'A' || x === 'B')) {
      const sorular = anahtarlar[k];
      if (!sorular || sorular.some((set) => set.size === 0)) { anahtarEksik.push(k); continue; }
      const celisen = sorular.map((set, i) => (set.size > 1 ? i + 1 : 0)).filter(Boolean);
      if (celisen.length) { hatalar.push(`${k} kitapçığı: ${celisen.join(', ')}. soruların anahtarı satırlar arasında farklı.`); continue; }
      const liste = sorular.map((set) => [...set][0]);
      const cokHarf = liste.map((h, i) => (h.length > 1 ? i + 1 : 0)).filter(Boolean);
      if (cokHarf.length) { hatalar.push(`${k} kitapçığı: ${cokHarf.join(', ')}. soruda birden çok doğru cevap var; desteklenmiyor.`); continue; }
      anahtar[k] = liste;
    }

    // Soru puanları: doğru cevaba verilen en yüksek puan; bilinmeyenler kalan toplamdan eşit pay
    const toplam = Math.max(0, ...ogrenciler.map((o) => o.zgToplam ?? 0));
    const bilinen = enYuksekPuan.reduce((a, p) => a + p, 0);
    const bilinmeyen = enYuksekPuan.filter((p) => !p).length;
    const pay = bilinmeyen && toplam > bilinen ? (toplam - bilinen) / bilinmeyen : 1;
    const puanlar = enYuksekPuan.map((p) => p || Math.round(pay * 100) / 100);

    const tarih = tarihCoz(g.tarihHam);
    const imza = imzaAl(JSON.stringify([
      g.ad, tarih, soruSayisi,
      ogrenciler.map((o) => `${o.no ?? o.noHam}|${o.kitapcik}|${o.secimler.join(',')}`).sort(),
    ]));

    sinavlar.push({
      ad: g.ad, tarih, sinif: g.sinif, dosya: dosyaAdi, soruSayisi, kitapciklar, anahtar, anahtarEksik,
      puanlar, toplam, ogrenciler, uyarilar, hatalar, imza,
    });
  }
  return { sinavlar };
}
