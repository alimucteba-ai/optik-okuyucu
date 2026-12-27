// Cihazda veri saklama (IndexedDB). Veriler yalnızca bu tarayıcıda/telefonda durur.
//
// Tablolar:
//   siniflar   : { id, ad, olusturma }
//   ogrenciler : { id, sinifId, no ("0058" gibi 4 haneli metin), ad, soyad }
//   sinavlar   : { id, ad, tarih ("2026-11-30"), sinifId, kitapcikli,
//                  anahtar: { A: ["A","C",...], B?: [...] }, puanlar: [1, 1, ...], olusturma,
//                  kaynak?: { tur: 'zipgrade', imza, dosya, aktarma } (ZipGrade'den içe aktarıldıysa) }
//   sonuclar   : { id, sinavId, ogrenciId (eşleşmediyse null), okunanNo ("0058" ya da "00?8"),
//                  kitapcik ("A"/"B"/null), kitapcikOkunan, secimler (["A","","AB",...]),
//                  okunanSecimler (ilk okuma; düzeltmeleri göstermek için), supheli ([bool]),
//                  puan, toplamPuan, dogru, yanlis, bos, coklu, gorsel (JPEG Blob), zaman }
//   denemeler, denemeSonuclar : bkz. deneme.js

const DB_AD = 'optik-okuyucu';
const DB_SURUM = 4; // 1: sınıflar + öğrenciler, 2: + sınavlar, 3: + sonuçlar, 4: + denemeler + denemeSonuclar

let baglanti = null;

function ac() {
  if (!baglanti) {
    baglanti = new Promise((coz, reddet) => {
      const r = indexedDB.open(DB_AD, DB_SURUM);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('siniflar')) {
          d.createObjectStore('siniflar', { keyPath: 'id', autoIncrement: true });
        }
        if (!d.objectStoreNames.contains('ogrenciler')) {
          const s = d.createObjectStore('ogrenciler', { keyPath: 'id', autoIncrement: true });
          s.createIndex('sinifId', 'sinifId');
        }
        if (!d.objectStoreNames.contains('sinavlar')) {
          const s = d.createObjectStore('sinavlar', { keyPath: 'id', autoIncrement: true });
          s.createIndex('sinifId', 'sinifId');
        }
        if (!d.objectStoreNames.contains('sonuclar')) {
          const s = d.createObjectStore('sonuclar', { keyPath: 'id', autoIncrement: true });
          s.createIndex('sinavId', 'sinavId');
        }
        if (!d.objectStoreNames.contains('denemeler')) {
          d.createObjectStore('denemeler', { keyPath: 'id', autoIncrement: true });
        }
        if (!d.objectStoreNames.contains('denemeSonuclar')) {
          const s = d.createObjectStore('denemeSonuclar', { keyPath: 'id', autoIncrement: true });
          s.createIndex('denemeId', 'denemeId');
        }
      };
      r.onblocked = () => reddet(new Error('Uygulama başka bir sekmede açık. Diğer sekmeleri kapatıp sayfayı yenileyin.'));
      r.onsuccess = () => {
        // Başka bir sekme veritabanını yükseltmek isterse bağlantıyı bırak
        r.result.onversionchange = () => { r.result.close(); baglanti = null; };
        coz(r.result);
      };
      r.onerror = () => reddet(r.error);
    });
    // Tarayıcıdan verilerin kendiliğinden silinmemesini iste (destekleniyorsa).
    navigator.storage?.persist?.().catch(() => {});
  }
  return baglanti;
}

const bekle = (istek) => new Promise((coz, reddet) => {
  istek.onsuccess = () => coz(istek.result);
  istek.onerror = () => reddet(istek.error);
});

const bitir = (tx) => new Promise((coz, reddet) => {
  tx.oncomplete = () => coz();
  tx.onerror = () => reddet(tx.error);
  tx.onabort = () => reddet(tx.error || new Error('İşlem iptal edildi'));
});

const turkceSirala = (a, b) => a.localeCompare(b, 'tr', { numeric: true });

// ---------- Sınıflar ----------

