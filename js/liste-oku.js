// Sınıf listesi fotoğrafını SATIR SATIR okur (basılı ya da el yazısı).
//
// Neden ayrı bir okuyucu: Tüm sayfayı tek blok olarak yazı tanımaya vermek, el yazısında ve
// noktalı/çizgili tablolarda satırların birbirine karışmasına, satır kaybına yol açıyordu
// (ör. 12 öğrencilik listeden 5'i). Burada önce tablonun yapısı bulunur:
//   1) Işık/gölge farkı dengelenir, mürekkep rengi (mavi/siyah/kurşun) fark etmeksizin yazı ayrılır.
//   2) Yatay çizgiler (düz ya da noktalı) satırları, dikey çizgiler sütunları verir.
//      Çizgi yoksa satırlar yazının boşluklarından, sütunlar kelime aralarından bulunur.
//   3) Her satırın numara hücresi yalnızca rakamlarla, isim hücresi yalnızca harflerle okunur.
//   4) Yazı okunamasa bile satır KAYBOLMAZ: her satır, fotoğraftaki görüntüsüyle birlikte
//      düzenleme tablosuna gelir; öğretmen eksik ismi görüntüye bakarak yazar.

import { dosyadanTuval, opencvYukle } from './okuyucu.js';
import { motor, dondur } from './ocr.js';
import { isimDuzelt } from './isimler.js';
import { numaraOku } from './rakam.js';

const RAKAMLAR = '0123456789';
const HARFLER = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZabcçdefgğhıijklmnoöprsştuüvyzÂÎÛâîû';

const BASLIK = new Set([
  'ADI', 'AD', 'SOYADI', 'SOYAD', 'VE', 'NO', 'NU', 'OKUL', 'NUMARA', 'NUMARASI', 'SIRA', 'SINIF', 'ŞUBE', 'SUBE',
  'CİNSİYET', 'CİNSİYETİ', 'CINSIYETI', 'ÖĞRENCİ', 'ÖĞRENCİNİN', 'OGRENCININ', 'LİSTESİ', 'LISTESI', 'TC', 'KİMLİK',
  'KIMLIK', 'İMZA', 'IMZA', 'VELİ', 'TOPLAM', 'SAYFA', 'ADISOYADI', 'ADSOYAD',
]);

const CINSIYET = new Set(['ERKEK', 'KIZ', 'KİZ', 'KIZI', 'KİZİ', 'ERKEKI', 'ERKEKİ']);

/** Geliştirme/test için: son okumanın ara görüntüleri. */
export const TESHIS = { acik: false, gorseller: {} };

function matTuval(cv, mat) {
  const c = document.createElement('canvas');
  cv.imshow(c, mat);
  return c;
}

/** 0/255 tek kanallı görüntüden satır (y) ve sütun (x) toplamları. */
function izdusum(mat, x0 = 0, y0 = 0, x1 = mat.cols, y1 = mat.rows) {
  const d = mat.data, w = mat.cols;
  const satir = new Float32Array(y1 - y0), sutun = new Float32Array(x1 - x0);
  for (let y = y0; y < y1; y++) {
    const o = y * w;
    for (let x = x0; x < x1; x++) {
      if (d[o + x]) { satir[y - y0]++; sutun[x - x0]++; }
    }
  }
  return { satir, sutun };
}

/** Eşiği geçen ardışık bölgeleri [baş, son) olarak verir. */
function bolgeler(dizi, esik) {
  const s = [];
  let bas = -1;
  for (let i = 0; i <= dizi.length; i++) {
    const v = i < dizi.length ? dizi[i] : -Infinity;
    if (v > esik) { if (bas < 0) bas = i; } else if (bas >= 0) { s.push([bas, i]); bas = -1; }
  }
  return s;
}

const ortanca = (a) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };

function yumusat(dizi, r) {
  const o = new Float32Array(dizi.length);
  let t = 0;
  for (let i = 0; i < dizi.length + r; i++) {
    if (i < dizi.length) t += dizi[i];
    if (i - 2 * r - 1 >= 0) t -= dizi[i - 2 * r - 1];
    const m = i - r;
    if (m >= 0 && m < dizi.length) o[m] = t / (2 * r + 1);
  }
  return o;
}

/**
 * Fotoğraftaki tabloyu çözümler. Yazı tanıma yapmaz.
 * @returns {{ renkli, temiz, satirlar: {y0,y1,hucreler:{x0,x1,murekkep:number,genislik:number}[]}[], cizgili:boolean }}
 */
