// Deneme sınavı raporu: sıralama, branş, soru ve okuma analizi + Excel (ekransız, saf hesap).
//
// Kurallar
// - Bütün oturumları okutulan öğrenci sıralamaya ve genel ortalamaya girer; bir oturumu eksik olan
//   yalnızca girdiği derslerin branş ve soru analizine katılır.
// - Silinmiş öğrencinin kâğıtları listelenir ama hiçbir ortalamaya katılmaz (kâğıda yeniden öğrenci seçilmelidir).
// - Sıralama toplam nete göredir; eşit netler aynı sırayı alır.
import { harfler, ogrenciPuanla, oturumGetir, oturumSoruSayisi, eksikAnahtarlar } from './deneme.js';
import { subeCelisir } from './deneme-form.js';
import { xlsxOlustur } from './xlsx.js';
import { tarihYaz } from './ui.js';

const yuvarla = (x, b = 2) => { const y = Math.round((x + Number.EPSILON) * 10 ** b) / 10 ** b; return y === 0 ? 0 : y; };
const ort = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const ortYaz = (l, b = 2) => (l.length ? yuvarla(ort(l), b) : null);
const adSirala = (a, b) => a.adSoyad.localeCompare(b.adSoyad, 'tr') || a.no.localeCompare(b.no, 'tr', { numeric: true });

/** Kâğıdın bu oranı ve fazlası boşsa "aşırı boş" sayılır (yanlış yere işaretleme ya da soluk kalem olabilir). */
export const ASIRI_BOS_ORANI = 0.5;
export const PUAN_NOTU = 'Tahmini puan, katsayılı netlerden hesaplanan 100-500 arası bir yaklaşımdır; MEB puanı değildir.';

/** Net kuralının yazısı: "3 yanlış 1 doğruyu götürür" */
export const netKurali = (deneme) => (deneme.yanlisGoturur
  ? `${deneme.yanlisGoturur} yanlış 1 doğruyu götürür` : 'Yanlışlar neti etkilemez');

/** Eşit değerler aynı sırayı alır: [9, 7, 7, 5] → 1, 2, 2, 4 */
const siraBul = (degerler, x) => 1 + degerler.filter((y) => y > x).length;

/**
 * @param {object} deneme
 * @param {object[]} kayitlar     denemenin bütün kâğıtları
 * @param {object[]} ogrenciler   denemenin sınıflarındaki öğrenciler (sinifAdi ile)
 * @param {object[]} ekOgrenciler kâğıdı olan ama denemenin sınıflarında bulunmayan (hâlâ kayıtlı) öğrenciler
 */
