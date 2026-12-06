// Soru kazanımları: giriş biçimi, sınav ve öğrenci bazında kazanım analizi.
//
// sinav.kazanimlar = { A: ['F.8.1.1.1 Mevsimler: Gölge boyu', '', ...], B?: [...] }
// Her eleman o numaralı sorunun kazanımıdır (boş olabilir). Aynı yazıyı taşıyan sorular aynı kazanım sayılır.
// Kitapçıklı sınavlarda B kitapçığının soru sırası farklı olduğu için ayrı liste tutulur.
import { puanla, etkinKitapcik } from './puanlama.js';

const yuvarla = (x) => Math.round(x * 10) / 10;

/**
 * Kazanım metnini çözer. Her satır bir soru:
 *   "1. F.8.1.1.1 Mevsimlerin oluşumu"   "2) Gölge boyu"   "3 - Basınç"   ya da numarasız satırlar (sırayla)
 *   Aralık da yazılabilir: "4-6: Işınların geliş açısı"
 * @returns {{kazanimlar: string[], hatalar: string[]}}
 */
export function kazanimCoz(metin, soruSayisi) {
  const kazanimlar = Array(soruSayisi).fill('');
  const hatalar = [];
  let sira = 0;
  const satirlar = String(metin || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  for (const satir of satirlar) {
    let m = satir.match(/^(\d{1,3})\s*[-–]\s*(\d{1,3})\s*[.):]\s*(.*)$/);
    if (m) {
      const [bas, son] = [Number(m[1]), Number(m[2])];
      if (bas < 1 || son > soruSayisi || bas > son) { hatalar.push(`"${satir}": soru aralığı 1-${soruSayisi} dışında.`); continue; }
      for (let i = bas; i <= son; i++) kazanimlar[i - 1] = m[3].trim();
      sira = son;
      continue;
    }
    m = satir.match(/^(\d{1,3})\s*(?:[.):–-]\s*|\s+)(.*)$/);
    if (m) {
      const no = Number(m[1]);
      if (no < 1 || no > soruSayisi) { hatalar.push(`"${satir}": ${no}. soru yok (sınavda ${soruSayisi} soru var).`); continue; }
      kazanimlar[no - 1] = m[2].trim();
      sira = no;
      continue;
    }
    if (sira >= soruSayisi) { hatalar.push(`"${satir}": ${soruSayisi} sorudan fazla satır var.`); continue; }
    kazanimlar[sira++] = satir;
  }
  return { kazanimlar, hatalar };
}

/** Kazanım listesini düzenleme kutusuna yazılacak metne çevirir. */
export function kazanimMetni(liste) {
  return (liste || []).map((k, i) => `${i + 1}. ${k || ''}`.trimEnd()).join('\n');
}

/** Sınavın, verilen kitapçıkta i. sorusunun kazanımı ('' = girilmemiş). */
export function soruKazanimi(sinav, kitapcik, i) {
  const k = sinav.kazanimlar;
  if (!k) return '';
  const liste = (kitapcik === 'B' && k.B?.length ? k.B : k.A) || [];
  return liste[i] || '';
}

export const kazanimVar = (sinav) => Boolean(sinav?.kazanimlar?.A?.some((k) => k));

/** "F.8.1.1.1 Mevsimler: Gölge boyu" → { kod: 'F.8.1.1.1', ad: 'Mevsimler: Gölge boyu' } */
export function kazanimParcala(k) {
  const m = String(k).match(/^([A-ZÇĞİÖŞÜ]{0,3}\.?\d+(?:\.\d+){1,4})\.?\s+(.*)$/i);
  return m ? { kod: m[1], ad: m[2] } : { kod: '', ad: String(k) };
}

/**
 * Bir sınavın kazanım analizi (rapor satırlarından).
 * @param {object[]} satirlar raporHesapla().satirlar (her birinde kitapcik ve sorular)
 * @returns {{kazanim, sorular:number[], toplam, dogru, yanlis, bos, yuzde, hataYapanlar:{ad,soyad,no,sorular:number[]}[]}[]}
 */
