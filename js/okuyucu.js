// Cevap kâğıdı okuyucu (OpenCV.js ile).
//
// Adımlar:
//  1. Fotoğrafta dört siyah köşe karesini bul.
//  2. Kâğıdı düzleştir (perspektif düzeltme) → her mm 8 piksel olan düz bir görüntü.
//  3. Sol üstteki küçük yön karesine bakarak kâğıt ters mi, anla; tersse çevir.
//  4. Gölgeleri dengele, her baloncuğun ne kadar karardığını ölç.
//  5. Her soruda / her hanede hangi baloncuğun işaretli olduğuna karar ver.

import { formDuzeni, FORM } from './layout.js';

// Okunan kâğıt türüne göre değişen değerler. İki tür kâğıt vardır: 20 soruluk küçük cevap kâğıdı (layout.js)
// ve A4 deneme kâğıdı (deneme-form.js). kagitSec() yalnızca OpenCV yüklendikten SONRA, sonuna kadar
// kesintisiz (await'siz) çalışan bölümlerin başında çağrılır; bu yüzden iki okuma birbirine karışmaz.
let OLCEK, DUZEN, K, BEKLENEN_ORAN, KOSE_ORANI, GENISLIK, YUKSEKLIK;
const TEKLI = formDuzeni();

/** @param {object|null} cerceve deneme kâğıdının çerçevesi (denemeCercevesi()); yoksa küçük cevap kâğıdı */
function kagitSec(cerceve) {
  DUZEN = cerceve ?? TEKLI;
  OLCEK = cerceve ? 6 : 8; // düz görüntüde 1 mm = 8 piksel (iki kat büyük olan A4 kâğıtta 6)
  K = Object.fromEntries(DUZEN.kose.map((k) => [k.ad, k]));
  const kisa = K['sag-ust'].x - K['sol-ust'].x;       // köşe merkezleri arası genişlik (mm)
  const uzun = K['sol-alt'].y - K['sol-ust'].y;       // köşe merkezleri arası yükseklik (mm)
  BEKLENEN_ORAN = uzun / kisa;                        // ≈ 1.51 (deneme 1.47)
  KOSE_ORANI = DUZEN.kose[0].boyut / kisa;            // köşe karesi kenarı / genişlik ≈ 0.07 (deneme 0.043)
  GENISLIK = Math.round(DUZEN.kagit.w * OLCEK);
  YUKSEKLIK = Math.round(DUZEN.kagit.h * OLCEK);
}
kagitSec(null);

// Karar eşikleri. "Fark" = baloncuğun, boş baloncukların tipik koyuluğundan ne kadar koyu olduğu (0-1).
// Eşik her kâğıtta, o öğrencinin kaleminin tipik koyuluğuna göre ayarlanır:
//   eşik = tipik dolu baloncuk farkı × kaleminOrani  (enAz ile enCok arasında tutulur)
export const ESIKLER = {
  kaleminOrani: 0.5,  // kendi kaleminin yarısı kadar koyu olmayan iz (ör. silgi izi) işaret sayılmaz
  enAz: 0.22,
  enCok: 0.4,
  ikinciOran: 0.6,    // en koyu baloncuğun en az %60'ı kadar koyu olan ikinci baloncuk "çift işaret" sayılır
  supheliBant: 0.35,  // eşiğe bu oranda yakın kararlar "şüpheli" olarak işaretlenir
  // Baloncuk doluluğu nasıl ölçülür: 'normal' | 'uyarlamali' | 'karma' (bkz. dolulukOlcer).
  // 42 yapay kâğıtlık zor ışık testinde (sert gölge, parlama, karanlık oda, silgi izi):
  //   normal 778/800 · uyarlamalı 798/800 · karma 838/840 (en iyi; silgi izlerini de doğru ayırıyor)
  olcum: 'karma',
  hizala: true,       // her satırda basılı baloncuk halkalarını arayıp gerçek yerini bul (kıvrık kâğıt, mercek)
  uyarlamaliC: 45,    // uyarlamalı eşik: piksel, çevre ortalamasından bu kadar (0-255) koyuysa "koyu" sayılır
};

export class OkumaHatasi extends Error {
  constructor(mesaj, ipucu) {
    super(mesaj);
    this.ipucu = ipucu;
  }
}

// ---------- OpenCV yükleme ----------

let cvSozu = null;

/** OpenCV.js'i (10 MB) ilk ihtiyaçta yükler. */
export function opencvYukle() {
  if (!cvSozu) {
    cvSozu = new Promise((coz, reddet) => {
      if (window.cv?.Mat) return coz(window.cv);
      const s = document.createElement('script');
      s.src = new URL('../vendor/opencv.js', import.meta.url).href;
      s.async = true;
      s.onload = () => {
        const c = window.cv;
        if (c?.Mat) return coz(c);
        if (typeof c?.then === 'function') {
          c.then((m) => {
            // Emscripten modülü kendisi "then" içerir; sonsuz döngüye girmemek için kaldır.
            if (typeof m.then === 'function') delete m.then;
            window.cv = m;
            coz(m);
          });
        } else {
          reddet(new Error('Görüntü işleme kütüphanesi başlatılamadı.'));
        }
      };
      s.onerror = () => reddet(new Error('Görüntü işleme kütüphanesi (vendor/opencv.js) yüklenemedi.'));
      document.head.appendChild(s);
    });
    cvSozu.catch(() => { cvSozu = null; });
  }
  return cvSozu;
}