export async function tabloyuCoz(ham) {
  const cv = await opencvYukle();
  const m = [];
  const t = (x) => { m.push(x); return x; };
  try {
    let renkli = t(cv.imread(ham));
    // Uzaktan çekim: kâğıt kadrajın küçük bir kısmıysa kâğıda kırpılır, yazı büyüsün
    {
      const gri = t(new cv.Mat());
      cv.cvtColor(renkli, gri, cv.COLOR_RGBA2GRAY);
      cv.threshold(gri, gri, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
      const konturlar = t(new cv.MatVector());
      cv.findContours(gri, konturlar, t(new cv.Mat()), cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
      let en = null;
      for (let i = 0; i < konturlar.size(); i++) {
        const c = konturlar.get(i);
        const r = cv.boundingRect(c);
        c.delete();
        if (!en || r.width * r.height > en.width * en.height) en = r;
      }
      const oran = en ? (en.width * en.height) / (renkli.cols * renkli.rows) : 1;
      if (en && oran > 0.12 && oran < 0.6) {
        const p = Math.round(Math.max(en.width, en.height) * 0.02);
        const x = Math.max(0, en.x - p), y = Math.max(0, en.y - p);
        const r = new cv.Rect(x, y, Math.min(renkli.cols - x, en.width + 2 * p), Math.min(renkli.rows - y, en.height + 2 * p));
        renkli = t(renkli.roi(r).clone());
      }
    }
    // Yazı yüksekliği küçükse büyüt: hem çizgi bulma hem yazı tanıma için en az 1500 px genişlik
    if (renkli.cols < 1500) {
      const k = 1500 / renkli.cols;
      cv.resize(renkli, renkli, new cv.Size(Math.round(renkli.cols * k), Math.round(renkli.rows * k)), 0, 0, cv.INTER_CUBIC);
    }
    const W = renkli.cols, H = renkli.rows;

    // 1) Mürekkep kanalı: her pikselin en koyu rengi. Mavi tükenmez, siyah baskı ve kurşun kalem
    //    hepsi bu kanalda koyu görünür; beyaz/gri kâğıt açık kalır.
    const kanallar = t(new cv.MatVector());
    cv.split(renkli, kanallar);
    const murekkep = t(new cv.Mat());
    { const r = kanallar.get(0), g = kanallar.get(1), b = kanallar.get(2), a = kanallar.get(3);
      cv.min(r, g, murekkep); cv.min(murekkep, b, murekkep);
      r.delete(); g.delete(); b.delete(); a.delete(); }

    // 2) Işık dengeleme: kâğıdın yerel parlaklığı (yazıyı silen büyük bir "en açık" filtresi) bulunur
    //    ve her piksel ona bölünür. Gölge, flaş parlaması, sarımsı ışık farkı ortadan kalkar.
    const zemin = t(new cv.Mat());
    const k = Math.max(15, Math.round(W / 50)) | 1;
    cv.dilate(murekkep, zemin, t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(k, k))));
    cv.blur(zemin, zemin, new cv.Size(k, k));
    const duz = t(new cv.Mat());
    cv.divide(murekkep, zemin, duz, 255);

    // 3) Siyah-beyaz (yazı = 255). Otsu eşiği çok açık/koyu çıkarsa sınırlanır.
    const ikili = t(new cv.Mat());
    let esik = cv.threshold(duz, ikili, 0, 255, cv.THRESH_BINARY_INV + cv.THRESH_OTSU);
    esik = Math.min(215, Math.max(120, esik));

    // Eğiklik: yazı satırları ve tablo çizgileri yatay olduğunda yatay izdüşüm en "keskin" hâlini alır.
    // Kâğıt kenarı görünmese (gölge, kâğıt kadrajı doldurmuş) de çalışır.
    cv.threshold(duz, ikili, esik, 255, cv.THRESH_BINARY_INV);
    const aci = egimOlc(ikili);
    if (aci) { dondur(cv, duz, aci, t); dondur(cv, renkli, aci, t); }
    cv.threshold(duz, ikili, esik, 255, cv.THRESH_BINARY_INV);
    // Küçük lekeler
    cv.medianBlur(ikili, ikili, 3);
    // Çizgi arama için daha hoşgörülü eşik: bulanık/soluk noktalı çizgiler de yakalansın
    // Eşik, kâğıdın gürültüsüne göre ayarlanır: karanlık/gürültülü fotoğrafta çok hoşgörülü eşik
    // kâğıt dokusunu sahte çizgilere çevirir.
    const kagitOlc = () => {
      let o = 0, k2 = 0, n = 0;
      const d = duz.data;
      for (let i = 0; i < d.length; i += 7) if (d[i] > esik) { o += d[i]; k2 += d[i] * d[i]; n++; }
      o /= Math.max(1, n);
      return [o, Math.sqrt(Math.max(0, k2 / Math.max(1, n) - o * o))];
    };
    let [kagitOrt, kagitSap] = kagitOlc();
    // Gürültülü (karanlıkta çekilmiş) fotoğraf: önce yumuşat, eşikleri yeniden hesapla
    if (kagitSap > 6) {
      cv.GaussianBlur(duz, duz, new cv.Size(5, 5), 0);
      esik = Math.min(215, Math.max(120, cv.threshold(duz, ikili, 0, 255, cv.THRESH_BINARY_INV + cv.THRESH_OTSU)));
      cv.threshold(duz, ikili, esik, 255, cv.THRESH_BINARY_INV);
      cv.medianBlur(ikili, ikili, 3);
      [kagitOrt, kagitSap] = kagitOlc();
    }
    const cizgiEsik = Math.round(Math.max(esik, Math.min(222, kagitOrt - 3.5 * kagitSap)));
    const ikiliCizgi = t(new cv.Mat());
    cv.threshold(duz, ikiliCizgi, cizgiEsik, 255, cv.THRESH_BINARY_INV);

    // 4) Çizgiler. Noktalı çizgilerin noktaları önce yatayda birleştirilir.
    const yatay = t(new cv.Mat());
    cv.morphologyEx(ikiliCizgi, yatay, cv.MORPH_CLOSE, t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(Math.round(W / 90), 1))));
    cv.morphologyEx(yatay, yatay, cv.MORPH_OPEN, t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(Math.round(W / 5), 1))));
    const dikey = t(new cv.Mat());
    cv.morphologyEx(ikiliCizgi, dikey, cv.MORPH_CLOSE, t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(1, Math.round(H / 120)))));
    cv.morphologyEx(dikey, dikey, cv.MORPH_OPEN, t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(1, Math.round(H / 12)))));

    // Yatay çizgi konumları: satırın büyük kısmını kaplayan yatay çizgi pikselleri
    const yIz = izdusum(yatay).satir;
    let yCizgiler = bolgeler(yIz, W * 0.35).map(([a, b]) => (a + b) / 2);
    // Dikey çizgi konumları (genel): görüntü yüksekliğinin en az %20'si
    const dIz = izdusum(dikey).sutun;
    const dCizgiler = bolgeler(dIz, H * 0.2).map(([a, b]) => (a + b) / 2);

    // Yazı: çizgiler çıkarılmış hâli
    const cizgi = t(new cv.Mat());
    cv.bitwise_or(yatay, dikey, cizgi);
    cv.dilate(cizgi, cizgi, t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(7, 7))));
    // Yazı maskesi "çift eşikle" çıkarılır: koyu pikseller (lekeleri silinmiş) tohumdur; onlara bağlı
    // daha açık pikseller de yazıya eklenir. Böylece ince/soluk kalem çizgileri kopmaz ("3" → "1" + "9"
    // olmaz), ama kâğıttaki tek başına soluk lekeler yazı sayılmaz.
    const yazi = t(new cv.Mat());
    cv.subtract(ikili, cizgi, yazi);
    const zayif = t(new cv.Mat());
    cv.threshold(duz, zayif, Math.round((esik + cizgiEsik) / 2), 255, cv.THRESH_BINARY_INV);
    cv.subtract(zayif, cizgi, zayif);
    {
      const k3 = t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));
      const onceki = t(new cv.Mat());
      for (let i = 0; i < 6; i++) {
        yazi.copyTo(onceki);
        cv.dilate(yazi, yazi, k3);
        cv.bitwise_and(yazi, zayif, yazi);
        cv.bitwise_xor(yazi, onceki, onceki);
        if (!cv.countNonZero(onceki)) break;
      }
    }

    // Tablonun yatay sınırları (dikey çizgiler varsa ilki ile sonuncusu arası)
    const tx0 = dCizgiler.length >= 2 ? Math.max(0, Math.round(dCizgiler[0])) : 0;
    const tx1 = dCizgiler.length >= 2 ? Math.min(W, Math.round(dCizgiler[dCizgiler.length - 1])) : W;

    // 5) Satır bantları
    let bantlar = [];
    let cizgili = false;
    if (yCizgiler.length >= 3) {
      const araliklar = [];
      for (let i = 0; i + 1 < yCizgiler.length; i++) araliklar.push(yCizgiler[i + 1] - yCizgiler[i]);
      const tipik = ortanca(araliklar.filter((a) => a > H * 0.012));
      for (let i = 0; i + 1 < yCizgiler.length; i++) {
        const a = yCizgiler[i], b = yCizgiler[i + 1], h = b - a;
        if (h < tipik * 0.55 || h > tipik * 1.75) continue; // başlık satırı gibi çok yüksek/çok ince bantlar
        bantlar.push([Math.round(a), Math.round(b)]);
      }
      cizgili = bantlar.length >= 2;
    }
    // Bantta yazı var mı? (boş satırlar ve alt satıra sarkan kuyruklar elenir)
    const bantMurekkebi = ([a, b]) => izdusum(yazi, tx0, a + 2, tx1, b - 1).satir.reduce((x, y) => x + y, 0);
    const doluBantlar = (liste) => {
      const mk = liste.map(bantMurekkebi);
      const sirali = [...mk].sort((x, y) => y - x);
      const ust = sirali[Math.min(sirali.length - 1, Math.floor(sirali.length * 0.1))] || 0;
      const bh = ortanca(liste.map(([a, b]) => b - a)) || 40;
      const enAz = Math.max(ust * 0.12, bh * bh * 0.12);
      return liste.filter((_, i) => mk[i] >= enAz);
    };
    // Yazı boşluklarından bulunan satırlar her zaman hesaplanır: çizgiler bulanık/soluk olup
    // kaçırıldıysa (çizgiden bulunan satır sayısı belirgin az ise) bunlar kullanılır.
    const yazidan = doluBantlar(yazidanSatirlar(yazi, tx0, tx1));
    if (cizgili) {
      bantlar = doluBantlar(bantlar);
      // Çizgi satırlarının hiçbirine denk gelmeyen, ama gerçek bir satır kadar yazı içeren satırlar varsa
      // bazı çizgiler kaçırılmıştır.
      const ortakMi = ([a, b]) => bantlar.some(([c, d]) => Math.min(b, d) - Math.max(a, c) > (b - a) * 0.5);
      const tipikMk = ortanca(bantlar.map(bantMurekkebi));
      const yetim = yazidan.filter((x) => !ortakMi(x) && bantMurekkebi(x) > tipikMk * 0.4);
      if (yetim.length >= Math.max(2, bantlar.length * 0.3)) { bantlar = yazidan; cizgili = false; }
    } else bantlar = yazidan;

    const satirlar = [];
    bantlar.forEach(([a, b]) => {
      const h = b - a;
      // Hücreler
      const yerel = yereldikeyCizgiler(dikey, a, b, dCizgiler);
      let araliklar = [];
      const sutunlu = yerel.length >= 3;
      if (sutunlu) {
        for (let j = 0; j + 1 < yerel.length; j++) araliklar.push([yerel[j], yerel[j + 1], j]);
      } else {
        araliklar = [[tx0, tx1, 0]];
      }
      const hucreler = [];
      for (let [x0, x1, sutun] of araliklar) {
        // Sütun çizgisinin kalıntıları "1" sanılmasın: çizgiden biraz içeride başla
        if (sutunlu) { const pay = Math.round(h * 0.08); x0 += pay; x1 -= pay; }
        if (x1 - x0 < h * 0.3) continue;
        // Hücre içindeki yazının yatay kapsamı; dikey çizgiler yoksa geniş boşluklarda bölünür
        const iz = izdusum(yazi, x0, a + 2, x1, b - 1).sutun;
        const parcalar = bolgeler(yumusat(iz, 2), 0.5)
          .filter(([p, q]) => iz.slice(p, q).reduce((x, y) => x + y, 0) > h * 0.25);
        if (!parcalar.length) continue;
        const gruplar = [];
        const bosluk = sutunlu ? Infinity : h * 1.1;
        for (const p of parcalar) {
          const son = gruplar[gruplar.length - 1];
          if (son && p[0] - son[1] < bosluk) son[1] = p[1]; else gruplar.push([...p]);
        }
        for (const [p, q] of gruplar) {
          const mk = iz.slice(p, q).reduce((x, y) => x + y, 0);
          hucreler.push({ x0: x0 + p, x1: x0 + q, sutun: sutunlu ? sutun : -1, murekkep: mk, genislik: (q - p) / h });
        }
      }
      if (hucreler.length) satirlar.push({ y0: a, y1: b, hucreler });
    });

    if (TESHIS.acik) {
      TESHIS.gorseller = { ikili: matTuval(cv, ikili), yazi: matTuval(cv, yazi), cizgi: matTuval(cv, cizgi) };
      TESHIS.bilgi = { aci, esik, cizgiEsik, kagitOrt, kagitSap, yCizgiler, dCizgiler, bantlar, cizgili };
    }

    // Yazı tanıma için: çizgileri çıkarılmış yazı maskesi (her hücre bundan ayrıca çizilir)
    return { renkli: matTuval(cv, renkli), maske: new Uint8Array(yazi.data), satirlar, cizgili, W, H };
  } finally {
    m.forEach((x) => x.delete());
  }
}