export function denemeRaporHesapla(deneme, kayitlar, ogrenciler, ekOgrenciler = []) {
  const goturur = deneme.yanlisGoturur || 0;
  // Toplam net yuvarlanmış ders netlerinden değil doğru/yanlış sayısından: aynı D/Y'li öğrenciler kesin eşit çıksın
  const hamNet = (d, y) => Math.round((d - (goturur ? y / goturur : 0)) * 1e6) / 1e6;

  const dersler = deneme.oturumlar.flatMap((o) => {
    let bas = 0;
    return o.dersler.map((d) => {
      const x = {
        ders: d, ad: d.ad, kisa: d.kisa || d.ad.slice(0, 3).toLocaleUpperCase('tr'), oturumNo: o.no, bas,
        soru: d.soru, gecerli: Array.from({ length: d.soru }, (_, i) => d.anahtar?.[i]).filter(Boolean).length,
      };
      bas += d.soru;
      return x;
    });
  }).map((d, sira) => ({ ...d, sira }));

  const liste = new Map(ogrenciler.map((o) => [o.id, o]));
  const ek = new Map(ekOgrenciler.map((o) => [o.id, o]));
  const sinifSecili = (deneme.sinifIds ?? []).length > 0;

  // Öğrenci + oturum başına tek kâğıt (en son okutulan); fazlası okuma bölümünde gösterilir
  const kisiKagit = new Map();
  const fazla = new Set();
  for (const k of [...kayitlar].sort((a, b) => (a.zaman ?? 0) - (b.zaman ?? 0))) {
    if (k.ogrenciId == null || !oturumGetir(deneme, k.oturum)) continue;
    if (!kisiKagit.has(k.ogrenciId)) kisiKagit.set(k.ogrenciId, new Map());
    const m = kisiKagit.get(k.ogrenciId);
    if (m.has(k.oturum)) fazla.add(m.get(k.oturum).id);
    m.set(k.oturum, k);
  }

  const satirlar = [...kisiKagit].map(([id, m]) => {
    const kendi = [...m.values()];
    const o = liste.get(id) ?? ek.get(id) ?? null;
    const p = ogrenciPuanla(deneme, kendi.map((k) => ({ ...k, secimler: k.secimler ?? [] })));
    const dSonuc = p.dersler.map(({ sonuc: s }, i) => (s ? {
      sorular: s.sorular, dogru: s.dogru, yanlis: s.yanlis, coklu: s.coklu, bos: s.bos,
      net: dersler[i].gecerli ? s.net : null,
      ham: hamNet(s.dogru, s.yanlis),
      yuzde: dersler[i].gecerli ? yuvarla((s.dogru / dersler[i].gecerli) * 100, 1) : null,
    } : null));
    const gecerli = dersler.reduce((t, d, i) => t + (dSonuc[i] ? d.gecerli : 0), 0);
    const ham = hamNet(p.toplam.dogru, p.toplam.yanlis);
    return {
      id,
      no: o?.no ?? kendi.find((k) => k.okunanNo)?.okunanNo ?? '?',
      adSoyad: o ? `${o.ad} ${o.soyad ?? ''}`.trim() : 'Silinmiş öğrenci',
      sinifId: o?.sinifId ?? null,
      sinifAdi: o ? o.sinifAdi ?? 'Silinmiş sınıf' : '–',
      silinmis: !o,
      listeDisi: !!o && !liste.has(id) && sinifSecili,
      kagitlar: kendi.sort((a, b) => a.oturum - b.oturum),
      dersler: dSonuc,
      dogru: p.toplam.dogru, yanlis: p.toplam.yanlis, coklu: p.toplam.coklu, bos: p.toplam.bos,
      gecerli, ham, net: gecerli ? yuvarla(ham) : null,
      tamam: p.tamam, eksikOturumlar: p.eksikOturumlar, puan: p.puan,
      siralanir: p.tamam && !!o && gecerli > 0,
      okulSira: null, sinifSira: null,
    };
  }).sort(adSirala);

  const siralanan = satirlar.filter((r) => r.siralanir);
  for (const r of siralanan) {
    r.okulSira = siraBul(siralanan.map((x) => x.ham), r.ham);
    r.sinifSira = siraBul(siralanan.filter((x) => x.sinifId === r.sinifId).map((x) => x.ham), r.ham);
  }

  const siniflar = [...new Map([...ogrenciler, ...ekOgrenciler].map((o) => [o.sinifId, { id: o.sinifId, ad: o.sinifAdi ?? 'Silinmiş sınıf' }])).values()]
    .sort((a, b) => a.ad.localeCompare(b.ad, 'tr', { numeric: true }));
  const toplamGecerli = dersler.reduce((t, d) => t + d.gecerli, 0);
  return {
    deneme, dersler, satirlar, siniflar, ogrenciler, kayitlar, fazla, sinifSecili,
    toplamGecerli, anahtarYok: toplamGecerli === 0, eksikAnahtar: eksikAnahtarlar(deneme),
  };
}

/** sinifId null → bütün okul. Silinmiş öğrenciler hesaba katılmaz. */
const kapsam = (r, sinifId) => r.satirlar.filter((s) => !s.silinmis && (sinifId == null || s.sinifId === sinifId));

/** Genel özet (yalnızca bütün oturumları okutulan öğrenciler). */
export function ozetHesapla(r, sinifId = null) {
  const hepsi = kapsam(r, sinifId);
  const tam = hepsi.filter((s) => s.siralanir);
  const enCok = tam.length ? Math.max(...tam.map((s) => s.ham)) : null;
  const enAz = tam.length ? Math.min(...tam.map((s) => s.ham)) : null;
  return {
    kisi: tam.length,
    eksik: hepsi.filter((s) => !s.tamam).length,
    ortNet: ortYaz(tam.map((s) => s.ham)),
    ortPuan: ortYaz(tam.filter((s) => s.puan != null).map((s) => s.puan)),
    ortDogru: ortYaz(tam.map((s) => s.dogru)), ortYanlis: ortYaz(tam.map((s) => s.yanlis)), ortBos: ortYaz(tam.map((s) => s.bos)),
    enYuksek: enCok == null ? null : yuvarla(enCok), enYuksekler: tam.filter((s) => s.ham === enCok),
    enDusuk: enAz == null ? null : yuvarla(enAz), enDusukler: tam.filter((s) => s.ham === enAz),
  };
}