// ---------- Fotoğrafı tuvale alma ----------

/** Dosyayı (fotoğraf) en uzun kenarı en fazla `enFazla` piksel olan bir tuvale çizer. */
export async function dosyadanTuval(dosya, enFazla = 2000) {
  let kaynak;
  try {
    kaynak = await createImageBitmap(dosya, { imageOrientation: 'from-image' });
  } catch {
    const url = URL.createObjectURL(dosya);
    try {
      kaynak = new Image();
      kaynak.src = url;
      await kaynak.decode();
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const w = kaynak.width, h = kaynak.height;
  const k = Math.min(1, enFazla / Math.max(w, h));
  const tuval = document.createElement('canvas');
  tuval.width = Math.round(w * k);
  tuval.height = Math.round(h * k);
  tuval.getContext('2d').drawImage(kaynak, 0, 0, tuval.width, tuval.height);
  kaynak.close?.();
  return tuval;
}

// ---------- 1. Köşe işaretlerini bulma ----------

function koseAdaylari(cv, gri, t) {
  const bulanik = t(new cv.Mat());
  cv.GaussianBlur(gri, bulanik, new cv.Size(5, 5), 0);
  const blok = (Math.round(Math.max(gri.cols, gri.rows) / 8) | 1);
  // İki hassasiyetle ara: normal ayar çoğu fotoğrafta yeter; sıkı ayar, gölgede kalan köşe
  // karesinin koyu zeminle birleştiği durumları kurtarır. Sonuçlar birleştirilir.
  const tumu = [];
  for (const sabit of [15, 35]) {
    for (const a of tekEsikleAdaylar(cv, bulanik, blok, sabit, t)) {
      if (!tumu.some((b) => uzaklik(a, b) < Math.max(a.kenar, b.kenar) / 2)) tumu.push(a);
    }
  }
  return tumu;
}

function tekEsikleAdaylar(cv, bulanik, blok, sabit, t) {
  const gri = bulanik;
  const ikili = t(new cv.Mat());
  cv.adaptiveThreshold(bulanik, ikili, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV, blok, sabit);

  const konturlar = t(new cv.MatVector());
  const hiyerarsi = t(new cv.Mat());
  cv.findContours(ikili, konturlar, hiyerarsi, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);

  const toplam = gri.cols * gri.rows;
  const adaylar = [];
  for (let i = 0; i < konturlar.size(); i++) {
    const c = konturlar.get(i);
    try {
      const alan = cv.contourArea(c);
      if (alan < toplam * 0.00004 || alan > toplam * 0.02) continue;

      const rr = cv.minAreaRect(c);
      const w = rr.size.width, h = rr.size.height;
      if (!w || !h || Math.min(w, h) / Math.max(w, h) < 0.6) continue;
      // Eğik çekimde kare yamuğa döner ve bulanıklıkta köşeleri yuvarlanır; bu yüzden sınır esnek.
      if (alan / (w * h) < 0.75) continue;

      const yaklasik = new cv.Mat();
      cv.approxPolyDP(c, yaklasik, 0.06 * cv.arcLength(c, true), true);
      const dortKose = yaklasik.rows === 4;
      // Daire de 4 köşeli bir şekle yaklaştırılabilir; ama daire alanı içine çizilen dörtgenin
      // ~1,57 katıdır, kare ise ~1 katı. Böylece doldurulmuş yuvarlak baloncuklar elenir.
      const dortgenAlani = dortKose ? cv.contourArea(yaklasik) : 0;
      yaklasik.delete();
      if (!dortKose || alan / dortgenAlani > 1.2) continue;

      // İçi dolu mu? (öğrenci no yazı kutuları gibi içi boş kareleri ele)
      const r = cv.boundingRect(c);
      const maske = cv.Mat.zeros(r.height, r.width, cv.CV_8UC1);
      cv.drawContours(maske, konturlar, i, new cv.Scalar(255), cv.FILLED, cv.LINE_8, hiyerarsi, 0, new cv.Point(-r.x, -r.y));
      const bolge = ikili.roi(r);
      const kesisim = new cv.Mat();
      cv.bitwise_and(bolge, maske, kesisim);
      const doluluk = cv.countNonZero(kesisim) / Math.max(1, cv.countNonZero(maske));
      maske.delete(); bolge.delete(); kesisim.delete();
      if (doluluk < 0.85) continue;

      const m = cv.moments(c);
      adaylar.push({ x: m.m10 / m.m00, y: m.m01 / m.m00, kenar: Math.sqrt(alan), alan });
    } finally {
      c.delete();
    }
  }
  return adaylar;
}

const uzaklik = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Adaylar arasından cevap kâğıdının dört köşesini oluşturan en iyi dörtlüyü seçer. */
function enIyiDortlu(adaylar) {
  const liste = [...adaylar].sort((a, b) => b.alan - a.alan).slice(0, 18);
  let enIyi = null;
  const n = liste.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
    const dort = [liste[a], liste[b], liste[c], liste[d]];
    const kenarlar = dort.map((p) => p.kenar);
    if (Math.max(...kenarlar) / Math.min(...kenarlar) > 1.8) continue;

    // Merkez etrafında açıya göre sırala (görüntüde saat yönü)
    const mx = dort.reduce((s, p) => s + p.x, 0) / 4;
    const my = dort.reduce((s, p) => s + p.y, 0) / 4;
    let p = dort.slice().sort((u, v) => Math.atan2(u.y - my, u.x - mx) - Math.atan2(v.y - my, v.x - mx));

    // Dışbükey dörtgen mi?
    let isaret = 0, disbukey = true;
    for (let i = 0; i < 4; i++) {
      const o = p[i], q = p[(i + 1) % 4], r = p[(i + 2) % 4];
      const capraz = (q.x - o.x) * (r.y - q.y) - (q.y - o.y) * (r.x - q.x);
      const s = Math.sign(capraz);
      if (!s || (isaret && s !== isaret)) { disbukey = false; break; }
      isaret = s;
    }
    if (!disbukey) continue;

    let s = [0, 1, 2, 3].map((i) => uzaklik(p[i], p[(i + 1) % 4]));
    // p0-p1 kısa kenar olacak şekilde döndür
    if (s[0] + s[2] > s[1] + s[3]) { p = [p[1], p[2], p[3], p[0]]; s = [s[1], s[2], s[3], s[0]]; }
    const kisa = (s[0] + s[2]) / 2, uzun = (s[1] + s[3]) / 2;
    const oran = uzun / kisa;
    if (oran < BEKLENEN_ORAN * 0.8 || oran > BEKLENEN_ORAN * 1.25) continue;
    if (Math.min(s[0], s[2]) / Math.max(s[0], s[2]) < 0.6) continue;
    if (Math.min(s[1], s[3]) / Math.max(s[1], s[3]) < 0.6) continue;
    const kenarOrt = kenarlar.reduce((x, y) => x + y, 0) / 4;
    const ko = kenarOrt / kisa / KOSE_ORANI;
    if (ko < 0.8 || ko > 1.3) continue;

    const puan = kisa * uzun;
    if (!enIyi || puan > enIyi.puan) enIyi = { puan, p };
  }
  return enIyi?.p ?? null;
}

/**
 * Canlı kamera için hızlı köşe arama: küçük bir tuvalde dört köşe karesini bulur.
 * @param {object|null} cerceve deneme kâğıdı aranıyorsa denemeCercevesi()
 * @returns {Promise<{x:number,y:number}[]|null>} tuval koordinatlarında dört nokta ya da null
 */
export async function koseleriBul(tuval, cerceve = null) {
  const cv = await opencvYukle();
  kagitSec(cerceve);
  const matlar = [];
  const t = (m) => { matlar.push(m); return m; };
  try {
    const gri = t(new cv.Mat());
    cv.cvtColor(t(cv.imread(tuval)), gri, cv.COLOR_RGBA2GRAY);
    const p = enIyiDortlu(koseAdaylari(cv, gri, t));
    return p ? p.map((q) => ({ x: q.x, y: q.y })) : null;
  } finally {
    matlar.forEach((m) => m.delete());
  }
}

/** Hata ayıklama: fotoğraftaki köşe adaylarını döndürür (yalnızca testlerde kullanılır). */
export async function _koseTeshisi(tuval, cerceve = null) {
  const cv = await opencvYukle();
  kagitSec(cerceve);
  const matlar = [];
  const t = (m) => { matlar.push(m); return m; };
  try {
    const gri = t(new cv.Mat());
    cv.cvtColor(t(cv.imread(tuval)), gri, cv.COLOR_RGBA2GRAY);
    const k = Math.min(1, 1000 / Math.max(gri.cols, gri.rows));
    const kucuk = t(new cv.Mat());
    cv.resize(gri, kucuk, new cv.Size(Math.round(gri.cols * k), Math.round(gri.rows * k)), 0, 0, cv.INTER_AREA);
    const adaylar = koseAdaylari(cv, kucuk, t);
    return { k, boyut: [kucuk.cols, kucuk.rows], adaylar, dortlu: enIyiDortlu(adaylar) };
  } finally {
    matlar.forEach((m) => m.delete());
  }
}

// ---------- Ana okuma ----------

/**
 * Bir tuvaldeki (fotoğraf) cevap kâğıdını okur.
 * @param {HTMLCanvasElement} tuval
 * @param {{cerceve: object, duzenler: object[]}|null} deneme deneme kâğıdı okunacaksa: çerçeve ve her oturumun
 *   düzeni (denemeDuzeni). Kâğıdın hangi oturuma ait olduğu üstündeki kareden anlaşılır → sonuc.oturum
 * @returns {Promise<object>} okuma sonucu (bkz. sonucOlustur)
 */
export async function kagitOku(tuval, deneme = null) {
  const cv = await opencvYukle();
  kagitSec(deneme?.cerceve ?? null);
  const matlar = [];
  const t = (m) => { matlar.push(m); return m; };
  try {
    const renkli = t(cv.imread(tuval));
    const gri = t(new cv.Mat());
    cv.cvtColor(renkli, gri, cv.COLOR_RGBA2GRAY);

    // Köşe arama küçültülmüş görüntüde yapılır (hızlı)
    const k = Math.min(1, 1000 / Math.max(gri.cols, gri.rows));
    const kucuk = t(new cv.Mat());
    cv.resize(gri, kucuk, new cv.Size(Math.round(gri.cols * k), Math.round(gri.rows * k)), 0, 0, cv.INTER_AREA);
    const adaylar = koseAdaylari(cv, kucuk, t);
    const p = enIyiDortlu(adaylar);
    if (!p) {
      throw new OkumaHatasi('Kâğıdın dört köşesindeki siyah kareler bulunamadı.',
        'Kâğıdın tamamı (dört köşe karesi) fotoğrafta görünmeli. Kâğıdı düz bir zemine koyup tam üstten, gölge düşürmeden çekin.');
    }

    // İki olası yön: p0 sol üst ya da p2 sol üst. Önce p0 kabul et, sonra yön karesiyle kontrol et.
    const kaynak = [p[0], p[1], p[2], p[3]].map((q) => [q.x / k, q.y / k]).flat();
    const hedef = [K['sol-ust'], K['sag-ust'], K['sag-alt'], K['sol-alt']].map((q) => [q.x * OLCEK, q.y * OLCEK]).flat();
    const kaynakM = t(cv.matFromArray(4, 1, cv.CV_32FC2, kaynak));
    const hedefM = t(cv.matFromArray(4, 1, cv.CV_32FC2, hedef));
    const donusum = t(cv.getPerspectiveTransform(kaynakM, hedefM));

    const duz = t(new cv.Mat());
    const duzRenkli = t(new cv.Mat());
    const boyut = new cv.Size(GENISLIK, YUKSEKLIK);
    cv.warpPerspective(gri, duz, donusum, boyut, cv.INTER_LINEAR, cv.BORDER_REPLICATE);
    cv.warpPerspective(renkli, duzRenkli, donusum, boyut, cv.INTER_LINEAR, cv.BORDER_REPLICATE);

    // Gölge dengeleme: her pikseli çevresindeki en açık değere (kâğıt rengine) böl.
    const normal = t(golgeDengele(cv, duz, t));
    // Uyarlamalı eşikleme: her piksel, yakın çevresinin (≈13 mm) ortalamasıyla karşılaştırılır.
    // Işık/gölge/parlama bölgeden bölgeye değişse de kalem izi kendi çevresine göre koyu kalır.
    const uyarlamali = t(new cv.Mat());
    const yumusak = t(new cv.Mat());
    cv.GaussianBlur(duz, yumusak, new cv.Size(3, 3), 0);
    cv.adaptiveThreshold(yumusak, uyarlamali, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV,
      (Math.round(13 * OLCEK) | 1), ESIKLER.uyarlamaliC);

    // Yön kontrolü
    const yi = DUZEN.yonIsareti;
    const yonNormal = bolgeKoyulugu(normal, yi.x, yi.y, yi.boyut * 0.35);
    const yonTers = bolgeKoyulugu(normal, DUZEN.kagit.w - yi.x, DUZEN.kagit.h - yi.y, yi.boyut * 0.35);
    let ters = false;
    if (yonTers > yonNormal) {
      ters = true;
      const gecici = t(new cv.Mat());
      cv.rotate(normal, gecici, cv.ROTATE_180);
      gecici.copyTo(normal);
      cv.rotate(duzRenkli, gecici, cv.ROTATE_180);
      gecici.copyTo(duzRenkli);
      cv.rotate(uyarlamali, gecici, cv.ROTATE_180);
      gecici.copyTo(uyarlamali);
    }
    if (Math.max(yonNormal, yonTers) < 0.35) {
      throw new OkumaHatasi('Kâğıt tanınamadı (yön işareti yok).',
        deneme ? 'Bu denemenin cevap kâğıdını kullandığınızdan emin olun. Fotoğrafta tek bir kâğıt olsun.'
          : 'Bu uygulamanın cevap kâğıdını kullandığınızdan ve 4\'lü sayfayı kestiğinizden emin olun. Fotoğrafta tek bir kâğıt olsun.');
    }
    if (deneme) DUZEN = oturumSec(normal, deneme.duzenler);

    const sonuc = sonucOlustur(normal, uyarlamali, ESIKLER.hizala ? yerelHizala(normal) : DUZEN);
    sonuc.ters = ters;
    if (deneme) sonuc.oturum = DUZEN.oturum;
    sonuc.gorsel = gorselCiz(cv, duzRenkli, sonuc);
    return sonuc;
  } finally {
    for (const m of matlar) { try { m.delete(); } catch { /* zaten silinmiş */ } }
  }
}

/** Kâğıdın üstündeki dört kareden hangisi basılıysa o oturumun düzenini verir. */
function oturumSec(normal, duzenler) {
  const koyu = DUZEN.oturumKareleri.map((k) => ({ oturum: k.oturum, 
    // Mercek bükülmesi üst kenarı birkaç mm kaydırabilir: karenin çevresinde de bakılır (kareler arası 7 mm)
    d: Math.max(...[-2, 0, 2].flatMap((dy) => [-1.5, 0, 1.5].map((dx) => bolgeKoyulugu(normal, k.x + dx, k.y + dy, k.boyut * 0.35)))) }))
    .sort((a, b) => b.d - a.d);
  if (koyu[0].d < 0.35 || koyu[1].d > koyu[0].d * 0.6) {
    throw new OkumaHatasi('Kâğıdın hangi oturuma ait olduğu anlaşılamadı.', 'Kâğıdın sağ üst köşesi net ve gölgesiz görünsün, tekrar çekin.');
  }
  const duzen = duzenler.find((x) => x.oturum === koyu[0].oturum);
  if (!duzen) {
    throw new OkumaHatasi(`Bu kâğıt ${koyu[0].oturum}. oturuma ait ama seçtiğiniz denemede böyle bir oturum yok.`, 'Doğru denemeyi seçtiğinizden emin olun.');
  }
  return duzen;
}

function golgeDengele(cv, duz, t) {
  const arka = t(new cv.Mat());
  const cekirdek = t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(7 * OLCEK + 1, 7 * OLCEK + 1)));
  cv.dilate(duz, arka, cekirdek);
  cv.GaussianBlur(arka, arka, new cv.Size(31, 31), 0);
  const normal = new cv.Mat();
  cv.divide(duz, arka, normal, 255);
  return normal;
}