export async function siniflariGetir() {
  const d = await ac();
  const tx = d.transaction(['siniflar', 'ogrenciler'], 'readonly');
  const [siniflar, ogrenciler] = await Promise.all([
    bekle(tx.objectStore('siniflar').getAll()),
    bekle(tx.objectStore('ogrenciler').getAll()),
  ]);
  const sayilar = {};
  for (const o of ogrenciler) sayilar[o.sinifId] = (sayilar[o.sinifId] || 0) + 1;
  return siniflar
    .map((s) => ({ ...s, ogrenciSayisi: sayilar[s.id] || 0 }))
    .sort((a, b) => turkceSirala(a.ad, b.ad));
}

// Adres çubuğundan gelen geçersiz kimlik (ör. "#/sinif/abc") hata yerine "bulunamadı" sayılır
const gecerliId = (id) => Number.isFinite(id);

export async function sinifGetir(id) {
  if (!gecerliId(id)) return null;
  const d = await ac();
  return bekle(d.transaction('siniflar').objectStore('siniflar').get(id));
}

export async function sinifEkle(ad) {
  const d = await ac();
  return bekle(d.transaction('siniflar', 'readwrite').objectStore('siniflar')
    .add({ ad, olusturma: Date.now() }));
}

export async function sinifAdiDegistir(id, ad) {
  const d = await ac();
  const tx = d.transaction('siniflar', 'readwrite');
  const s = tx.objectStore('siniflar');
  const kayit = await bekle(s.get(id));
  if (kayit) s.put({ ...kayit, ad });
  return bitir(tx);
}

/** Sınıfı ve içindeki tüm öğrencileri siler. */
export async function sinifSil(id) {
  const d = await ac();
  const tx = d.transaction(['siniflar', 'ogrenciler'], 'readwrite');
  tx.objectStore('siniflar').delete(id);
  const anahtarlar = await bekle(tx.objectStore('ogrenciler').index('sinifId').getAllKeys(id));
  for (const k of anahtarlar) tx.objectStore('ogrenciler').delete(k);
  return bitir(tx);
}

// ---------- Öğrenciler ----------

export async function ogrencileriGetir(sinifId) {
  const d = await ac();
  const liste = await bekle(d.transaction('ogrenciler').objectStore('ogrenciler').index('sinifId').getAll(sinifId));
  return liste.sort((a, b) => turkceSirala(a.no, b.no));
}

/** Yeni öğrenci ekler veya (id varsa) günceller. Aynı sınıfta aynı numara varsa hata verir. */
export async function ogrenciKaydet(o) {
  const d = await ac();
  const tx = d.transaction('ogrenciler', 'readwrite');
  const s = tx.objectStore('ogrenciler');
  const sinifta = await bekle(s.index('sinifId').getAll(o.sinifId));
  const cakisan = sinifta.find((x) => x.no === o.no && x.id !== o.id);
  if (cakisan) {
    tx.abort();
    throw new Error(`${o.no} numarası bu sınıfta zaten var (${cakisan.ad} ${cakisan.soyad}).`);
  }
  const kayit = { sinifId: o.sinifId, no: o.no, ad: o.ad, soyad: o.soyad };
  if (o.id != null) kayit.id = o.id;
  s.put(kayit);
  return bitir(tx);
}

export async function ogrenciSil(id) {
  const d = await ac();
  const tx = d.transaction('ogrenciler', 'readwrite');
  tx.objectStore('ogrenciler').delete(id);
  return bitir(tx);
}

/**
 * Dosyadan gelen listeyi sınıfa ekler. Aynı numaralı öğrenci varsa adı güncellenir.
 * @returns {{eklenen:number, guncellenen:number, ayni:number}}
 */
export async function ogrencileriAktar(sinifId, liste) {
  const d = await ac();
  const tx = d.transaction('ogrenciler', 'readwrite');
  const s = tx.objectStore('ogrenciler');
  const mevcut = await bekle(s.index('sinifId').getAll(sinifId));
  const noIle = new Map(mevcut.map((o) => [o.no, o]));
  const sonuc = { eklenen: 0, guncellenen: 0, ayni: 0 };
  for (const o of liste) {
    const eski = noIle.get(o.no);
    if (!eski) {
      s.add({ sinifId, no: o.no, ad: o.ad, soyad: o.soyad });
      sonuc.eklenen++;
    } else if (eski.ad !== o.ad || eski.soyad !== o.soyad) {
      s.put({ ...eski, ad: o.ad, soyad: o.soyad });
      sonuc.guncellenen++;
    } else {
      sonuc.ayni++;
    }
  }
  await bitir(tx);
  return sonuc;
}