/**
 * Eğiklik açısını (derece) ölçer: mürekkep noktaları farklı açılarla yatay şeritlere izdüşürülür,
 * izdüşümün en keskin (karelerinin toplamı en büyük) olduğu açı seçilir. ±8° aranır.
 */
function egimOlc(ikili) {
  const W = ikili.cols, H = ikili.rows, d = ikili.data;
  const adim = 3;
  const xs = [], ys = [];
  for (let y = 0; y < H; y += adim) for (let x = 0; x < W; x += adim) if (d[y * W + x]) { xs.push(x); ys.push(y); }
  if (xs.length < 200) return 0;
  const n = xs.length;
  const kova = 2;
  const puan = (aciD) => {
    const tg = Math.tan((aciD * Math.PI) / 180);
    const ust = W * Math.abs(tg) + 2;
    const hist = new Float32Array(Math.ceil((H + 2 * ust) / kova) + 1);
    for (let i = 0; i < n; i++) hist[((ys[i] - xs[i] * tg + ust) / kova) | 0]++;
    let t = 0;
    for (const v of hist) t += v * v;
    return t;
  };
  let en = 0, enP = -1;
  for (let a = -8; a <= 8.001; a += 0.25) { const p = puan(a); if (p > enP) { enP = p; en = a; } }
  const kaba = en;
  for (let a = kaba - 0.25; a <= kaba + 0.25; a += 0.05) { const p = puan(a); if (p > enP) { enP = p; en = a; } }
  return Math.abs(en) < 0.1 ? 0 : en;
}

