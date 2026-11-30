// Cevap kâğıdının geometrisi. Tüm ölçüler milimetre ve TEK bir kâğıda göredir.
//
// Bir cevap kâğıdı A6 boyutundadır (105 x 148.5 mm):
//   - 4'lü çıktıda A4 sayfaya 2x2 olarak bu boyutta basılır,
//   - 1'li çıktıda aynı kâğıt 2 kat büyütülüp A4'ü kaplar.
// A6 ve A4'ün en-boy oranı aynı olduğu için okuyucu ikisini de aynı şablonla okur.
//
// Hem kâğıt çizimi hem okuyucu bu dosyayı kullanır.
// UYARI: Kâğıtlar basılıp dağıtıldıktan sonra buradaki sayıları değiştirmeyin;
// eski kâğıtlar okunamaz hâle gelir.

export const KAGIT = { w: 105, h: 148.5 };
export const A4 = { w: 210, h: 297 };

export const FORM = {
  soruSayisi: 20,
  sikSayisi: 4,
  haneSayisi: 4,
  harfler: ['A', 'B', 'C', 'D'],
};

const BALON_R = 2.2;   // baloncuk yarıçapı (4,4 mm çap)
const KOSE = 6;        // köşe karelerinin kenarı

export function formDuzeni() {
  // Köşe işaretleri: okuyucu fotoğrafı bu dört karenin merkezlerine göre düzeltir.
  const kose = [
    { ad: 'sol-ust', x: 10, y: 10 },
    { ad: 'sag-ust', x: 95, y: 10 },
    { ad: 'sol-alt', x: 10, y: 138.5 },
    { ad: 'sag-alt', x: 95, y: 138.5 },
  ].map((k) => ({ ...k, boyut: KOSE }));

  // Yön işareti: sol üst köşenin yanındaki küçük kare (kâğıt ters tutulursa anlamak için).
  const yonIsareti = { x: 17.5, y: 10, boyut: 3 };

  // Elle yazılacak alanlar
  const alanlar = [
    { etiket: 'Ad Soyad:', x: 9, y: 22, bitis: 96 },
    { etiket: 'Sınıf:', x: 9, y: 30.5, bitis: 40 },
    { etiket: 'Sınav:', x: 44, y: 30.5, bitis: 96 },
  ];

  // Öğrenci numarası: 4 sütun (hane), her sütunda yukarıdan aşağı 0-9.
  const noX0 = 14, noPitchX = 5.6, noY0 = 52, noPitchY = 5.4;
  const ogrenciNo = [];
  for (let h = 0; h < FORM.haneSayisi; h++) {
    const sutun = [];
    for (let d = 0; d < 10; d++) {
      sutun.push({ x: noX0 + h * noPitchX, y: noY0 + d * noPitchY, r: BALON_R, deger: d });
    }
    ogrenciNo.push(sutun);
  }
  const noKutusu = {
    x: noX0 - 4.2,
    y: 39,
    w: (FORM.haneSayisi - 1) * noPitchX + 8.4,
    h: noY0 + 9 * noPitchY + 3.6 - 39,
    baslikY: 37.6,
    yaziKutusuY: 44.8, // rakamın elle yazılacağı küçük kutuların ortası
  };

  // Kitapçık türü (A / B): öğrenci no kutusunun altında. Sonradan eklendi; diğer öğelerin
  // yeri değişmediği için bu alan olmadan basılmış eski kâğıtlar da okunur (kitapçık "boş" çıkar).
  const kitapcik = {
    baslikY: 110.5,
    baloncuklar: ['A', 'B'].map((harf, i) => ({ x: 17.4 + i * 10, y: 116, r: BALON_R, harf })),
  };

  // Cevaplar: 10'ar soruluk 2 sütun.
  const cevapX0 = 39, sutunGenislik = 29, sikPitch = 5.4, cevapY0 = 52, satirPitch = 7.5;
  const sorular = [];
  for (let i = 0; i < FORM.soruSayisi; i++) {
    const sutun = Math.floor(i / 10);
    const satir = i % 10;
    const x0 = cevapX0 + sutun * sutunGenislik;
    const y = cevapY0 + satir * satirPitch;
    sorular.push({
      no: i + 1,
      etiketX: x0 + 5,
      y,
      baloncuklar: FORM.harfler.map((harf, j) => ({ x: x0 + 9 + j * sikPitch, y, r: BALON_R, harf })),
    });
  }
  const sutunBasliklari = [0, 1].map((s) => ({
    y: cevapY0 - 5.5,
    harfler: FORM.harfler.map((harf, j) => ({ x: cevapX0 + s * sutunGenislik + 9 + j * sikPitch, harf })),
  }));

  return { kagit: KAGIT, kose, yonIsareti, alanlar, ogrenciNo, noKutusu, kitapcik, sorular, sutunBasliklari };
}