/** (x, y) mm merkezli, yarıçapı r mm olan dairenin koyuluğu: 0 = beyaz kâğıt, 1 = tam siyah. */
function bolgeKoyulugu(normal, xMm, yMm, rMm) {
  const cx = xMm * OLCEK, cy = yMm * OLCEK, r = rMm * OLCEK;
  const veri = normal.data, w = normal.cols, h = normal.rows;
  let toplam = 0, adet = 0;
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
      toplam += veri[y * w + x];
      adet++;
    }
  }
  return adet ? 1 - toplam / adet / 255 : 0;
}

// ---------- Yerel hizalama ----------
//
// Perspektif düzeltme yalnızca dört köşeye dayanır. Gerçek fotoğrafta kâğıt tam düz durmaz (kıvrılır,
// ortası kalkar) ve telefon objektifi görüntüyü hafifçe büker; bu yüzden köşelerden uzak baloncuklar,
// özellikle sağ sütunun D şıkları, beklenen yerden 1-3 mm kayabilir ve dolu baloncuk "boş" ölçülürdü.
// Çözüm: her satırdaki basılı baloncuk halkalarını küçük bir alanda arayıp gerçek yerlerini bulmak.

const HALKA_NOKTA = 28;
const HALKA_COS = Array.from({ length: HALKA_NOKTA }, (_, i) => Math.cos((2 * Math.PI * i) / HALKA_NOKTA));
const HALKA_SIN = Array.from({ length: HALKA_NOKTA }, (_, i) => Math.sin((2 * Math.PI * i) / HALKA_NOKTA));