/** Ders başına ortalamalar; o dersin oturumuna giren herkes katılır (öteki oturumu eksik olsa da). */
export function bransAnalizi(r, sinifId = null) {
  const hepsi = kapsam(r, sinifId);
  return r.dersler.map((d) => {
    const giren = hepsi.filter((s) => s.dersler[d.sira]).map((s) => ({ satir: s, ...s.dersler[d.sira] }));
    const al = (a) => ortYaz(giren.map((g) => g[a]));
    const b = { ders: d, kisi: giren.length, dogru: null, yanlis: null, coklu: null, bos: null, net: null, yuzde: null, enYuksek: null, enDusuk: null, enYuksekler: [], enDusukler: [], netler: [] };
    if (!giren.length || !d.gecerli) return b;
    const hamlar = giren.map((g) => g.ham);
    const cok = Math.max(...hamlar), az = Math.min(...hamlar);
    return {
      ...b, dogru: al('dogru'), yanlis: al('yanlis'), coklu: al('coklu'), bos: al('bos'), net: al('ham'),
      yuzde: yuvarla((ort(giren.map((g) => g.dogru)) / d.gecerli) * 100, 1),
      enYuksek: yuvarla(cok), enDusuk: yuvarla(az), netler: hamlar,
      enYuksekler: giren.filter((g) => g.ham === cok).map((g) => g.satir),
      enDusukler: giren.filter((g) => g.ham === az).map((g) => g.satir),
    };
  });
}

/** Sınıflar arası karşılaştırma: her sınıfın ders ortalamaları ve genel ortalaması. */
export const sinifKarsilastirma = (r) => r.siniflar
  .map((s) => ({ sinif: s, brans: bransAnalizi(r, s.id), ozet: ozetHesapla(r, s.id) }))
  .filter((x) => x.brans.some((b) => b.kisi));

/** Net dağılımı: [{ ad, sayi }]. Aralığın alt ucu dahildir; son aralık üst ucu da alır. */
export function netDagilimi(netler, enCok) {
  const adim = enCok <= 10 ? 2 : enCok <= 25 ? 4 : enCok <= 50 ? 5 : 10;
  const dilimler = [];
  if (netler.some((n) => n < 0)) dilimler.push({ ad: '0 altı', sayi: netler.filter((n) => n < 0).length });
  for (let a = 0; a < Math.max(enCok, 1); a += adim) {
    const ust = Math.min(a + adim, enCok), son = a + adim >= enCok;
    dilimler.push({ ad: `${a} – ${ust}`, sayi: netler.filter((n) => n >= a && (son || n < ust)).length });
  }
  return dilimler;
}

/** Soru başına şık sayıları ve kimin neyi işaretlediği: ders sırasına göre [{ ders, kisi, sorular }] */
export function soruAnalizi(r, sinifId = null) {
  const H = harfler(r.deneme);
  const hepsi = kapsam(r, sinifId);
  return r.dersler.map((d) => {
    const giren = hepsi.filter((s) => s.dersler[d.sira]);
    const sorular = Array.from({ length: d.soru }, (_, i) => {
      const dogruCevap = d.ders.anahtar?.[i] || '';
      const kisiler = Object.fromEntries([...H, 'bos', 'coklu'].map((h) => [h, []]));
      for (const s of giren) {
        const secim = s.dersler[d.sira].sorular[i].secim;
        (kisiler[!secim ? 'bos' : secim.length > 1 ? 'coklu' : secim] ??= []).push({ satir: s, secim });
      }
      const sayi = Object.fromEntries(H.map((h) => [h, kisiler[h].length]));
      const dogru = dogruCevap ? sayi[dogruCevap] ?? 0 : null;
      const bos = kisiler.bos.length, coklu = kisiler.coklu.length;
      const yanlis = dogruCevap ? giren.length - dogru - bos : null; // çift işaretler dahil
      const enCok = dogruCevap ? Math.max(0, ...H.filter((h) => h !== dogruCevap).map((h) => sayi[h])) : 0;
      return {
        no: i + 1, etiket: `${d.kisa} ${i + 1}`, dogruCevap, sayi, kisiler, bos, coklu, dogru, yanlis,
        dogruYuzde: dogruCevap && giren.length ? yuvarla((dogru / giren.length) * 100, 1) : null,
        yanlisSiklar: enCok ? H.filter((h) => h !== dogruCevap && sayi[h] === enCok) : [],
        yanlisSikSayi: enCok,
        // Çoğunluk aynı "yanlış" şıkta birleşiyorsa anahtar hatalı girilmiş olabilir
        anahtarSuphesi: giren.length >= 5 && enCok > dogru && enCok >= giren.length / 2,
      };
    });
    return { ders: d, kisi: giren.length, sorular };
  });
}

