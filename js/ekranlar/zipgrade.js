// "ZipGrade'den içe aktar": ZipGrade'in CSV / Excel sonuç dosyalarını uygulamanın sınavlarına çevirir.
//
// Akış: dosya seç → her sınav için ad, tarih, sınıf ve (dosyada yoksa) cevap anahtarı onaylanır,
// listede olmayan öğrenciler için "ekle / atla" seçilir → içe aktar → özet ekranı.
// İçe aktarılan sınav, okutulmuş bir sınavla aynı yapıda kaydedilir (sonuç tablosu, soru analizi ve Excel çalışır);
// puanlar uygulamanın kendi anahtarıyla yeniden hesaplanır ve ZipGrade'in puanından farklı olanlar gösterilir.
import {
  siniflariGetir, sinifEkle, ogrencileriGetir, ogrencileriAktar, sinavlariGetir, sinavKaydet, sonucKaydet,
} from '../db.js';
import { dosyaSatirlari } from '../import.js';
import { zipgradeCoz } from '../zipgrade.js';
import { anahtarCoz, anahtarMetni } from '../anahtar.js';
import { ozetiGuncelle } from '../puanlama.js';
import { kacis, puanYaz, tarihYaz, bildirim } from '../ui.js';

export const DOSYA_TURLERI = '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Sınavlar ekranında seçilen dosyalar buraya bırakılır, bu ekran açılınca okunur.
let bekleyenDosyalar = null;
export function dosyalariBirak(dosyalar) { bekleyenDosyalar = [...dosyalar]; }

const YENI_SINIF = 'yeni';
const adSoyad = (o) => `${o.ad} ${o.soyad}`.trim() || '(adsız)';

/** Okunan dosyalardan ekranın durumunu kurar. */
async function hazirla(dosyalar) {
  const dosyaHatalari = [];
  const sinavlar = [];
  for (const dosya of dosyalar) {
    try {
      const { sinavlar: s, hata } = zipgradeCoz(await dosyaSatirlari(dosya), dosya.name);
      if (hata) dosyaHatalari.push(hata);
      sinavlar.push(...s);
    } catch (e) {
      dosyaHatalari.push(`"${dosya.name}" okunamadı: ${e.message}`);
    }
  }

  const siniflar = await siniflariGetir();
  const sinifOgrencileri = new Map();
  for (const s of siniflar) sinifOgrencileri.set(s.id, await ogrencileriGetir(s.id));
  const oncekiler = new Map((await sinavlariGetir()).filter((s) => s.kaynak?.imza).map((s) => [s.kaynak.imza, s]));

  const gorulenImza = new Set();
  for (const s of sinavlar) {
    // Daha önce içe aktarıldı mı / aynı sınav bu seçimde iki kez mi var?
    s.onceki = oncekiler.get(s.imza) ?? null;
    s.ikinciKez = !s.onceki && gorulenImza.has(s.imza);
    gorulenImza.add(s.imza);
    s.secili = !s.onceki && !s.ikinciKez && !s.hatalar.length;

    // Sınıf: numaraları en çok eşleşen sınıf (hiç eşleşme yoksa ZipGrade'deki sınıf adıyla yeni sınıf)
    const nolar = new Set(s.ogrenciler.map((o) => o.no).filter(Boolean));
    let enIyi = null, enCok = 0;
    for (const sinif of siniflar) {
      const n = sinifOgrencileri.get(sinif.id).filter((o) => nolar.has(o.no)).length;
      if (n > enCok) { enCok = n; enIyi = sinif.id; }
    }
    s.sinifId = enIyi ?? (siniflar.length && !s.sinif ? siniflar[0].id : YENI_SINIF);
    s.yeniSinifAd = s.sinif || '';
    s.karar = new Map(); // no → 'ekle' | 'atla' (listede olmayanlar)
    s.anahtarMetni = Object.fromEntries(s.anahtarEksik.map((k) => [k, '']));
  }
  return { dosyaHatalari, sinavlar, siniflar, sinifOgrencileri };
}