/** Bir çember üzerindeki ortalama koyuluk (0-1). */
function cemberKoyulugu(normal, cx, cy, r) {
  const veri = normal.data, w = normal.cols, h = normal.rows;
  let t = 0;
  for (let i = 0; i < HALKA_NOKTA; i++) {
    const x = Math.round(cx + r * HALKA_COS[i]), y = Math.round(cy + r * HALKA_SIN[i]);
    t += x >= 0 && y >= 0 && x < w && y < h ? veri[y * w + x] : 255;
  }
  return 1 - t / HALKA_NOKTA / 255;
}

/** Baloncuk grubunun (dx, dy) mm kaydırıldığında basılı halkalara ne kadar oturduğu. */
function halkaUyumu(normal, baloncuklar, dx, dy) {
  let s = 0;
  for (const b of baloncuklar) {
    const cx = (b.x + dx) * OLCEK, cy = (b.y + dy) * OLCEK, r = b.r * OLCEK;
    // Basılı çizgi koyu, hemen dışı açık kâğıt olmalı (dolu baloncukta da dışı açıktır)
    s += cemberKoyulugu(normal, cx, cy, r) - cemberKoyulugu(normal, cx, cy, r + 0.75 * OLCEK);
  }
  return s / baloncuklar.length;
}

/**
 * Bir grubun en iyi kaymasını, (bx, by) tahmininin çevresinde `menzil` mm içinde arar
 * (önce kaba, sonra ince adımla). Menzil baloncuk aralığının yarısından küçük tutulur ki
 * komşu baloncuğa "kayıp" yanlış hizalanmasın.
 */