/** Bandın içinde gerçekten görülen dikey çizgiler (fotoğraf hafif yamuksa genel konumdan kayabilir). */
function yereldikeyCizgiler(dikey, a, b, genel) {
  if (!genel.length) return [];
  const iz = izdusum(dikey, 0, a, dikey.cols, b).sutun;
  const yerel = bolgeler(iz, (b - a) * 0.5).map(([p, q]) => (p + q) / 2);
  // Her genel çizgi için yakındaki yerel çizgiyi al, yoksa genel konumu kullan
  const tolerans = dikey.cols * 0.02;
  return genel.map((g) => {
    let en = null;
    for (const y of yerel) if (Math.abs(y - g) < tolerans && (en == null || Math.abs(y - g) < Math.abs(en - g))) en = y;
    return Math.round(en ?? g);
  });
}

/** Çizgisiz kâğıt: satırları yazı yoğunluğunun boşluklarından bulur. */
function yazidanSatirlar(yazi, x0, x1) {
  const iz = yumusat(izdusum(yazi, x0, 0, x1, yazi.rows).satir, 2);
  const enCok = Math.max(...iz);
  let b = bolgeler(iz, Math.max(2, enCok * 0.04));
  if (!b.length) return [];
  const h = ortanca(b.map(([p, q]) => q - p));
  // Çok yakın parçaları birleştir (i noktası, ş çengeli), çok yüksekleri en ince yerden böl
  const birlesik = [];
  for (const p of b) {
    const s = birlesik[birlesik.length - 1];
    if (s && p[0] - s[1] < h * 0.2 && (p[1] - s[0]) < h * 1.6) s[1] = p[1]; else birlesik.push([...p]);
  }
  const sonuc = [];
  const bol = ([p, q]) => {
    if (q - p > h * 1.8) {
      let en = p + Math.round(h * 0.6), deger = Infinity;
      for (let y = p + Math.round(h * 0.6); y < q - h * 0.6; y++) if (iz[y] < deger) { deger = iz[y]; en = y; }
      bol([p, en]); bol([en, q]);
    } else if (q - p > h * 0.4) sonuc.push([Math.max(0, p - Math.round(h * 0.15)), Math.min(yazi.rows, q + Math.round(h * 0.15))]);
  };
  birlesik.forEach(bol);
  return sonuc;
}

