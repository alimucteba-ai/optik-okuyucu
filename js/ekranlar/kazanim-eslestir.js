// Kazanım eşleştirme: #/kazanim-eslestir/<sınav id>
// Öğretmen soruları işaretler, listeden kazanım seçer. Her değişiklik hemen kaydedilir.
import { sinavGetir, sinavlariGetir, sinavKaydet } from '../db.js';
import { kazanimParcala, kazanimVar } from '../kazanim.js';
import { HAZIR_KAZANIMLAR, KAZANIM, hazirBul } from '../kazanim-hazir.js';
import { kacis, pencere, bildirim } from '../ui.js';

const kucuk = (s) => s.toLocaleLowerCase('tr');
/** "F.8.1.1.1 Mevsimler: Gölge boyu" → "Mevsimler" (listede başlık olur) */
const konuBasligi = (k) => { const { ad } = kazanimParcala(k); return ad.includes(':') ? ad.split(':')[0].trim() : ''; };

export default {
  baslik: 'Kazanım eşleştir',
  async ciz(icerik, param) {
    const sinav = await sinavGetir(Number(param));
    if (!sinav) {
      icerik.innerHTML = '<div class="card empty"><h2>Sınav bulunamadı</h2><a class="btn btn-secondary" href="#/sinavlar">Sınavlara dön</a></div>';
      return;
    }
    const n = sinav.anahtar.A.length;
    const digerleri = (await sinavlariGetir()).filter((s) => s.id !== sinav.id && kazanimVar(s));
    const boyutla = (l) => Array.from({ length: n }, (_, i) => l?.[i] || '');
    const listeler = { A: boyutla(sinav.kazanimlar?.A), B: boyutla(sinav.kazanimlar?.B) };
    let kitapcik = 'A';
    const secili = new Set();
    const uygun = hazirBul(sinav);

    icerik.innerHTML = `
      <a class="geri" href="#/sinav/${sinav.id}">‹ ${kacis(sinav.ad)}</a>
      <div class="card">
        <h2>Hazır listeden doldur</h2>
        <div class="field">
          <label for="kaynak">Deneme veya sınav</label>
          <select id="kaynak">
            <option value="">Seçin…</option>
            <optgroup label="Mozaik denemeleri">${HAZIR_KAZANIMLAR.map((h, i) => `<option value="h${i}">${h === uygun ? '✓ ' : ''}${kacis(h.ad.replace('Mozaik Fen Bilimleri 32 HİT – ', 'Mozaik '))}</option>`).join('')}</optgroup>
            ${digerleri.length ? `<optgroup label="Kendi sınavlarım">${digerleri.map((s) => `<option value="s${s.id}">${kacis(s.ad)}</option>`).join('')}</optgroup>` : ''}
          </select>
          ${uygun ? `<span class="muted small">Cevap anahtarı <b>${kacis(uygun.ad)}</b> ile aynı; listede ✓ ile işaretli.</span>` : ''}
        </div>
      </div>
      <div class="card">
        <div class="baslik-satir"><h2>Sorular</h2><span class="muted small" id="durum" role="status"></span></div>
        ${sinav.kitapcikli ? `<div class="bolumlu" id="kitapcik" role="group" aria-label="Kitapçık">
          <button type="button" data-k="A" class="secili" aria-pressed="true">A kitapçığı</button><button type="button" data-k="B" aria-pressed="false">B kitapçığı</button></div>
          <p class="muted small" id="bNot" hidden>B boş bırakılırsa A kitapçığının kazanımları soru numarasına göre kullanılır.</p>` : ''}
        <p class="muted small">Aynı kazanımdaki soruları işaretleyin, sonra alttan kazanımı seçin. Seçimleriniz hemen kaydedilir.</p>
        <div class="ke-liste" id="sorular"></div>
      </div>
      <div class="ke-cubuk" id="cubuk" hidden>
        <b id="secimYazi"></b>
        <button type="button" class="btn" id="secBtn">Kazanım seç</button>
        <button type="button" class="btn btn-secondary" id="silBtn">Boşalt</button>
      </div>`;
    const $ = (s) => icerik.querySelector(s);

    const cubukGuncelle = () => {
      $('#cubuk').hidden = !secili.size;
      $('#secimYazi').textContent = `${secili.size} soru`;
      $('#silBtn').hidden = ![...secili].some((i) => listeler[kitapcik][i]);
    };
    const goster = () => {
      const l = listeler[kitapcik];
      $('#sorular').innerHTML = l.map((k, i) => {
        const { kod, ad } = kazanimParcala(k);
        return `<label class="ke-soru"><input type="checkbox" data-i="${i}" ${secili.has(i) ? 'checked' : ''}>
          <span class="no-rozet">${i + 1}</span>
          <span class="ke-ad">${k ? `${kacis(ad)}${kod ? `<small>${kacis(kod)}</small>` : ''}` : '<span class="muted">Kazanım yok</span>'}</span></label>`;
      }).join('');
      const dolu = l.filter(Boolean).length;
      $('#durum').textContent = dolu === n ? `✓ ${n} sorunun hepsi tamam` : `${dolu}/${n} soru eşleşti`;
      cubukGuncelle();
    };
    const kaydet = async () => {
      const yeni = { ...sinav };
      delete yeni.kazanimlar;
      const [a, b] = [listeler.A.some(Boolean), sinav.kitapcikli && listeler.B.some(Boolean)];
      if (a || b) yeni.kazanimlar = { A: [...listeler.A], ...(b ? { B: [...listeler.B] } : {}) };
      await sinavKaydet(yeni);
    };
    /** Listeyi değiştirir; kayıt başarısızsa eski hâline döner. */
    const degistir = async (yeniListe, mesaj, tur) => {
      const eski = listeler[kitapcik];
      listeler[kitapcik] = yeniListe;
      try {
        await kaydet();
        secili.clear();
        bildirim(mesaj, tur);
      } catch (e) {
        console.error(e);
        listeler[kitapcik] = eski;
        bildirim(`Kaydedilemedi: ${e.message}`, 'hata');
      }
      goster();
    };
    const ata = (k) => degistir(listeler[kitapcik].map((x, i) => (secili.has(i) ? k : x)),
      k ? `${secili.size} soru eşleştirildi.` : `${secili.size} sorunun kazanımı boşaltıldı.`);

    // ----- Kazanım seçme penceresi -----
    const sec = () => {
      const buSinav = [...new Set([...listeler.A, ...listeler.B].filter(Boolean))];
      const hazir = Object.values(KAZANIM).flatMap((g) => Object.values(g));
      const gorulen = new Set([...buSinav, ...hazir]);
      const ozel = [...new Set(digerleri.flatMap((s) => [...s.kazanimlar.A, ...(s.kazanimlar.B || [])]).filter((k) => k && !gorulen.has(k)))];
      const gruplar = new Map();
      const ekle = (g, k) => { if (!gruplar.has(g)) gruplar.set(g, []); gruplar.get(g).push(k); };
      buSinav.forEach((k) => ekle('Bu sınavda kullanılanlar', k));
      ozel.forEach((k) => ekle('Kendi yazdıklarım', k));
      hazir.forEach((k) => ekle(konuBasligi(k) || (k.startsWith('F.8.2.5') ? 'Biyoteknoloji' : 'Mutasyon ve modifikasyon'), k));
      const { el, kapat } = pencere(`
        <div class="pencere-ic ke-pencere">
          <h2>${[...secili].sort((a, b) => a - b).map((i) => i + 1).join(', ')}. ${secili.size > 1 ? 'sorular' : 'soru'}</h2>
          <input class="arama" id="keAra" type="search" autocomplete="off" placeholder="Ara veya yeni kazanım yaz" aria-label="Kazanım ara veya yeni kazanım yaz">
          <button type="button" class="btn btn-secondary" id="keYeni" hidden></button>
          <div class="ke-secenekler">${[...gruplar].map(([g, l]) => `<section><h3>${kacis(g)}</h3>${l.map((k) => {
            const { kod, ad } = kazanimParcala(k);
            return `<button type="button" data-k="${kacis(k)}" data-ara="${kacis(kucuk(k))}">${kacis(ad)}${kod ? `<small>${kacis(kod)}</small>` : ''}</button>`;
          }).join('')}</section>`).join('')}</div>
          <button type="button" class="btn btn-secondary" data-kapat>Vazgeç</button>
        </div>`);
      const ara = el.querySelector('#keAra');
      const yeniBtn = el.querySelector('#keYeni');
      const yazilan = () => ara.value.trim().replace(/\s+/g, ' ');
      ara.addEventListener('input', () => {
        const kelimeler = kucuk(yazilan()).split(' ').filter(Boolean);
        el.querySelectorAll('section').forEach((s) => {
          let var_ = false;
          s.querySelectorAll('button').forEach((b) => {
            b.hidden = !kelimeler.every((w) => b.dataset.ara.includes(w));
            var_ ||= !b.hidden;
          });
          s.hidden = !var_;
        });
        yeniBtn.hidden = !yazilan();
        yeniBtn.textContent = `➕ "${yazilan()}" olarak ekle`;
      });
      yeniBtn.addEventListener('click', () => { const k = yazilan(); kapat(); ata(k); });
      el.querySelector('.ke-secenekler').addEventListener('click', (e) => {
        const b = e.target.closest('button[data-k]');
        if (b) { kapat(); ata(b.dataset.k); }
      });
    };

    // ----- Hazır listeden doldurma -----
    $('#kaynak').addEventListener('change', (e) => {
      const v = e.target.value;
      e.target.value = '';
      if (!v) return;
      const h = v[0] === 'h' ? HAZIR_KAZANIMLAR[Number(v.slice(1))] : null;
      const s = h ? null : digerleri.find((x) => x.id === Number(v.slice(1)));
      const ad = h ? h.ad : s.ad;
      const kaynak = h ? h.kazanimlar : (kitapcik === 'B' && s.kazanimlar.B) || s.kazanimlar.A;
      const anahtar = h ? h.anahtar : (kitapcik === 'B' && s.anahtar.B) || s.anahtar.A;
      const buAnahtar = sinav.anahtar[kitapcik];
      const ayni = anahtar.length === n && anahtar.every((x, i) => x === buAnahtar[i]);
      const uyari = [];
      if (!ayni) uyari.push(`"${ad}" ile bu sınavın cevap anahtarı aynı değil. Başka bir denemeyse kazanımlar yanlış sorulara yazılır.`);
      if (listeler[kitapcik].some(Boolean)) uyari.push('Şu anki eşleştirme silinip yerine bu liste konacak.');
      if (uyari.length && !confirm(`${uyari.join('\n\n')}\n\nDevam edilsin mi?`)) return;
      degistir(boyutla(kaynak), `${ad} kazanımları eklendi.`);
    });

    $('#sorular').addEventListener('change', (e) => {
      const i = Number(e.target.dataset.i);
      if (e.target.checked) secili.add(i); else secili.delete(i);
      cubukGuncelle();
    });
    $('#secBtn').addEventListener('click', sec);
    $('#silBtn').addEventListener('click', () => ata(''));
    $('#kitapcik')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]');
      if (!b) return;
      kitapcik = b.dataset.k;
      secili.clear();
      $('#kitapcik').querySelectorAll('button').forEach((x) => { x.classList.toggle('secili', x === b); x.setAttribute('aria-pressed', x === b); });
      $('#bNot').hidden = kitapcik !== 'B';
      goster();
    });
    goster();
  },
};