// ---------- Sınavlar ----------

/** Tüm sınavlar, sınıf adlarıyla birlikte, en yeni tarih önce. */
export async function sinavlariGetir() {
  const d = await ac();
  const tx = d.transaction(['sinavlar', 'siniflar'], 'readonly');
  const [sinavlar, siniflar] = await Promise.all([
    bekle(tx.objectStore('sinavlar').getAll()),
    bekle(tx.objectStore('siniflar').getAll()),
  ]);
  const sinifAdi = new Map(siniflar.map((s) => [s.id, s.ad]));
  return sinavlar
    .map((s) => ({ ...s, sinifAdi: sinifAdi.get(s.sinifId) ?? null }))
    .sort((a, b) => (b.tarih || '').localeCompare(a.tarih || '') || b.olusturma - a.olusturma);
}

export async function sinavGetir(id) {
  if (!gecerliId(id)) return null;
  const d = await ac();
  return bekle(d.transaction('sinavlar').objectStore('sinavlar').get(id));
}

/** Yeni sınav ekler ya da (id varsa) günceller. Sınavın id'sini döndürür. */
export async function sinavKaydet(sinav) {
  const d = await ac();
  const kayit = { ...sinav };
  if (kayit.id == null) { delete kayit.id; kayit.olusturma = Date.now(); }
  return bekle(d.transaction('sinavlar', 'readwrite').objectStore('sinavlar').put(kayit));
}

/** Sınavı ve okutulmuş tüm sonuçlarını siler. */
export async function sinavSil(id) {
  const d = await ac();
  const tx = d.transaction(['sinavlar', 'sonuclar'], 'readwrite');
  tx.objectStore('sinavlar').delete(id);
  const anahtarlar = await bekle(tx.objectStore('sonuclar').index('sinavId').getAllKeys(id));
  for (const k of anahtarlar) tx.objectStore('sonuclar').delete(k);
  return bitir(tx);
}

// ---------- Sonuçlar ----------

export async function sinavSonuclari(sinavId) {
  const d = await ac();
  const liste = await bekle(d.transaction('sonuclar').objectStore('sonuclar').index('sinavId').getAll(sinavId));
  return liste.sort((a, b) => a.zaman - b.zaman);
}

export async function sonucGetir(id) {
  if (!gecerliId(id)) return null;
  const d = await ac();
  return bekle(d.transaction('sonuclar').objectStore('sonuclar').get(id));
}

/** Yeni sonuç ekler ya da (id varsa) günceller; id döndürür. */
export async function sonucKaydet(kayit) {
  const d = await ac();
  const k = { ...kayit };
  if (k.id == null) delete k.id;
  return bekle(d.transaction('sonuclar', 'readwrite').objectStore('sonuclar').put(k));
}

export async function sonucSil(id) {
  const d = await ac();
  const tx = d.transaction('sonuclar', 'readwrite');
  tx.objectStore('sonuclar').delete(id);
  return bitir(tx);
}

/** Sınavın tüm sonuçlarını verilen fonksiyonla dönüştürüp kaydeder (ör. anahtar değişince yeniden puanlama). */
export async function sonuclariDonustur(sinavId, fn) {
  const d = await ac();
  const tx = d.transaction('sonuclar', 'readwrite');
  const s = tx.objectStore('sonuclar');
  const liste = await bekle(s.index('sinavId').getAll(sinavId));
  for (const k of liste) s.put(fn(k));
  await bitir(tx);
  return liste.length;
}

// ---------- Denemeler ----------

/** Tüm denemeler, en yeni tarih önce. */
export async function denemeleriGetir() {
  const d = await ac();
  const liste = await bekle(d.transaction('denemeler').objectStore('denemeler').getAll());
  return liste.sort((a, b) => (b.tarih || '').localeCompare(a.tarih || '') || b.olusturma - a.olusturma);
}

export async function denemeGetir(id) {
  if (!gecerliId(id)) return null;
  const d = await ac();
  return (await bekle(d.transaction('denemeler').objectStore('denemeler').get(id))) ?? null;
}