function kaymaBul(normal, baloncuklar, bx = 0, by = 0, menzil = 2.4) {
  let en = { dx: bx, dy: by, s: -Infinity };
  const tara = (x0, y0, yaricap, adim) => {
    for (let dy = -yaricap; dy <= yaricap + 1e-9; dy += adim) {
      for (let dx = -yaricap; dx <= yaricap + 1e-9; dx += adim) {
        const x = x0 + dx, y = y0 + dy;
        if (Math.abs(x - bx) > menzil || Math.abs(y - by) > menzil) continue;
        const s = halkaUyumu(normal, baloncuklar, x, y);
        if (s > en.s) en = { dx: x, dy: y, s };
      }
    }
  };
  tara(bx, by, menzil, 0.5);
  tara(en.dx, en.dy, 0.5, 0.125);
  return en;
}

/**
 * Alt alta satırları zincirleme hizalar: kâğıdın bükülmesi satırdan satıra yavaş değişir.
 * İlk satır (köşelere en yakın, en az kaymış olan) 0 çevresinde, sonraki her satır bir öncekinin
 * kayması çevresinde aranır. Böylece 2-4 mm'lik toplam kaymalar da komşu baloncuğa karışmadan bulunur.
 */
function zincirHizala(normal, gruplar) {
  const sonuc = [];
  let onceki = { dx: 0, dy: 0 };
  for (const g of gruplar) {
    const k = kaymaBul(normal, g, onceki.dx, onceki.dy, sonuc.length ? 1.6 : 2.4);
    sonuc.push(k);
    onceki = k;
  }
  return sonuc;
}