/** Seçili sınıfa göre: eşleşen, listede olmayan ve numarası geçersiz öğrenciler. */
function eslestir(s, durum) {
  const liste = s.sinifId === YENI_SINIF ? [] : durum.sinifOgrencileri.get(Number(s.sinifId)) ?? [];
  const noIle = new Map(liste.map((o) => [o.no, o]));
  const eslesen = [], olmayan = [], gecersiz = [];
  for (const o of s.ogrenciler) {
    if (!o.no) gecersiz.push(o);
    else if (noIle.has(o.no)) eslesen.push({ ...o, kayitli: noIle.get(o.no) });
    else olmayan.push(o);
  }
  return { eslesen, olmayan, gecersiz };
}

function sinavKarti(s, i, durum) {
  const { eslesen, olmayan, gecersiz } = eslestir(s, durum);
  const kapali = s.onceki || s.ikinciKez || s.hatalar.length;
  const varsayilan = s.sinifId === YENI_SINIF ? 'ekle' : 'atla';
  const karar = (no) => s.karar.get(no) ?? varsayilan;

  return `
    <div class="card zg-sinav" data-i="${i}">
      <label class="onay zg-baslik">
        <input type="checkbox" data-alan="secili" ${s.secili ? 'checked' : ''} ${kapali ? 'disabled' : ''}>
        <span><b>${kacis(s.ad || 'Adsız sınav')}</b> <span class="muted small">· ${kacis(s.dosya)}</span></span>
      </label>
      ${s.onceki ? `<p class="uyari">⚠️ Bu sınav daha önce içe aktarılmış: <a href="#/sinav/${s.onceki.id}">${kacis(s.onceki.ad)}</a> (${tarihYaz(s.onceki.tarih)}). Yinelenen kayıt oluşturulmayacak.</p>` : ''}
      ${s.ikinciKez ? '<p class="uyari">⚠️ Aynı sınav seçtiğiniz dosyalarda iki kez var; yalnızca ilki aktarılacak.</p>' : ''}
      ${s.hatalar.map((h) => `<p class="hata-yazi">${kacis(h)}</p>`).join('')}
      ${kapali ? '' : `
      <div class="zg-govde" ${s.secili ? '' : 'hidden'}>
        <div class="field">
          <label>Sınav adı</label>
          <input data-alan="ad" maxlength="80" value="${kacis(s.ad)}" placeholder="Dosyada sınav adı yok, yazın">
        </div>
        <div class="row">
          <div class="field">
            <label>Tarih</label>
            <input data-alan="tarih" type="date" value="${s.tarih}">
          </div>
          <div class="field">
            <label>Sınıf</label>
            <select data-alan="sinifId">
              ${durum.siniflar.map((c) => `<option value="${c.id}" ${String(c.id) === String(s.sinifId) ? 'selected' : ''}>${kacis(c.ad)}</option>`).join('')}
              <option value="${YENI_SINIF}" ${s.sinifId === YENI_SINIF ? 'selected' : ''}>➕ Yeni sınıf oluştur</option>
            </select>
          </div>
        </div>
        ${s.sinifId === YENI_SINIF ? `
          <div class="field">
            <label>Yeni sınıfın adı</label>
            <input data-alan="yeniSinifAd" maxlength="40" value="${kacis(s.yeniSinifAd)}" placeholder="Örn. 8/A">
          </div>` : ''}

        <p class="small">
          ${s.soruSayisi} soru · toplam ${puanYaz(s.puanlar.reduce((a, b) => a + b, 0))} puan${s.kitapciklar.includes('B') ? ' · A/B kitapçık' : ''}<br>
          ${s.ogrenciler.length} öğrenci: <b>${eslesen.length}</b> sınıf listesinde${olmayan.length ? `, <b class="uyari-yazi">${olmayan.length}</b> listede yok` : ''}${gecersiz.length ? `, <b class="uyari-yazi">${gecersiz.length}</b> numarası geçersiz` : ''}
        </p>

        ${['A', 'B'].filter((k) => s.anahtar[k]).map((k) => `
          <details class="ipucu"><summary>Cevap anahtarı${s.kitapciklar.length > 1 ? ` (${k})` : ''} dosyadan alındı</summary>
            <p class="small mono">${kacis(anahtarMetni(s.anahtar[k]))}</p></details>`).join('')}
        ${s.anahtarEksik.map((k) => `
          <div class="field">
            <label>Cevap anahtarı${s.kitapciklar.length > 1 ? ` (${k} kitapçığı)` : ''} — dosyada yok</label>
            <textarea data-alan="anahtar" data-k="${k}" rows="2" autocapitalize="characters" autocomplete="off" spellcheck="false"
              placeholder="1a 2b 3c … (${s.soruSayisi} soru)">${kacis(s.anahtarMetni[k])}</textarea>
          </div>`).join('')}

        ${s.uyarilar.length ? `<div class="uyari"><ul>${s.uyarilar.map((u) => `<li>${kacis(u)}</li>`).join('')}</ul></div>` : ''}

        ${olmayan.length ? `
          <div class="uyari">
            <b>Sınıf listesinde olmayan öğrenciler</b>
            <p class="small" style="margin:4px 0 8px">"Ekle" seçilenler sınıf listesine eklenir ve sonuçları alınır; "Atla" seçilenlerin sonucu alınmaz.</p>
            <div class="iki-dugme" style="margin-bottom:8px">
              <button type="button" class="btn btn-secondary btn-ince" data-hepsi="ekle">Hepsini ekle</button>
              <button type="button" class="btn btn-secondary btn-ince" data-hepsi="atla">Hepsini atla</button>
            </div>
            <div class="tablo-kap"><table class="tablo">
              <thead><tr><th>No</th><th>Ad Soyad</th><th></th></tr></thead>
              <tbody>${olmayan.map((o) => `
                <tr><td>${o.no}</td><td>${kacis(adSoyad(o))}</td>
                  <td><select data-alan="karar" data-no="${o.no}" aria-label="${kacis(adSoyad(o))}">
                    <option value="ekle" ${karar(o.no) === 'ekle' ? 'selected' : ''}>Ekle</option>
                    <option value="atla" ${karar(o.no) === 'atla' ? 'selected' : ''}>Atla</option>
                  </select></td></tr>`).join('')}
              </tbody></table></div>
          </div>` : ''}
        ${gecersiz.length ? `
          <div class="uyari"><b>Numarası geçersiz olduğu için atlanacak</b><ul>
            ${gecersiz.map((o) => `<li>${kacis(adSoyad(o))}: ${kacis(o.noHata)}</li>`).join('')}</ul></div>` : ''}
      </div>`}
    </div>`;
}

