// Ayarlar: yedekleme / geri yükleme ve depolama bilgisi.
import { yedekOlustur, yedekOku, yedekYukle } from '../yedek.js';
import { tumVeriler } from '../db.js';
import { kacis, pencere, bildirim, dosyaIndir, dosyaPaylas, bugun, oku, yaz } from '../ui.js';
import { onlineHazir, anahtarPenceresi, anahtarSil } from '../claude-liste.js';

const boyutYaz = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const sayiMetni = (s) => `${s.siniflar} sınıf, ${s.ogrenciler} öğrenci, ${s.sinavlar} sınav, ${s.sonuclar} okutulmuş kâğıt, ${s.denemeler ?? 0} deneme, ${s.denemeSonuclar ?? 0} deneme kâğıdı`;

export default {
  baslik: 'Ayarlar ve Yedek',
  async ciz(icerik) {
    const v = await tumVeriler();
    const sayilar = Object.fromEntries(Object.entries(v).map(([k, l]) => [k, l.length]));
    const sonYedek = oku('sonYedek', null);
    let kullanim = '';
    try {
      const t = await navigator.storage?.estimate?.();
      if (t?.usage) kullanim = `Bu cihazda kullanılan alan: yaklaşık ${boyutYaz(t.usage)}.`;
    } catch { /* desteklenmiyor */ }

    icerik.innerHTML = `
      <div class="card">
        <h2>💾 Yedekle</h2>
        <p>Tüm veriler <b>yalnızca bu cihazda</b> saklanır. Telefon kaybolursa ya da tarayıcı verileri silinirse
        kaybolabilir. Düzenli yedek alın ve dosyayı Drive, e-posta gibi güvenli bir yere koyun.</p>
        <p class="muted small">Şu anda: ${sayiMetni(sayilar)}.<br>${sonYedek ? `Son yedek: ${new Date(sonYedek).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' })}` : 'Bu cihazda henüz yedek alınmadı.'}</p>
        <label class="onay"><input type="checkbox" id="gorselli" checked><span>Okunan kâğıt görüntülerini de ekle (dosya büyür)</span></label>
        <div class="iki-dugme">
          <button class="btn" id="indirBtn">💾 Yedek dosyası indir</button>
          <button class="btn btn-secondary" id="paylasBtn">📤 Paylaş</button>
        </div>
      </div>

      <div class="card">
        <h2>♻️ Geri yükle</h2>
        <p>Başka bir cihazda aldığınız yedek dosyasını seçin. <b>Bu cihazdaki mevcut tüm veriler silinir</b> ve
        yedekteki veriler yüklenir. Emin değilseniz önce bu cihazın yedeğini alın.</p>
        <button class="btn btn-secondary" id="yukleBtn">📂 Yedek dosyası seç</button>
        <input type="file" id="yedekDosya" accept=".json,application/json" hidden>
      </div>

      <div class="card">
        <h2>📷 Fotoğraftan liste okuma (online)</h2>
        <p>Sınıf listesini fotoğraftan okumak için Claude API anahtarı kullanılır; yalnızca bu işlem internete bağlanır.
        Anahtar yalnızca bu cihazda saklanır ve yedeğe girmez.</p>
        <p class="muted small" id="anahtarDurum">${onlineHazir() ? '✅ API anahtarı girilmiş.' : 'API anahtarı girilmemiş. Listeyi Excel/CSV ile ya da elle de girebilirsiniz.'}</p>
        <div class="iki-dugme">
          <button class="btn btn-secondary" id="anahtarBtn">${onlineHazir() ? '🔑 Anahtarı değiştir' : '🔑 Anahtar gir'}</button>
          <button class="btn btn-secondary" id="anahtarSilBtn" ${onlineHazir() ? '' : 'hidden'}>🗑️ Anahtarı sil</button>
        </div>
      </div>

      <div class="card">
        <h2>Uygulama</h2>
        <p class="muted small">Optik Okuyucu · internetsiz çalışır, sunucu ya da hesap kullanmaz (yalnızca fotoğraftan liste okuma online'dır).<br>${kullanim}</p>
      </div>`;

    const $ = (s) => icerik.querySelector(s);
    $('#anahtarBtn').addEventListener('click', async () => {
      if (await anahtarPenceresi()) { bildirim('API anahtarı kaydedildi.'); this.ciz(icerik); }
    });
    $('#anahtarSilBtn').addEventListener('click', () => {
      if (!confirm('API anahtarı bu cihazdan silinsin mi?')) return;
      anahtarSil();
      bildirim('API anahtarı silindi.');
      this.ciz(icerik);
    });
    const dosyaAd = () => `optik-yedek-${bugun()}.json`;
    const hazirla = async () => {
      const { blob, sayilar: s } = await yedekOlustur({ gorseller: $('#gorselli').checked });
      return { blob, s };
    };
    const tamam = (s, blob) => {
      yaz('sonYedek', Date.now());
      bildirim(`Yedek hazır (${boyutYaz(blob.size)}): ${sayiMetni(s)}.`);
    };

    $('#indirBtn').addEventListener('click', async () => {
      const { blob, s } = await hazirla();
      dosyaIndir(blob, dosyaAd());
      tamam(s, blob);
    });
    const ornek = new File(['{}'], 'x.json', { type: 'application/json' });
    if (!navigator.canShare?.({ files: [ornek] })) $('#paylasBtn').hidden = true;
    $('#paylasBtn').addEventListener('click', async () => {
      try {
        const { blob, s } = await hazirla();
        if (await dosyaPaylas(blob, dosyaAd())) tamam(s, blob);
        else bildirim('Bu cihaz dosya paylaşmayı desteklemiyor; "Yedek dosyası indir"i kullanın.', 'hata');
      } catch (e) {
        bildirim(`Paylaşılamadı: ${e.message}`, 'hata');
      }
    });

    // ----- Geri yükleme -----
    const girdi = $('#yedekDosya');
    $('#yukleBtn').addEventListener('click', () => girdi.click());
    girdi.addEventListener('change', async () => {
      const dosya = girdi.files[0];
      girdi.value = '';
      if (!dosya) return;
      let okunan;
      try {
        okunan = await yedekOku(dosya);
      } catch (e) {
        pencere(`<div class="pencere-ic"><h2>Yüklenemedi</h2><p>${kacis(e.message)}</p><button class="btn" data-kapat>Tamam</button></div>`);
        return;
      }
      const { el, kapat } = pencere(`
        <div class="pencere-ic">
          <h2>Yedeği geri yükle</h2>
          <p class="muted small">${kacis(dosya.name)}${okunan.tarih ? ` · ${okunan.tarih.toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' })}` : ''}</p>
          <p><b>Yedekte:</b> ${sayiMetni(okunan.sayilar)}.</p>
          <div class="uyari-kutu">⚠️ Bu cihazdaki mevcut veriler (${sayiMetni(sayilar)}) <b>silinecek</b> ve yedektekilerle değiştirilecek. Bu işlem geri alınamaz.</div>
          <button class="btn btn-tehlike-dolu" id="yukleOnay">Evet, mevcut verilerin yerine yükle</button>
          <div style="height:8px"></div>
          <button class="btn btn-secondary" data-kapat>Vazgeç</button>
        </div>`);
      el.querySelector('#yukleOnay').addEventListener('click', async () => {
        try {
          await yedekYukle(okunan.yedek);
          kapat();
          bildirim(`Yedek yüklendi: ${sayiMetni(okunan.sayilar)}.`);
          location.hash = '#/sinavlar';
        } catch (e) {
          console.error(e);
          kapat();
          pencere(`<div class="pencere-ic"><h2>Yüklenemedi</h2><p>${kacis(e.message)}</p><p class="muted small">Mevcut verileriniz değiştirilmedi.</p><button class="btn" data-kapat>Tamam</button></div>`);
        }
      });
    });
  },
};
