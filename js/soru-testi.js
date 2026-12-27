// Öğrencinin eksik kazanımlarından örnek soru testi, ayrı öğretmen cevap anahtarı ve ekrandaki önizleme.
import { ornekSorular } from './ornek-sorular.js';
import { kazanimParcala } from './kazanim.js';
import { kacis } from './ui.js';

const SORU_SINIRI = 12;
const HARF = 'ABCD';
const konu = (s) => kacis(kazanimParcala(s.kazanim).ad);

/** En önemli eksikten başlayarak en çok 12 soru; eksikler yetmezse kısa tekrar konularıyla tamamlanır. */
export const testSorulari = (plan) => (plan.plansiz ? [] : [...plan.eksikler, ...plan.tekrarlar]
  .flatMap((k) => ornekSorular(k.kazanim).map((s) => ({ ...s, kazanim: k.kazanim }))).slice(0, SORU_SINIRI));

const siklar = (s) => {
  const uzun = Math.max(...s.siklar.map((x) => x.replace(/&\w+;/g, '.').length));
  return `<ol class="os-siklar${uzun <= 18 ? ' os-iki' : ''}">${s.siklar.map((x, i) => `<li><b>${HARF[i]})</b> ${x}</li>`).join('')}</ol>`;
};

/** Ekranda: çözüm, dokununca açılır. */
export const soruOnizleme = (sorular) => sorular.map((s, i) => `
  <section class="os-soru"><p class="muted small">${konu(s)}</p>
    <div><b>${i + 1}.</b> ${s.soru}</div>${siklar(s)}
    <details><summary>Cevap ve çözüm</summary><p><b>${s.cevap}</b> — ${s.cozum}</p></details></section>`).join('');

/** Öğrenciye verilecek test; cevap içermez. */
export const testKagidi = (o, sinifAdi, sorular) => `
  <article class="os-kagit">
    <header><h1>Fen Bilimleri – bana özel sorular</h1>
      <p><b>${kacis(o.ad)} ${kacis(o.soyad)}</b> · No ${kacis(o.no)} · ${kacis(sinifAdi ?? '')} · ${sorular.length} soru · Doğru: ____</p></header>
    <div class="os-sutun">${sorular.map((s, i) => `<section class="os-soru"><p class="os-konu">${konu(s)} · ${s.kod}</p>
      <div><b>${i + 1}.</b> ${s.soru}</div>${siklar(s)}</section>`).join('')}</div>
  </article>`;

/** Öğretmene: her öğrencinin cevapları, sonra kullanılan soruların çözümleri (kod kâğıttaki kodla aynı). */
export function anahtarKagidi(baslik, liste) {
  const hepsi = [...new Map(liste.flatMap((x) => x.sorular.map((s) => [s.kod, s]))).values()].sort((a, b) => a.kod.localeCompare(b.kod));
  return `
  <article class="os-kagit">
    <header><h1>Öğretmen cevap anahtarı</h1><p>${kacis(baslik)} · Bu kâğıdı öğrenciye vermeyin.</p></header>
    <table><thead><tr><th>Öğrenci</th><th>Cevaplar</th></tr></thead><tbody>${liste.map(({ o, sorular }) => `
      <tr><td>${kacis(o.no)} ${kacis(o.ad)} ${kacis(o.soyad)}</td><td class="os-cevaplar">${sorular.map((s, i) => `<span>${i + 1}-<b>${s.cevap}</b></span>`).join(' ')}</td></tr>`).join('')}</tbody></table>
    <h2>Çözümler</h2>
    <table><thead><tr><th>Kod</th><th>Konu</th><th>Cevap</th><th>Çözüm ve sık düşülen hata</th></tr></thead><tbody>${hepsi.map((s) => `
      <tr><td>${s.kod}</td><td>${konu(s)}</td><td><b>${s.cevap}</b></td><td>${s.cozum}</td></tr>`).join('')}</tbody></table>
  </article>`;
}