/**
 * Bir hücrenin yazısını yazı tanıma için temiz bir görüntüye çizer.
 * Yalnızca bu satıra ait parçalar alınır: üst satırdan sarkan kuyruklar ve alt satıra taşan harfler
 * (bağlı bileşenin çoğu bu satırın dışındaysa) atılır. Yazı, satır yüksekliğine göre ölçeklenir
 * ki yazı tanımanın sevdiği boyuta (harf yüksekliği ~35 px) gelsin.
 */
function hucreTuvali(tablo, x0, y0, x1, y1) {
  const { maske, W, H } = tablo;
  const h = y1 - y0;
  const ya = Math.max(0, Math.round(y0 - h * 0.6)), yb = Math.min(H, Math.round(y1 + h * 0.6));
  const xa = Math.max(0, Math.round(x0 - h * 0.15)), xb = Math.min(W, Math.round(x1 + h * 0.15));
  const w = xb - xa, hh = yb - ya;
  const etiket = new Int32Array(w * hh);
  const yigin = [];
  let enX0 = Infinity, enY0 = Infinity, enX1 = -1, enY1 = -1;
  const tutulan = [];
  const parcalar = [];
  let no = 0;
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    if (!maske[(ya + y) * W + xa + x] || etiket[y * w + x]) continue;
    no++;
    const pikseller = [];
    yigin.push(y * w + x);
    etiket[y * w + x] = no;
    let bx0 = x, bx1 = x, by0 = y, by1 = y, icerde = 0;
    while (yigin.length) {
      const i = yigin.pop();
      const py = (i / w) | 0, px = i - py * w;
      pikseller.push(i);
      if (ya + py >= y0 && ya + py < y1) icerde++;
      if (px < bx0) bx0 = px; if (px > bx1) bx1 = px; if (py < by0) by0 = py; if (py > by1) by1 = py;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = px + dx, ny = py + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= hh) continue;
        const j = ny * w + nx;
        if (!etiket[j] && maske[(ya + ny) * W + xa + nx]) { etiket[j] = no; yigin.push(j); }
      }
    }
    // Parçanın en az yarısı bu satırda olmalı; çok küçük lekeler (nokta değilse) atılır
    if (icerde < pikseller.length * 0.5) continue;
    if (pikseller.length < h * h * 0.0015) continue;
    tutulan.push(pikseller);
    parcalar.push({ px: pikseller, x0: bx0, x1: bx1, y0: by0, y1: by1 });
    enX0 = Math.min(enX0, bx0); enX1 = Math.max(enX1, bx1); enY0 = Math.min(enY0, by0); enY1 = Math.max(enY1, by1);
  }
  const c = document.createElement('canvas');
  if (!tutulan.length) return null;
  // Küçük tuvale siyah-beyaz çiz, sonra yumuşatarak büyüt
  const ic = document.createElement('canvas');
  const iw = enX1 - enX0 + 1, ih = enY1 - enY0 + 1;
  ic.width = iw; ic.height = ih;
  const ictx = ic.getContext('2d');
  const img = ictx.createImageData(iw, ih);
  img.data.fill(255);
  for (const p of tutulan) for (const i of p) {
    const py = ((i / w) | 0) - enY0, px = (i % w) - enX0;
    const o = (py * iw + px) * 4;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = 0;
  }
  ictx.putImageData(img, 0, 0);
  const k = 72 / h; // satır yüksekliği → 72 px
  const kenar = 24;
  c.width = Math.max(8, Math.round(iw * k) + 2 * kenar);
  c.height = Math.round(ih * k) + 2 * kenar;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(ic, kenar, kenar, c.width - 2 * kenar, c.height - 2 * kenar);
  c.parcalar = parcalar;
  c.parcaW = w;
  return c;
}