/** En çok yanlış yapılan sorular (boşlar yanlış sayılmaz). analizler: soruAnalizi çıktısı ya da bir parçası */
export const enCokYanlislar = (analizler, adet = 10) => analizler
  .flatMap((a) => a.sorular.filter((s) => s.yanlis > 0).map((s) => ({ ...s, ders: a.ders, kisi: a.kisi })))
  .sort((a, b) => b.yanlis / b.kisi - a.yanlis / a.kisi || a.dogru - b.dogru || a.ders.sira - b.ders.sira || a.no - b.no)
  .slice(0, adet);

/** Okuma durumu: oturum özeti ve kâğıt kâğıt kontrol listesi (kontrol gerekenler önce). */
export function okumaAnalizi(r, sinifId = null) {
  const satirIle = new Map(r.satirlar.map((s) => [s.id, s]));
  const etiketler = new Map(r.deneme.oturumlar.map((o) => [o.no,
    r.dersler.filter((d) => d.oturumNo === o.no).flatMap((d) => Array.from({ length: d.soru }, (_, i) => `${d.kisa} ${i + 1}`))]));

  const kagitlar = r.kayitlar.map((k) => {
    const satir = satirIle.get(k.ogrenciId) ?? null;
    const adlar = etiketler.get(k.oturum) ?? null;
    const secimler = k.secimler ?? [];
    const okunan = k.okunanSecimler ?? secimler;
    const ad = (i) => adlar?.[i] ?? `Soru ${i + 1}`;
    const duzeltilen = [];
    for (let i = 0; i < Math.max(secimler.length, okunan.length); i++) {
      if ((secimler[i] || '') !== (okunan[i] || '')) duzeltilen.push({ i, etiket: ad(i), eski: okunan[i] || '', yeni: secimler[i] || '' });
    }
    const elle = new Set(duzeltilen.map((x) => x.i));
    const n = adlar?.length ?? secimler.length;
    const supheli = (k.supheli ?? []).flatMap((x, i) => (x && !elle.has(i) ? [ad(i)] : [])); // düzeltilen soru artık şüpheli değil
    const bos = Array.from({ length: n }, (_, i) => secimler[i] || '').filter((x) => !x).length;
    const coklu = secimler.flatMap((x, i) => (x && x.length > 1 ? [ad(i)] : []));
    const nedenler = [];
    if (!adlar) nedenler.push(`${k.oturum}. oturum bu denemede artık yok`);
    else if (secimler.length !== adlar.length) nedenler.push(`kâğıtta ${secimler.length}, denemede ${adlar.length} soru var`);
    if (k.ogrenciId == null) nedenler.push('öğrencisi belli değil');
    else if (satir?.silinmis || !satir) nedenler.push('öğrencisi silinmiş');
    if (satir && !satir.silinmis && !k.elleSecildi && subeCelisir(k.okunanSube, satir.sinifAdi)) nedenler.push(`kâğıtta ${k.okunanSube} şubesi işaretli`);
    if (r.fazla.has(k.id)) nedenler.push('aynı öğrencinin daha yeni kâğıdı var');
    if (n && bos / n >= ASIRI_BOS_ORANI) nedenler.push(`${n} sorunun ${bos} tanesi boş`);
    return {
      id: k.id, oturum: k.oturum, satir, okunanNo: k.okunanNo || '', okunanSube: k.okunanSube || '',
      eslesmemis: k.ogrenciId == null, sahipsiz: k.ogrenciId == null || !satir || satir.silinmis,
      // Kâğıtta okunan numara öğrencininkinden farklıysa öğrenci elle seçilmiştir
      elleEslesen: !!satir && !satir.silinmis && !!k.okunanNo && k.okunanNo !== satir.no,
      supheli, duzeltilen, coklu, bos, soru: n, asiriBos: n > 0 && bos / n >= ASIRI_BOS_ORANI, nedenler,
      kontrol: nedenler.length > 0 || supheli.length > 0,
    };
  }).filter((k) => sinifId == null || k.sahipsiz || k.satir.sinifId === sinifId)
    .sort((a, b) => b.sahipsiz - a.sahipsiz || b.nedenler.length - a.nedenler.length || b.supheli.length - a.supheli.length
      || a.oturum - b.oturum || (a.satir?.adSoyad ?? '').localeCompare(b.satir?.adSoyad ?? '', 'tr'));

  const mevcut = r.ogrenciler.filter((o) => sinifId == null || o.sinifId === sinifId);
  const listede = new Set(mevcut.map((o) => o.id));
  const oturumlar = r.deneme.oturumlar.map((o) => {
    const buOturum = kagitlar.filter((k) => k.oturum === o.no);
    const okutulan = new Set(buOturum.filter((k) => !k.sahipsiz).map((k) => k.satir.id));
    return {
      oturum: o, soru: oturumSoruSayisi(o), kagit: buOturum.length, mevcut: mevcut.length,
      okutulan: [...okutulan].filter((id) => listede.has(id)).length,
      listeDisi: [...okutulan].filter((id) => !listede.has(id)).length,
      sahipsiz: buOturum.filter((k) => k.sahipsiz).length,
      okutulmayan: mevcut.filter((x) => !okutulan.has(x.id)),
      supheliKagit: buOturum.filter((k) => k.supheli.length).length,
      supheliSoru: buOturum.reduce((t, k) => t + k.supheli.length, 0),
      duzeltilen: buOturum.reduce((t, k) => t + k.duzeltilen.length, 0),
      coklu: buOturum.reduce((t, k) => t + k.coklu.length, 0),
      asiriBos: buOturum.filter((k) => k.asiriBos).length,
    };
  });
  return { oturumlar, kagitlar, kontrol: kagitlar.filter((k) => k.kontrol) };
}

