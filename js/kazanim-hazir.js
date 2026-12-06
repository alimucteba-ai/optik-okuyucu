// Hazır kazanım listeleri. Bir sınavın cevap anahtarı buradaki bir denemenin anahtarıyla birebir aynıysa
// uygulama "Bu denemenin kazanımlarını ekle" önerir; öğretmen listeden elle de seçebilir.
//
// Mozaik Yayınları, Fen Bilimleri 32 HİT (8. sınıf LGS) denemeleri. Ana kazanım kodları kitaptaki
// kazanım kutularından; ":" sonrasındaki alt konu, her sorunun içeriği okunarak verildi.

const MEVSIM = 'F.8.1.1.1 Mevsimler';
const M = {
  EE: `${MEVSIM}: Eksen eğikliği ve sonuçları`,
  GG: `${MEVSIM}: Gece-gündüz süreleri`,
  GA: `${MEVSIM}: Işınların geliş açısı ve enerji`,
  YK: `${MEVSIM}: Yarım kürelerde mevsimler ve özel tarihler`,
  DD: `${MEVSIM}: Dönme ve dolanma hareketi`,
  GB: `${MEVSIM}: Gölge boyu`,
  MD: `${MEVSIM}: Mevsim modeli ve deney`,
};
const IKLIM = 'F.8.1.2.1 İklim ve hava hareketleri';
const I = {
  BR: `${IKLIM}: Basınç ve rüzgâr`,
  YA: `${IKLIM}: Yükselen ve alçalan hava`,
  IH: `${IKLIM}: İklim ile hava olayı ayrımı`,
  YG: `${IKLIM}: Yağış türleri ve oluşumu`,
};
const D = {
  G: "F.8.2.1.1 DNA: Nükleotit, gen, DNA ve kromozom ilişkisi",
  Y: "F.8.2.1.2 DNA: DNA'nın yapısı ve modeli",
  E: "F.8.2.1.3 DNA: DNA'nın kendini eşlemesi",
};

const harfler = (s) => s.replace(/\d+/g, ' ').trim().split(/\s+/);

export const HAZIR_KAZANIMLAR = [
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 1. deneme',
    anahtar: harfler('1B 2C 3C 4C 5B 6C 7C 8D 9A 10A 11D 12B 13D 14C 15C 16D 17B 18D 19B 20B'),
    kazanimlar: [M.EE, M.GG, M.GG, M.GA, M.YK, M.YK, M.EE, M.YK, M.DD, M.EE,
      M.GG, M.GA, M.GA, M.GA, M.YK, M.GB, M.YK, M.YK, M.MD, M.YK],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 2. deneme',
    anahtar: harfler('1A 2B 3C 4B 5D 6A 7D 8C 9A 10D 11B 12A 13C 14A 15D 16D 17B 18C 19B 20D'),
    kazanimlar: [M.GB, M.GA, M.GB, M.YK, M.GA, M.GB, M.GA, M.GB, M.GA, M.GB,
      M.YK, M.MD, M.GB, M.GB, M.MD, M.GA, M.YK, M.GB, M.GA, M.YK],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 3. deneme',
    anahtar: harfler('1C 2D 3C 4A 5A 6D 7C 8D 9B 10D 11C 12A 13D 14D 15C 16D 17B 18C 19A 20C'),
    kazanimlar: [I.BR, I.IH, I.BR, I.BR, I.YG, I.BR, I.YA, I.IH, I.YA, I.IH,
      I.BR, I.BR, I.YG, I.IH, I.IH, I.YG, I.YG, I.BR, I.YA, I.BR],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 5. deneme',
    anahtar: harfler('1C 2A 3B 4B 5C 6B 7D 8A 9B 10B 11B 12D 13C 14B 15A 16A 17B 18B 19A 20B'),
    kazanimlar: [D.E, D.Y, D.G, D.Y, D.Y, D.Y, D.G, D.E, D.Y, D.Y,
      D.G, D.E, D.Y, D.G, D.G, D.G, D.G, D.G, D.Y, D.E],
  },
];

/** Cevap anahtarı birebir aynı olan hazır listeyi bulur (yoksa null). */
export function hazirBul(sinav) {
  const a = sinav?.anahtar?.A;
  if (!a?.length) return null;
  return HAZIR_KAZANIMLAR.find((h) => h.anahtar.length === a.length && h.anahtar.every((x, i) => x === a[i])) || null;
}
