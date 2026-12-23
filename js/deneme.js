// Deneme sınavı: çok dersli, bir ya da iki oturumlu sınavların tanımı ve puanlaması (ekransız, saf hesap).
//
// deneme (tablo: denemeler):
//   { id, ad, okul, tarih ("2026-12-24"), sinifIds: [1, 2], sikSayisi: 4 | 5,
//     yanlisGoturur: 3 (3 yanlış 1 doğruyu götürür; 0 = yanlış etkisiz),
//     formSurum: 1,
//     oturumlar: [ { no: 1, ad: "Sözel Bölüm", sure: 75,
//                    dersler: [ { ad: "Türkçe", kisa: "TÜR", soru: 20, katsayi: 4, anahtar: ["C","A",…] } ] } ],
//     olusturma }
//   Anahtarda '' olan soru değerlendirme dışıdır (henüz girilmemiş ya da iptal edilmiş).
//
// denemeSonuclar: okutulan HER KÂĞIT bir kayıttır (öğrencinin iki oturumu = iki kayıt):
//   { id, denemeId, oturum: 1, ogrenciId | null, okunanNo ("0058", "00?8"), okunanSube ("B" | null),
//     secimler: ["A","","AB",…] (oturumun bütün dersleri art arda), okunanSecimler (ilk okuma),
//     supheli: [bool], gorsel (JPEG Blob), zaman }

export const FORM_SURUM = 1;
export const EN_COK_OTURUM = 4;
const HARFLER = ['A', 'B', 'C', 'D', 'E'];
export const harfler = (deneme) => HARFLER.slice(0, deneme.sikSayisi || 4);

const ders = (ad, kisa, soru, katsayi) => ({ ad, kisa, soru, katsayi, anahtar: Array(soru).fill('') });

/** Hazır deneme türleri. Her çağrıda yeni nesne üretir. */
export const SABLONLAR = [
  {
    id: 'lgs',
    ad: 'LGS (iki oturum, 50 + 40 soru)',
    uret: () => ({
      sikSayisi: 4,
      yanlisGoturur: 3,
      oturumlar: [
        { no: 1, ad: 'Sözel Bölüm', sure: 75, dersler: [
          ders('Türkçe', 'TÜR', 20, 4),
          ders('T.C. İnkılap Tarihi ve Atatürkçülük', 'İNK', 10, 1),
          ders('Din Kültürü ve Ahlak Bilgisi', 'DİN', 10, 1),
          ders('Yabancı Dil (İngilizce)', 'İNG', 10, 1),
        ] },
        { no: 2, ad: 'Sayısal Bölüm', sure: 80, dersler: [
          ders('Matematik', 'MAT', 20, 4),
          ders('Fen Bilimleri', 'FEN', 20, 4),
        ] },
      ],
    }),
  },
  {
    id: 'tek',
    ad: 'Tek oturum (90 soru, 6 ders)',
    uret: () => ({
      sikSayisi: 4,
      yanlisGoturur: 3,
      oturumlar: [
        { no: 1, ad: 'Deneme Sınavı', sure: 155, dersler: [
          ders('Türkçe', 'TÜR', 20, 4),
          ders('Matematik', 'MAT', 20, 4),
          ders('Fen Bilimleri', 'FEN', 20, 4),
          ders('Sosyal Bilgiler', 'SOS', 10, 1),
          ders('Din Kültürü ve Ahlak Bilgisi', 'DİN', 10, 1),
          ders('Yabancı Dil (İngilizce)', 'İNG', 10, 1),
        ] },
      ],
    }),
  },
];

export const oturumGetir = (deneme, no) => deneme.oturumlar.find((o) => o.no === Number(no)) ?? null;
export const oturumSoruSayisi = (oturum) => oturum.dersler.reduce((t, d) => t + d.soru, 0);
export const denemeSoruSayisi = (deneme) => deneme.oturumlar.reduce((t, o) => t + oturumSoruSayisi(o), 0);

/** Oturumdaki sorular, kâğıttaki sırayla: [{ ders, dersNo (0'dan), no (dersteki soru no), dogruCevap }] */
export function oturumSorulari(oturum) {
  return oturum.dersler.flatMap((d, dersNo) =>
    Array.from({ length: d.soru }, (_, i) => ({ ders: d, dersNo, no: i + 1, dogruCevap: d.anahtar?.[i] || '' })));
}

/** Anahtarı eksik dersler: [{ oturum, ders, eksik: [soru no…] }] (boşsa anahtar tamam). */
export function eksikAnahtarlar(deneme) {
  return deneme.oturumlar.flatMap((o) => o.dersler.map((d) => ({
    oturum: o, ders: d,
    eksik: Array.from({ length: d.soru }, (_, i) => i + 1).filter((n) => !d.anahtar?.[n - 1]),
  }))).filter((x) => x.eksik.length);
}

const yuvarla = (x) => Math.round(x * 100) / 100;
const bosSayac = () => ({ dogru: 0, yanlis: 0, coklu: 0, bos: 0, net: 0 });

/**
 * Bir dersi puanlar. "yanlis" çift işaretleri İÇERİR (çift işaret yanlış sayılır); "coklu" bilgi içindir.
 * @returns {{sorular: {no, secim, dogruCevap, durum:'dogru'|'yanlis'|'bos'|'coklu'|'disi'}[], dogru, yanlis, coklu, bos, net}}
 */
