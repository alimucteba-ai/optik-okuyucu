// Öğrenciye gönderilen plan kopyası: planın kendisi linkin # sonrasında taşınır (sunucuya gitmez, bir yere kaydedilmez).
import { KAZANIM } from './kazanim-hazir.js';
import { calismaGunleri, aralikHatasi, UNITE4 } from './calisma-plani.js';

const SAYFA = 'https://alimucteba-ai.github.io/optik-okuyucu/plan.html';
const KISA = new Map(Object.entries(KAZANIM).flatMap(([g, l]) => Object.entries(l).map(([k, ad]) => [ad, `${g}.${k}`])));
const UZUN = new Map([...KISA].map(([ad, k]) => [k, ad]));
const DUZEY = { o: 'oncelikli', g: 'gelisecek', t: 'tekrar' };
const temiz = (s, n) => String(s ?? '').replace(/[|~;]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

/** "0555 123 45 67" → "905551234567"; geçersizse null, boşsa '' */
export function telefonDuzelt(s) {
  const r = String(s ?? '').replace(/\D/g, '').replace(/^00/, '');
  if (!r) return '';
  const m = r.match(/^(?:90|0)?(5\d{9})$/);
  return m ? `90${m[1]}` : null;
}

const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64Coz = (s) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

/** Soyadın yalnızca baş harfi linke girer. */
export function planKodu({ ad, soyad, no, sinif, tel, bas, bit, gunler }) {
  const adlar = [];
  const sira = (x) => { const a = temiz(x, 50); if (!adlar.includes(a)) adlar.push(a); return adlar.indexOf(a); };
  const hatalar = (l) => (l || []).map((s) => `${sira(s.ad)}=${s.sorular.join('.')}`).join('/');
  const kodlar = gunler.map((g) => {
    if (g.tur === 'unite') return `u;${g.no};${hatalar(g.sinavlar)}`;
    if (g.tur === 'unite-tekrar') return 'r';
    if (g.tur === 'soru') return 'p';
    if (g.tur === 'eksik') return `e;${KISA.get(g.kazanim) ?? `'${temiz(g.kazanim, 80)}`};${g.duzey[0]};${hatalar(g.sinavlar)}`;
    if (g.tur === 'deneme') return `d;${g.denemeler.map(sira).join('.')}`;
    return 'h';
  });
  const kisi = temiz(`${ad} ${soyad ? `${soyad.trim()[0]}.` : ''}`, 40);
  return b64(['1', kisi, temiz(no, 12), temiz(sinif, 20), tel || '', bas, bit, adlar.join(';'), kodlar.join('~')].join('|'));
}
export const planLinki = (veri) => `${SAYFA}#${planKodu(veri)}`;

/** Linkteki planı çözer; bozuksa null. */
export function planCoz(kod) {
  try {
    const [surum, kisi, no, sinif, tel, bas, bit, adlar, kodlar] = b64Coz(kod).split('|');
    if (surum !== '1' || aralikHatasi(bas, bit)) return null;
    const ad = adlar.split(';');
    const hatalar = (s) => (s ? s.split('/').map((x) => { const [i, q] = x.split('='); return { ad: ad[i], sorular: q.split('.') }; }) : []);
    const gunler = calismaGunleri(bas, bit);
    const liste = kodlar.split('~');
    if (liste.length !== gunler.length) return null;
    gunler.forEach((g, i) => {
      const p = liste[i].split(';');
      if (p[0] === 'u') { if (!UNITE4[p[1]]) throw new Error('konu'); Object.assign(g, { tur: 'unite', no: Number(p[1]), sinavlar: hatalar(p[2]) }); }
      else if (p[0] === 'r') g.tur = 'unite-tekrar';
      else if (p[0] === 'p') g.tur = 'soru';
      else if (p[0] === 'e') Object.assign(g, { tur: 'eksik', kazanim: p[1][0] === "'" ? p[1].slice(1) : UZUN.get(p[1]) ?? p[1], duzey: DUZEY[p[2]], sinavlar: hatalar(p[3]) });
      else if (p[0] === 'd') Object.assign(g, { tur: 'deneme', denemeler: p[1].split('.').map((x) => ad[x]) });
      else g.tur = 'hafta-tekrar';
    });
    return { kisi, no, sinif, tel: telefonDuzelt(tel) || '', bas, bit, gunler };
  } catch {
    return null;
  }
}

export const whatsappLinki = (metin, tel = '') => `https://wa.me/${tel}?text=${encodeURIComponent(metin)}`;