/** Seçili bir sınavın girişlerini denetler; sorun yoksa kaydedilecek bilgileri döndürür. */
function denetle(s, durum) {
  const ad = s.ad.trim();
  const etiket = `"${ad || s.dosya}"`;
  if (!ad) return { hata: `${etiket}: sınav adını yazın.` };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.tarih)) return { hata: `${etiket}: tarihi seçin.` };
  if (s.sinifId === YENI_SINIF && !s.yeniSinifAd.trim()) return { hata: `${etiket}: yeni sınıfın adını yazın.` };
  const anahtar = { ...s.anahtar };
  for (const k of s.anahtarEksik) {
    const { cevaplar, hatalar } = anahtarCoz(s.anahtarMetni[k], { enFazla: s.soruSayisi });
    const kEtiket = s.kitapciklar.length > 1 ? ` (${k})` : '';
    if (hatalar.length) return { hata: `${etiket} anahtar${kEtiket}: ${hatalar[0]}` };
    if (cevaplar.length !== s.soruSayisi) return { hata: `${etiket} anahtar${kEtiket}: ${s.soruSayisi} soru olmalı, ${cevaplar.length} soru yazılmış.` };
    anahtar[k] = cevaplar;
  }
  // Tek kitapçıklı sınavda yalnızca B kitapçığı varsa uygulamanın "A" anahtarı olarak kullanılır
  if (!anahtar.A && anahtar.B) { anahtar.A = anahtar.B; delete anahtar.B; }
  return { ad, anahtar, kitapcikli: !!(anahtar.A && anahtar.B) };
}

