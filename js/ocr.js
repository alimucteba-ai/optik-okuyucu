// Fotoğraftaki yazıyı okuma (OCR) — Tesseract.js, Türkçe dil verisiyle, internetsiz.
// Kullanım alanları:
//   - Cevap anahtarı fotoğrafı → "1A 2C 3B ..." metni
//   - Sınıf listesi fotoğrafı → [{ no, ad, soyad }]
// Yazı tanıma hata yapabilir: sonuçlar her zaman kullanıcıya düzenlenebilir biçimde gösterilir.

import { dosyadanTuval, opencvYukle } from './okuyucu.js';
import { FORM } from './layout.js';
import { pencere, kacis } from './ui.js';

const KLASOR = new URL('../vendor/tesseract/', import.meta.url).href;

let motorSozu = null;

function betikYukle(src) {
  return new Promise((coz, reddet) => {
    if (window.Tesseract) return coz();
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => coz();
    s.onerror = () => reddet(new Error('Yazı tanıma dosyaları yüklenemedi.'));
    document.head.appendChild(s);
  });
}

/** Tesseract'ı ilk ihtiyaçta hazırlar (ilk seferde birkaç saniye sürer). */
export async function motor(ilerleme) {
  if (!motorSozu) {
    motorSozu = (async () => {
      await betikYukle(`${KLASOR}tesseract.min.js`);
      const w = await window.Tesseract.createWorker('tur', 1, {
        workerPath: `${KLASOR}worker.min.js`,
        corePath: KLASOR,             // SIMD destekli/desteksiz çekirdek otomatik seçilir
        langPath: KLASOR.replace(/\/$/, ''),
        gzip: true,
        cacheMethod: 'none',          // dil verisi zaten uygulama önbelleğinde
        workerBlobURL: false,
        logger: (m) => motor.ilerleme?.(m),
      });
      return w;
    })();
    motorSozu.catch(() => { motorSozu = null; });
  }
  motor.ilerleme = ilerleme;
  return motorSozu;
}

/** Okunabilecek karakter kümeleri (yazı tanımanın yanlış karakter "uydurmasını" önler). */
export const KARAKTERLER = {
  anahtar: '0123456789ABCDabcd.-):,;ÇçOo',
  liste: '0123456789 ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZQWXabcçdefgğhıijklmnoöprsştuüvyzqwxÂÎÛâîû.\'-',
};

/**
 * Fotoğrafı yazı tanıma için temizler: gri ton, gölge dengeleme, siyah-beyaz.
 * Yazı satırı yüksekliği küçükse görüntüyü büyütür.
 */
