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
const MM = {
  MU: 'F.8.2.3.1 Mutasyon',
  MO: 'F.8.2.3.2 Modifikasyon',
  FA: 'F.8.2.3.3 Mutasyon ile modifikasyon farkı',
};
const ADAPT = 'F.8.2.4.1 Adaptasyon';
const A = {
  OR: `${ADAPT}: Adaptasyon örnekleri ve amaçları`,
  CO: `${ADAPT}: Farklı ortamlara uyum (çöl, kutup, su)`,
  KT: `${ADAPT}: Kamuflaj ve taklit`,
  VD: `${ADAPT}: Varyasyon ve doğal seçilim`,
  AY: `${ADAPT}: Adaptasyon, modifikasyon ve mutasyon ayrımı`,
};
const B = {
  GM: 'F.8.2.5.1 Genetik mühendisliği ve biyoteknoloji',
  YZ: 'F.8.2.5.2 Biyoteknolojinin yararları ve zararları',
  GE: 'F.8.2.5.3 Gelecekteki biyoteknoloji uygulamaları',
};

const IKLIMB = 'F.8.1.2.2 İklim bilimi';
const IB = {
  UZ: `${IKLIMB}: İklim bilimciler, meteorologlar ve iklim tipleri`,
  KI: `${IKLIMB}: Sera etkisi ve küresel iklim değişikliği`,
};
const KL = {
  KV: 'F.8.2.2.1 Kalıtım: Temel kavramlar (gen, genotip, fenotip)',
  CP: 'F.8.2.2.2 Kalıtım: Çaprazlama problemleri',
  CI: 'F.8.2.2.2 Kalıtım: Cinsiyetin belirlenmesi',
  AK: 'F.8.2.2.3 Kalıtım: Kalıtsal hastalıklar ve akraba evliliği',
};
const KATI = 'F.8.3.1.1 Katı basıncı';
const KB = {
  YA: `${KATI}: Yüzey alanının etkisi`,
  IK: `${KATI}: Ağırlık ve yüzey alanı birlikte`,
  GH: `${KATI}: Günlük hayatta basıncı artırma ve azaltma`,
  DN: `${KATI}: Deney, hipotez ve değişkenler`,
};
const SIVI = 'F.8.3.1.2 Sıvı basıncı';
const SB = {
  DR: `${SIVI}: Derinliğin etkisi`,
  YO: `${SIVI}: Sıvı yoğunluğunun etkisi`,
  KP: `${SIVI}: Kabın şekli ve bileşik kaplar`,
  GH: `${SIVI}: Günlük hayat ve Pascal prensibi`,
  DN: `${SIVI}: Deney ve değişkenler`,
};
const GAZ = 'F.8.3.1.3 Gaz basıncı';
const GZ = {
  TB: `${GAZ}: Toriçelli deneyi ve barometre`,
  YU: `${GAZ}: Yükseklik ve açık hava basıncı`,
  KG: `${GAZ}: Kapalı kaptaki gazın basıncı`,
  GH: `${GAZ}: Günlük hayat ve teknoloji`,
};
const PER = 'F.8.4.1.1 Periyodik sistem';
const PS = {
  TR: `${PER}: Tarihsel gelişimi`,
  GP: `${PER}: Grup ve periyotların özellikleri`,
  EY: `${PER}: Elementin yerini ve elektron dizilimini bulma`,
};
const SINIF = 'F.8.4.1.2 Element sınıfları';
const ES = {
  OZ: `${SINIF}: Metal, ametal, yarı metal ve soygaz özellikleri`,
  YT: `${SINIF}: Periyodik tablodaki yerleri`,
  TN: `${SINIF}: Özelliğinden element sınıfını bulma`,
};
const DEG = 'F.8.4.2.1 Fiziksel ve kimyasal değişim';
const FK = {
  OR: `${DEG}: Günlük hayattan örnekler`,
  TN: `${DEG}: Tanecik yapısı ve maddenin kimliği`,
  DN: `${DEG}: Deney ve gözlem`,
};
const TEP = 'F.8.4.3.1 Kimyasal tepkimeler';
const KT = {
  KK: `${TEP}: Kütlenin korunumu ve grafikler`,
  TM: `${TEP}: Tepkime denklemi ve tanecik modeli`,
  DN: `${TEP}: Tepkime deneyleri ve belirtileri`,
};
const AB = {
  OZ: 'F.8.4.4.1 Asitler ve bazlar: Genel özellikleri',
  GH: 'F.8.4.4.2 Asitler ve bazlar: Günlük hayattan örnekler, ad ve formüller',
  AY: 'F.8.4.4.3 Asitler ve bazlar: Ayraçlar (indikatörler)',
  PH: 'F.8.4.4.4 Asitler ve bazlar: pH değeri ve nötrleşme',
  ET: 'F.8.4.4.5 Asitler ve bazlar: Maddeler üzerindeki etkileri',
  TE: 'F.8.4.4.6 Asitler ve bazlar: Temizlik malzemeleri',
  YG: 'F.8.4.4.7 Asitler ve bazlar: Asit yağmurları',
};
const ISI = 'F.8.4.5.1 Isı ve sıcaklık';
const IS = {
  OZ: `${ISI}: Öz ısı kavramı ve günlük hayat`,
  OS: `${ISI}: Öz ısının sıcaklık değişimine etkisi`,
  AL: `${ISI}: Isı alışverişi ve denge sıcaklığı`,
  KU: `${ISI}: Kütlenin sıcaklık değişimine etkisi`,
  MI: `${ISI}: Verilen ısı miktarının etkisi`,
  DN: `${ISI}: Deney, hipotez ve değişkenler`,
};
const HD = {
  EB: 'F.8.4.5.2 Hâl değişimi: Erime, donma ve buharlaşma ısısı',
  GR: 'F.8.4.5.3 Hâl değişimi: Isınma ve soğuma grafikleri',
  GH: 'F.8.4.5.4 Hâl değişimi: Günlük hayatta ısı alışverişi',
};
const KE = {
  GE: 'F.8.4.6.1 Kimya endüstrisi: Gelişimi ve ekonomideki yeri',
  TG: 'F.8.4.6.1 Kimya endüstrisi: Tablo ve grafik yorumlama',
  ME: 'F.8.4.6.2 Kimya endüstrisi: Meslek dalları',
};

