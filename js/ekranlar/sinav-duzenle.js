// Sınav oluşturma / düzenleme: ad, tarih, sınıf, cevap anahtarı (A ve isteğe bağlı B), puanlar.
import { sinavGetir, sinavKaydet, sinavSil, siniflariGetir, sonuclariDonustur } from '../db.js';
import { ozetiGuncelle } from '../puanlama.js';
import { anahtarCoz, anahtarMetni } from '../anahtar.js';
import { kacis, bugun, puanYaz, bildirim } from '../ui.js';
import { anahtarIzgarasi } from './sinav.js';

export default {
  baslik: 'Yeni Sınav',
  async ciz(icerik, param) {
    const duzenleme = param != null;
    const sinav = duzenleme ? await sinavGetir(Number(param)) : null;
    if (duzenleme && !sinav) {
      icerik.innerHTML = `<div class="card empty"><h2>Sınav bulunamadı</h2><a class="btn btn-secondary" href="#/sinavlar">Sınavlara dön</a></div>`;
      return;
    }
    document.getElementById('baslik').textContent = duzenleme ? 'Sınavı Düzenle' : 'Yeni Sınav';

    const siniflar = await siniflariGetir();
    if (!siniflar.length) {
      icerik.innerHTML = `
        <a class="geri" href="#/sinavlar">‹ Sınavlar</a>
        <div class="card empty">
          <div class="big" aria-hidden="true">🏫</div>
          <h2>Önce bir sınıf oluşturun</h2>
          <p class="muted">Sınav bir sınıfa bağlıdır. Sınıflar sekmesinden sınıf ekleyip öğrencileri aktarın.</p>
          <a class="btn" href="#/siniflar">Sınıflara git</a>
        </div>`;
      return;
    }

    let puanlar = sinav ? [...sinav.puanlar] : [];

    icerik.innerHTML = `
      <a class="geri" href="${duzenleme ? `#/sinav/${sinav.id}` : '#/sinavlar'}">‹ ${duzenleme ? 'Sınav' : 'Sınavlar'}</a>
      <form id="sinavForm" novalidate>
        <div class="card">
          <div class="field">
            <label for="sAd">Sınav adı</label>
            <input id="sAd" maxlength="80" required placeholder="Örn. 1. Dönem 1. Yazılı" value="${kacis(sinav?.ad ?? '')}">
          </div>
          <div class="row">
            <div class="field">
              <label for="sTarih">Tarih</label>
              <input id="sTarih" type="date" required value="${sinav?.tarih ?? bugun()}">
            </div>
            <div class="field">
              <label for="sSinif">Sınıf</label>
              <select id="sSinif" required>
                <option value="">Seçin…</option>
                ${siniflar.map((s) => `<option value="${s.id}" ${s.id === sinav?.sinifId ? 'selected' : ''}>${kacis(s.ad)}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>

        <div class="card">
          <h2>Cevap anahtarı</h2>
          <label class="onay">
            <input type="checkbox" id="sKitapcik" ${sinav?.kitapcikli ? 'checked' : ''}>
            <span>A ve B kitapçığı için ayrı anahtar gir</span>
          </label>
          <div class="field">
            <label for="sAnahtarA" id="etiketA">Cevap anahtarı</label>
            <textarea id="sAnahtarA" rows="3" autocapitalize="characters" autocomplete="off" spellcheck="false"
              placeholder="1a 2b 3c 4d 5a 6b ...">${kacis(sinav ? anahtarMetni(sinav.anahtar.A) : '')}</textarea>
            <div id="geriA" class="anahtar-geri"></div>
          </div>
          <div class="field" id="alanB" hidden>
            <label for="sAnahtarB">B kitapçığı cevap anahtarı</label>
            <textarea id="sAnahtarB" rows="3" autocapitalize="characters" autocomplete="off" spellcheck="false"
              placeholder="1c 2a 3d 4b ...">${kacis(sinav?.anahtar.B ? anahtarMetni(sinav.anahtar.B) : '')}</textarea>
            <div id="geriB" class="anahtar-geri"></div>
          </div>
          <p class="muted small">Büyük/küçük harf ve boşluklar önemli değil: "1a 2b", "1A2B", "1 a, 2 b" aynıdır.</p>
        </div>

        <div class="card" id="puanKart" hidden>
          <h2>Puanlar</h2>
          <div class="satir-form">
            <label for="sHepsi" class="satir-etiket">Her soru</label>
            <input id="sHepsi" type="number" inputmode="decimal" min="0" step="any" value="1" aria-label="Her soruya verilecek puan">
            <button class="btn btn-auto btn-secondary" type="button" id="hepsineUygula">Hepsine uygula</button>
          </div>
          <p class="toplam-puan">Toplam: <b id="toplamPuan">0</b> puan</p>
          <details id="tekTekPuan">
            <summary>Soru soru puan ver</summary>
            <div class="puan-izgara" id="puanIzgara"></div>
          </details>
          <p class="muted small" id="kitapcikPuanNotu" hidden>Puanlar soru numarasına göredir; A ve B kitapçığında aynı numaralı soru aynı puanı alır.</p>
        </div>

        <p class="hata-yazi" id="formHata" hidden></p>
        <button class="btn" type="submit">${duzenleme ? 'Değişiklikleri kaydet' : 'Sınavı kaydet'}</button>
        ${duzenleme ? '<button class="btn btn-tehlike" type="button" id="sinavSilBtn">Sınavı sil</button>' : ''}
      </form>`;

    const $ = (s) => icerik.querySelector(s);
    const kitapcikli = () => $('#sKitapcik').checked;

    // ----- Anahtar geri bildirimi -----
    const coz = (alan) => anahtarCoz($(alan).value);
    const geriBildirim = (hedef, sonuc, beklenenSayi) => {
      const el = $(hedef);
      const metin = $(hedef === '#geriA' ? '#sAnahtarA' : '#sAnahtarB').value.trim();
      if (!metin) { el.innerHTML = ''; return; }
      const hatalar = [...sonuc.hatalar];
      if (beklenenSayi != null && !hatalar.length && sonuc.cevaplar.length !== beklenenSayi) {
        hatalar.push(`A kitapçığında ${beklenenSayi} soru var, burada ${sonuc.cevaplar.length}.`);
      }
      el.innerHTML = hatalar.length
        ? `<ul class="hata-liste">${hatalar.map((h) => `<li>${kacis(h)}</li>`).join('')}</ul>`
        : `<p class="tamam-yazi">✓ ${sonuc.cevaplar.length} soru okundu</p>${anahtarIzgarasi(sonuc.cevaplar, puanlar.length === sonuc.cevaplar.length ? puanlar : sonuc.cevaplar.map(() => 1))}`;
    };

    // ----- Puanlar -----
    const puanlariBoyutla = (n) => {
      const vars = Number($('#sHepsi').value) || 1;
      if (puanlar.length > n) puanlar = puanlar.slice(0, n);
      while (puanlar.length < n) puanlar.push(puanlar.length ? puanlar[puanlar.length - 1] : vars);
    };
    const toplamYaz = () => { $('#toplamPuan').textContent = puanYaz(puanlar.reduce((a, b) => a + b, 0)); };
    const puanIzgarasiCiz = () => {
      $('#puanIzgara').innerHTML = puanlar.map((p, i) => `
        <label class="puan-hucre"><span>${i + 1}</span>
          <input type="number" inputmode="decimal" min="0" step="any" value="${p}" data-i="${i}" aria-label="${i + 1}. sorunun puanı">
        </label>`).join('');
      $('#puanIzgara').querySelectorAll('input').forEach((inp) => inp.addEventListener('input', () => {
        const v = Number(inp.value.replace(',', '.'));
        puanlar[Number(inp.dataset.i)] = Number.isFinite(v) && v >= 0 ? v : 0;
        toplamYaz();
      }));
      toplamYaz();
    };

    const guncelle = () => {
      $('#alanB').hidden = !kitapcikli();
      $('#kitapcikPuanNotu').hidden = !kitapcikli();
      $('#etiketA').textContent = kitapcikli() ? 'A kitapçığı cevap anahtarı' : 'Cevap anahtarı';
      const a = coz('#sAnahtarA');
      const n = a.hatalar.length ? 0 : a.cevaplar.length;
      if (n !== puanlar.length && n > 0) { puanlariBoyutla(n); puanIzgarasiCiz(); }
      $('#puanKart').hidden = n === 0;
      geriBildirim('#geriA', a);
      if (kitapcikli()) geriBildirim('#geriB', coz('#sAnahtarB'), n || null);
    };

    $('#hepsineUygula').addEventListener('click', () => {
      const v = Number($('#sHepsi').value.replace(',', '.'));
      if (!Number.isFinite(v) || v < 0) return bildirim('Geçerli bir puan girin.', 'hata');
      puanlar = puanlar.map(() => v);
      puanIzgarasiCiz();
      guncelle();
    });
    ['#sAnahtarA', '#sAnahtarB'].forEach((s) => $(s).addEventListener('input', guncelle));
    $('#sKitapcik').addEventListener('change', guncelle);

    if (puanlar.length) {
      if (puanlar.every((p) => p === puanlar[0])) $('#sHepsi').value = puanlar[0];
      puanIzgarasiCiz();
    }
    guncelle();

    // ----- Kaydet -----
    $('#sinavForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const hata = (m) => { const h = $('#formHata'); h.textContent = m; h.hidden = false; h.scrollIntoView({ block: 'center' }); };
      const ad = $('#sAd').value.trim().replace(/\s+/g, ' ');
      const tarih = $('#sTarih').value;
      const sinifId = Number($('#sSinif').value);
      if (!ad) return hata('Sınav adını yazın.');
      if (!tarih) return hata('Tarih seçin.');
      if (!sinifId) return hata('Sınıf seçin.');
      const a = coz('#sAnahtarA');
      if (!$('#sAnahtarA').value.trim()) return hata('Cevap anahtarını girin.');
      if (a.hatalar.length) return hata(`Cevap anahtarında hata var: ${a.hatalar[0]}`);
      const anahtar = { A: a.cevaplar };
      if (kitapcikli()) {
        const b = coz('#sAnahtarB');
        if (!$('#sAnahtarB').value.trim()) return hata('B kitapçığının cevap anahtarını girin.');
        if (b.hatalar.length) return hata(`B kitapçığı anahtarında hata var: ${b.hatalar[0]}`);
        if (b.cevaplar.length !== a.cevaplar.length) return hata(`A kitapçığında ${a.cevaplar.length}, B kitapçığında ${b.cevaplar.length} soru var; eşit olmalı.`);
        anahtar.B = b.cevaplar;
      }
      if (puanlar.length !== a.cevaplar.length) puanlariBoyutla(a.cevaplar.length);
      if (puanlar.reduce((x, y) => x + y, 0) <= 0) return hata('Toplam puan 0 olamaz.');

      const yeni = { ...(sinav ?? {}), ad, tarih, sinifId, kitapcikli: kitapcikli(), anahtar, puanlar: [...puanlar] };
      const id = await sinavKaydet(yeni);
      // Anahtar veya puanlar değiştiyse okutulmuş kâğıtları yeniden puanla
      const yeniden = duzenleme ? await sonuclariDonustur(id, (k) => ozetiGuncelle(k, { ...yeni, id })) : 0;
      bildirim(duzenleme ? `Sınav güncellendi.${yeniden ? ` ${yeniden} kâğıt yeniden puanlandı.` : ''}` : 'Sınav kaydedildi.');
      location.hash = `#/sinav/${id}`;
    });

    $('#sinavSilBtn')?.addEventListener('click', async () => {
      if (!confirm(`"${sinav.ad}" sınavı ve okutulmuş tüm kâğıtları silinsin mi? Bu işlem geri alınamaz.`)) return;
      await sinavSil(sinav.id);
      bildirim('Sınav silindi.');
      location.hash = '#/sinavlar';
    });
  },
};