async function onIsle(tuval, yontem = 'esik') {
  if (yontem === 'yok') return tuval;
  let cv;
  try { cv = await opencvYukle(); } catch { return tuval; } // OpenCV yoksa olduğu gibi kullan
  const m = [];
  const t = (x) => { m.push(x); return x; };
  try {
    const gri = t(new cv.Mat());
    cv.cvtColor(t(cv.imread(tuval)), gri, cv.COLOR_RGBA2GRAY);
    // Çok küçük fotoğrafı büyüt (en az 1600 px genişlik)
    if (gri.cols < 1600) {
      const k = 1600 / gri.cols;
      cv.resize(gri, gri, new cv.Size(Math.round(gri.cols * k), Math.round(gri.rows * k)), 0, 0, cv.INTER_CUBIC);
    }
    if (yontem === 'gri') {
      const c = document.createElement('canvas');
      cv.imshow(c, gri);
      return c;
    }
    // Eğikliği düzelt: yarım derecelik eğiklik bile tablo satırlarının birbirine karışmasına yol açar
    duzelt(cv, gri, t);

    // Kâğıdı bul ve yalnızca onu kırp: kâğıt kenarları ve koyu zemin sahte "|" karakterlerine dönüşür
    let kirp = gri;
    {
      const esik = t(new cv.Mat());
      cv.threshold(gri, esik, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
      const konturlar = t(new cv.MatVector());
      const h = t(new cv.Mat());
      cv.findContours(esik, konturlar, h, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
      let enIyi = null;
      for (let i = 0; i < konturlar.size(); i++) {
        const c = konturlar.get(i);
        const r = cv.boundingRect(c);
        const alan = r.width * r.height;
        if (!enIyi || alan > enIyi.alan) enIyi = { r, alan };
        c.delete();
      }
      // Kâğıt görüntünün belirgin bir kısmını kaplıyorsa ama tamamını değil, içeri doğru kırp
      if (enIyi && enIyi.alan > gri.cols * gri.rows * 0.25 && enIyi.alan < gri.cols * gri.rows * 0.97) {
        const p = Math.round(Math.min(enIyi.r.width, enIyi.r.height) * 0.015);
        const r = new cv.Rect(enIyi.r.x + p, enIyi.r.y + p, Math.max(1, enIyi.r.width - 2 * p), Math.max(1, enIyi.r.height - 2 * p));
        kirp = t(gri.roi(r));
      }
    }
    const yumusak = t(new cv.Mat());
    cv.medianBlur(kirp, yumusak, 5);
    const ikili = t(new cv.Mat());
    const blok = (Math.round(kirp.cols / 25) | 1);
    cv.adaptiveThreshold(yumusak, ikili, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, Math.max(21, blok), 20);
    // Tablo çizgilerini sil: kesik çizgi parçaları harf sanılır ("112" → "üz" gibi)
    cizgileriSil(cv, kirp, ikili, t);
    const temiz = t(new cv.Mat());
    cv.medianBlur(ikili, temiz, 3); // küçük lekeleri sil
    const cikti = document.createElement('canvas');
    cv.imshow(cikti, temiz);
    return cikti;
  } finally {
    m.forEach((x) => x.delete());
  }
}

/**
 * Siyah-beyaz görüntüden (beyaz zemin, siyah yazı) uzun yatay ve dikey çizgileri (yerinde) siler.
 * Harfler bu uzunlukta düz çizgi içermediği için yazıya zarar vermez.
 */
function cizgileriSil(cv, gri, ikili, t) {
  // Çizgiler gri görüntüde, tek bir genel eşikle aranır: ince/soluk çizgiler yerel eşiklemede
  // kesik kesik kalır ve "uzun çizgi" olarak bulunamazdı.
  const ters = t(new cv.Mat());
  cv.threshold(gri, ters, 0, 255, cv.THRESH_BINARY_INV + cv.THRESH_OTSU);
  const maske = t(cv.Mat.zeros(ikili.rows, ikili.cols, cv.CV_8UC1));
  for (const [w, h] of [[Math.max(40, Math.round(ikili.cols / 12)), 1], [1, Math.max(40, Math.round(ikili.rows / 12))]]) {
    const cekirdek = t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(w, h)));
    const cizgi = t(new cv.Mat());
    cv.morphologyEx(ters, cizgi, cv.MORPH_OPEN, cekirdek);
    cv.bitwise_or(maske, cizgi, maske);
  }
  // Çizginin kenarındaki kırıntıları da almak için maskeyi biraz kalınlaştır
  const kalin = t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));
  cv.dilate(maske, maske, kalin);
  ikili.setTo(new cv.Scalar(255), maske);
}

/**
 * Görüntünün eğiklik açısını bulup (yerinde) düzeltir. Açı, önce kâğıdın kenarlarından,
 * kâğıt bulunamazsa yazı bloğunun kapladığı alandan ölçülür. Döndürülen açı (derece) döner.
 */