const ortancaKayma = (liste) => ({ dx: ortanca(liste.map((k) => k.dx)), dy: ortanca(liste.map((k) => k.dy)) });

/**
 * Sıralı satırların kaymalarını yumuşatır: her satır kendisi ve komşularının ortancasını alır.
 * Böylece tek bir satırda (ör. çok koyu karalanmış) yanlış bulunan kayma komşularca düzeltilir.
 */
function yumusat(kaymalar) {
  return kaymalar.map((_, i) => ortancaKayma(kaymalar.slice(Math.max(0, i - 1), i + 2)));
}

const kaydir = (b, k) => ({ ...b, x: b.x + k.dx, y: b.y + k.dy });

/** Fotoğraftaki gerçek baloncuk yerlerine göre düzeltilmiş yerleşim. */
export function yerelHizala(normal) {
  if (DUZEN.bloklar) return denemeHizala(normal);
  // Sorular: her sütunda 10 satır (4 baloncuk); satır satır kayma, sütun içinde yumuşatma.
  const soruKayma = new Array(DUZEN.sorular.length);
  for (let s = 0; s < DUZEN.sorular.length; s += 10) {
    const grup = zincirHizala(normal, DUZEN.sorular.slice(s, s + 10).map((q) => q.baloncuklar));
    yumusat(grup).forEach((k, i) => { soruKayma[s + i] = k; });
  }
  // Öğrenci no: her rakam satırı (4 hanenin aynı rakamı) bir grup.
  const satirlar = Array.from({ length: 10 }, (_, d) => DUZEN.ogrenciNo.map((sutun) => sutun[d]));
  const noKayma = yumusat(zincirHizala(normal, satirlar));
  const son = noKayma[noKayma.length - 1];
  const kitapcikKayma = kaymaBul(normal, DUZEN.kitapcik.baloncuklar, son.dx, son.dy, 1.6);

  return {
    ogrenciNo: DUZEN.ogrenciNo.map((sutun) => sutun.map((b, d) => kaydir(b, noKayma[d]))),
    kitapcik: { ...DUZEN.kitapcik, baloncuklar: DUZEN.kitapcik.baloncuklar.map((b) => kaydir(b, kitapcikKayma)) },
    sorular: DUZEN.sorular.map((q, i) => ({ ...q, baloncuklar: q.baloncuklar.map((b) => kaydir(b, soruKayma[i])) })),
    kaymalar: { soru: soruKayma, no: noKayma, kitapcik: kitapcikKayma },
  };
}

/** Beklenen yeri (x, y) mm olan dolu küçük karenin gerçek kayması; bulunamazsa null. */
function kareAra(normal, x, y, menzil = 7) {
  // İçi koyu, çevresi açık olmalı: uzun koyu şeritler (masa kenarı) ve çizgiler böyle elenir
  const puan = (dx, dy) => bolgeKoyulugu(normal, x + dx, y + dy, 1.4) - cemberKoyulugu(normal, (x + dx) * OLCEK, (y + dy) * OLCEK, 3.2 * OLCEK);
  let en = { dx: 0, dy: 0, s: -Infinity };
  const tara = (x0, y0, yaricap, adim) => {
    for (let dy = -yaricap; dy <= yaricap + 1e-9; dy += adim) for (let dx = -yaricap; dx <= yaricap + 1e-9; dx += adim) {
      const s = puan(x0 + dx, y0 + dy);
      if (s > en.s) en = { dx: x0 + dx, dy: y0 + dy, s };
    }
  };
  tara(0, 0, menzil, 0.75);
  if (en.s < 0.3) return null;
  // Karenin içinde puan düzdür; en yüksek puanlı noktaların ortası alınır (tam merkez)
  const { dx: cx, dy: cy } = en;
  const noktalar = [];
  for (let dy = -2; dy <= 2; dy += 0.25) for (let dx = -2; dx <= 2; dx += 0.25) noktalar.push({ dx: cx + dx, dy: cy + dy, s: puan(cx + dx, cy + dy) });
  const enIyi = Math.max(...noktalar.map((n) => n.s));
  const ust = noktalar.filter((n) => n.s > enIyi * 0.85);
  return { dx: ust.reduce((t, n) => t + n.dx, 0) / ust.length, dy: ust.reduce((t, n) => t + n.dy, 0) / ust.length };
}

/**
 * Kenar karelerinden kâğıdın bükülmesini çıkarır: (x, y) mm → o noktanın tahmini kayması.
 * Dört kenarın kaymaları içeriye doğru harmanlanır (Coons yüzeyi); köşelerde kayma sıfırdır.
 */
