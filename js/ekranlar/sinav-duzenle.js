// Sınav oluşturma / düzenleme: ad, tarih, sınıf, cevap anahtarı (A ve isteğe bağlı B), puanlar.
import { sinavGetir, sinavKaydet, sinavSil, siniflariGetir, sonuclariDonustur } from '../db.js';
import { ozetiGuncelle, ULUSAL_KURAL } from '../puanlama.js';
import { anahtarCoz, anahtarMetni } from '../anahtar.js';
import { kacis, bugun, puanYaz, bildirim } from '../ui.js';
import { anahtarIzgarasi } from './sinav.js';
import { yaziOku, anahtarMetniCikar, gorselSec, ilerlemePenceresi } from '../ocr.js';
import { dosyaSatirlari } from '../import.js';
import { kazanimCoz, kazanimMetni } from '../kazanim.js';
import { HAZIR_KAZANIMLAR, hazirBul } from '../kazanim-hazir.js';

/** Anahtar kutusunun altındaki "fotoğraftan / dosyadan / yapıştır" düğmeleri. */
function hizliYukleme(k) {
  return `
    <div class="hizli-yukle" role="group" aria-label="${k} anahtarını hızlı yükle">
      <button type="button" class="btn btn-secondary btn-ince" data-yukle="foto" data-kitapcik="${k}">📷 Fotoğraftan</button>
      <button type="button" class="btn btn-secondary btn-ince" data-yukle="dosya" data-kitapcik="${k}">📄 Dosyadan</button>
      <button type="button" class="btn btn-secondary btn-ince" data-yukle="pano" data-kitapcik="${k}">📋 Yapıştır</button>
    </div>
    <input type="file" id="anahtarDosya${k}" accept=".txt,.csv,.xlsx,text/plain,text/csv" hidden>
    <details class="ham-metin" id="ham${k}" hidden><summary>Fotoğrafta okunan yazı</summary><pre></pre></details>`;
}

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
    const kural = { tur: 'yok', ...(sinav?.yanlisKurali ?? {}) };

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
            ${hizliYukleme('A')}
            <div id="geriA" class="anahtar-geri"></div>
          </div>
          <div class="field" id="alanB" hidden>
            <label for="sAnahtarB">B kitapçığı cevap anahtarı</label>
            <textarea id="sAnahtarB" rows="3" autocapitalize="characters" autocomplete="off" spellcheck="false"
              placeholder="1c 2a 3d 4b ...">${kacis(sinav?.anahtar.B ? anahtarMetni(sinav.anahtar.B) : '')}</textarea>
            ${hizliYukleme('B')}
            <div id="geriB" class="anahtar-geri"></div>
          </div>
          <p class="muted small">Büyük/küçük harf ve boşluklar önemli değil: "1a 2b", "1A2B", "1 a, 2 b" aynıdır.
          Anahtarı bir fotoğraftan, metin/Excel dosyasından ya da kopyaladığınız bir yazıdan da yükleyebilirsiniz; yüklenen anahtarı mutlaka kontrol edin.</p>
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

        <div class="card" id="kazanimKart">
          <h2>Kazanımlar <span class="muted small">(isteğe bağlı)</span></h2>
          <p class="muted small">Her satıra bir sorunun kazanımını yazın: <b>1. F.8.1.1.1 Mevsimlerin oluşumu</b>.
          Aralık da yazabilirsiniz: <b>4-6: Işınların geliş açısı</b>. Aynı yazıyı taşıyan sorular aynı kazanım sayılır;
          raporda ve öğrenci sayfasında hangi öğrencinin hangi kazanımda hata yaptığı görünür.</p>
          <div id="hazirOneri"></div>
          <div class="field">
            <label for="hazirSec">Hazır listeden</label>
            <select id="hazirSec">
              <option value="">Seçin…</option>
              ${HAZIR_KAZANIMLAR.map((h, i) => `<option value="${i}">${kacis(h.ad)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="sKazanimA" id="kazanimEtiketA">Kazanımlar</label>
            <textarea id="sKazanimA" rows="6" autocomplete="off" spellcheck="false"
              placeholder="1. F.8.1.1.1 Mevsimler: Eksen eğikliği&#10;2. F.8.1.1.1 Mevsimler: Gece-gündüz süreleri&#10;...">${kacis(sinav?.kazanimlar?.A ? kazanimMetni(sinav.kazanimlar.A) : '')}</textarea>
            <div id="kazanimGeriA" class="anahtar-geri"></div>
          </div>
          <div class="field" id="kazanimAlanB" hidden>
            <label for="sKazanimB">B kitapçığı kazanımları <span class="muted small">(boşsa A'nınki kullanılır)</span></label>
            <textarea id="sKazanimB" rows="4" autocomplete="off" spellcheck="false">${kacis(sinav?.kazanimlar?.B ? kazanimMetni(sinav.kazanimlar.B) : '')}</textarea>
            <div id="kazanimGeriB" class="anahtar-geri"></div>
          </div>
        </div>

        <div class="card" id="yanlisKart">
          <h2>Yanlış cevaplar</h2>
          <div class="secenekler" role="radiogroup" aria-label="Yanlış cevapların değerlendirilmesi">
            <label class="secenek">
              <input type="radio" name="yanlisTur" value="yok" ${kural.tur === 'yok' ? 'checked' : ''}>
              <span><b>Yanlışlar bir şey değiştirmesin</b><small>Yalnızca doğru cevaplar puan alır.</small></span>
            </label>
            <label class="secenek">
              <input type="radio" name="yanlisTur" value="ozel" ${kural.tur === 'ozel' ? 'checked' : ''}>
              <span><b>Yanlışlar doğruyu götürsün (siz seçin)</b><small>Kaç yanlışın kaç doğruyu götüreceğini siz belirleyin.</small></span>
            </label>
            <div class="satir-form yanlis-ozel" id="ozelAlan">
              <input id="yYanlis" type="number" inputmode="numeric" min="1" max="20" step="1" value="${kural.tur === 'ozel' ? kural.yanlis : 4}" aria-label="Yanlış sayısı">
              <span class="satir-etiket">yanlış</span>
              <input id="yDogru" type="number" inputmode="numeric" min="1" max="10" step="1" value="${kural.tur === 'ozel' ? kural.dogru : 1}" aria-label="Götürülen doğru sayısı">
              <span class="satir-etiket">doğruyu götürür</span>
            </div>
            <label class="secenek">
              <input type="radio" name="yanlisTur" value="ulusal" ${kural.tur === 'ulusal' ? 'checked' : ''}>
              <span><b>Ulusal sınav kuralı (${ULUSAL_KURAL.ad})</b><small>MEB'in LGS'deki uygulaması: ${ULUSAL_KURAL.yanlis} yanlış ${ULUSAL_KURAL.dogru} doğruyu götürür (net = doğru − yanlış ÷ 3). Boşlar etkilemez; çift işaretli sorular da yanlış sayılır (optik okumada yaygın uygulama).</small></span>
            </label>
          </div>
          <p class="muted small" id="yanlisOrnek"></p>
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
      kazanimGuncelle(n);
    };

    // ----- Kazanımlar -----
    const kazanimGeri = (alan, hedef, n) => {
      const el = $(hedef);
      const metin = $(alan).value.trim();
      if (!metin) { el.innerHTML = ''; return; }
      if (!n) { el.innerHTML = '<p class="muted small">Önce cevap anahtarını girin.</p>'; return; }
      const { kazanimlar, hatalar } = kazanimCoz(metin, n);
      const dolu = kazanimlar.filter(Boolean).length;
      const farkli = new Set(kazanimlar.filter(Boolean)).size;
      el.innerHTML = hatalar.length
        ? `<ul class="hata-liste">${hatalar.map((h) => `<li>${kacis(h)}</li>`).join('')}</ul>`
        : `<p class="${dolu === n ? 'tamam-yazi' : 'muted small'}">${dolu === n ? '✓ ' : ''}${dolu}/${n} soruya kazanım girildi · ${farkli} farklı kazanım</p>`;
    };
    function kazanimGuncelle(n) {
      $('#kazanimAlanB').hidden = !kitapcikli();
      $('#kazanimEtiketA').textContent = kitapcikli() ? 'A kitapçığı kazanımları' : 'Kazanımlar';
      kazanimGeri('#sKazanimA', '#kazanimGeriA', n);
      if (kitapcikli()) kazanimGeri('#sKazanimB', '#kazanimGeriB', n);
      // Anahtar hazır bir denemeyle aynıysa öner
      const a = coz('#sAnahtarA');
      const hazir = a.hatalar.length ? null : hazirBul({ anahtar: { A: a.cevaplar } });
      const oneri = $('#hazirOneri');
      if (hazir && !$('#sKazanimA').value.trim()) {
        oneri.innerHTML = `<div class="bilgi-kutu">Bu cevap anahtarı <b>${kacis(hazir.ad)}</b> ile aynı.
          <button type="button" class="btn btn-secondary btn-ince" id="hazirEkle">Kazanımlarını ekle</button></div>`;
        oneri.querySelector('#hazirEkle').addEventListener('click', () => hazirYukle(hazir));
      } else {
        oneri.innerHTML = '';
      }
    }
    const hazirYukle = (h) => {
      const alan = $('#sKazanimA');
      if (alan.value.trim() && !confirm('Yazılı kazanımların yerine hazır liste konsun mu?')) return;
      alan.value = kazanimMetni(h.kazanimlar);
      const a = coz('#sAnahtarA');
      const ayni = !a.hatalar.length && a.cevaplar.length === h.anahtar.length && a.cevaplar.every((x, i) => x === h.anahtar[i]);
      if (!ayni) bildirim(`Dikkat: bu sınavın cevap anahtarı "${h.ad}" ile aynı değil. Soruların sırasını kontrol edin.`, 'hata');
      else bildirim(`${h.ad} kazanımları eklendi.`);
      guncelle();
    };
    $('#hazirSec').addEventListener('change', (e) => {
      const h = HAZIR_KAZANIMLAR[Number(e.target.value)];
      e.target.value = '';
      if (h) hazirYukle(h);
    });
    ['#sKazanimA', '#sKazanimB'].forEach((s) => $(s).addEventListener('input', guncelle));

    // ----- Yanlış cevap kuralı -----
    const yanlisTur = () => icerik.querySelector('input[name="yanlisTur"]:checked')?.value ?? 'yok';
    const tamSayi = (s) => { const v = Number($(s).value); return Number.isInteger(v) ? v : NaN; };
    /** @returns {{kural?:object, hata?:string}} */
    const yanlisKuraliAl = () => {
      const tur = yanlisTur();
      if (tur !== 'ozel') return { kural: { tur } };
      const yanlis = tamSayi('#yYanlis');
      const dogru = tamSayi('#yDogru');
      if (!(yanlis >= 1 && yanlis <= 20)) return { hata: 'Yanlış sayısı 1 ile 20 arasında bir tam sayı olmalı.' };
      if (!(dogru >= 1 && dogru <= 10)) return { hata: 'Götürülen doğru sayısı 1 ile 10 arasında bir tam sayı olmalı.' };
      if (dogru > yanlis) return { hata: 'Götürülen doğru sayısı yanlış sayısından fazla olamaz.' };
      return { kural: { tur, yanlis, dogru } };
    };
    const yanlisGuncelle = () => {
      const tur = yanlisTur();
      $('#ozelAlan').classList.toggle('pasif', tur !== 'ozel');
      $('#ozelAlan').querySelectorAll('input').forEach((i) => { i.disabled = tur !== 'ozel'; });
      const { kural: k, hata } = yanlisKuraliAl();
      const ornek = $('#yanlisOrnek');
      if (hata) { ornek.textContent = hata; ornek.className = 'hata-yazi small'; return; }
      ornek.className = 'muted small';
      if (k.tur === 'yok') { ornek.textContent = 'Örnek: 15 doğru, 3 yanlış → 15 doğrunun puanı alınır.'; return; }
      const y = k.tur === 'ulusal' ? ULUSAL_KURAL.yanlis : k.yanlis;
      const d = k.tur === 'ulusal' ? ULUSAL_KURAL.dogru : k.dogru;
      const net = Math.round((15 - (y * 1) * (d / y)) * 100) / 100;
      ornek.textContent = `Örnek: 15 doğru, ${y} yanlış → net ${puanYaz(net)} (yanlışlar ${d} doğrunun puanını götürür). Puan 0'ın altına düşmez.`;
    };
    icerik.querySelectorAll('input[name="yanlisTur"]').forEach((r) => r.addEventListener('change', yanlisGuncelle));
    ['#yYanlis', '#yDogru'].forEach((s) => $(s).addEventListener('input', yanlisGuncelle));
    yanlisGuncelle();

    $('#hepsineUygula').addEventListener('click', () => {
      const v = Number($('#sHepsi').value.replace(',', '.'));
      if (!Number.isFinite(v) || v < 0) return bildirim('Geçerli bir puan girin.', 'hata');
      puanlar = puanlar.map(() => v);
      puanIzgarasiCiz();
      guncelle();
    });
    ['#sAnahtarA', '#sAnahtarB'].forEach((s) => $(s).addEventListener('input', guncelle));
    $('#sKitapcik').addEventListener('change', guncelle);

    // ----- Anahtarı hızlı yükleme: fotoğraf, dosya, pano -----
    // Yazı zaten geçerli bir anahtarsa olduğu gibi al; değilse içinden "numara + harf" çiftlerini ayıkla
    const anahtarAyikla = (ham) => (anahtarCoz(ham).hatalar.length ? anahtarMetniCikar(ham) : ham.trim());
    const anahtariYaz = (kitapcik, metin, kaynak) => {
      const alan = $(`#sAnahtar${kitapcik}`);
      if (!metin.trim()) {
        bildirim(`${kaynak} içinde cevap anahtarı bulunamadı.`, 'hata');
        return;
      }
      alan.value = metin;
      alan.dispatchEvent(new Event('input'));
      alan.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const n = anahtarCoz(metin).cevaplar.filter(Boolean).length;
      bildirim(`${kaynak} ${n} cevap alındı. Lütfen tabloyu kontrol edin.`);
    };
    icerik.querySelectorAll('[data-yukle]').forEach((b) => b.addEventListener('click', async () => {
      const kitapcik = b.dataset.kitapcik;
      const tur = b.dataset.yukle;
      try {
        if (tur === 'foto') {
          const dosya = await gorselSec('Cevap anahtarının fotoğrafı');
          if (!dosya) return;
          const ip = ilerlemePenceresi('Cevap anahtarı okunuyor');
          let okunan;
          try {
            // Karakter sınırı konmaz: başlıktaki yazılar ("1. YAZILI") doğru okunursa cevap sanılmaz
            okunan = await yaziOku(dosya, (o, m) => ip.guncelle(o, m));
          } finally {
            ip.kapat();
          }
          const metin = anahtarMetniCikar(okunan.metin);
          anahtariYaz(kitapcik, metin, 'Fotoğraftan');
          const ham = $(`#ham${kitapcik}`);
          ham.hidden = false;
          ham.querySelector('pre').textContent = okunan.metin.trim() || '(yazı bulunamadı)';
        } else if (tur === 'dosya') {
          const girdi = $(`#anahtarDosya${kitapcik}`);
          girdi.onchange = async () => {
            const f = girdi.files[0];
            girdi.value = '';
            if (!f) return;
            let metin;
            if (/\.(xlsx|csv)$/i.test(f.name)) metin = (await dosyaSatirlari(f)).map((s) => s.join(' ')).join('\n');
            else metin = await f.text();
            anahtariYaz(kitapcik, anahtarAyikla(metin), 'Dosyadan');
          };
          girdi.click();
        } else if (tur === 'pano') {
          let metin = '';
          try {
            metin = await navigator.clipboard.readText();
          } catch {
            bildirim('Panoya erişilemedi. Kutuya uzun basıp "Yapıştır"ı seçin.', 'hata');
            $(`#sAnahtar${kitapcik}`).focus();
            return;
          }
          anahtariYaz(kitapcik, anahtarAyikla(metin), 'Panodan');
        }
      } catch (e) {
        console.error(e);
        bildirim(`Yüklenemedi: ${e.message}`, 'hata');
      }
    }));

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
      const yk = yanlisKuraliAl();
      if (yk.hata) return hata(yk.hata);

      const n = a.cevaplar.length;
      const kA = kazanimCoz($('#sKazanimA').value, n);
      if (kA.hatalar.length) return hata(`Kazanımlarda hata var: ${kA.hatalar[0]}`);
      let kazanimlar = kA.kazanimlar.some(Boolean) ? { A: kA.kazanimlar } : null;
      if (kazanimlar && kitapcikli() && $('#sKazanimB').value.trim()) {
        const kB = kazanimCoz($('#sKazanimB').value, n);
        if (kB.hatalar.length) return hata(`B kitapçığı kazanımlarında hata var: ${kB.hatalar[0]}`);
        if (kB.kazanimlar.some(Boolean)) kazanimlar = { ...kazanimlar, B: kB.kazanimlar };
      }

      const yeni = { ...(sinav ?? {}), ad, tarih, sinifId, kitapcikli: kitapcikli(), anahtar, puanlar: [...puanlar], yanlisKurali: yk.kural };
      if (kazanimlar) yeni.kazanimlar = kazanimlar;
      else delete yeni.kazanimlar;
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
