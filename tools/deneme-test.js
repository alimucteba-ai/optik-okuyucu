// Deneme kâğıtları için otomatik okuma testi: her oturumun kâğıdını yapay fotoğraflarla okutur.
import { SABLONLAR, oturumSoruSayisi, harfler } from '../js/deneme.js';
import { denemeDuzeni, denemeCercevesi, denemeFormSvg, SUBELER } from '../js/deneme-form.js';
import { kagitOku } from '../js/okuyucu.js';
import { A4 } from '../js/layout.js';

const q = new URLSearchParams(location.search);
const sablon = SABLONLAR.find((s) => s.id === (q.get('sablon') ?? 'lgs'));
const deneme = { ad: 'LGS DENEME SINAVI', okul: 'Örnek Ortaokulu', ...sablon.uret() };
deneme.sikSayisi = Number(q.get('sik') ?? 4);
const H = harfler(deneme);
const duzenler = deneme.oturumlar.map((o) => denemeDuzeni(deneme, o));
const secenek = { cerceve: denemeCercevesi(), duzenler };
window.denemeTest = { deneme, duzenler, secenek, denemeFormSvg };

/** Bir oturumun işaretlenmiş yapay fotoğrafı (tuval). isaret: { no, sube, cevaplar } */
window.denemeFoto = (oturumNo, isaret, durum = {}) => {
  const i = deneme.oturumlar.findIndex((o) => o.no === oturumNo);
  return window.yapayFotoUret({
    kagit: { svg: denemeFormSvg(deneme, deneme.oturumlar[i], { genislik: '1240', yukseklik: '1754' }), duzen: duzenler[i], boyut: A4 },
    ...durum, ...isaret,
  });
};

async function calistir() {
  const satirlar = [];
  let soru = 0, dogru = 0, kagit = 0, kimlik = 0, enAzDolu = Infinity, enCokBos = -Infinity, supheli = 0;
  for (let t = 0; t < Number(q.get('tekrar') ?? 1); t++) {
    for (const [di, d] of window.DURUMLAR.entries()) {
      for (const o of deneme.oturumlar) {
        document.getElementById('durum').textContent = `${d.ad} · ${o.no}. oturum`;
        let s = 7919 * t + 101 * di + o.no;
        const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
        for (let i = 0; i < 5; i++) rnd();
        const sec = (l) => l[Math.floor(rnd() * l.length)];
        const n = oturumSoruSayisi(o);
        const isaret = {
          no: Array.from({ length: 4 }, () => Math.floor(rnd() * 10)).join(''),
          sube: sec(SUBELER),
          cevaplar: Array.from({ length: n }, () => {
            const r = rnd(), h = sec(H);
            return r < 0.1 ? '' : r < 0.14 ? h + sec(H.filter((x) => x !== h)) : h;
          }),
        };
        const foto = await window.denemeFoto(o.no, isaret, { ...d.o, tohum: s % 9973 });
        kagit++; soru += n;
        const t0 = performance.now();
        try {
          const r = await kagitOku(foto, secenek);
          const yanlis = r.oturum !== o.no ? ['OTURUM'] : r.cevaplar.flatMap((c, i) => {
            const b = [...isaret.cevaplar[i]].sort().join(''), k = c.secilen.join('');
            r.olcumler.cevapKoyu[i].forEach((v, j) => {
              const f = v - r.olcumler.taban;
              if (b.includes(H[j])) enAzDolu = Math.min(enAzDolu, f); else enCokBos = Math.max(enCokBos, f);
            });
            return b === k ? [] : [`${i + 1}: ${b || '–'}→${k || '–'}`];
          });
          supheli += r.cevaplar.filter((c) => c.supheli).length;
          const kOk = r.ogrenciNo === isaret.no && r.sube.deger === isaret.sube;
          if (kOk) kimlik++;
          dogru += n - yanlis.length;
          satirlar.push({ ad: d.ad, oturum: o.no, ok: !yanlis.length && kOk, kimlik: kOk ? 'tamam' : `${isaret.no}${isaret.sube}→${r.ogrenciNo}${r.sube.deger}`, yanlis: yanlis.join(', '), ms: Math.round(performance.now() - t0) });
        } catch (e) {
          satirlar.push({ ad: d.ad, oturum: o.no, ok: false, kimlik: '', yanlis: `OKUNAMADI: ${e.message}`, ms: Math.round(performance.now() - t0) });
        }
      }
    }
  }
  window.testSonucu = { soru, dogru, kagit, kimlik, enAzDolu, enCokBos, supheli, hatalar: satirlar.filter((x) => !x.ok), satirlar };
  document.getElementById('cikti').innerHTML = `<p><b>${dogru}/${soru} soru · kimlik ${kimlik}/${kagit}</b> · en zayıf dolu ${enAzDolu.toFixed(3)} · en koyu boş ${enCokBos.toFixed(3)} · şüpheli ${supheli}</p>
    <table>${satirlar.map((s) => `<tr><td>${s.ad}</td><td>${s.oturum}</td><td class="${s.ok ? 'ok' : 'hata'}">${s.ok ? 'TAMAM' : 'HATA'}</td><td>${s.kimlik}</td><td>${s.yanlis}</td><td>${s.ms} ms</td></tr>`).join('')}</table>`;
  document.getElementById('durum').textContent = 'Bitti.';
}
if (!q.has('calistirma')) calistir().catch((e) => { document.getElementById('durum').textContent = `Hata: ${e.message}`; console.error(e); });
