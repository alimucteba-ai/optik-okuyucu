// Öğrencinin sınav sonuçlarından kişisel eksik listesi ve tarihli çalışma planı.
import { ogrenciKazanimAnalizi, kazanimVar, kazanimParcala } from './kazanim.js';
import { calismaOnerisi } from './calisma-onerileri.js';
import { KAZANIM as K } from './kazanim-hazir.js';

export const HEDEF = 70;      // bu başarının altındaki kazanım "eksik" sayılır
const ONCELIK_SINIRI = 40;    // bunun altı öncelikli
export const VARSAYILAN_TARIH = { bas: '2027-01-15', bit: '2027-02-07' };
export const EN_UZUN_GUN = 62;
export const PLANSIZ_SINIR = 4; // bu kadar ya da daha çok denemeye girmeyene plan hazırlanmaz

/** Herkesin çalışacağı yeni konular: 4. ünite, asit ve bazların sonuna kadar. Sırası değişirse eski linkler bozulur. */
export const UNITE4 = [
  { ad: 'Periyodik sistem: tarihsel gelişimi, grup ve periyotlar', k: [K.PS.TR, K.PS.GP] },
  { ad: 'Periyodik sistem: elektron dizilimi ve elementin yeri', k: [K.PS.EY] },
  { ad: 'Element sınıfları: metal, ametal, yarı metal, soygaz', k: [K.ES.OZ, K.ES.YT, K.ES.TN] },
  { ad: 'Fiziksel ve kimyasal değişim', k: [K.FK.OR, K.FK.TN, K.FK.DN] },
  { ad: 'Kimyasal tepkimeler: denklem ve tanecik modeli', k: [K.KT.TM, K.KT.DN] },
  { ad: 'Kimyasal tepkimeler: kütlenin korunumu', k: [K.KT.KK] },
  { ad: 'Asitler ve bazlar: özellikleri ve günlük örnekleri', k: [K.AB.OZ, K.AB.GH] },
  { ad: 'Asitler ve bazlar: ayraçlar ve pH', k: [K.AB.AY, K.AB.PH] },
  { ad: 'Asitler ve bazlar: etkileri, temizlik ürünleri, asit yağmuru', k: [K.AB.ET, K.AB.TE, K.AB.YG] },
];
const UNITE4_SIRA = new Map(UNITE4.flatMap((u, i) => u.k.map((k) => [k, i])));

export const kisaSinavAdi = (ad) => String(ad).replace(/^Mozaik Fen Bilimleri 32 HİT\s*[–-]\s*/, 'Mozaik ');

// ----- Tarihler ("2027-01-15"); saat dilimi kayması olmasın diye UTC ile hesaplanır -----
const gunMs = 86_400_000;
const coz = (t) => { const [y, a, g] = t.split('-').map(Number); return Date.UTC(y, a - 1, g); };
const metin = (ms) => new Date(ms).toISOString().slice(0, 10);
export const tarihGecerli = (t) => /^\d{4}-\d{2}-\d{2}$/.test(t || '') && !Number.isNaN(coz(t)) && metin(coz(t)) === t;
/** "2027-01-15" → "15 Ocak Cuma" (kisa: "15 Oca Cum") */
export function gunYazisi(t, kisa = false) {
  const d = new Date(coz(t));
  const f = (o) => d.toLocaleDateString('tr-TR', { timeZone: 'UTC', ...o });
  return `${d.getUTCDate()} ${f({ month: kisa ? 'short' : 'long' })} ${f({ weekday: kisa ? 'short' : 'long' })}`;
}
export function aralikHatasi(bas, bit) {
  if (!tarihGecerli(bas) || !tarihGecerli(bit)) return 'Başlangıç ve bitiş tarihini seçin.';
  if (bit < bas) return 'Bitiş tarihi başlangıçtan önce olamaz.';
  if ((coz(bit) - coz(bas)) / gunMs >= EN_UZUN_GUN) return `Plan en fazla ${EN_UZUN_GUN} gün olabilir.`;
  if (!calismaGunleri(bas, bit).length) return 'Seçtiğiniz aralıkta yalnızca pazar var.';
  return '';
}
/** Pazar dışındaki günler: [{tarih, hafta, cumartesi}]. Takvim haftası pazartesi başlar. */
export function calismaGunleri(bas, bit) {
  const liste = [];
  let hafta = 1;
  for (let t = coz(bas); t <= coz(bit); t += gunMs) {
    const g = new Date(t).getUTCDay();
    if (g === 1 && liste.length) hafta = liste[liste.length - 1].hafta + 1;
    if (g !== 0) liste.push({ tarih: metin(t), hafta, cumartesi: g === 6 });
  }
  return liste;
}
export function haftalaraBol(gunler) {
  const m = new Map();
  for (const g of gunler) { if (!m.has(g.hafta)) m.set(g.hafta, []); m.get(g.hafta).push(g); }
  return [...m].map(([no, liste]) => ({ no, gunler: liste }));
}