/** Yeni deneme ekler ya da (id varsa) günceller; id döndürür. */
export async function denemeKaydet(deneme) {
  const d = await ac();
  const kayit = { ...deneme };
  if (kayit.id == null) { delete kayit.id; kayit.olusturma = Date.now(); }
  return bekle(d.transaction('denemeler', 'readwrite').objectStore('denemeler').put(kayit));
}

/** Denemeyi ve okutulmuş bütün kâğıtlarını siler. */
export async function denemeSil(id) {
  const d = await ac();
  const tx = d.transaction(['denemeler', 'denemeSonuclar'], 'readwrite');
  tx.objectStore('denemeler').delete(id);
  const anahtarlar = await bekle(tx.objectStore('denemeSonuclar').index('denemeId').getAllKeys(id));
  for (const k of anahtarlar) tx.objectStore('denemeSonuclar').delete(k);
  return bitir(tx);
}

/** Denemenin okutulmuş kâğıtları (oturum başına ayrı kayıt), okutma sırasıyla. */
export async function denemeSonuclari(denemeId) {
  const d = await ac();
  const liste = await bekle(d.transaction('denemeSonuclar').objectStore('denemeSonuclar').index('denemeId').getAll(denemeId));
  return liste.sort((a, b) => a.zaman - b.zaman);
}

export async function denemeSonucGetir(id) {
  if (!gecerliId(id)) return null;
  const d = await ac();
  return (await bekle(d.transaction('denemeSonuclar').objectStore('denemeSonuclar').get(id))) ?? null;
}

/**
 * Kâğıdı kaydeder; id döndürür. Öğrencinin aynı oturumda başka kaydı varsa o silinir:
 * öğrenci + oturum başına tek kâğıt kalır (üzerine yazma onayı ekranda önceden alınmalıdır).
 */
export async function denemeSonucKaydet(kayit) {
  const d = await ac();
  const k = { ...kayit };
  if (k.id == null) delete k.id;
  const tx = d.transaction('denemeSonuclar', 'readwrite');
  const s = tx.objectStore('denemeSonuclar');
  if (k.ogrenciId != null) {
    const ayni = await bekle(s.index('denemeId').getAll(k.denemeId));
    for (const x of ayni) if (x.ogrenciId === k.ogrenciId && x.oturum === k.oturum && x.id !== k.id) s.delete(x.id);
  }
  const id = await bekle(s.put(k));
  await bitir(tx);
  return id;
}

export async function denemeSonucSil(id) {
  const d = await ac();
  const tx = d.transaction('denemeSonuclar', 'readwrite');
  tx.objectStore('denemeSonuclar').delete(id);
  return bitir(tx);
}

/** Denemeye giren sınıfların bütün öğrencileri, sinifAdi ile (sınıf, sonra numara sırasında). */
export async function denemeOgrencileri(deneme) {
  const siniflar = (await siniflariGetir()).filter((s) => deneme.sinifIds.includes(s.id));
  const listeler = await Promise.all(siniflar.map(async (s) =>
    (await ogrencileriGetir(s.id)).map((o) => ({ ...o, sinifAdi: s.ad }))));
  return listeler.flat();
}

// ---------- Yedekleme ----------

export const TABLOLAR = ['siniflar', 'ogrenciler', 'sinavlar', 'sonuclar', 'denemeler', 'denemeSonuclar'];

/** Tüm tabloların tüm kayıtları. */
export async function tumVeriler() {
  const d = await ac();
  const tx = d.transaction(TABLOLAR, 'readonly');
  const sonuc = {};
  await Promise.all(TABLOLAR.map(async (t) => { sonuc[t] = await bekle(tx.objectStore(t).getAll()); }));
  return sonuc;
}

/** Mevcut tüm verileri siler ve verilenleri (kimlikleri korunarak) yazar. Tek işlemdir: yarıda kalırsa hiçbiri yazılmaz. */
export async function tumVerileriDegistir(veriler) {
  const d = await ac();
  const tx = d.transaction(TABLOLAR, 'readwrite');
  for (const t of TABLOLAR) {
    const s = tx.objectStore(t);
    s.clear();
    for (const k of veriler[t] || []) s.put(k);
  }
  return bitir(tx);
}