/** Seçili sınavları kaydeder; özet bilgisini döndürür. */
async function aktar(durum) {
  const ozet = { sinavlar: [], sonuc: 0, eklenen: 0, atlanan: 0, gecersiz: 0, yinelenen: 0 };
  ozet.yinelenen = durum.sinavlar.filter((s) => s.onceki || s.ikinciKez).length;
  const yeniSiniflar = new Map(); // ad → id (aynı adla iki kez sınıf açılmasın)

  for (const s of durum.sinavlar.filter((x) => x.secili)) {
    const d = denetle(s, durum);
    const { eslesen, olmayan, gecersiz } = eslestir(s, durum);
    const varsayilan = s.sinifId === YENI_SINIF ? 'ekle' : 'atla';
    const eklenecek = olmayan.filter((o) => (s.karar.get(o.no) ?? varsayilan) === 'ekle');

    let sinifId = Number(s.sinifId);
    if (s.sinifId === YENI_SINIF) {
      const ad = s.yeniSinifAd.trim();
      if (!yeniSiniflar.has(ad)) yeniSiniflar.set(ad, await sinifEkle(ad));
      sinifId = yeniSiniflar.get(ad);
    }
    if (eklenecek.length) {
      const r = await ogrencileriAktar(sinifId, eklenecek.map((o) => ({ no: o.no, ad: o.ad, soyad: o.soyad })));
      ozet.eklenen += r.eklenen;
    }
    const noIle = new Map((await ogrencileriGetir(sinifId)).map((o) => [o.no, o]));

    const sinav = {
      ad: d.ad, tarih: s.tarih, sinifId, kitapcikli: d.kitapcikli, anahtar: d.anahtar, puanlar: [...s.puanlar],
      yanlisKurali: { tur: 'yok' },
      kaynak: { tur: 'zipgrade', imza: s.imza, dosya: s.dosya, aktarma: Date.now() },
    };
    sinav.id = await sinavKaydet(sinav);

    const alinan = [...eslesen, ...eklenecek];
    const farklar = [];
    const zaman = Date.now();
    for (const [i, o] of alinan.entries()) {
      const kitapcik = d.kitapcikli ? (o.kitapcik === 'B' ? 'B' : 'A') : 'A';
      const kayit = ozetiGuncelle({
        sinavId: sinav.id,
        ogrenciId: noIle.get(o.no)?.id ?? null,
        okunanNo: o.no,
        kitapcikOkunan: o.kitapcik,
        kitapcik,
        secimler: [...o.secimler],
        okunanSecimler: [...o.secimler],
        supheli: o.secimler.map(() => false),
        gorsel: null,
        zaman: zaman + i, // listedeki sıra korunsun
        kaynak: 'zipgrade',
      }, sinav);
      await sonucKaydet(kayit);
      if (o.zgPuan != null && Math.abs(o.zgPuan - kayit.puan) > 0.01) {
        farklar.push({ no: o.no, ad: adSoyad(o), zipgrade: o.zgPuan, uygulama: kayit.puan });
      }
    }
    // Kaydedildi: hata çıkıp "Tekrar dene"ye basılırsa bu sınav ikinci kez eklenmesin
    s.secili = false;
    s.onceki = { id: sinav.id, ad: sinav.ad, tarih: sinav.tarih };
    ozet.sonuc += alinan.length;
    ozet.atlanan += olmayan.length - eklenecek.length;
    ozet.gecersiz += gecersiz.length;
    ozet.sinavlar.push({ id: sinav.id, ad: sinav.ad, tarih: sinav.tarih, ogrenci: alinan.length, farklar, toplam: s.puanlar.reduce((a, b) => a + b, 0) });
  }
  return ozet;
}

