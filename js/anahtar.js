// Cevap anahtarını tek satırlık yazıdan okur: "1a 2b 3c 4d ..."
// Büyük/küçük harf ve boşluk farkı önemsizdir. Şunların hepsi aynıdır:
//   "1a 2b 3c"   "1A2B3C"   "1 a, 2 b, 3 c"   "1)A 2.B 3-C"   "1:a;2:b;3:c"
// Numarasız yazılırsa (ör. "abcd dcba") harfler sırayla 1., 2., 3. ... soruya verilir.

import { FORM } from './layout.js';

/**
 * bosIsaretli: numarasız yazımda "-", "_", "?" iptal/boş soru olabilir (soru sayısı enFazla'ya denk geliyorsa).
 * @param {string} metin
 * @returns {{cevaplar: string[], hatalar: string[]}}  cevaplar[0] = 1. sorunun cevabı
 */
export function anahtarCoz(metin, { enFazla = FORM.soruSayisi, harfler = FORM.harfler, bosIsaretli = false } = {}) {
  const hatalar = [];
  const s = String(metin ?? '').toUpperCase().replace(/\s+/g, '');
  if (!s) return { cevaplar: [], hatalar: ['Cevap anahtarı boş.'] };

  const bulunan = new Map(); // soru no → harf

  if (!/\d/.test(s)) {
    // Numarasız: yalnızca harfler (aralarda virgül vb. olabilir)
    const yerli = s.replace(/[,;./]+/g, '');
    if (bosIsaretli && /[-_?]/.test(yerli)) {
      const harf = yerli.replace(/[-_?]/g, '');
      if (yerli.length === enFazla) {
        // Her işaret bir boş soru
        const gecersiz = [...harf].find((h) => !harfler.includes(h));
        return { cevaplar: [...yerli].map((h) => (harfler.includes(h) ? h : '')), hatalar: gecersiz ? [`"${gecersiz}" şıkkı yok (şıklar ${harfler.join(', ')}).`] : [] };
      }
      if (harf.length !== enFazla) {
        return { cevaplar: [], hatalar: [`"-" işaretinin hangi soru olduğu anlaşılamadı: ${harf.length} harf ve ${yerli.length - harf.length} işaret var, ders ${enFazla} soru. Boş soru varsa numaralı yazın (ör. 1A 2B 4C).`] };
      }
    }
    const sadece = s.replace(/[,;.\-/]+/g, '').replace(bosIsaretli ? /[_?]/g : /$^/, '');
    if (/[^A-Z]/.test(sadece)) hatalar.push(`Anlaşılamayan karakter: "${sadece.match(/[^A-Z]/)[0]}"`);
    [...sadece.replace(/[^A-Z]/g, '')].forEach((h, i) => bulunan.set(i + 1, h));
  } else {
    const kalip = /[,;.\-/]*(\d+)[.):=\-]*([A-Z])[,;.\-/]*/y;
    let i = 0;
    while (i < s.length) {
      kalip.lastIndex = i;
      const m = kalip.exec(s);
      if (!m) {
        const parca = s.slice(i, i + 6);
        hatalar.push(`"${parca}${s.length > i + 6 ? '…' : ''}" kısmı anlaşılamadı. Her sorunun numarası ve harfi yan yana olmalı (ör. 5c).`);
        break;
      }
      const no = Number(m[1]);
      if (bulunan.has(no)) hatalar.push(`${no}. soru iki kez yazılmış (${bulunan.get(no)} ve ${m[2]}).`);
      else bulunan.set(no, m[2]);
      i = kalip.lastIndex;
    }
  }

  // Son soru: kâğıtta var olan en büyük numara (fazla numaralar ayrıca hata olarak bildirilir)
  const sonNo = Math.max(0, ...[...bulunan.keys()].filter((n) => n <= enFazla));
  for (const [no, h] of bulunan) {
    if (no < 1) hatalar.push('Soru numaraları 1\'den başlamalı.');
    if (no > enFazla) hatalar.push(`${no}. soru: cevap kâğıdında en fazla ${enFazla} soru var.`);
    if (!harfler.includes(h)) hatalar.push(`${no}. soru: "${h}" şıkkı yok (şıklar ${harfler.join(', ')}).`);
  }
  const eksik = [];
  for (let n = 1; n <= Math.min(sonNo, enFazla); n++) if (!bulunan.has(n)) eksik.push(n);
  if (eksik.length) hatalar.push(`Eksik soru${eksik.length > 1 ? 'lar' : ''}: ${eksik.join(', ')}.`);

  const cevaplar = Array.from({ length: Math.min(sonNo, enFazla) }, (_, k) => bulunan.get(k + 1) ?? '');
  return { cevaplar, hatalar: [...new Set(hatalar)] };
}

/** Anahtarı okunaklı tek satıra çevirir: ["A","B"] → "1A 2B" */
export function anahtarMetni(cevaplar) {
  return (cevaplar || []).map((h, i) => `${i + 1}${h}`).join(' ');
}