/** Okul numarasına göre öğrenciyi (tüm sınıflarda) bulur. Aynı numara birden çok sınıfta olabilir. */
export async function ogrenciBul(no) {
  const d = await ac();
  const tx = d.transaction(['siniflar', 'ogrenciler'], 'readonly');
  const [siniflar, ogrenciler] = await Promise.all([
    bekle(tx.objectStore('siniflar').getAll()),
    bekle(tx.objectStore('ogrenciler').getAll()),
  ]);
  const sinifAdi = new Map(siniflar.map((s) => [s.id, s.ad]));
  return ogrenciler.filter((o) => o.no === no).map((o) => ({ ...o, sinifAdi: sinifAdi.get(o.sinifId) ?? '?' }));
}

/** Aktarım önizlemesi için: hangi numaralar yeni, hangileri mevcut? */
export async function mevcutNumaralar(sinifId) {
  return new Set((await ogrencileriGetir(sinifId)).map((o) => o.no));
}

/** Tek öğrenci (sınıf adıyla). */
export async function ogrenciGetir(id) {
  if (!gecerliId(id)) return null;
  const d = await ac();
  const o = await bekle(d.transaction('ogrenciler').objectStore('ogrenciler').get(id));
  if (!o) return null;
  const sinif = await bekle(d.transaction('siniflar').objectStore('siniflar').get(o.sinifId));
  return { ...o, sinifAdi: sinif?.ad ?? null };
}

/** Bir öğrencinin bütün sınavlardaki sonuçları ve o sınavların tüm sonuçları (sınıf ortalaması/sıra için). */
export async function ogrenciGecmisi(ogrenciId) {
  const d = await ac();
  const tx = d.transaction(['sinavlar', 'sonuclar'], 'readonly');
  const [sinavlar, sonuclar] = await Promise.all([
    bekle(tx.objectStore('sinavlar').getAll()),
    bekle(tx.objectStore('sonuclar').getAll()),
  ]);
  const sinavIle = new Map(sinavlar.map((s) => [s.id, s]));
  const sinavSonuc = new Map();
  for (const s of sonuclar) {
    if (!sinavSonuc.has(s.sinavId)) sinavSonuc.set(s.sinavId, []);
    sinavSonuc.get(s.sinavId).push(s);
  }
  const kendi = sonuclar.filter((s) => s.ogrenciId === ogrenciId && sinavIle.has(s.sinavId));
  return {
    sinavlar,
    kayitlar: kendi.map((sonuc) => ({ sonuc, sinav: sinavIle.get(sonuc.sinavId), tumu: sinavSonuc.get(sonuc.sinavId) || [] })),
  };
}

/**
 * Sınıfın bütün sınav durumu tek okumada.
 * uygulanan: sınıfın en az bir kâğıdı okutulmuş sınavları (eskiden yeniye); eslesmeyen: öğrencisi belirsiz kâğıtlar.
 */
export async function sinifDurumu(sinifId) {
  const ogrenciler = await ogrencileriGetir(sinifId);
  const d = await ac();
  const tx = d.transaction(['sinavlar', 'sonuclar'], 'readonly');
  const [sinavlar, sonuclar] = await Promise.all([
    bekle(tx.objectStore('sinavlar').getAll()),
    bekle(tx.objectStore('sonuclar').getAll()),
  ]);
  const sinavIle = new Map(sinavlar.map((s) => [s.id, s]));
  const gecmis = new Map(ogrenciler.map((o) => [o.id, []]));
  const okutulan = new Set();
  const bos = new Map();
  for (const sonuc of sonuclar) {
    const sinav = sinavIle.get(sonuc.sinavId);
    if (!sinav) continue;
    okutulan.add(sinav.id);
    if (gecmis.has(sonuc.ogrenciId)) gecmis.get(sonuc.ogrenciId).push({ sonuc, sinav });
    else if (sinav.sinifId === sinifId) bos.set(sinav.id, (bos.get(sinav.id) ?? 0) + 1);
  }
  return {
    ogrenciler, gecmis,
    uygulanan: sinavlar.filter((s) => s.sinifId === sinifId && okutulan.has(s.id))
      .sort((a, b) => (a.tarih || '').localeCompare(b.tarih || '') || a.ad.localeCompare(b.ad, 'tr', { numeric: true })),
    eslesmeyen: [...bos].map(([id, adet]) => ({ sinav: sinavIle.get(id), adet })),
  };
}