/** Satırın fotoğraftaki küçük görüntüsü (düzenleme tablosunda gösterilir). */
function satirGorseli(renkli, x0, y0, x1, y1) {
  const pay = Math.round((y1 - y0) * 0.1);
  const ya = Math.max(0, y0 - pay), yb = Math.min(renkli.height, y1 + pay);
  const H = 44, k = H / (yb - ya);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round((x1 - x0) * k));
  c.height = H;
  c.getContext('2d').drawImage(renkli, x0, ya, x1 - x0, yb - ya, 0, 0, c.width, H);
  return c.toDataURL('image/jpeg', 0.8);
}

async function oku(w, tuval, karakterler, psm = '7') {
  if (!tuval) return { metin: '', guven: 0 };
  if (TESHIS.acik) (TESHIS.hucreler ||= []).push(tuval);
  await w.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: karakterler, preserve_interword_spaces: '0' });
  const { data } = await w.recognize(tuval);
  return { metin: (data.text || '').replace(/\s+/g, ' ').trim(), guven: data.confidence ?? 0 };
}

/** "aYşe" → "Ayşe" (Türkçe büyük/küçük harf kuralıyla). */
export function buyukHarfle(k) {
  return k.toLocaleLowerCase('tr').replace(/(^|[\s-])(\p{L})/gu, (_, a, h) => a + h.toLocaleUpperCase('tr'));
}