export function dersPuanla(d, secimler, yanlisGoturur) {
  const s = { sorular: [], ...bosSayac() };
  for (let i = 0; i < d.soru; i++) {
    const secim = secimler[i] || '';
    const dogruCevap = d.anahtar?.[i] || '';
    const durum = !dogruCevap ? 'disi' : !secim ? 'bos' : secim.length > 1 ? 'coklu' : secim === dogruCevap ? 'dogru' : 'yanlis';
    s.sorular.push({ no: i + 1, secim, dogruCevap, durum });
    if (durum === 'dogru') s.dogru++;
    else if (durum === 'bos') s.bos++;
    else if (durum === 'yanlis') s.yanlis++;
    else if (durum === 'coklu') { s.yanlis++; s.coklu++; }
  }
  s.net = yuvarla(s.dogru - (yanlisGoturur ? s.yanlis / yanlisGoturur : 0));
  return s;
}

/** Tek bir kâğıdı puanlar: { dersler: [{ ders, ...dersPuanla }], toplam: { dogru, yanlis, coklu, bos, net } } */
export function kagitPuanla(deneme, oturumNo, secimler) {
  const oturum = oturumGetir(deneme, oturumNo);
  let bas = 0;
  const dersler = oturum.dersler.map((d) => {
    const r = { ders: d, ...dersPuanla(d, secimler.slice(bas, bas + d.soru), deneme.yanlisGoturur) };
    bas += d.soru;
    return r;
  });
  return { dersler, toplam: topla(dersler, deneme.yanlisGoturur) };
}

const hamNet = (r, goturur) => r.dogru - (goturur ? r.yanlis / goturur : 0);

function topla(liste, goturur) {
  const t = bosSayac();
  for (const r of liste) for (const a of Object.keys(t)) t[a] += r[a];
  t.net = yuvarla(hamNet(t, goturur)); // yuvarlanmış ders netleri toplanmaz
  return t;
}

/**
 * Bir öğrencinin bütün oturumlarını birleştirir.
 * @param {object[]} kayitlar öğrencinin bu denemedeki kayıtları (oturum başına en çok bir)
 * @returns {{dersler: {ders, oturumNo, sonuc: object|null}[], toplam, tamam: boolean, eksikOturumlar: number[], puan: number|null}}
 *   sonuc null → o oturumun kâğıdı okutulmadı. puan yalnızca bütün oturumlar okutulduysa hesaplanır.
 */
export function ogrenciPuanla(deneme, kayitlar) {
  const dersler = [], eksikOturumlar = [];
  for (const o of deneme.oturumlar) {
    const kayit = kayitlar.find((k) => k.oturum === o.no);
    if (!kayit) eksikOturumlar.push(o.no);
    const p = kayit && kagitPuanla(deneme, o.no, kayit.secimler);
    o.dersler.forEach((d, i) => dersler.push({ ders: d, oturumNo: o.no, sonuc: p ? p.dersler[i] : null }));
  }
  const toplam = topla(dersler.filter((d) => d.sonuc).map((d) => d.sonuc), deneme.yanlisGoturur);
  const tamam = eksikOturumlar.length === 0;
  return { dersler, toplam, tamam, eksikOturumlar, puan: tamam ? tahminiPuan(deneme, dersler) : null };
}

/**
 * 100-500 arası TAHMİNİ puan: katsayılı netlerin en yüksek olası değere oranı.
 * Gerçek LGS puanı ülke ortalaması ve standart sapmasıyla hesaplanır; bu yüzden ekranda daima "tahmini" yazılmalıdır.
 */
function tahminiPuan(deneme, dersler) {
  let alinan = 0, enCok = 0;
  for (const { ders: d, sonuc } of dersler) {
    const gecerli = sonuc.sorular.filter((s) => s.durum !== 'disi').length;
    alinan += hamNet(sonuc, deneme.yanlisGoturur) * (d.katsayi || 1);
    enCok += gecerli * (d.katsayi || 1);
  }
  if (!enCok) return null;
  return yuvarla(100 + 400 * Math.max(0, alinan / enCok));
}

// ---------- Okunan numarayı öğrenciye eşleme ----------

/**
 * Okunan haneleri numaraya çevirir. Öğrenci "58"i sağa ya da sola yaslı kodlamış olabilir (kalan haneler boş):
 * işaretli haneler bitişikse başa sıfır eklenir.
 * @param {{deger:string|null, durum:'tamam'|'bos'|'coklu'}[]} haneler
 * @returns {{no: string|null, yazi: string}} no: okunamadıysa null; yazi: "00?8" gibi gösterim
 */
export function numaraCoz(haneler) {
  const yazi = haneler.map((h) => (h.durum === 'bos' ? '_' : h.deger ?? '?')).join('');
  const dolu = yazi.replace(/^_+|_+$/g, '');
  if (!/^\d+$/.test(dolu)) return { no: null, yazi: yazi.replace(/_/g, '?') };
  return { no: dolu.padStart(haneler.length, '0'), yazi: dolu.padStart(haneler.length, '0') };
}

/** "8-B", "8/B", "8B", "8 b sınıfı" → "B" (şube harfi bulunamazsa null) */
export function subeHarfi(sinifAdi) {
  const m = /\d+\s*[-/. ]?\s*([A-ZÇĞİÖŞÜ])(?![A-ZÇĞİÖŞÜ])/.exec(String(sinifAdi ?? '').toLocaleUpperCase('tr'));
  return m?.[1] ?? null;
}

/**
 * Numaraya uyan öğrenci. Aynı numara birden çok sınıfta varsa şube ayırır; şube de ayıramıyorsa null (elle seçilir).
 * @param {object[]} ogrenciler { id, no, sinifAdi, … } denemeye giren bütün sınıflardan
 */
export function ogrenciEsle(ogrenciler, no, sube) {
  if (!no) return null;
  const uyan = ogrenciler.filter((o) => o.no === no);
  if (uyan.length <= 1) return uyan[0] ?? null;
  const subeli = uyan.filter((o) => sube && subeHarfi(o.sinifAdi) === sube);
  return subeli.length === 1 ? subeli[0] : null;
}
