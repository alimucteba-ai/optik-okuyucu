// Bir okutma sonucunu gösteren ve düzenleten panel.
// Okutmanın hemen ardından (okutma ekranı) ve sonradan (sonuç ayrıntısı ekranı) kullanılır.
//
// Gösterir: öğrenci, puan, doğru/yanlış/boş/çift sayıları, kitapçık, soru soru cevaplar.
// İzin verir: cevabı elle düzeltme, öğrenciyi elle seçme, kitapçığı değiştirme, sonucu silme.

import { sinavSonuclari, sonucKaydet, sonucSil } from './db.js';
import { puanla, ozetiGuncelle, yanlisOrani, yanlisKuraliYazisi } from './puanlama.js';
import { FORM } from './layout.js';
import { kacis, pencere, bildirim, puanYaz } from './ui.js';

/**
 * @param {HTMLElement} kap
 * @param {object} o
 * @param {object} o.sinav
 * @param {object} o.kayit       sonuç kaydı (id yoksa henüz kaydedilmemiş demektir)
 * @param {object[]} o.ogrenciler sınavın sınıfındaki öğrenciler
 * @param {'okut'|'detay'} o.mod
 * @param {object} o.olaylar     { sonraki?, tekrar?, silindi?, degisti? }
 */
export async function sonucPaneli(kap, { sinav, kayit, ogrenciler, mod, olaylar = {} }) {
  let k = ozetiGuncelle(kayit, sinav);
  let goruntuUrl = null;

  const kaydet = async () => {
    k = ozetiGuncelle(k, sinav);
    k.id = await sonucKaydet(k);
    olaylar.degisti?.(k);
  };

  /** Aynı öğrencinin bu sınavdaki başka sonucu var mı? */
  const ciftKayit = async (ogrenciId) => {
    if (ogrenciId == null) return null;
    return (await sinavSonuclari(sinav.id)).find((s) => s.ogrenciId === ogrenciId && s.id !== k.id) ?? null;
  };

  const ciz = async () => {
    const ogrenci = ogrenciler.find((o) => o.id === k.ogrenciId);
    const cift = await ciftKayit(k.ogrenciId);
    const bekliyor = k.id == null; // tekrar okutma kararı bekleniyor
    const p = puanla(sinav, k.secimler, k.kitapcik);

    let ogrenciHtml;
    if (ogrenci) {
      ogrenciHtml = `<span class="no-rozet">${kacis(ogrenci.no)}</span> <b>${kacis(ogrenci.ad)} ${kacis(ogrenci.soyad)}</b>`;
    } else {
      const neden = k.okunanNo && !k.okunanNo.includes('?')
        ? `<b>${kacis(k.okunanNo)}</b> numarası sınıf listesinde yok.`
        : `Öğrenci numarası okunamadı${k.okunanNo ? ` (<b>${kacis(k.okunanNo)}</b>)` : ''}.`;
      ogrenciHtml = `<div class="uyari-kutu">⚠️ ${neden} <button class="btn btn-small-koyu" data-is="ogrenciSec">Öğrenci seç</button></div>`;
    }

    const kitapcikHtml = sinav.kitapcikli ? `
      <div class="kitapcik-satir">
        <span>Kitapçık:</span>
        <div class="bolumlu">
          ${['A', 'B'].map((h) => `<button data-is="kitapcik" data-h="${h}" class="${p && (k.kitapcik ?? 'A') === h ? 'secili' : ''}">${h}</button>`).join('')}
        </div>
        ${k.kitapcikOkunan ? '' : `<span class="uyari-yazi small">kâğıtta işaretlenmemiş, ${k.kitapcik ?? 'A'} anahtarıyla puanlandı</span>`}
      </div>` : '';

    kap.innerHTML = `
      <div class="sonuc-ust">${ogrenciHtml}
        ${ogrenci ? '<button class="metin-btn" data-is="ogrenciSec">değiştir</button>' : ''}
      </div>

      ${cift && bekliyor ? `
        <div class="uyari-kutu">
          ⚠️ <b>Bu öğrencinin kâğıdı bu sınavda zaten okutuldu</b> (${puanYaz(cift.puan)} puan, ${new Date(cift.zaman).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}).
          <div class="iki-dugme">
            <button class="btn btn-small-koyu" data-is="degistir">Eskisini sil, bunu kaydet</button>
            <button class="btn btn-secondary" data-is="vazgec">Bunu kaydetme</button>
          </div>
        </div>` : ''}

      <div class="puan-kutu">
        <div class="puan-buyuk"><b>${puanYaz(p.puan)}</b><span> / ${puanYaz(p.toplamPuan)} puan</span></div>
        <div class="sayilar">
          <span class="sayi dogru">✓ ${p.dogru} doğru</span>
          <span class="sayi yanlis">✗ ${p.yanlis} yanlış</span>
          <span class="sayi bos">– ${p.bos} boş</span>
          ${p.coklu ? `<span class="sayi coklu">⧉ ${p.coklu} çift işaret</span>` : ''}
        </div>
        ${yanlisOrani(sinav).oran ? `<p class="net-satir">Net <b>${puanYaz(p.net)}</b>${p.ceza ? ` · yanlışlar ${puanYaz(p.ceza)} puan götürdü` : ''} <span class="muted small">(${kacis(yanlisKuraliYazisi(sinav))})</span></p>` : ''}
      </div>
      ${kitapcikHtml}

      <div class="cevap-izgara sonuc-izgara">
        ${p.sorular.map((s, i) => {
          const duzeltildi = (k.okunanSecimler?.[i] ?? s.secim) !== s.secim;
          return `
          <button class="cevap ${s.durum}${k.supheli?.[i] && !duzeltildi ? ' supheli' : ''}${duzeltildi ? ' duzeltildi' : ''}" data-is="duzelt" data-i="${i}"
            aria-label="${i + 1}. soru: ${s.secim ? s.secim.split('').join(' ve ') : 'boş'}, doğru cevap ${s.dogruCevap}. Düzeltmek için dokunun">
            <span class="cevap-no">${i + 1}${s.durum !== 'dogru' ? `<small class="cevap-puan">✓${s.dogruCevap}</small>` : ''}</span>
            <span class="cevap-harf">${s.secim ? s.secim.split('').join('+') : '–'}</span>
          </button>`;
        }).join('')}
      </div>
      <p class="muted small">Yanlış okunan bir cevaba dokunarak düzeltebilirsiniz. ${k.supheli?.some(Boolean) ? 'Sarı çerçeveli sorularda okuyucu emin olamadı.' : ''}</p>

      ${k.gorsel ? `<details class="gorsel-ac" ${mod === 'detay' ? 'open' : ''}><summary>Okunan kâğıdı göster</summary><img class="okunan-gorsel" alt="Okunan kâğıdın düzleştirilmiş görüntüsü"></details>` : ''}

      <div class="panel-dugmeler">
        ${mod === 'okut' ? `
          <button class="btn" data-is="sonraki">${bekliyor ? 'Kaydetmeden geç ▶' : 'Sonraki kâğıt ▶'}</button>
          <div class="iki-dugme">
            <button class="btn btn-secondary" data-is="tekrar">↻ Tekrar okut</button>
            <button class="btn btn-secondary" data-is="sil">🗑️ Bu okumayı sil</button>
          </div>` : `
          <button class="btn btn-tehlike" data-is="sil">Bu sonucu sil</button>`}
      </div>`;

    if (k.gorsel) {
      if (goruntuUrl) URL.revokeObjectURL(goruntuUrl);
      goruntuUrl = URL.createObjectURL(k.gorsel);
      kap.querySelector('.okunan-gorsel').src = goruntuUrl;
    }
  };

  // ----- Olaylar (tek dinleyici; panel her çizimde yenilenir) -----
  kap.onclick = async (e) => {
    const b = e.target.closest('[data-is]');
    if (!b) return;
    const is = b.dataset.is;

    if (is === 'duzelt') {
      const i = Number(b.dataset.i);
      const secim = await cevapSec(i, k.secimler[i] || '', puanla(sinav, k.secimler, k.kitapcik).sorular[i].dogruCevap);
      if (secim == null) return;
      k.secimler = [...k.secimler];
      k.secimler[i] = secim;
      if (k.id != null) await kaydet();
      await ciz();
    } else if (is === 'kitapcik') {
      k.kitapcik = b.dataset.h;
      if (k.id != null) await kaydet();
      await ciz();
    } else if (is === 'ogrenciSec') {
      const secilen = await ogrenciSec(ogrenciler, await sinavSonuclari(sinav.id), k);
      if (!secilen) return;
      const cift = await ciftKayit(secilen.id);
      if (cift) {
        if (!confirm(`${secilen.ad} ${secilen.soyad} için zaten bir sonuç var (${puanYaz(cift.puan)} puan). Eski sonuç silinip bu kâğıt ona kaydedilsin mi?`)) return;
        await sonucSil(cift.id);
      }
      k.ogrenciId = secilen.id;
      await kaydet();
      await ciz();
    } else if (is === 'degistir') {
      const cift = await ciftKayit(k.ogrenciId);
      if (cift) await sonucSil(cift.id);
      await kaydet();
      bildirim('Eski sonuç silindi, yenisi kaydedildi.');
      await ciz();
    } else if (is === 'vazgec') {
      bildirim('Bu kâğıt kaydedilmedi.');
      olaylar.sonraki?.();
    } else if (is === 'sonraki') {
      olaylar.sonraki?.();
    } else if (is === 'tekrar') {
      if (k.id != null) await sonucSil(k.id);
      olaylar.tekrar?.();
    } else if (is === 'sil') {
      if (k.id != null) {
        if (mod === 'detay' && !confirm('Bu sonuç silinsin mi?')) return;
        await sonucSil(k.id);
      }
      bildirim('Okuma silindi.');
      olaylar.silindi?.();
    }
  };

  await ciz();
  return { kayit: () => k };
}