/** Bütün hazır kazanımlar (çalışma önerileri bunlara göre yazıldı: js/calisma-onerileri.js). */
export const KAZANIM = { M, I, IB, D, KL, MM, A, B, KB, SB, GZ, PS, ES, FK, KT, AB, IS, HD, KE };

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
    ad: 'Mozaik Fen Bilimleri 32 HİT – 4. deneme',
    anahtar: harfler('1B 2A 3B 4C 5B 6D 7B 8C 9D 10D 11C 12B 13A 14D 15D 16D 17B 18B 19A 20D'),
    kazanimlar: [I.IH, I.IH, IB.KI, IB.KI, IB.UZ, IB.KI, I.IH, I.IH, IB.UZ, IB.UZ,
      IB.KI, I.IH, IB.KI, IB.KI, I.IH, IB.KI, IB.KI, I.IH, IB.KI, IB.UZ],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 5. deneme',
    anahtar: harfler('1C 2A 3B 4B 5C 6B 7D 8A 9B 10B 11B 12D 13C 14B 15A 16A 17B 18B 19A 20B'),
    kazanimlar: [D.E, D.Y, D.G, D.Y, D.Y, D.Y, D.G, D.E, D.Y, D.Y,
      D.G, D.E, D.Y, D.G, D.G, D.G, D.G, D.G, D.Y, D.E],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 6. deneme',
    anahtar: harfler('1B 2D 3D 4C 5B 6C 7D 8A 9B 10C 11D 12B 13A 14B 15D 16D 17D 18D 19C 20A'),
    kazanimlar: [KL.CP, KL.CP, KL.CP, KL.CP, KL.AK, KL.CP, KL.CI, KL.AK, KL.CP, KL.KV,
      KL.CP, KL.KV, KL.CP, KL.CP, KL.CP, KL.CP, KL.CP, KL.AK, KL.CP, KL.CP],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 7. deneme',
    anahtar: harfler('1A 2C 3B 4B 5A 6B 7D 8B 9A 10C 11B 12D 13B 14B 15D 16D 17D 18B 19B 20C'),
    kazanimlar: [MM.FA, MM.MU, MM.MO, MM.MU, MM.MO, MM.FA, MM.MO, MM.MO, MM.MU, MM.MU,
      MM.FA, MM.MO, MM.MO, MM.FA, MM.FA, MM.MU, MM.FA, MM.MU, MM.MU, MM.MO],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 8. deneme',
    anahtar: harfler('1D 2B 3B 4B 5C 6D 7B 8D 9D 10D 11B 12D 13D 14A 15C 16D 17D 18A 19A 20D'),
    kazanimlar: [A.OR, A.AY, A.KT, A.VD, A.CO, A.CO, A.OR, A.VD, A.VD, A.VD,
      A.VD, A.OR, A.CO, A.KT, A.KT, A.VD, A.CO, A.CO, A.CO, A.AY],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 9. deneme',
    anahtar: harfler('1B 2A 3C 4A 5D 6B 7D 8D 9A 10A 11D 12B 13D 14D 15C 16D 17B 18D 19D 20A'),
    kazanimlar: [B.GM, B.GM, B.GM, B.GM, B.YZ, B.YZ, B.GM, B.GM, B.YZ, B.GM,
      B.GM, B.GM, B.GM, B.YZ, B.GM, B.YZ, B.GM, B.GM, B.GE, B.GM],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 10. deneme',
    anahtar: harfler('1C 2A 3B 4D 5D 6A 7C 8B 9D 10B 11A 12D 13C 14B 15B 16D 17A 18B 19B 20D'),
    kazanimlar: [KB.YA, KB.GH, KB.DN, KB.IK, KB.IK, KB.IK, KB.DN, KB.IK, KB.GH, KB.IK,
      KB.DN, KB.GH, KB.GH, KB.IK, KB.GH, KB.GH, KB.YA, KB.IK, KB.IK, KB.YA],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 11. deneme',
    anahtar: harfler('1B 2D 3A 4D 5C 6B 7A 8D 9D 10B 11B 12B 13D 14D 15D 16A 17B 18D 19A 20D'),
    kazanimlar: [SB.DN, SB.DR, SB.KP, SB.DR, SB.DN, SB.KP, SB.YO, SB.GH, SB.GH, SB.DR,
      SB.GH, SB.GH, SB.GH, SB.KP, SB.DN, SB.KP, SB.KP, SB.KP, SB.YO, SB.DN],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 12. deneme',
    anahtar: harfler('1A 2D 3B 4B 5B 6C 7C 8A 9D 10D 11D 12C 13C 14A 15D 16A 17C 18A 19C 20A'),
    kazanimlar: [GZ.TB, GZ.GH, GZ.YU, GZ.KG, GZ.KG, GZ.YU, GZ.KG, GZ.KG, GZ.GH, GZ.GH,
      GZ.GH, GZ.KG, GZ.TB, GZ.TB, GZ.TB, GZ.YU, GZ.TB, GZ.KG, GZ.YU, GZ.TB],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 13. deneme',
    anahtar: harfler('1C 2A 3B 4A 5C 6D 7C 8A 9A 10D 11A 12D 13A 14D 15B 16C 17B 18D 19D 20B'),
    kazanimlar: [PS.TR, PS.GP, PS.GP, PS.GP, PS.GP, PS.GP, PS.EY, PS.EY, PS.GP, PS.GP,
      PS.EY, PS.EY, PS.EY, PS.EY, PS.EY, PS.EY, PS.EY, PS.EY, PS.EY, PS.TR],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 14. deneme',
    anahtar: harfler('1C 2D 3B 4A 5B 6B 7D 8A 9B 10C 11C 12B 13C 14D 15B 16D 17C 18C 19D 20D'),
    kazanimlar: [ES.OZ, ES.YT, ES.OZ, ES.TN, ES.YT, ES.TN, ES.YT, ES.YT, ES.OZ, ES.YT,
      ES.TN, ES.TN, ES.TN, ES.YT, ES.OZ, ES.OZ, ES.OZ, ES.OZ, ES.TN, ES.TN],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 15. deneme',
    anahtar: harfler('1C 2B 3B 4B 5A 6A 7D 8D 9B 10C 11A 12B 13C 14C 15B 16C 17D 18A 19C 20B'),
    kazanimlar: [FK.OR, FK.OR, FK.OR, FK.OR, FK.DN, FK.OR, FK.OR, FK.OR, FK.OR, FK.TN,
      FK.OR, FK.TN, FK.OR, FK.TN, FK.OR, FK.OR, FK.OR, FK.OR, FK.OR, FK.TN],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 16. deneme',
    anahtar: harfler('1B 2D 3B 4D 5B 6D 7A 8A 9A 10D 11A 12D 13D 14C 15D 16D 17A 18D 19D 20A'),
    kazanimlar: [KT.KK, KT.TM, KT.TM, KT.DN, KT.KK, KT.DN, KT.KK, KT.KK, KT.TM, KT.DN,
      KT.TM, KT.DN, KT.DN, KT.TM, KT.TM, KT.TM, KT.KK, KT.KK, KT.DN, KT.DN],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 17. deneme',
    anahtar: harfler('1D 2C 3B 4C 5B 6D 7C 8B 9D 10C 11C 12D 13C 14C 15C 16A 17B 18B 19B 20D'),
    kazanimlar: [AB.OZ, AB.AY, AB.AY, AB.PH, AB.AY, AB.PH, AB.PH, AB.OZ, AB.PH, AB.AY,
      AB.AY, AB.AY, AB.PH, AB.YG, AB.PH, AB.ET, AB.ET, AB.GH, AB.TE, AB.GH],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 18. deneme',
    anahtar: harfler('1C 2C 3C 4C 5B 6B 7C 8B 9D 10D 11A 12A 13C 14B 15B 16D 17C 18A 19A 20B'),
    kazanimlar: [IS.OZ, IS.OZ, IS.OZ, IS.OS, IS.OZ, IS.AL, IS.OZ, IS.OZ, IS.OS, IS.AL,
      IS.OZ, IS.OS, IS.OS, IS.OS, IS.AL, IS.AL, IS.DN, IS.OS, IS.AL, IS.OZ],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 19. deneme',
    anahtar: harfler('1B 2D 3B 4A 5C 6C 7B 8D 9C 10A 11C 12B 13B 14C 15B 16A 17B 18C 19C 20A'),
    kazanimlar: [IS.MI, IS.MI, IS.KU, IS.DN, IS.KU, IS.KU, IS.KU, IS.KU, IS.KU, IS.DN,
      IS.DN, IS.DN, IS.MI, IS.KU, IS.KU, IS.KU, IS.DN, IS.MI, IS.MI, IS.KU],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 20. deneme',
    anahtar: harfler('1B 2C 3D 4A 5B 6A 7A 8B 9C 10D 11D 12D 13A 14B 15D 16B 17B 18B 19D 20A'),
    kazanimlar: [HD.GR, HD.EB, HD.EB, HD.GH, HD.EB, HD.GR, HD.EB, HD.EB, HD.GR, HD.EB,
      HD.EB, HD.EB, HD.GR, HD.GR, HD.GR, HD.GR, HD.EB, HD.GR, HD.GH, HD.GR],
  },
  {
    ad: 'Mozaik Fen Bilimleri 32 HİT – 21. deneme',
    anahtar: harfler('1C 2C 3D 4A 5A 6C 7A 8D 9A 10D 11A 12D 13C 14D 15C 16A 17D 18A 19A 20C'),
    kazanimlar: [KE.GE, KE.GE, KE.GE, KE.TG, KE.GE, KE.GE, KE.TG, KE.GE, KE.TG, KE.GE,
      KE.GE, KE.GE, KE.ME, KE.ME, KE.TG, KE.GE, KE.TG, KE.GE, KE.TG, KE.GE],
  },
];

/** Cevap anahtarı birebir aynı olan hazır listeyi bulur (yoksa null). */
export function hazirBul(sinav) {
  const a = sinav?.anahtar?.A;
  if (!a?.length) return null;
  return HAZIR_KAZANIMLAR.find((h) => h.anahtar.length === a.length && h.anahtar.every((x, i) => x === a[i])) || null;
}