function bukulmeBul(normal) {
  const h = DUZEN.hizaKareleri;
  const X0 = K['sol-ust'].x, X1 = K['sag-ust'].x, Y0 = K['sol-ust'].y, Y1 = K['sol-alt'].y;
  const kenar = (kareler, eksen, bas, son) => {
    const n = [{ t: bas, dx: 0, dy: 0 },
      ...kareler.map((k) => { const b = kareAra(normal, k.x, k.y); return b && { t: k[eksen], ...b }; }).filter(Boolean),
      { t: son, dx: 0, dy: 0 }];
    return (t) => {
      let i = 1;
      while (i < n.length - 1 && n[i].t < t) i++;
      const a = n[i - 1], b = n[i], o = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
      return { dx: a.dx + (b.dx - a.dx) * o, dy: a.dy + (b.dy - a.dy) * o };
    };
  };
  const sol = kenar(h.sol, 'y', Y0, Y1), sag = kenar(h.sag, 'y', Y0, Y1), alt = kenar(h.alt, 'x', X0, X1);
  const tepe = kareAra(normal, h.ust[0].x, h.ust[0].y) ?? { dx: 0, dy: 0 };
  return (x, y) => {
    const u = (x - X0) / (X1 - X0), v = (y - Y0) / (Y1 - Y0);
    const L = sol(y), R = sag(y), B = alt(x), p = 4 * u * (1 - u); // üst kenarda tek kare var: parabol
    const karis = (e) => (1 - u) * L[e] + u * R[e] + (1 - v) * p * tepe[e] + v * B[e];
    return { dx: karis('dx'), dy: karis('dy') };
  };
}

/**
 * Deneme kâğıdı: önce kenar karelerinden her satırın kayması tahmin edilir, sonra satırdaki basılı halkalar
 * bu tahminin yakınında aranır. Tahminden uzaklaşma baloncuk aralığının yarısından küçük tutulur; böylece
 * bir sütunun tamamı yan şıkka kayamaz.
 */
function denemeHizala(normal) {
  const bukulme = bukulmeBul(normal);
  const menzil = Math.min(2, DUZEN.sutunlar[0].adim * 0.38);
  const satirHizala = (gruplar) => {
    let art = { dx: 0, dy: 0 }; // bir önceki satırda tahminden sapma
    const sapmalar = [], tahminler = gruplar.map((g) => bukulme(g.reduce((t, b) => t + b.x, 0) / g.length, g[0].y));
    gruplar.forEach((g, i) => {
      const t = tahminler[i];
      const sinirla = (v) => Math.max(-menzil / 2, Math.min(menzil / 2, v));
      const k = kaymaBul(normal, g, t.dx + sinirla(art.dx), t.dy + sinirla(art.dy), menzil / 2 + 0.5);
      art = { dx: k.dx - t.dx, dy: k.dy - t.dy };
      sapmalar.push(art);
    });
    return yumusat(sapmalar).map((s, i) => ({ dx: tahminler[i].dx + s.dx, dy: tahminler[i].dy + s.dy }));
  };
  const soruKayma = new Array(DUZEN.sorular.length);
  for (const b of DUZEN.bloklar) {
    satirHizala(b.map((s) => DUZEN.sorular[s].baloncuklar)).forEach((k, n) => { soruKayma[b[n]] = k; });
  }
  const noKayma = satirHizala(Array.from({ length: 10 }, (_, r) => DUZEN.ogrenciNo.map((s) => s[r])));
  return {
    ...DUZEN,
    ogrenciNo: DUZEN.ogrenciNo.map((sutun) => sutun.map((b, r) => kaydir(b, noKayma[r]))),
    sube: DUZEN.sube.map((b, r) => kaydir(b, noKayma[r])),
    sorular: DUZEN.sorular.map((q, n) => ({ ...q, baloncuklar: q.baloncuklar.map((b) => kaydir(b, soruKayma[n])) })),
    kaymalar: { soru: soruKayma, no: noKayma },
  };
}

// ---------- Karar ----------