export function duzelt(cv, gri, t, sadeceOlc = false) {
  const toplam = gri.cols * gri.rows;
  let aci = null;
  const esik = t(new cv.Mat());
  cv.threshold(gri, esik, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
  // 1) Kâğıt: en büyük açık renkli bölge
  const konturlar = t(new cv.MatVector());
  const h = t(new cv.Mat());
  cv.findContours(esik, konturlar, h, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
  let enBuyuk = null, enBuyukAlan = 0;
  for (let i = 0; i < konturlar.size(); i++) {
    const c = konturlar.get(i);
    const a = cv.contourArea(c);
    if (a > enBuyukAlan) { enBuyuk?.delete(); enBuyuk = c; enBuyukAlan = a; } else c.delete();
  }
  if (enBuyuk && enBuyukAlan > toplam * 0.25 && enBuyukAlan < toplam * 0.97) aci = cv.minAreaRect(enBuyuk).angle;
  enBuyuk?.delete();
  // 2) Kâğıt yoksa (fotoğraf sayfayla dolu): yazı satırlarının eğimlerinin ortancası.
  //    Harfler yatay olarak kalınlaştırılıp satırlar tek parça hâline getirilir.
  if (aci == null) {
    const ters = t(new cv.Mat());
    cv.adaptiveThreshold(gri, ters, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV, 31, 20);
    const cekirdek = t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(Math.round(gri.cols / 40), 3)));
    cv.morphologyEx(ters, ters, cv.MORPH_CLOSE, cekirdek);
    const satirlar = t(new cv.MatVector());
    const h2 = t(new cv.Mat());
    cv.findContours(ters, satirlar, h2, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    const acilar = [];
    for (let i = 0; i < satirlar.size(); i++) {
      const c = satirlar.get(i);
      const r = cv.minAreaRect(c);
      c.delete();
      const uzun = Math.max(r.size.width, r.size.height), kisa = Math.min(r.size.width, r.size.height);
      if (uzun < gri.cols * 0.15 || uzun < kisa * 6) continue; // satır gibi değil
      let a = r.angle;
      if (r.size.width < r.size.height) a -= 90; // uzun kenara göre açı
      while (a > 45) a -= 90;
      while (a < -45) a += 90;
      acilar.push(a);
    }
    if (acilar.length >= 3) {
      acilar.sort((x, y) => x - y);
      aci = acilar[acilar.length >> 1];
    }
  }
  if (aci == null) return 0;
  // OpenCV açıyı 0..90 (ya da -90..0) verir; ±45 aralığına getir
  while (aci > 45) aci -= 90;
  while (aci < -45) aci += 90;
  if (Math.abs(aci) < 0.15 || Math.abs(aci) > 15) return 0; // ihmal edilebilir ya da güvenilmez
  if (sadeceOlc) return aci;
  dondur(cv, gri, aci, t);
  return aci;
}

/** Görüntüyü (yerinde) merkez etrafında döndürür. */
export function dondur(cv, mat, aci, t) {
  if (!aci) return;
  const M = t(cv.getRotationMatrix2D(new cv.Point(mat.cols / 2, mat.rows / 2), aci, 1));
  cv.warpAffine(mat, mat, M, new cv.Size(mat.cols, mat.rows), cv.INTER_CUBIC, cv.BORDER_REPLICATE);
}

/**
 * Görüntüdeki yazıyı okur.
 * @param {File|Blob|HTMLCanvasElement} kaynak
 * @param {(oran:number, mesaj:string) => void} [ilerleme]
 * @param {{karakterler?: string}} [secenek]  karakterler: yalnızca bu karakterler tanınır
 * @returns {Promise<{metin:string, satirlar:string[]}>}
 */
export async function yaziOku(kaynak, ilerleme = () => {}, { karakterler = '', onIsleme = 'esik', psm = '6' } = {}) {
  ilerleme(0, 'Yazı tanıma hazırlanıyor…');
  const ham = kaynak instanceof HTMLCanvasElement ? kaynak : await dosyadanTuval(kaynak, 2400);
  const tuval = await onIsle(ham, onIsleme);
  const w = await motor((m) => {
    if (m.status === 'recognizing text') ilerleme(0.1 + m.progress * 0.9, 'Yazı okunuyor…');
    else if (m.progress != null) ilerleme(m.progress * 0.1, 'Yazı tanıma hazırlanıyor…');
  });
  // Tablo ve listelerde satır yapısını korumak için tek düzgün blok (psm 6)
  await w.setParameters({
    tessedit_pageseg_mode: psm,
    preserve_interword_spaces: '1',
    tessedit_char_whitelist: karakterler,
  });
  const { data } = await w.recognize(tuval);
  ilerleme(1, 'Bitti');
  const metin = data.text || '';
  return { metin, satirlar: metin.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) };
}