function ozetEkrani(icerik, ozet) {
  document.getElementById('baslik').textContent = 'İçe Aktarma Tamamlandı';
  const satir = (sayi, yazi) => (sayi ? `<li><b>${sayi}</b> ${yazi}</li>` : '');
  icerik.innerHTML = `
    <a class="geri" href="#/sinavlar">‹ Sınavlar</a>
    <div class="card">
      <h2>✅ ${ozet.sinavlar.length} sınav, ${ozet.sonuc} öğrenci sonucu alındı</h2>
      <ul class="zg-ozet">
        ${satir(ozet.eklenen, 'öğrenci sınıf listesine eklendi')}
        ${satir(ozet.atlanan, 'öğrenci listede olmadığı için atlandı')}
        ${satir(ozet.gecersiz, 'satır numarası geçersiz olduğu için atlandı')}
        ${satir(ozet.yinelenen, 'sınav daha önce aktarıldığı için tekrar eklenmedi')}
      </ul>
      <p class="muted small">ZipGrade'de yanlışlar doğruları götürmez; içe aktarılan sınavlar da öyle puanlandı. Kural istiyorsanız sınavı açıp "Düzenle"den seçin, puanlar yeniden hesaplanır.</p>
    </div>
    ${ozet.sinavlar.map((s) => `
      <div class="card">
        <a class="liste-oge" href="#/sinav/${s.id}" style="padding:0;border:0">
          <span class="liste-ana">${kacis(s.ad)}<span class="liste-alt">${tarihYaz(s.tarih)} · ${s.ogrenci} öğrenci</span></span>
          <span class="ok" aria-hidden="true">›</span>
        </a>
        ${s.farklar.length ? `
          <div class="uyari" style="margin-top:10px">
            <b>${s.farklar.length} öğrencinin puanı ZipGrade'den farklı</b>
            <p class="small" style="margin:4px 0 8px">Uygulama puanı kendi anahtarına göre yeniden hesapladı (toplam ${puanYaz(s.toplam)} puan).</p>
            <div class="tablo-kap"><table class="tablo">
              <thead><tr><th>No</th><th>Ad Soyad</th><th>ZipGrade</th><th>Uygulama</th></tr></thead>
              <tbody>${s.farklar.map((f) => `<tr><td>${f.no}</td><td>${kacis(f.ad)}</td><td>${puanYaz(f.zipgrade)}</td><td><b>${puanYaz(f.uygulama)}</b></td></tr>`).join('')}</tbody>
            </table></div>
          </div>` : '<p class="small" style="margin:8px 0 0">✔️ Tüm puanlar ZipGrade ile aynı.</p>'}
      </div>`).join('')}
    <a class="btn" href="#/sinavlar">Sınavlara dön</a>`;
}

