// Öğrencinin sınav sonuçlarından kişisel eksik listesi ve gün gün çalışma planı.
import { ogrenciKazanimAnalizi, kazanimVar } from './kazanim.js';
import { calismaOnerisi } from './calisma-onerileri.js';

export const HEDEF = 70;      // bu başarının altındaki kazanım "eksik" sayılır
const ONCELIK_SINIRI = 40;    // bunun altı öncelikli
const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];
export const HAFTALAR = [1, 2, 3];

// Az sorudan gelen yüzde yanıltır (1 soruda 1 yanlış = %0). Yumuşatılmış başarı, sıralamada
// çok soruda çok hata yapılan kazanımı öne alır.
const guvenliBasari = (g) => (g.dogru + 1) / (g.toplam + 2);

const isler = {
  oncelikli: ['Konu tekrarı ve yanlışlarını yeniden çöz', '15 yeni soru çöz'],
  gelisecek: ['Kısa konu tekrarı, yanlışlarını yeniden çöz, 10 yeni soru'],
  tekrar: ['Yanlışlarını yeniden çöz'],
};

/** "3. deneme: 4, 7, 12" biçimi için hataları sınava göre toplar. */
function sinavaGore(hatalar) {
  const m = new Map();
  for (const h of hatalar) {
    if (!m.has(h.sinavId)) m.set(h.sinavId, { sinavId: h.sinavId, sinavAd: h.sinavAd, sorular: [] });
    m.get(h.sinavId).sorular.push(h.soru);
  }
  return [...m.values()].map((x) => ({ ...x, sorular: x.sorular.sort((a, b) => a - b) }));
}

/**
 * @param {{sinav:object, sonuc:object}[]} kayitlar ogrenciGecmisi().kayitlar
 * @param {number} hafta kaç haftalık plan
 * @returns {{sinavSayisi, eksikler, tekrarlar, iyi, haftalar:{no, gunler:{gun, is, konu}[]}[], sonraki}}
 */
export function planOlustur(kayitlar, hafta = 2) {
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

  // Her haftanın son günü genel tekrar; kalan günlere konular sırayla yerleşir. Sığmayan konu "sonraki"ne kalır.
  const yer = hafta * (GUNLER.length - 1);
  const oturumlar = [];
  const sonraki = [];
  for (const k of [...eksikler, ...tekrarlar]) {
    const liste = isler[k.duzey];
    if (oturumlar.length + liste.length <= yer) liste.forEach((is) => oturumlar.push({ is, konu: k }));
    else sonraki.push(k);
  }
  const haftalar = [];
  for (let h = 0; oturumlar.length && h < hafta; h++) {
    const parca = oturumlar.slice(h * (GUNLER.length - 1), (h + 1) * (GUNLER.length - 1));
    if (!parca.length) break;
    const gunler = parca.map((o, i) => ({ gun: GUNLER[i], ...o }));
    gunler.push({ gun: GUNLER[parca.length], is: 'Haftanın tekrarı: yapamadıklarını öğretmenine sor', konu: null });
    haftalar.push({ no: h + 1, gunler });
  }
  return {
    sinavSayisi: kayitlar.filter((k) => kazanimVar(k.sinav)).length,
    eksikler, tekrarlar, iyi: konular.filter((g) => g.duzey === 'iyi'), haftalar, sonraki,
  };
}