// ---------- Cevap anahtarı ----------

// Harf yerinde sık karışan karakterler → doğru harf
const HARF_DUZELT = {
  'Ç': 'C', '(': 'C', '€': 'C', '©': 'C', '¢': 'C', 'G': 'C',
  '0': 'D', 'O': 'D', 'Ö': 'D', 'Q': 'D', 'Ð': 'D',
  '8': 'B', 'ß': 'B', 'Ä': 'A', '4': 'A',
};
const GECERLI = new Set(FORM.harfler);

function harfCevir(h) {
  const b = h.toLocaleUpperCase('tr');
  const d = HARF_DUZELT[b] ?? b;
  return GECERLI.has(d) ? d : null;
}

/**
 * OCR metninden cevap anahtarı çıkarır.
 * @returns {string} "1A 2C 3B ..." (eksik/çift sorular anahtar doğrulamasında gösterilir)
 */
export function anahtarMetniCikar(metin) {
  const bulunan = new Map();
  const ekle = (no, harf) => { if (no >= 1 && no <= FORM.soruSayisi && harf && !bulunan.has(no)) bulunan.set(no, harf); };

  // 1) "1-A", "1.A", "1) A", "1 A", "1A" biçimleri. Harf yerindeki rakam (0/8/4) yalnızca
  //    ayraçtan sonra kabul edilir ki "14" gibi numaralar harf sanılmasın.
  //    Numara ile harf aynı satırda olmalı (satır atlanırsa tablo biçimi yanlış eşleşir).
  const kalip = /(\d{1,2})[ \t]*(?:([.\-):=,;])[ \t]*([A-Za-zÇçÖöÄä(048€©¢])|([A-Za-zÇçÖöÄä(€©¢])(?![a-zçğıöşü]))/g;
  let m;
  while ((m = kalip.exec(metin))) ekle(Number(m[1]), harfCevir(m[3] ?? m[4]));

  // 1b) Numaradaki rakam harf gibi okunduysa (5→S, 7→T, 1→I/l/|, 2→Z, 6→G, 0→O):
  //     yalnızca hâlâ EKSİK olan numaraları doldurur, kesin eşleşmeleri ezmez.
  const RAKAM = { S: '5', s: '5', T: '7', I: '1', 'İ': '1', l: '1', '|': '1', Z: '2', G: '6', O: '0', o: '0' };
  const supheli = /(^|[\s,;])([0-9SsTIİl|ZGOo]{1,2})[ \t]*[.\-):][ \t]*([A-Za-zÇçÖö(€©¢048])(?![A-Za-zçğıöşü])/g;
  const enBuyuk = Math.max(0, ...bulunan.keys());
  while ((m = supheli.exec(metin))) {
    const ham = m[2];
    if (/^\d+$/.test(ham)) continue; // zaten 1. adımda bakıldı
    const no = Number([...ham].map((c) => RAKAM[c] ?? c).join(''));
    if (Number.isInteger(no) && no >= 1 && no <= Math.max(enBuyuk, 1)) ekle(no, harfCevir(m[3]));
  }

  // 2) Tablo biçimi: bir satırda yalnızca numaralar, altındaki satırda yalnızca harfler
  const satirlar = metin.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  for (let i = 0; i + 1 < satirlar.length; i++) {
    const nolar = satirlar[i].split(/[\s|]+/).filter(Boolean);
    const harfler = satirlar[i + 1].split(/[\s|]+/).filter(Boolean);
    if (nolar.length >= 3 && nolar.every((t) => /^\d{1,2}\.?$/.test(t))
        && harfler.length === nolar.length && harfler.every((t) => t.length === 1 && harfCevir(t))) {
      nolar.forEach((n, j) => ekle(parseInt(n, 10), harfCevir(harfler[j])));
    }
  }

  // 3) Hiç numara yoksa ve yalnızca harf dizisi varsa (ör. "ABCD DCBA ...") sırayla al
  if (!bulunan.size) {
    const harfler = metin.split(/[\s,;.]+/).filter((t) => t.length === 1).map(harfCevir).filter(Boolean);
    harfler.forEach((h, i) => ekle(i + 1, h));
  }

  return [...bulunan.entries()].sort((a, b) => a[0] - b[0]).map(([n, h]) => `${n}${h}`).join(' ');
}

// ---------- Öğrenci listesi ----------

const BASLIK_KELIMELERI = new Set([
  'ADI', 'AD', 'SOYADI', 'SOYAD', 'NO', 'NU', 'OKUL', 'NUMARA', 'NUMARASI', 'SIRA', 'S.NO', 'SINIF', 'ŞUBE', 'SUBE',
  'CİNSİYET', 'CİNSİYETİ', 'CINSIYETI', 'ERKEK', 'KIZ', 'ÖĞRENCİ', 'ÖĞRENCİNİN', 'LİSTESİ', 'LISTESI', 'T.C.', 'TC',
  'KİMLİK', 'KIMLIK', 'İMZA', 'IMZA', 'VELİ', 'TOPLAM', 'SAYFA',
]);

// İsim parçası: en az 2 harf. Küçük harften sonra büyük harf gelen ("sİ", "aB") parçalar
// yazı tanıma lekesidir; gerçek isimlerde görülmez.
const harfMi = (t) => /^[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû'.-]{2,}$/.test(t) && !/[a-zçğıöşü][A-ZÇĞİÖŞÜ]/.test(t);

/**
 * Sınıf listesi fotoğrafının satırlarından öğrencileri çıkarır.
 * Her satırda: [sıra no] okul no ad... soyad [cinsiyet] gibi düzenler desteklenir.
 * @returns {{no:string, ad:string, soyad:string, satir:string}[]}
 */
export function ogrenciSatirlariCikar(satirlar) {
  const sonuc = [];
  // Listede cinsiyet sütunu var mı? (e-Okul listelerinde "Cinsiyeti" başlığı, satır sonunda E/K)
  const cinsiyetVar = satirlar.some((s) => /C[İI]NS/i.test(s.toLocaleUpperCase('tr')));
  const buyukMu = (k) => k === k.toLocaleUpperCase('tr');
  for (const ham of satirlar) {
    const temiz = ham.replace(/[|[\]{}_“”"*•]/g, ' ').replace(/\s+/g, ' ').trim();
    const parcalar = temiz.split(' ').filter(Boolean);
    const sayilar = [];
    const kelimeler = [];
    for (const p of parcalar) {
      const s = p.replace(/[.,:;)]+$/, '');
      if (/^\d+$/.test(s)) sayilar.push(s);
      else if (harfMi(s) && !BASLIK_KELIMELERI.has(s.toLocaleUpperCase('tr').replace(/[.:]/g, ''))) kelimeler.push(s);
    }
    // Cinsiyet sütunu: satır sonundaki kısa E/K parçası ("E", "KK", "EBE" gibi bozuk okunmuş hâlleri dahil)
    // Yalnızca tamamı büyük harf olan parça silinir: küçük harfli listede "Er" gibi bir soyadı korunur.
    const son = kelimeler[kelimeler.length - 1];
    if (cinsiyetVar && kelimeler.length >= 3 && buyukMu(son) && /^[EKBRCO]{1,3}$/.test(son)) kelimeler.pop();
    // Liste büyük harfle yazılmışsa (e-Okul), küçük harf içeren kısa parçalar yazı tanıma lekesidir ("Bn", "üz")
    if (kelimeler.filter(buyukMu).length >= 2) {
      for (let i = kelimeler.length - 1; i >= 0; i--) if (!buyukMu(kelimeler[i]) && kelimeler[i].length <= 3) kelimeler.splice(i, 1);
    }
    // 11 haneli TC kimlik no ve 4 haneden uzun sayılar okul numarası değildir
    const adaylar = sayilar.filter((s) => s.replace(/^0+(?=\d)/, '').length <= FORM.haneSayisi);
    if (!adaylar.length || !kelimeler.length) continue;
    // Önde iki sayı varsa ilki sıra numarasıdır (1, 2, 3…), ikincisi okul numarası
    const no = adaylar.length >= 2 ? adaylar[1] : adaylar[0];
    const ad = kelimeler.length > 1 ? kelimeler.slice(0, -1).join(' ') : kelimeler[0];
    const soyad = kelimeler.length > 1 ? kelimeler[kelimeler.length - 1] : '';
    sonuc.push({ no, ad, soyad, satir: ham });
  }
  return sonuc;
}

// ---------- Ortak arayüz parçaları ----------

/**
 * "Fotoğraf çek / Galeriden seç" penceresi açar, seçilen görüntü dosyasını döndürür (vazgeçilirse null).
 */
export function gorselSec(baslik = 'Fotoğraf seçin') {
  return new Promise((coz) => {
    let bitti = false;
    const { el, kapat } = pencere(`
      <div class="pencere-ic">
        <h2>${kacis(baslik)}</h2>
        <p class="muted small">Yazının net okunması için sayfayı düz tutun, iyi ışıkta ve yakından çekin. Tek seferde bir sayfa.</p>
        <div class="iki-dugme">
          <button class="btn" data-k="kamera">📷 Fotoğraf çek</button>
          <button class="btn btn-secondary" data-k="galeri">🖼️ Galeriden seç</button>
        </div>
        <input type="file" accept="image/*" capture="environment" data-girdi="kamera" hidden>
        <input type="file" accept="image/*" data-girdi="galeri" hidden>
        <button class="btn btn-secondary" data-kapat>Vazgeç</button>
      </div>`);
    el.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => el.querySelector(`[data-girdi="${b.dataset.k}"]`).click()));
    el.querySelectorAll('[data-girdi]').forEach((g) => g.addEventListener('change', () => {
      const f = g.files[0];
      if (!f) return;
      bitti = true;
      kapat();
      coz(f);
    }));
    el.addEventListener('close', () => { if (!bitti) coz(null); });
  });
}

/** İlerleme çubuklu bekleme penceresi. */
export function ilerlemePenceresi(baslik) {
  const { el, kapat } = pencere(`
    <div class="pencere-ic">
      <h2>${kacis(baslik)}</h2>
      <p class="muted small" data-mesaj>Hazırlanıyor…</p>
      <div class="ilerleme"><span data-cubuk></span></div>
      <p class="muted small">İlk kullanımda yazı tanıma dosyaları hazırlanır; birkaç saniye sürebilir.</p>
    </div>`);
  el.addEventListener('cancel', (e) => e.preventDefault(), { capture: true });
  return {
    guncelle(oran, mesaj) {
      el.querySelector('[data-cubuk]').style.width = `${Math.round(oran * 100)}%`;
      if (mesaj) el.querySelector('[data-mesaj]').textContent = `${mesaj} %${Math.round(oran * 100)}`;
    },
    kapat,
  };
}