/** Bir öğrencinin karnesi: ders ders karşılaştırma, sıralar, güçlü/zayıf dersler, hatalı sorular. */
export function ogrenciKarnesi(r, ogrenciId) {
  const satir = r.satirlar.find((s) => s.id === ogrenciId);
  if (!satir) return null;
  const okul = bransAnalizi(r), sinif = satir.sinifId == null ? okul.map(() => null) : bransAnalizi(r, satir.sinifId);
  const dersler = r.dersler.map((d, i) => {
    const s = satir.dersler[i];
    const x = { ders: d, sonuc: s, okul: okul[i], sinif: sinif[i], okulSira: null, sinifSira: null, durum: null, hatalar: [] };
    if (!s || s.net == null) return x;
    x.hatalar = s.sorular.filter((q) => ['yanlis', 'coklu', 'bos'].includes(q.durum));
    if (!satir.silinmis) {
      x.okulSira = siraBul(okul[i].netler, s.ham);
      x.sinifSira = siraBul(sinif[i].netler, s.ham);
    }
    const fark = okul[i].yuzde == null ? 0 : s.yuzde - okul[i].yuzde;
    if (fark <= -10 || (s.yuzde < 40 && fark < 10)) x.durum = 'zayif';
    else if (fark >= 10 || (s.yuzde >= 70 && fark >= 0)) x.durum = 'guclu';
    return x;
  });
  return {
    satir, dersler, okulOzet: ozetHesapla(r), sinifOzet: satir.sinifId == null ? null : ozetHesapla(r, satir.sinifId),
    guclu: dersler.filter((d) => d.durum === 'guclu').sort((a, b) => b.sonuc.yuzde - a.sonuc.yuzde),
    zayif: dersler.filter((d) => d.durum === 'zayif').sort((a, b) => a.sonuc.yuzde - b.sonuc.yuzde),
  };
}