export default {
  baslik: 'ZipGrade\'den İçe Aktar',
  async ciz(icerik) {
    let durum = null;

    const dosyaSecici = `<input type="file" id="zgDosya" accept="${DOSYA_TURLERI}" multiple hidden>`;
    const bos = () => {
      icerik.innerHTML = `
        <a class="geri" href="#/sinavlar">‹ Sınavlar</a>
        <div class="card empty">
          <div class="big" aria-hidden="true">📥</div>
          <h2>ZipGrade sonuç dosyası seçin</h2>
          <p class="muted">ZipGrade'de sınavı açıp <b>Full Format (with student responses)</b> dosyasını CSV veya XLSX olarak indirin. Birden çok dosyayı birlikte seçebilirsiniz.</p>
          <button type="button" class="btn" id="zgSec">📄 Dosya seç</button>
          ${dosyaSecici}
        </div>`;
      baglaSecici();
    };

    const baglaSecici = () => {
      const girdi = icerik.querySelector('#zgDosya');
      icerik.querySelector('#zgSec')?.addEventListener('click', () => girdi.click());
      girdi.addEventListener('change', async () => {
        if (girdi.files.length) await yukle([...girdi.files]);
      });
    };

    const yukle = async (dosyalar) => {
      icerik.innerHTML = '<div class="card empty"><p class="muted">Dosyalar okunuyor…</p></div>';
      durum = await hazirla(dosyalar);
      ciz();
    };

    const ciz = () => {
      const secilen = durum.sinavlar.filter((s) => s.secili).length;
      icerik.innerHTML = `
        <a class="geri" href="#/sinavlar">‹ Sınavlar</a>
        ${durum.dosyaHatalari.map((h) => `<div class="card sonuc-hata"><p class="hata-yazi" style="margin:0">${kacis(h)}</p></div>`).join('')}
        ${durum.sinavlar.length ? `<p class="muted small">${durum.sinavlar.length} sınav bulundu. Bilgileri kontrol edip "İçe aktar"a basın.</p>` : ''}
        ${durum.sinavlar.map((s, i) => sinavKarti(s, i, durum)).join('')}
        <p class="hata-yazi" id="zgHata" hidden></p>
        ${durum.sinavlar.length ? `<button type="button" class="btn" id="zgAktar" ${secilen ? '' : 'disabled'}>📥 İçe aktar (${secilen} sınav)</button>` : ''}
        <div style="height:10px"></div>
        <button type="button" class="btn btn-secondary" id="zgSec">📄 Başka dosya seç</button>
        ${dosyaSecici}`;
      baglaSecici();

      icerik.querySelectorAll('.zg-sinav').forEach((kart) => {
        const s = durum.sinavlar[Number(kart.dataset.i)];
        kart.addEventListener('input', (e) => {
          const alan = e.target.dataset.alan;
          if (alan === 'ad') s.ad = e.target.value;
          else if (alan === 'tarih') s.tarih = e.target.value;
          else if (alan === 'yeniSinifAd') s.yeniSinifAd = e.target.value;
          else if (alan === 'anahtar') s.anahtarMetni[e.target.dataset.k] = e.target.value;
        });
        kart.addEventListener('change', (e) => {
          const alan = e.target.dataset.alan;
          if (alan === 'secili') { s.secili = e.target.checked; ciz(); }
          else if (alan === 'sinifId') { s.sinifId = e.target.value === YENI_SINIF ? YENI_SINIF : Number(e.target.value); s.karar.clear(); ciz(); }
          else if (alan === 'karar') s.karar.set(e.target.dataset.no, e.target.value);
        });
        kart.querySelectorAll('[data-hepsi]').forEach((b) => b.addEventListener('click', () => {
          for (const o of eslestir(s, durum).olmayan) s.karar.set(o.no, b.dataset.hepsi);
          ciz();
        }));
      });

      icerik.querySelector('#zgAktar')?.addEventListener('click', async (e) => {
        const hataEl = icerik.querySelector('#zgHata');
        const secili = durum.sinavlar.filter((s) => s.secili);
        const sorun = secili.map((s) => denetle(s, durum).hata).find(Boolean);
        if (sorun) { hataEl.textContent = sorun; hataEl.hidden = false; return; }
        e.target.disabled = true;
        e.target.textContent = 'Aktarılıyor…';
        try {
          const ozet = await aktar(durum);
          bildirim(`${ozet.sinavlar.length} sınav içe aktarıldı.`);
          ozetEkrani(icerik, ozet);
          window.scrollTo(0, 0);
        } catch (err) {
          console.error(err);
          hataEl.textContent = `İçe aktarılamadı: ${err.message}`;
          hataEl.hidden = false;
          e.target.disabled = false;
          e.target.textContent = 'Tekrar dene';
        }
      });
    };

    if (bekleyenDosyalar?.length) {
      const d = bekleyenDosyalar;
      bekleyenDosyalar = null;
      await yukle(d);
    } else {
      bos();
    }
  },
};