// Az sorudan gelen yüzde yanıltır (1 soruda 1 yanlış = %0). Yumuşatılmış başarı, sıralamada
// çok soruda çok hata yapılan kazanımı öne alır.
const guvenliBasari = (g) => (g.dogru + 1) / (g.toplam + 2);

/** "3. deneme: 4, 7, 12" biçimi için hataları sınava göre toplar. */
function sinavaGore(hatalar) {
  const m = new Map();
  for (const h of hatalar) {
    if (!m.has(h.sinavId)) m.set(h.sinavId, { ad: kisaSinavAdi(h.sinavAd), sorular: [] });
    m.get(h.sinavId).sorular.push(h.soru);
  }
  return [...m.values()].map((x) => ({ ...x, sorular: x.sorular.sort((a, b) => a - b) }));
}
export const yanlisYazisi = (sinavlar) => sinavlar.map((s) => `${s.ad}: ${s.sorular.join(', ')}. soru`).join(' · ');

/**
 * Hafta içi: 4. ünite konuları sırayla, aralarına kişisel eksikler; son hafta içi günü ünite tekrarı.
 * Cumartesi: girmediği denemeler, kalmadıysa haftanın tekrarı.
 * @param {{sinav:object, sonuc:object}[]} kayitlar
 * @param {{bas:string, bit:string, girmedigi?:{id, ad}[]}} secenek
 */