function ortanca(dizi) {
  const s = [...dizi].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Bir grup baloncuktan (bir soru ya da bir hane) hangilerinin işaretli olduğuna karar verir. */
function grupKarari(koyuluklar, taban, esik) {
  const farklar = koyuluklar.map((d) => d - taban);
  const sirali = [...farklar].sort((a, b) => b - a);
  const enBuyuk = sirali[0];
  const yakin = (f) => Math.abs(f - esik) < esik * ESIKLER.supheliBant;
  if (enBuyuk < esik) return { secilen: [], durum: 'bos', supheli: yakin(enBuyuk) };
  const secilen = farklar
    .map((f, i) => (f >= esik && f >= enBuyuk * ESIKLER.ikinciOran ? i : -1))
    .filter((i) => i >= 0);
  // Şüpheli: en koyu işaret eşiğe yakın ya da seçilmeyen ikinci baloncuk da epey koyu
  const supheli = yakin(enBuyuk) || (secilen.length === 1 && yakin(sirali[1]));
  return { secilen, durum: secilen.length === 1 ? 'tamam' : 'coklu', supheli };
}

/**
 * Bir baloncuğun "doluluk" ölçüsü (0-1). ESIKLER.olcum'a göre:
 *  'normal'     : gölge dengelenmiş görüntüde ortalama koyuluk
 *  'uyarlamali' : uyarlamalı eşiklemede "çevresinden belirgin koyu" piksellerin oranı
 *  'karma'      : ikisinin ortalaması
 */
function dolulukOlcer(normal, uyarlamali) {
  const ic = 0.62; // baloncuğun çerçevesine değmeden içini ölç
  return (b) => {
    const r = b.r * ic;
    const n = bolgeKoyulugu(normal, b.x, b.y, r);
    if (ESIKLER.olcum === 'normal' || !uyarlamali) return n;
    const u = 1 - bolgeKoyulugu(uyarlamali, b.x, b.y, r); // ters ikili: 255 = koyu piksel
    return ESIKLER.olcum === 'uyarlamali' ? u : (n + u) / 2;
  };
}

function sonucOlustur(normal, uyarlamali, duzen = DUZEN) {
  const olc = dolulukOlcer(normal, uyarlamali);
  const noKoyu = duzen.ogrenciNo.map((sutun) => sutun.map(olc));
  const cevapKoyu = duzen.sorular.map((s) => s.baloncuklar.map(olc));
  // Tek seçimlik alan: küçük kâğıtta kitapçık (A/B), deneme kâğıdında şube (A-H)
  const alanBalonlari = duzen.kitapcik?.baloncuklar ?? duzen.sube;
  const kitapcikKoyu = alanBalonlari.map(olc);
  // Taban: boş baloncukların tipik koyuluğu (içindeki gri harf/rakam yüzünden 0 değildir)
  const taban = ortanca([...noKoyu.flat(), ...cevapKoyu.flat(), ...kitapcikKoyu]);

  // Bu öğrencinin kaleminin tipik koyuluğu: açıkça doldurulmuş grupların en koyu baloncukları
  const gruplarinEnKoyusu = [...noKoyu, ...cevapKoyu, kitapcikKoyu].map((g) => Math.max(...g) - taban);
  const belirgin = gruplarinEnKoyusu.filter((f) => f >= 0.3);
  const tipik = belirgin.length >= 3 ? ortanca(belirgin) : 0.5;
  const esik = Math.min(ESIKLER.enCok, Math.max(ESIKLER.enAz, tipik * ESIKLER.kaleminOrani));

  const haneler = noKoyu.map((sutun) => {
    const k = grupKarari(sutun, taban, esik);
    return { deger: k.durum === 'tamam' ? String(k.secilen[0]) : null, durum: k.durum, secilen: k.secilen, supheli: k.supheli };
  });
  const noTamam = haneler.every((h) => h.durum === 'tamam');

  const siklar = duzen.harfler ?? FORM.harfler;
  const cevaplar = cevapKoyu.map((d, i) => {
    const k = grupKarari(d, taban, esik);
    const harfler = k.secilen.map((j) => siklar[j]);
    return { soru: i + 1, isaret: k.durum === 'tamam' ? harfler[0] : null, durum: k.durum, secilen: harfler, supheli: k.supheli };
  });

  const kk = grupKarari(kitapcikKoyu, taban, esik);
  const kitapcik = {
    deger: kk.durum === 'tamam' ? alanBalonlari[kk.secilen[0]].harf : null,
    durum: kk.durum,
    secilen: kk.secilen.map((j) => alanBalonlari[j].harf),
    supheli: kk.supheli,
  };

  return {
    ogrenciNo: noTamam ? haneler.map((h) => h.deger).join('') : null,
    haneler,
    ...(duzen.kitapcik ? { kitapcik } : { sube: kitapcik }),
    cevaplar,
    olcumler: { taban, esik, tipik, noKoyu, cevapKoyu, kitapcikKoyu, kaymalar: duzen.kaymalar },
    duzen,
  };
}

// ---------- Sonuç görseli ----------

function gorselCiz(cv, duzRenkli, sonuc) {
  const tuval = document.createElement('canvas');
  cv.imshow(tuval, duzRenkli);
  const ctx = tuval.getContext('2d');
  ctx.lineWidth = 3;
  const halka = (b, renk) => {
    ctx.strokeStyle = renk;
    ctx.beginPath();
    ctx.arc(b.x * OLCEK, b.y * OLCEK, b.r * OLCEK + 3, 0, Math.PI * 2);
    ctx.stroke();
  };
  const DUZEN = sonuc.duzen;
  sonuc.haneler.forEach((h, i) => h.secilen.forEach((d) => halka(DUZEN.ogrenciNo[i][d], h.durum === 'tamam' ? '#1a9b5b' : '#e07b00')));
  const alan = sonuc.kitapcik ?? sonuc.sube;
  alan.secilen.forEach((harf) => halka(
    (DUZEN.kitapcik?.baloncuklar ?? DUZEN.sube).find((b) => b.harf === harf), alan.durum === 'tamam' ? '#1a9b5b' : '#e07b00'));
  sonuc.cevaplar.forEach((c, i) => {
    const soru = DUZEN.sorular[i];
    c.secilen.forEach((harf) => halka(soru.baloncuklar.find((b) => b.harf === harf), c.durum === 'tamam' ? '#1a9b5b' : '#e07b00'));
  });
  return tuval;
}