/** Çok sayfalı Excel dosyası (Blob). sinifId verilirse yalnızca o sınıf; okul sırası yine bütün okula göredir. */
export function denemeExcel(r, sinifId = null) {
  const { deneme, dersler } = r;
  const H = harfler(deneme);
  const K = (v) => ({ v, kalin: true });
  const bos = (v) => v ?? '';
  const adlar = (l) => l.map((s) => s.adSoyad).join(', ');
  const sinifYazi = sinifId == null ? 'Tümü' : r.siniflar.find((s) => s.id === sinifId)?.ad ?? '';
  const secili = r.satirlar.filter((s) => sinifId == null || s.sinifId === sinifId);
  const sirali = [...secili].sort((a, b) => (a.okulSira ?? Infinity) - (b.okulSira ?? Infinity) || adSirala(a, b));
  const not = (s) => [
    s.eksikOturumlar.map((n) => `${n}. oturum yok`).join(', '),
    s.silinmis ? 'öğrenci silinmiş' : '', s.listeDisi ? 'denemenin sınıflarında değil' : '',
  ].filter(Boolean).join('; ');
  const bilgi = [
    [K('Deneme'), deneme.ad || ''], [K('Tarih'), tarihYaz(deneme.tarih)], [K('Sınıf'), sinifYazi],
    [K('Net kuralı'), `${netKurali(deneme)}; çift işaret yanlış sayılır`],
    ...(r.eksikAnahtar.length ? [[K('UYARI'), `Anahtarı olmayan sorular değerlendirilmedi: ${r.eksikAnahtar.map((e) => `${e.ders.ad} (${e.eksik.length} soru)`).join(', ')}`]] : []),
    [],
  ];

  const ozet = ozetHesapla(r, sinifId);
  const brans = bransAnalizi(r, sinifId);
  const sonuclar = [
    ...bilgi.slice(0, -1), [K('Tahmini puan'), PUAN_NOTU], [],
    ['Okul sırası', 'Sınıf sırası', 'No', 'Ad Soyad', 'Sınıf', ...dersler.map((d) => `${d.ad} net`),
      'Doğru', 'Yanlış', 'Çift işaret', 'Boş', 'Toplam net', 'Tahmini puan', 'Not'].map(K),
    ...sirali.map((s) => [bos(s.okulSira), bos(s.sinifSira), s.no, s.adSoyad, s.sinifAdi, ...s.dersler.map((d) => bos(d?.net)),
      ...(s.gecerli ? [s.dogru, s.yanlis, s.coklu, s.bos, s.net] : ['', '', '', '', '']), bos(s.puan), not(s)]),
    [],
    ['', '', '', K('Ortalama'), '', ...brans.map((b) => bos(b.net)), bos(ozet.ortDogru), bos(ozet.ortYanlis), '', bos(ozet.ortBos), bos(ozet.ortNet), bos(ozet.ortPuan),
      'Toplam ve puan ortalaması yalnızca bütün oturumlara giren öğrencilerden'],
  ];

  const kars = sinifKarsilastirma(r);
  const bransSayfa = [
    ...bilgi,
    ['Ders', 'Soru', 'Öğrenci', 'Ort. doğru', 'Ort. yanlış', 'Ort. boş', 'Ort. net', 'Başarı (%)', 'En yüksek net', 'En yüksek kimde', 'En düşük net', 'En düşük kimde'].map(K),
    ...brans.map((b) => [b.ders.ad, b.ders.gecerli, b.kisi, bos(b.dogru), bos(b.yanlis), bos(b.bos), bos(b.net), bos(b.yuzde), bos(b.enYuksek), adlar(b.enYuksekler), bos(b.enDusuk), adlar(b.enDusukler)]),
    [], [K('Başarı (%) = ortalama doğru / değerlendirilen soru sayısı')], [],
    [K('Sınıfların ortalama netleri')],
    ['Ders', ...kars.map((x) => x.sinif.ad)].map(K),
    ...dersler.map((d, i) => [d.ad, ...kars.map((x) => bos(x.brans[i].net))]),
    ['Toplam net', ...kars.map((x) => bos(x.ozet.ortNet))].map(K),
  ];

  const soru = [
    ...bilgi,
    ['Ders', 'Soru', 'Doğru cevap', ...H, 'Boş', 'Çift işaret', 'Doğru yapan', 'Doğru (%)', 'En çok seçilen yanlış', 'Kaç kişi', 'Not'].map(K),
    ...soruAnalizi(r, sinifId).flatMap((a) => a.sorular.map((s) => [a.ders.ad, s.no, s.dogruCevap || '(yok)', ...H.map((h) => s.sayi[h]),
      s.bos, s.coklu, bos(s.dogru), bos(s.dogruYuzde), s.yanlisSiklar.join(', '), s.yanlisSikSayi || '', s.anahtarSuphesi ? 'Anahtarı kontrol edin' : ''])),
  ];

  const okuma = okumaAnalizi(r, sinifId);
  const secimYaz = (x) => (x ? x.split('').join('+') : '');
  const kagitIle = new Map(r.kayitlar.map((k) => [k.id, k]));
  const cevapSatiri = (kagitlar) => dersler.flatMap((d) => {
    const k = kagitlar.find((x) => x.oturum === d.oturumNo);
    return Array.from({ length: d.soru }, (_, i) => secimYaz(k?.secimler?.[d.bas + i]));
  });
  const cevaplar = [
    ...bilgi,
    ['No', 'Ad Soyad', 'Sınıf', 'Not', ...dersler.flatMap((d) => Array.from({ length: d.soru }, (_, i) => `${d.kisa}${i + 1}`))].map(K),
    ['', 'CEVAP ANAHTARI', '', '', ...dersler.flatMap((d) => Array.from({ length: d.soru }, (_, i) => d.ders.anahtar?.[i] || ''))].map(K),
    ...[...secili].sort(adSirala).map((s) => [s.no, s.adSoyad, s.sinifAdi, not(s), ...cevapSatiri(s.kagitlar)]),
    ...okuma.kagitlar.filter((k) => k.eslesmemis).map((k) => [k.okunanNo || '?', 'Öğrencisi belli değil', k.okunanSube, `${k.oturum}. oturum kâğıdı`, ...cevapSatiri([kagitIle.get(k.id)])]),
  ];

  const okumaSayfa = [
    ...bilgi,
    ['Oturum', 'Okutulan', 'Mevcut', 'Liste dışı', 'Öğrencisi belirsiz', 'Şüpheli kâğıt', 'Şüpheli soru', 'Elle düzeltilen', 'Çift işaret', 'Aşırı boş kâğıt'].map(K),
    ...okuma.oturumlar.map((o) => [`${o.oturum.no}. ${o.oturum.ad ?? ''}`, o.okutulan, o.mevcut, o.listeDisi, o.sahipsiz, o.supheliKagit, o.supheliSoru, o.duzeltilen, o.coklu, o.asiriBos]),
    [], [K('Okutulmayan öğrenciler')], ['Oturum', 'No', 'Ad Soyad', 'Sınıf'].map(K),
    ...okuma.oturumlar.flatMap((o) => o.okutulmayan.map((x) => [o.oturum.no, x.no, `${x.ad} ${x.soyad ?? ''}`.trim(), x.sinifAdi ?? ''])),
    [], [K('Kâğıtlar')],
    ['Oturum', 'Okunan no', 'Öğrenci', 'Sınıf', 'Kontrol nedeni', 'Şüpheli sorular', 'Elle düzeltilenler', 'Çift işaretler', 'Boş'].map(K),
    ...okuma.kagitlar.map((k) => [k.oturum, k.okunanNo, k.satir?.adSoyad ?? '', k.satir?.sinifAdi ?? k.okunanSube, k.nedenler.join('; '), k.supheli.join(', '),
      k.duzeltilen.map((x) => `${x.etiket}: ${secimYaz(x.eski) || 'boş'} → ${secimYaz(x.yeni) || 'boş'}`).join(', '), k.coklu.join(', '), k.bos]),
  ];

  const dersGenislik = dersler.map(() => 14);
  return xlsxOlustur([
    { ad: 'Sonuçlar', satirlar: sonuclar, genislikler: [14, 12, 8, 26, 10, ...dersGenislik, 8, 8, 11, 8, 11, 13, 40], dondur: bilgi.length + 2 },
    { ad: 'Branş analizi', satirlar: bransSayfa, genislikler: [36, 12, 12, 12, 12, 12, 12, 12, 14, 30, 14, 30] },
    { ad: 'Soru analizi', satirlar: soru, genislikler: [36, 8, 12, ...H.map(() => 6), 6, 11, 12, 10, 20, 9, 22], dondur: bilgi.length + 1 },
    { ad: 'Cevaplar', satirlar: cevaplar, genislikler: [12, 26, 10, 22, ...dersler.flatMap((d) => Array(d.soru).fill(7))], dondur: bilgi.length + 2 },
    { ad: 'Okuma durumu', satirlar: okumaSayfa, genislikler: [22, 12, 26, 12, 36, 30, 36, 20, 12, 16] },
  ]);
}
