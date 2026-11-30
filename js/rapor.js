// Sınav raporu hesaplamaları ve Excel çıktısı.
import { puanla, etkinKitapcik, yanlisOrani, yanlisKuraliYazisi } from './puanlama.js';
import { FORM } from './layout.js';
import { xlsxOlustur } from './xlsx.js';
import { tarihYaz } from './ui.js';

const yuvarla = (x, b = 1) => Math.round(x * 10 ** b) / 10 ** b;

/**
 * @param {object} sinav
 * @param {object[]} sonuclar  sınavın tüm sonuç kayıtları
 * @param {object[]} ogrenciler sınıfın öğrencileri
 */
export function raporHesapla(sinav, sonuclar, ogrenciler) {
  const ogrenciIle = new Map(ogrenciler.map((o) => [o.id, o]));
  const toplamPuan = yuvarla(sinav.puanlar.reduce((a, b) => a + b, 0), 2);

  // Yalnızca öğrencisi belli olan kâğıtlar rapora girer
  const satirlar = sonuclar
    .filter((s) => ogrenciIle.has(s.ogrenciId))
    .map((s) => {
      const o = ogrenciIle.get(s.ogrenciId);
      const p = puanla(sinav, s.secimler, s.kitapcik);
      return {
        sonucId: s.id,
        no: o.no,
        ad: o.ad,
        soyad: o.soyad,
        kitapcik: etkinKitapcik(sinav, s.kitapcik),
        dogru: p.dogru,
        yanlis: p.yanlis,
        bos: p.bos,
        coklu: p.coklu,
        net: p.net,
        puan: p.puan,
        yuzde: toplamPuan ? yuvarla((p.puan / toplamPuan) * 100) : 0,
        sorular: p.sorular,
      };
    })
    .sort((a, b) => a.no.localeCompare(b.no));

  const disarida = sonuclar.length - satirlar.length;
  const puanlar = satirlar.map((r) => r.puan);
  const ozet = {
    okutulan: satirlar.length,
    sinifMevcudu: ogrenciler.length,
    disarida,
    toplamPuan,
    netVar: yanlisOrani(sinav).oran > 0,
    ortalama: puanlar.length ? yuvarla(puanlar.reduce((a, b) => a + b, 0) / puanlar.length, 2) : null,
    enYuksek: puanlar.length ? Math.max(...puanlar) : null,
    enDusuk: puanlar.length ? Math.min(...puanlar) : null,
  };
  ozet.ortalamaYuzde = ozet.ortalama != null && toplamPuan ? yuvarla((ozet.ortalama / toplamPuan) * 100) : null;
  ozet.enYuksekler = satirlar.filter((r) => r.puan === ozet.enYuksek);
  ozet.enDusukler = satirlar.filter((r) => r.puan === ozet.enDusuk);

  // Soru analizi: kitapçık başına ayrı (B kitapçığında soruların sırası farklıdır)
  const kitapciklar = sinav.kitapcikli ? ['A', 'B'] : ['A'];
  const analiz = {};
  for (const k of kitapciklar) {
    const grup = satirlar.filter((r) => r.kitapcik === k);
    analiz[k] = {
      ogrenciSayisi: grup.length,
      sorular: sinav.anahtar[k].map((dogruCevap, i) => {
        const sayi = Object.fromEntries(FORM.harfler.map((h) => [h, 0]));
        let bos = 0, coklu = 0, dogru = 0;
        for (const r of grup) {
          const s = r.sorular[i];
          if (s.durum === 'bos') bos++;
          else if (s.durum === 'coklu') coklu++;
          else sayi[s.secim]++;
          if (s.durum === 'dogru') dogru++;
        }
        return {
          no: i + 1,
          dogruCevap,
          sayi,
          bos,
          coklu,
          dogru,
          dogruYuzde: grup.length ? yuvarla((dogru / grup.length) * 100) : null,
        };
      }),
    };
  }

  return { satirlar, ozet, analiz, kitapciklar };
}

