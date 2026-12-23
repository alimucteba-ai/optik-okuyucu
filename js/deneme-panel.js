// Bir deneme kâğıdının sonucunu gösteren ve düzenleten panel.
// Okutmanın hemen ardından (deneme-okut) ve sonradan (deneme-sonuc) kullanılır.
// Puan kayıtta SAKLANMAZ: her çizimde güncel cevap anahtarıyla yeniden hesaplanır.

import { denemeSonuclari, denemeSonucKaydet, denemeSonucSil, ogrenciBul } from './db.js';
import { oturumGetir, kagitPuanla, numaraCoz, ogrenciEsle, harfler } from './deneme.js';
import { subeCelisir } from './deneme-form.js';
import { kacis, pencere, bildirim, puanYaz } from './ui.js';

const saat = (z) => new Date(z).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
const adYaz = (o) => `${kacis(o.ad)} ${kacis(o.soyad)}`;
const secimYaz = (s) => (s ? s.split('').join('+') : '–');

/** Hangi oturum olduğunu uzaktan da belli eden renkli şerit. */
export function oturumSeridi(oturum) {
  return `<div class="dns-serit dns-o${oturum.no}"><b>${oturum.no}. OTURUM</b><span>${kacis(oturum.ad)}</span></div>`;
}

/** Oturumda cevabı girilmiş soru sayısı. */
export const anahtarliSoru = (oturum) =>
  oturum.dersler.reduce((t, d) => t + Array.from({ length: d.soru }, (_, i) => d.anahtar?.[i]).filter(Boolean).length, 0);

/**
 * Okunan kâğıttan kayıt oluşturur (henüz kaydetmez).
 * @returns {{kayit: object, uyarilar: string[]}} uyarilar: öğretmenin bakması gereken durumlar (düz metin)
 */
export function denemeKaydiOlustur(deneme, okuma, ogrenciler, gorsel) {
  const { no, yazi } = numaraCoz(okuma.haneler);
  const sube = okuma.sube.deger;
  const ogrenci = ogrenciEsle(ogrenciler, no, sube);
  const secimler = okuma.cevaplar.map((c) => c.secilen.join(''));
  const uyarilar = [];
  if (ogrenci) {
    const bos = okuma.haneler.filter((h) => h.durum === 'bos').length;
    if (bos) uyarilar.push(`Numarada yalnızca ${4 - bos} hane işaretli; ${no} sayıldı. Öğrenci doğru mu?`);
    if (okuma.haneler.some((h) => h.supheli)) uyarilar.push('Öğrenci numarasında silik ya da belirsiz işaret var. Öğrenci doğru mu?');
    if (subeCelisir(sube, ogrenci.sinifAdi)) {
      uyarilar.push(`Kâğıtta ${sube} şubesi işaretli ama bu öğrenci ${ogrenci.sinifAdi} sınıfında. Öğrenci doğru mu?`);
    }
  }
  if (!secimler.some(Boolean)) uyarilar.push('Bu kâğıtta hiç cevap işaretlenmemiş görünüyor.');
  return {
    uyarilar,
    kayit: {
      id: null,
      denemeId: deneme.id,
      oturum: okuma.oturum,
      ogrenciId: ogrenci?.id ?? null,
      okunanNo: yazi,
      okunanSube: sube,
      secimler,
      okunanSecimler: [...secimler],
      supheli: okuma.cevaplar.map((c) => !!c.supheli),
      gorsel,
      zaman: Date.now(),
    },
  };
}

/** Öğrencinin aynı oturumda başka kâğıdı var mı? */
export async function ciftKagit(kayit, ogrenciId = kayit.ogrenciId) {
  if (ogrenciId == null) return null;
  return (await denemeSonuclari(kayit.denemeId))
    .find((s) => s.ogrenciId === ogrenciId && s.oturum === kayit.oturum && s.id !== kayit.id) ?? null;
}