/** Okunan sonuçtan kaydedilecek sonuç kaydını oluşturur. */
export function kayitOlustur(sinav, okuma, ogrenciler, gorselBlob) {
  const okunanNo = okuma.haneler.map((h) => h.deger ?? '?').join('');
  const ogrenci = okuma.ogrenciNo ? ogrenciler.find((o) => o.no === okuma.ogrenciNo) : null;
  const secimler = okuma.cevaplar.map((c) => c.secilen.join(''));
  return {
    id: null,
    sinavId: sinav.id,
    ogrenciId: ogrenci?.id ?? null,
    okunanNo,
    kitapcikOkunan: okuma.kitapcik.deger,
    kitapcik: okuma.kitapcik.deger ?? 'A',
    secimler,
    okunanSecimler: [...secimler],
    supheli: okuma.cevaplar.map((c) => !!c.supheli),
    gorsel: gorselBlob,
    zaman: Date.now(),
  };
}

// ----- Küçük pencereler -----

function cevapSec(i, mevcut, dogruCevap) {
  return new Promise((coz) => {
    let secildi = false;
    const { el, kapat } = pencere(`
      <div class="pencere-ic">
        <h2>${i + 1}. soru</h2>
        <p class="muted small">Doğru cevap: <b>${dogruCevap}</b> · Okunan: <b>${mevcut ? mevcut.split('').join('+') : 'boş'}</b></p>
        <div class="sik-sec">
          ${FORM.harfler.map((h) => `<button class="btn ${mevcut === h ? '' : 'btn-secondary'}" data-v="${h}">${h}</button>`).join('')}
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
    const okutulan = new Map(sonuclar.filter((s) => s.id !== k.id && s.ogrenciId != null).map((s) => [s.ogrenciId, s]));
    const { el, kapat } = pencere(`
      <div class="pencere-ic">
        <h2>Öğrenci seç</h2>
        ${k.okunanNo ? `<p class="muted small">Kâğıtta okunan numara: <b>${kacis(k.okunanNo)}</b></p>` : ''}
        <input class="arama" type="search" placeholder="Ad veya numara ile ara" aria-label="Öğrenci ara">
        <div class="liste secim-listesi">
          ${ogrenciler.map((o) => `
            <button class="liste-oge" data-id="${o.id}" data-ara="${kacis(`${o.no} ${o.ad} ${o.soyad}`.toLocaleLowerCase('tr'))}">
              <span class="no-rozet">${kacis(o.no)}</span>
              <span class="liste-ana">${kacis(o.ad)} ${kacis(o.soyad)}</span>
              ${okutulan.has(o.id) ? `<span class="muted small">✓ okutuldu</span>` : ''}
            </button>`).join('')}
        </div>
        <button class="btn btn-secondary" data-kapat>Vazgeç</button>
      </div>`);
    const ara = el.querySelector('.arama');
    ara.addEventListener('input', () => {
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