/** Raporu çok sayfalı bir Excel dosyasına çevirir. */
export function raporExcel(sinav, sinifAdi, rapor) {
  const { satirlar, ozet, analiz, kitapciklar } = rapor;
  const K = (v) => ({ v, kalin: true });
  const ciftVar = satirlar.some((r) => r.coklu);
  const bilgi = [
    [K('Sınav'), sinav.ad],
    [K('Sınıf'), sinifAdi],
    [K('Tarih'), tarihYaz(sinav.tarih)],
    [],
  ];

  // 1. Sonuçlar
  const baslik = ['Okul No', 'Ad', 'Soyad', ...(sinav.kitapcikli ? ['Kitapçık'] : []),
    'Doğru', 'Yanlış', 'Boş', ...(ciftVar ? ['Çift İşaret'] : []), ...(ozet.netVar ? ['Net'] : []), 'Puan', 'Yüzde (%)'].map(K);
  const sonuclarSayfa = [
    ...bilgi,
    baslik,
    ...satirlar.map((r) => [r.no, r.ad, r.soyad, ...(sinav.kitapcikli ? [r.kitapcik] : []),
      r.dogru, r.yanlis, r.bos, ...(ciftVar ? [r.coklu] : []), ...(ozet.netVar ? [r.net] : []), r.puan, r.yuzde]),
  ];

  // 2. Cevaplar (öğrenci × soru)
  const n = sinav.anahtar.A.length;
  const cevaplarSayfa = [
    ...bilgi,
    ['Okul No', 'Ad Soyad', ...(sinav.kitapcikli ? ['Kitapçık'] : []), ...Array.from({ length: n }, (_, i) => `S${i + 1}`)].map(K),
    ...kitapciklar.map((k) => [`Anahtar${sinav.kitapcikli ? ` (${k})` : ''}`, '', ...(sinav.kitapcikli ? [k] : []), ...sinav.anahtar[k]].map(K)),
    ...satirlar.map((r) => [r.no, `${r.ad} ${r.soyad}`, ...(sinav.kitapcikli ? [r.kitapcik] : []),
      ...r.sorular.map((s) => (s.durum === 'bos' ? '' : s.secim.split('').join('+')))]),
  ];

  // 3. Soru analizi
  const analizSayfa = [...bilgi];
  for (const k of kitapciklar) {
    const a = analiz[k];
    if (sinav.kitapcikli) analizSayfa.push([K(`${k} kitapçığı (${a.ogrenciSayisi} öğrenci)`)]);
    analizSayfa.push(['Soru', 'Doğru Cevap', ...FORM.harfler, 'Boş', 'Çift İşaret', 'Doğru Yapan', 'Doğru (%)'].map(K));
    for (const s of a.sorular) {
      analizSayfa.push([s.no, s.dogruCevap, ...FORM.harfler.map((h) => s.sayi[h]), s.bos, s.coklu, s.dogru, s.dogruYuzde ?? '']);
    }
    analizSayfa.push([]);
  }

  // 4. Özet
  const kisiler = (liste) => liste.map((r) => `${r.ad} ${r.soyad}`).join(', ');
  const ozetSayfa = [
    ...bilgi,
    [K('Okutulan öğrenci'), ozet.okutulan],
    [K('Sınıf mevcudu'), ozet.sinifMevcudu],
    [K('Toplam puan'), ozet.toplamPuan],
    [K('Yanlış cevaplar'), yanlisKuraliYazisi(sinav)],
    [K('Sınıf ortalaması'), ozet.ortalama ?? ''],
    [K('Ortalama (%)'), ozet.ortalamaYuzde ?? ''],
    [K('En yüksek puan'), ozet.enYuksek ?? '', kisiler(ozet.enYuksekler)],
    [K('En düşük puan'), ozet.enDusuk ?? '', kisiler(ozet.enDusukler)],
  ];

  return xlsxOlustur([
    { ad: 'Sonuçlar', satirlar: sonuclarSayfa, genislikler: [10, 16, 16, ...(sinav.kitapcikli ? [9] : []), 8, 8, 8, ...(ciftVar ? [11] : []), 8, 10], dondur: bilgi.length + 1 },
    { ad: 'Cevaplar', satirlar: cevaplarSayfa, genislikler: [10, 24, ...(sinav.kitapcikli ? [9] : []), ...Array(n).fill(5)], dondur: bilgi.length + 1 },
    { ad: 'Soru Analizi', satirlar: analizSayfa, genislikler: [7, 12, 6, 6, 6, 6, 6, 11, 12, 10] },
    { ad: 'Özet', satirlar: ozetSayfa, genislikler: [20, 12, 40] },
  ]);
}

/** Dosya adında sorun çıkaracak karakterleri temizler. */
export function dosyaAdi(metin) {
  return String(metin).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'rapor';
}