/** Okunan isim metnini temizler: başlık kelimeleri, tek harfli kırıntılar atılır. */
export function isimTemizle(metin, buyukKorunsun = false) {
  const kelimeler = metin.split(/\s+/)
    .map((p) => p.replace(/[^\p{L}'-]/gu, ''))
    .filter((p) => p.length >= 2 && !BASLIK.has(p.toLocaleUpperCase('tr')));
  // Güvenle okunmuş, tamamı BÜYÜK harf liste (e-Okul) büyük harfle kalır; diğerleri "Ad Soyad" biçimine getirilir
  const hepsiBuyuk = buyukKorunsun && kelimeler.length && kelimeler.every((k) => k === k.toLocaleUpperCase('tr'));
  return hepsiBuyuk ? kelimeler : kelimeler.map(buyukHarfle);
}

/**
 * Sütunların rolünü belirler: isim sütunu(ları) ve okul numarası sütunu.
 * Dikey çizgili tablolarda sütun numarasıyla, çizgisizde her satırda hücre sırasıyla çalışır.
 */
function sutunRolleri(satirlar) {
  const sutunlar = new Map();
  for (const s of satirlar) for (const h of s.hucreler) {
    if (h.sutun < 0) continue;
    if (!sutunlar.has(h.sutun)) sutunlar.set(h.sutun, []);
    sutunlar.get(h.sutun).push(h.genislik);
  }
  if (!sutunlar.size) return null;
  const sirali = [...sutunlar.entries()]
    .map(([s, g]) => ({ s, g: ortanca(g), adet: g.length }))
    .filter((x) => x.adet >= Math.max(1, satirlar.length * 0.3))
    .sort((a, b) => a.s - b.s);
  // İsim sütunu: yazısı en geniş sütun (ayrı Adı / Soyadı sütunlarında her biri tek başına dar kalabilir)
  let ilk = -1;
  sirali.forEach((x, i) => { if (x.g >= 1.2 && (ilk < 0 || x.g > sirali[ilk].g)) ilk = i; });
  if (ilk < 0) return null;
  // Ad ve soyad ayrı sütunlardaysa ad sütunu soldakidir
  while (ilk > 0 && sirali[ilk - 1].g >= 1.2 && sirali[ilk - 1].s === sirali[ilk].s - 1 && sirali[ilk - 1].g >= sirali[ilk].g * 0.6) ilk--;
  const isim = [sirali[ilk].s];
  for (let i = ilk + 1; i < sirali.length && sirali[i].g >= 1.2 && sirali[i].s === isim[isim.length - 1] + 1; i++) isim.push(sirali[i].s);
  const no = ilk > 0 ? sirali[ilk - 1].s : null;
  return { isim, no };
}

/**
 * Sınıf listesi fotoğrafını okur.
 * @returns {Promise<{ogrenciler:{no:string, ad:string, soyad:string, gorsel:string, guven:number}[], metin:string}>}
 */
export async function listeFotoOku(kaynak, ilerleme = () => {}, { yalnizSerit = false } = {}) {
  ilerleme(0.02, 'Fotoğraf hazırlanıyor…');
  const ham = kaynak instanceof HTMLCanvasElement ? kaynak : await dosyadanTuval(kaynak, 2400);
  const tablo = await tabloyuCoz(ham);
  const roller = sutunRolleri(tablo.satirlar);
  const ogrenciler = [];
  const hamSatirlar = [];
  const n = tablo.satirlar.length;

  // 1. geçiş: her satırın numara/isim hücreleri ve numaranın parçalara ayrılması
  const plan = tablo.satirlar.map((s) => {
    const h = s.y1 - s.y0;
    let noH = null, isimH = [];
    if (roller) {
      noH = s.hucreler.filter((c) => c.sutun === roller.no).sort((a, b) => b.murekkep - a.murekkep)[0] ?? null;
      isimH = roller.isim.map((sut) => s.hucreler.filter((c) => c.sutun === sut)).filter((x) => x.length)
        .map((grup) => ({ x0: Math.min(...grup.map((c) => c.x0)), x1: Math.max(...grup.map((c) => c.x1)) }));
    } else {
      // Çizgisiz: ilk geniş hücreden öncekilerin sonuncusu numara, geri kalanı isim
      const hs = [...s.hucreler].sort((a, b) => a.x0 - b.x0);
      const ilk = hs.findIndex((c) => c.genislik >= 2.0);
      if (ilk > 0) { noH = hs[ilk - 1]; isimH = [{ x0: hs[ilk].x0, x1: hs[hs.length - 1].x1 }]; }
      else if (ilk === 0) isimH = [{ x0: hs[0].x0, x1: hs[hs.length - 1].x1 }];
      else if (hs.length >= 2) { noH = hs[0]; isimH = [{ x0: hs[1].x0, x1: hs[hs.length - 1].x1 }]; }
      else isimH = [{ x0: hs[0].x0, x1: hs[0].x1 }];
    }
    const noTuval = noH ? hucreTuvali(tablo, noH.x0, s.y0, noH.x1, s.y1) : null;
    const ag = noTuval ? numaraOku(noTuval.parcalar, noTuval.parcaW, h) : null;
    return { s, h, noH, isimH, noTuval, ag };
  });
  // Sınıftaki numaraların çoğu aynı hane sayısındadır: en sık görülen hane sayısı
  const haneler = plan.filter((p) => p.ag?.rakamlar.length).map((p) => p.ag.rakamlar.length);
  const sayim = new Map();
  haneler.forEach((x) => sayim.set(x, (sayim.get(x) || 0) + 1));
  const [yaygin, kac] = [...sayim.entries()].sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
  const beklenenHane = kac >= Math.max(2, haneler.length * 0.5) ? yaygin : 0;

  // Hızlı mod (online okumaya eşlik eder): yazı tanıma çalıştırılmaz; yalnızca satır şeritleri ve
  // rakam ağının numara tahmini (satırların hizalı olup olmadığını denetlemek için) döner.
  if (yalnizSerit) {
    return {
      ogrenciler: plan.filter((p) => p.isimH.length || p.noH).map(({ s, h, noH, isimH, noTuval, ag }) => {
        if (noTuval && beklenenHane && ag.rakamlar.length !== beklenenHane) ag = numaraOku(noTuval.parcalar, noTuval.parcaW, h, beklenenHane);
        const kutular = [noH, ...isimH].filter(Boolean);
        const x0 = Math.min(...kutular.map((c) => c.x0)), x1 = Math.max(...kutular.map((c) => c.x1));
        return { no: ag?.metin || '', gorsel: satirGorseli(tablo.renkli, Math.max(0, x0 - h * 0.3), s.y0, Math.min(tablo.W, x1 + h * 0.3), s.y1) };
      }),
    };
  }
  ilerleme(0.1, 'Yazı tanıma hazırlanıyor…');
  const w = await motor(() => {});

  for (let i = 0; i < n; i++) {
    const { s, h, noH, isimH, noTuval } = plan[i];
    let { ag } = plan[i];
    ilerleme(0.12 + 0.88 * (i / Math.max(1, n)), `Satır okunuyor ${i + 1}/${n}…`);
    if (!isimH.length && !noH) continue;

    // Numara
    let no = '', noGuven = 0;
    if (noTuval) {
      if (beklenenHane && ag.rakamlar.length !== beklenenHane) ag = numaraOku(noTuval.parcalar, noTuval.parcaW, h, beklenenHane);
      // İki okuyucu: rakam ağı (el yazısında güçlü) ve Tesseract (basılı yazıda güçlü)
      const ts = await oku(w, noTuval, RAKAMLAR);
      const tsNo = ts.metin.replace(/\D/g, '');
      if (TESHIS.acik) (TESHIS.numaralar ||= []).push({ ag, ts: tsNo, tsGuven: ts.guven, tuval: noTuval });
      // Tesseract basılı rakamda güvenilir (bitişik/bulanık rakamları ağdan daha iyi ayırır); el yazısında
      // güveni hep düşük çıkar. Bu yüzden güveni yeterliyse onunki, değilse ağınki alınır.
      // Listedeki yaygın hane sayısına uyan okuma tercih edilir ("41" → "4" ya da "63" → "653" olmasın)
      const haneUyar = !beklenenHane || tsNo.length === beklenenHane || ag.rakamlar.length !== beklenenHane;
      if (tsNo && haneUyar && (ts.guven >= 70 || (ts.guven >= 55 && ag.guven < 0.6))) { no = tsNo; noGuven = ts.guven; }
      else { no = ag.metin; noGuven = Math.round(ag.guven * 100); }
    }
    // İsim parçaları
    const parcalar = [];
    let guven = 0;
    let isimMetni = '';
    for (const c of isimH) {
      // Ham satır modu (13) el yazısında en iyi sonucu veriyor; boş dönerse tek satır modu (7)
      const tuval = hucreTuvali(tablo, c.x0, s.y0, c.x1, s.y1);
      // Tek satır modu (7) basılı yazıda kelime boşluklarını korur ("MEHMET ALİ"); ham satır modu (13)
      // el yazısında daha iyi. Önce 7, güveni düşükse 13 denenir ve güveni yüksek olan alınır.
      let r = await oku(w, tuval, `${HARFLER} `, '7');
      if (!r.metin || r.guven < 60) {
        const r2 = await oku(w, tuval, `${HARFLER} `, '13');
        if (r2.metin && (!r.metin || r2.guven > r.guven)) r = r2;
      }
      isimMetni += ` ${r.metin}`;
      // Çizgisiz kâğıtta numara isimle aynı parçaya düştüyse baştaki rakamları ayır
      parcalar.push(isimTemizle(r.metin, r.guven >= 60));
      guven += r.guven / isimH.length;
    }
    // Cinsiyet sütunu (Erkek / Kız) isim değildir
    while (parcalar.length > 1 && parcalar[parcalar.length - 1].every((k) => CINSIYET.has(k.toLocaleUpperCase('tr')))) parcalar.pop();
    for (const p of parcalar) while (p.length > 1 && CINSIYET.has(p[p.length - 1].toLocaleUpperCase('tr'))) p.pop();
    if (!noH && isimH.length) {
      const r = await oku(w, hucreTuvali(tablo, isimH[0].x0, s.y0, isimH[0].x1, s.y1), `${RAKAMLAR}${HARFLER} `);
      const m = r.metin.match(/^\D{0,2}(\d{1,5})/);
      if (m) no = m[1];
    }
    let kelimeler = parcalar.flat();
    // Cinsiyet sütunu (E/K) gibi satır sonu tek harfler zaten 2 harften kısa olduğu için atılır.
    let ad, soyad;
    if (parcalar.length >= 2 && parcalar[0].length && parcalar[1].length) {
      ad = parcalar[0].join(' ');
      soyad = parcalar.slice(1).flat().join(' ');
    } else {
      ad = kelimeler.length > 1 ? kelimeler.slice(0, -1).join(' ') : (kelimeler[0] ?? '');
      soyad = kelimeler.length > 1 ? kelimeler[kelimeler.length - 1] : '';
    }
    // Başlık satırı (tamamı başlık kelimesi, numarası yok) atlanır
    const hamIsim = isimMetni.trim();
    if (!kelimeler.length && hamIsim.split(/\s+/).some((p) => BASLIK.has(p.toLocaleUpperCase('tr').replace(/[^\p{L}]/gu, '')))) continue;
    // Bilinen Türkçe isimlere yakınsa düzelt
    // Okuma güveni düşükse yalnızca Türkçe harf düzeltmesi yapılır (ALI → ALİ); benzer isme çevirmek
    // el yazısında yanlış ama "doğru görünen" isimler üretir, öğretmen fark etmeyebilir.
    const ad2 = isimDuzelt(ad, 'ad', guven >= 60);
    const soyad2 = isimDuzelt(soyad, 'soyad', guven >= 60);
    const x0 = Math.min(...[noH, ...isimH].filter(Boolean).map((c) => c.x0));
    const x1 = Math.max(...[noH, ...isimH].filter(Boolean).map((c) => c.x1));
    ogrenciler.push({
      no, ad: ad2, soyad: soyad2,
      gorsel: satirGorseli(tablo.renkli, Math.max(0, x0 - h * 0.3), s.y0, Math.min(tablo.W, x1 + h * 0.3), s.y1),
      guven: Math.round(Math.min(noH ? noGuven : 100, guven)),
    });
    hamSatirlar.push(`${no} | ${hamIsim}`);
  }
  // Liste büyük harfle basılmışsa (e-Okul) tek tük küçük okunan isimler de büyük yazılır
  const buyukMu = (k) => k && k === k.toLocaleUpperCase('tr');
  const buyukler = ogrenciler.filter((o) => o.ad && buyukMu(`${o.ad}${o.soyad}`)).length;
  if (buyukler >= ogrenciler.length * 0.6) {
    for (const o of ogrenciler) { o.ad = o.ad.toLocaleUpperCase('tr'); o.soyad = o.soyad.toLocaleUpperCase('tr'); }
  }
  ilerleme(1, 'Bitti');
  return { ogrenciler, metin: hamSatirlar.join('\n'), cizgili: tablo.cizgili };
}