export function sinavKazanimAnalizi(sinav, satirlar) {
  const harita = new Map();
  const al = (k) => {
    if (!harita.has(k)) harita.set(k, { kazanim: k, sorular: new Set(), toplam: 0, dogru: 0, yanlis: 0, bos: 0, hata: new Map() });
    return harita.get(k);
  };
  // Soru numaraları A kitapçığına göre gösterilir
  (sinav.kazanimlar?.A || []).forEach((k, i) => { if (k) al(k).sorular.add(i + 1); });
  for (const r of satirlar) {
    r.sorular.forEach((s, i) => {
      const k = soruKazanimi(sinav, r.kitapcik, i);
      if (!k) return;
      const g = al(k);
      g.toplam++;
      if (s.durum === 'dogru') g.dogru++;
      else if (s.durum === 'bos') g.bos++;
      else g.yanlis++;
      if (s.durum !== 'dogru') {
        const anahtar = r.sonucId ?? r.no;
        if (!g.hata.has(anahtar)) g.hata.set(anahtar, { ad: r.ad, soyad: r.soyad, no: r.no, sorular: [] });
        g.hata.get(anahtar).sorular.push(`${i + 1}${s.durum === 'bos' ? ' (boş)' : ''}`);
      }
    });
  }
  return [...harita.values()]
    .map((g) => ({
      kazanim: g.kazanim,
      sorular: [...g.sorular].sort((a, b) => a - b),
      toplam: g.toplam, dogru: g.dogru, yanlis: g.yanlis, bos: g.bos,
      yuzde: g.toplam ? yuvarla((g.dogru / g.toplam) * 100) : null,
      hataYapanlar: [...g.hata.values()].sort((a, b) => b.sorular.length - a.sorular.length || a.no.localeCompare(b.no)),
    }))
    .sort((a, b) => (a.yuzde ?? 101) - (b.yuzde ?? 101) || a.kazanim.localeCompare(b.kazanim, 'tr'));
}

/**
 * Bir öğrencinin birden çok sınavdaki sonuçlarından kazanım özeti.
 * @param {{sinav:object, sonuc:object}[]} kayitlar
 * @returns {{kazanim, toplam, dogru, yanlis, bos, yuzde, hatalar:{sinavId, sinavAd, soru:number, durum, secim, dogruCevap}[]}[]}
 */
export function ogrenciKazanimAnalizi(kayitlar) {
  const harita = new Map();
  for (const { sinav, sonuc } of kayitlar) {
    if (!kazanimVar(sinav)) continue;
    const kitapcik = etkinKitapcik(sinav, sonuc.kitapcik);
    const p = puanla(sinav, sonuc.secimler, sonuc.kitapcik);
    p.sorular.forEach((s, i) => {
      const k = soruKazanimi(sinav, kitapcik, i);
      if (!k) return;
      if (!harita.has(k)) harita.set(k, { kazanim: k, toplam: 0, dogru: 0, yanlis: 0, bos: 0, hatalar: [] });
      const g = harita.get(k);
      g.toplam++;
      if (s.durum === 'dogru') g.dogru++;
      else if (s.durum === 'bos') g.bos++;
      else g.yanlis++;
      if (s.durum !== 'dogru') {
        g.hatalar.push({ sinavId: sinav.id, sinavAd: sinav.ad, soru: i + 1, durum: s.durum, secim: s.secim, dogruCevap: s.dogruCevap });
      }
    });
  }
  return [...harita.values()]
    .map((g) => ({ ...g, yuzde: g.toplam ? yuvarla((g.dogru / g.toplam) * 100) : null }))
    .sort((a, b) => a.yuzde - b.yuzde || b.toplam - a.toplam || a.kazanim.localeCompare(b.kazanim, 'tr'));
}