/**
 * @param {HTMLElement} kap
 * @param {object} o
 * @param {object} o.deneme
 * @param {object} o.kayit        id yoksa henüz kaydedilmemiş (aynı öğrencinin kâğıdı var, karar bekleniyor)
 * @param {object[]} o.ogrenciler  denemeOgrencileri()
 * @param {'okut'|'detay'} o.mod
 * @param {string[]} [o.uyarilar]
 * @param {object} [o.olaylar]    { sonraki?, tekrar?, silindi?, degisti? }
 * @returns {Promise<{temizle: () => void}>}
 */
export async function denemePaneli(kap, { deneme, kayit, ogrenciler, mod, uyarilar = [], olaylar = {} }) {
  const k = { ...kayit };
  const oturum = oturumGetir(deneme, k.oturum);
  let gorselUrl = null;
  let acikIzgara = mod === 'detay' || k.supheli?.some(Boolean);

  const kaydet = async () => {
    k.id = await denemeSonucKaydet(k);
    olaylar.degisti?.(k);
  };
  const gorselBirak = () => { if (gorselUrl) URL.revokeObjectURL(gorselUrl); gorselUrl = null; };

  /** Öğrenci bulunamadıysa nedenini açıklar. */
  const eslesmemeNedeni = async () => {
    if (k.ogrenciId != null) return 'Bu kâğıdın öğrencisi denemeye giren sınıflarda artık yok.';
    if (!k.okunanNo || k.okunanNo.includes('?')) return `Öğrenci numarası okunamadı${k.okunanNo ? ` (<b>${kacis(k.okunanNo)}</b>)` : ''}.`;
    const no = `<b>${kacis(k.okunanNo)}</b>`;
    if (!ogrenciler.length) return `Numara ${no}. Bu denemeye henüz öğrencisi olan bir sınıf eklenmemiş.`;
    const ayniNo = ogrenciler.filter((o) => o.no === k.okunanNo);
    if (ayniNo.length) return `${no} numarası birden çok sınıfta var (${ayniNo.map((o) => kacis(o.sinifAdi)).join(', ')}).`;
    const baska = await ogrenciBul(k.okunanNo);
    return `${no} numarası bu denemenin sınıflarında yok.${baska.length
      ? ` (${baska.map((o) => `${kacis(o.sinifAdi)}: ${adYaz(o)}`).join(', ')}; bu sınıf denemeye eklenmemiş.)` : ''}`;
  };

  const ciz = async () => {
    const ogrenci = ogrenciler.find((o) => o.id === k.ogrenciId);
    const cift = await ciftKagit(k);
    const bekliyor = k.id == null;
    const p = kagitPuanla(deneme, k.oturum, k.secimler);
    const anahtarli = anahtarliSoru(oturum);
    const eksik = k.secimler.length - anahtarli;
    const duzeltildi = (i) => (k.okunanSecimler?.[i] ?? k.secimler[i]) !== k.secimler[i];
    const supheliler = k.secimler.map((_, i) => !!k.supheli?.[i] && !duzeltildi(i));
    const supheliSayisi = supheliler.filter(Boolean).length;
    const neden = ogrenci ? '' : await eslesmemeNedeni();

    let sira = 0;
    const izgaralar = p.dersler.map((r) => `
      <h3 class="ara-baslik">${kacis(r.ders.ad)}</h3>
      <div class="cevap-izgara sonuc-izgara">
        ${r.sorular.map((s) => {
          const i = sira++;
          return `
          <button class="cevap ${s.durum}${supheliler[i] ? ' supheli' : ''}${duzeltildi(i) ? ' duzeltildi' : ''}" data-is="duzelt" data-i="${i}"
            aria-label="${kacis(r.ders.ad)} ${s.no}. soru: ${s.secim ? s.secim.split('').join(' ve ') : 'boş'}${s.dogruCevap ? `, doğru cevap ${s.dogruCevap}` : ''}. Düzeltmek için dokunun">
            <span class="cevap-no">${s.no}${s.dogruCevap && s.durum !== 'dogru' ? `<small class="cevap-puan">✓${s.dogruCevap}</small>` : ''}</span>
            <span class="cevap-harf">${secimYaz(s.secim)}</span>
          </button>`;
        }).join('')}
      </div>`).join('');

    gorselBirak();
    kap.innerHTML = `
      ${oturumSeridi(oturum)}
      <div class="sonuc-ust">
        ${ogrenci ? `
          <span class="no-rozet">${kacis(ogrenci.no)}</span> <b>${adYaz(ogrenci)}</b>
          <span class="muted small">${kacis(ogrenci.sinifAdi)}</span>
          <button class="metin-btn" data-is="ogrenciSec">değiştir</button>` : `
          <div class="uyari-kutu">⚠️ ${neden} ${bekliyor ? '' : 'Kâğıt kaydedildi; öğrencisini şimdi ya da sonra seçebilirsiniz.'}
            <br><button class="btn btn-small-koyu" data-is="ogrenciSec">Öğrenci seç</button></div>`}
      </div>
      ${bekliyor && cift ? `
        <div class="uyari-kutu">
          ⚠️ <b>Bu öğrencinin ${oturum.no}. oturum kâğıdı zaten okutulmuş</b> (${saat(cift.zaman)}). Bu kâğıt henüz kaydedilmedi.
          <div class="iki-dugme">
            <button class="btn btn-small-koyu" data-is="degistir">Eskisini sil, bunu kaydet</button>
            <button class="btn btn-secondary" data-is="vazgec">Bunu kaydetme</button>
          </div>
          Kâğıt başka bir öğrencinin mi? Yukarıdaki "değiştir"e dokunun.
        </div>` : ''}
      ${uyarilar.map((u) => `<div class="uyari-kutu">⚠️ ${kacis(u)}</div>`).join('')}

      ${anahtarli ? `
        <div class="tablo-kap tablo-genis"><table class="tablo dns-tablo">
          <thead><tr><th>Ders</th><th class="sag">D</th><th class="sag">Y</th><th class="sag">B</th><th class="sag">Net</th></tr></thead>
          <tbody>
            ${p.dersler.map((r) => `<tr><td>${kacis(r.ders.ad)}</td><td class="sag">${r.dogru}</td><td class="sag">${r.yanlis}</td><td class="sag">${r.bos}</td><td class="sag"><b>${puanYaz(r.net)}</b></td></tr>`).join('')}
            <tr class="dns-toplam"><td>Toplam</td><td class="sag">${p.toplam.dogru}</td><td class="sag">${p.toplam.yanlis}</td><td class="sag">${p.toplam.bos}</td><td class="sag"><b>${puanYaz(p.toplam.net)}</b></td></tr>
          </tbody>
        </table></div>
        ${p.toplam.coklu ? `<p class="muted small">${p.toplam.coklu} soruda çift işaret var; yanlış sayıldı.</p>` : ''}
        ${eksik ? `<p class="uyari-yazi small">⚠️ Cevap anahtarında ${eksik} soru boş; bu sorular değerlendirilmedi.</p>` : ''}` : `
        <div class="bilgi-kutu">Cevap anahtarı henüz girilmemiş. Cevaplar saklandı (${k.secimler.filter(Boolean).length} soru işaretli); anahtarı girince kendiliğinden puanlanır.</div>`}

      ${supheliSayisi ? `<p class="uyari-yazi small">⚠️ Okuyucu ${supheliSayisi} soruda emin olamadı. Aşağıdaki sarı çerçeveli sorulara dokunup kontrol edin.</p>` : ''}
      ${mod === 'okut' ? `
        <div class="panel-dugmeler">
          <button class="btn" data-is="sonraki">${bekliyor ? 'Kaydetmeden geç ▶' : 'Sonraki kâğıt ▶'}</button>
          <div class="iki-dugme">
            ${olaylar.tekrar ? '<button class="btn btn-secondary" data-is="tekrar">↻ Tekrar okut</button>' : ''}
            <button class="btn btn-secondary" data-is="sil">🗑️ Bu okumayı sil</button>
          </div>
        </div>` : ''}

      <details class="gorsel-ac dns-cevaplar" ${acikIzgara ? 'open' : ''}><summary>Cevaplar (düzeltmek için dokunun)</summary>${izgaralar}</details>
      ${k.gorsel ? '<details class="gorsel-ac dns-gorsel"><summary>Okunan kâğıdı göster</summary><img class="okunan-gorsel" alt="Okunan kâğıdın düzleştirilmiş görüntüsü"></details>' : ''}
      ${mod === 'detay' ? '<button class="btn btn-tehlike" data-is="sil">Bu kâğıdı sil</button>' : ''}`;

    kap.querySelector('.dns-cevaplar').addEventListener('toggle', (e) => { acikIzgara = e.target.open; });
    // Görüntü yalnızca açılınca yüklenir (seri okutmada bellek dolmasın)
    kap.querySelector('.dns-gorsel')?.addEventListener('toggle', (e) => {
      if (!e.target.open || gorselUrl) return;
      gorselUrl = URL.createObjectURL(k.gorsel);
      e.target.querySelector('img').src = gorselUrl;
    });
  };

  let mesgul = false; // hızlı çift dokunma aynı işi iki kez yapmasın
  kap.onclick = async (e) => {
    const b = e.target.closest('[data-is]');
    if (!b || mesgul) return;
    const is = b.dataset.is;
    mesgul = true;
    try {
      if (is === 'duzelt') {
        const i = Number(b.dataset.i);
        const s = kagitPuanla(deneme, k.oturum, k.secimler).dersler.flatMap((r) => r.sorular.map((x) => ({ ...x, ders: r.ders })))[i];
        const secim = await sikSec({
          baslik: `${s.ders.ad} · ${s.no}. soru`,
          aciklama: `${s.dogruCevap ? `Doğru cevap: <b>${s.dogruCevap}</b> · ` : ''}Öğrencinin cevabı: <b>${s.secim ? secimYaz(s.secim) : 'boş'}</b>`,
          siklar: harfler(deneme), mevcut: s.secim,
        });
        if (secim == null) return;
        k.secimler = k.secimler.with ? k.secimler.with(i, secim) : k.secimler.map((x, j) => (j === i ? secim : x));
        k.supheli = (k.supheli ?? []).map((x, j) => (j === i ? false : x)); // öğretmen baktı
        if (k.id != null) await kaydet();
        await ciz();
      } else if (is === 'ogrenciSec') {
        const secilen = await ogrenciSec(ogrenciler, await denemeSonuclari(deneme.id), k);
        if (!secilen || (secilen.id === k.ogrenciId && k.id == null)) return;
        const cift = await ciftKagit(k, secilen.id);
        if (cift && !confirm(`${secilen.ad} ${secilen.soyad} için ${oturum.no}. oturum kâğıdı zaten var (${saat(cift.zaman)}). Eskisi silinip bu kâğıt ona kaydedilsin mi?`)) return;
        k.ogrenciId = secilen.id;
        k.elleSecildi = true;
        uyarilar = []; // öğrenciyi öğretmen seçti
        await kaydet(); // aynı öğrencinin eski kâğıdını da siler
        await ciz();
      } else if (is === 'degistir') {
        await kaydet();
        bildirim('Eski kâğıt silindi, yenisi kaydedildi.');
        await ciz();
      } else if (is === 'vazgec') {
        bildirim('Bu kâğıt kaydedilmedi.');
        olaylar.sonraki?.();
      } else if (is === 'sonraki') {
        olaylar.sonraki?.();
      } else if (is === 'tekrar') {
        if (k.id != null) await denemeSonucSil(k.id);
        olaylar.tekrar?.(k);
      } else if (is === 'sil') {
        if (k.id != null) {
          if (!confirm('Bu kâğıdın okuması silinsin mi?')) return;
          await denemeSonucSil(k.id);
        }
        bildirim('Okuma silindi.');
        olaylar.silindi?.(k);
      }
    } catch (hata) {
      console.error(hata);
      bildirim(`İşlem yapılamadı: ${hata.message}`, 'hata');
    } finally {
      mesgul = false;
    }
  };

  await ciz();
  return { temizle: gorselBirak, kayitliMi: () => k.id != null };
}