export function planOlustur(kayitlar, { bas, bit, girmedigi = [] }) {
  const konular = ogrenciKazanimAnalizi(kayitlar).map((g) => ({
    ...g,
    duzey: !g.hatalar.length ? 'iyi' : g.yuzde >= HEDEF ? 'tekrar'
      : g.yuzde < ONCELIK_SINIRI && g.toplam > 1 ? 'oncelikli' : 'gelisecek',
    azSoru: g.toplam < 3,
    oneri: calismaOnerisi(g.kazanim),
    sinavlar: sinavaGore(g.hatalar),
  }));
  const sira = (d) => konular.filter((g) => g.duzey === d).sort((a, b) => guvenliBasari(a) - guvenliBasari(b) || b.hatalar.length - a.hatalar.length);
  const eksikler = [...sira('oncelikli'), ...sira('gelisecek')];
  const tekrarlar = sira('tekrar');
  const sonuc = {
    sinavSayisi: kayitlar.filter((k) => kazanimVar(k.sinav)).length,
    eksikler, tekrarlar, iyi: konular.filter((g) => g.duzey === 'iyi'), girmedigi,
    plansiz: girmedigi.length >= PLANSIZ_SINIR, gunler: [], sonraki: [], sigmayanUnite: [],
  };
  if (sonuc.plansiz) return sonuc;

  const gunler = calismaGunleri(bas, bit);
  const haftaIci = gunler.filter((g) => !g.cumartesi);
  const cumartesi = gunler.filter((g) => g.cumartesi);

  // Kişisel eksik 4. ünitedense o konunun gününe eklenir, ayrı gün almaz
  const uniteHata = UNITE4.map(() => []);
  const sirada = [];
  for (const k of [...eksikler, ...tekrarlar]) {
    const u = UNITE4_SIRA.get(k.kazanim);
    if (u == null) sirada.push(k);
    else for (const s of k.sinavlar) {
      const var_ = uniteHata[u].find((x) => x.ad === s.ad);
      if (var_) var_.sorular = [...new Set([...var_.sorular, ...s.sorular])].sort((a, b) => a - b);
      else uniteHata[u].push({ ad: s.ad, sorular: [...s.sorular] });
    }
  }
  const yer = Math.max(haftaIci.length - 1, 0);
  const n = Math.min(UNITE4.length, yer);
  let u = 0;
  haftaIci.forEach((g, i) => {
    if (i === yer) Object.assign(g, { tur: 'unite-tekrar' });
    else if (Math.ceil((i * n) / yer) < Math.ceil(((i + 1) * n) / yer)) { Object.assign(g, { tur: 'unite', no: u, sinavlar: uniteHata[u] }); u++; }
    else if (sirada.length) { const k = sirada.shift(); Object.assign(g, { tur: 'eksik', kazanim: k.kazanim, duzey: k.duzey, sinavlar: k.sinavlar }); }
    else Object.assign(g, { tur: 'soru' });
  });
  const kalan = girmedigi.map((s) => kisaSinavAdi(s.ad));
  cumartesi.forEach((g, i) => {
    const adet = Math.ceil(kalan.length / (cumartesi.length - i));
    Object.assign(g, adet ? { tur: 'deneme', denemeler: kalan.splice(0, adet) } : { tur: 'hafta-tekrar' });
  });
  return { ...sonuc, gunler, sonraki: sirada, sigmayanUnite: UNITE4.slice(u), sigmayanDeneme: kalan };
}

const EKSIK_IS = {
  oncelikli: 'Konu tekrarı, yanlışlarını yeniden çöz, 15 yeni soru',
  gelisecek: 'Kısa konu tekrarı, yanlışlarını yeniden çöz, 10 yeni soru',
  tekrar: 'Yanlışlarını yeniden çöz, 10 yeni soru',
};
/** Bir plan gününün yazıları (uygulama, kâğıt ve öğrencinin link sayfası aynı yazıyı kullanır). */
export function gunMetni(g) {
  const yeniden = g.sinavlar?.length ? yanlisYazisi(g.sinavlar) : '';
  switch (g.tur) {
    case 'unite': return { etiket: '4. ünite', konu: UNITE4[g.no]?.ad ?? '4. ünite', is: 'Konuyu çalış, özet çıkar, 15 soru çöz', oneriler: (UNITE4[g.no]?.k ?? []).map(calismaOnerisi), yeniden };
    case 'unite-tekrar': return { etiket: '4. ünite', konu: 'Periyodik sistemden asit ve bazlara genel tekrar', is: 'Özetlerini oku, 20 karışık soru çöz', oneriler: [], yeniden };
    case 'soru': return { etiket: '4. ünite', konu: 'Soru günü', is: '4. ünitede çalıştığın konulardan 20 karışık soru çöz', oneriler: [], yeniden };
    case 'eksik': return { etiket: 'Eksiğim', konu: kazanimParcala(g.kazanim).ad, is: EKSIK_IS[g.duzey] ?? EKSIK_IS.gelisecek, oneriler: [calismaOnerisi(g.kazanim)], yeniden };
    case 'deneme': return { etiket: 'Deneme', konu: `Girmediğim deneme: ${g.denemeler.join(' ve ')}`, is: 'Süre tutarak çöz, yapamadıklarını işaretle', oneriler: [], yeniden };
    default: return { etiket: 'Tekrar', konu: 'Haftanın tekrarı', is: 'Bu haftanın özetlerini oku, yapamadığın soruları yeniden çöz', oneriler: [], yeniden };
  }
}