// ----- Küçük pencereler -----

/** Bir sorunun şıkkını seçtirir. aciklama HTML'dir. @returns {Promise<string|null>} '' = boş, null = vazgeçildi */
export function sikSec({ baslik, aciklama = '', siklar, mevcut }) {
  return new Promise((coz) => {
    let secildi = false;
    const { el, kapat } = pencere(`
      <div class="pencere-ic">
        <h2>${kacis(baslik)}</h2>
        ${aciklama ? `<p class="muted small">${aciklama}</p>` : ''}
        <div class="sik-sec" style="grid-template-columns: repeat(${siklar.length}, 1fr)">
          ${siklar.map((h) => `<button class="btn dns-sik ${mevcut === h ? '' : 'btn-secondary'}" data-v="${h}">${h}</button>`).join('')}
          <button class="btn ${mevcut === '' ? '' : 'btn-secondary'} sik-bos" data-v="">Boş</button>
        </div>
        <button class="btn btn-secondary" data-kapat>Vazgeç</button>
      </div>`);
    el.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => {
      secildi = true;
      kapat();
      coz(b.dataset.v);
    }));
    el.addEventListener('close', () => { if (!secildi) coz(null); });
  });
}

function ogrenciSec(ogrenciler, sonuclar, k) {
  return new Promise((coz) => {
    let secildi = false;
    const okutulan = new Set(sonuclar.filter((s) => s.id !== k.id && s.oturum === k.oturum).map((s) => s.ogrenciId));
    // Numarası uyanlar başa
    const sirali = [...ogrenciler].sort((a, b) => (b.no === k.okunanNo) - (a.no === k.okunanNo));
    const { el, kapat } = pencere(`
      <div class="pencere-ic">
        <h2>Öğrenci seç</h2>
        <p class="muted small">Kâğıtta okunan numara: <b>${kacis(k.okunanNo || '?')}</b>${k.okunanSube ? ` · şube: <b>${kacis(k.okunanSube)}</b>` : ''}</p>
        ${ogrenciler.length ? `
          <input class="arama" type="search" placeholder="Ad, numara veya sınıf ile ara" aria-label="Öğrenci ara">
          <div class="liste secim-listesi">
            ${sirali.map((o) => `
              <button class="liste-oge" data-id="${o.id}" data-ara="${kacis(`${o.no} ${o.ad} ${o.soyad} ${o.sinifAdi}`.toLocaleLowerCase('tr'))}">
                <span class="no-rozet">${kacis(o.no)}</span>
                <span class="liste-ana">${adYaz(o)}<span class="liste-alt">${kacis(o.sinifAdi)}</span></span>
                ${okutulan.has(o.id) ? '<span class="muted small">✓ okutuldu</span>' : ''}
              </button>`).join('')}
          </div>` : `
          <p>Bu denemeye öğrencisi olan bir sınıf eklenmemiş. Kâğıt kayıtlı kalır; sınıfı ekledikten sonra deneme sayfasından eşleştirebilirsiniz.</p>`}
        <button class="btn btn-secondary" data-kapat>Vazgeç</button>
      </div>`);
    const ara = el.querySelector('.arama');
    ara?.addEventListener('input', () => {
      const q = ara.value.trim().toLocaleLowerCase('tr');
      el.querySelectorAll('.secim-listesi .liste-oge').forEach((b) => { b.hidden = q && !b.dataset.ara.includes(q); });
    });
    el.querySelectorAll('.secim-listesi .liste-oge').forEach((b) => b.addEventListener('click', () => {
      secildi = true;
      kapat();
      coz(ogrenciler.find((o) => o.id === Number(b.dataset.id)));
    }));
    el.addEventListener('close', () => { if (!secildi) coz(null); });
  });
}
