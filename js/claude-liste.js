// İsteğe bağlı ONLINE yardımcı: el yazısı sınıf listesi fotoğrafını Claude (Anthropic) ile okur.
//
// Yalnızca "Listeyi fotoğraftan oku" ekranında, kullanıcı Ayarlar'da kendi API anahtarını girip onay
// verdiyse kullanılır. Uygulamanın geri kalanı tamamen internetsiz çalışır. İnternet yoksa, anahtar
// yoksa ya da istek başarısız olursa çağıran taraf internetsiz okuyucuya (liste-oku.js) döner.
//
// Neden doğrudan fetch: uygulama derleme aracı kullanmayan, internetsiz paketlenen düz JavaScript'tir;
// resmî SDK'yı paketlemek için bir derleme adımı gerekirdi. İstek, Messages API'nin belgelenmiş HTTP
// biçimiyle gönderilir.

import { oku, yaz, pencere, kacis } from './ui.js';
import { dosyadanTuval } from './okuyucu.js';

const ADRES = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-opus-5-5';

export const AYAR = { anahtar: 'claudeAnahtar', onay: 'claudeOnay' };

/** Online okuma kullanılabilir mi (anahtar girilmiş ve onay verilmiş)? */
export function onlineHazir() {
  return Boolean(oku(AYAR.anahtar, '')) && oku(AYAR.onay, false) === true;
}
export function anahtarKaydet(anahtar) { yaz(AYAR.anahtar, (anahtar || '').trim()); }
export function onayKaydet(v) { yaz(AYAR.onay, Boolean(v)); }
export function anahtarSil() { localStorage.removeItem(AYAR.anahtar); localStorage.removeItem(AYAR.onay); }

const SEMA = {
  type: 'object',
  properties: {
    ogrenciler: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          no: { type: 'string', description: 'Okul numarası, yalnızca rakam. Okunamıyorsa boş.' },
          ad: { type: 'string' },
          soyad: { type: 'string' },
          emin: { type: 'boolean', description: 'Numara ve isim net okunduysa true, tahmin içeriyorsa false.' },
        },
        required: ['no', 'ad', 'soyad', 'emin'],
        additionalProperties: false,
      },
    },
  },
  required: ['ogrenciler'],
  additionalProperties: false,
};

const YONERGE = `Bu fotoğraf bir Türk okulundaki sınıf listesidir (elle yazılmış ya da basılı).
Listedeki her öğrenci satırını yukarıdan aşağıya sırayla çıkar: okul numarası, ad, soyad.
- Okul numarası "No" / "Okul No" sütunundadır. "S.No" / "Sıra" sütunu (1, 2, 3…) okul numarası değildir; onu kullanma.
- Birden çok adı olan öğrencide (ör. "Elif Hatice") son kelime soyad, öncekiler addır; ayrı Adı / Soyadı sütunu varsa ona uy.
- İsimleri Türkçe karakterlerle doğru yaz (ç, ğ, ı, İ, ö, ş, ü). Yaygın Türkçe isimleri bilerek oku ama listede yazanı uydurma.
- Liste büyük harfle yazılmışsa büyük harfle, değilse "Ad Soyad" biçiminde yaz.
- Başlık satırlarını, boş satırları, cinsiyet ve yoklama (+, -, imza) sütunlarını alma.
- Bir satırda emin olmadığın harf ya da rakam varsa en olası okumayı yaz ve "emin" alanını false yap.`;

/** Fotoğrafı API'ye uygun boyuta getirip base64 JPEG yapar. */
async function gorselHazirla(dosya) {
  const tuval = dosya instanceof HTMLCanvasElement ? dosya : await dosyadanTuval(dosya, 2000);
  const blob = await new Promise((c) => tuval.toBlob(c, 'image/jpeg', 0.88));
  const b = new Uint8Array(await blob.arrayBuffer());
  let ikili = '';
  for (let i = 0; i < b.length; i += 0x8000) ikili += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(ikili);
}

/** Kullanıcıya gösterilecek anlaşılır hata. */
export class OnlineHata extends Error {
  constructor(mesaj, { kalici = false } = {}) { super(mesaj); this.kalici = kalici; }
}

/**
 * Listeyi Claude ile okur.
 * @returns {Promise<{no:string, ad:string, soyad:string, emin:boolean}[]>}
 */
export async function claudeIleOku(dosya, ilerleme = () => {}) {
  const anahtar = oku(AYAR.anahtar, '');
  if (!anahtar) throw new OnlineHata('API anahtarı girilmemiş (Ayarlar).', { kalici: true });
  if (navigator.onLine === false) throw new OnlineHata('İnternet bağlantısı yok.');
  ilerleme(0.1, 'Fotoğraf hazırlanıyor…');
  const veri = await gorselHazirla(dosya);
  ilerleme(0.25, 'Online okunuyor (birkaç saniye sürebilir)…');

  const govde = {
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SEMA } },
    // Güvenlik sınıflandırıcısı nadiren bir isteği reddederse sunucu kendi yedek modeliyle yeniden dener
    fallbacks: 'default',
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: veri } },
        { type: 'text', text: YONERGE },
      ],
    }],
  };

  const denetleyici = new AbortController();
  const zamanAsimi = setTimeout(() => denetleyici.abort(), 120000);
  let yanit;
  try {
    yanit = await fetch(ADRES, {
      method: 'POST',
      signal: denetleyici.signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': anahtar,
        'anthropic-version': '2026-10-21',
        'anthropic-beta': 'server-side-fallback-2026-07-01',
        // Uygulama sunucusuz çalıştığı için istek doğrudan cihazdan gider; anahtar yalnızca bu cihazda durur.
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify(govde),
    });
  } catch (e) {
    throw new OnlineHata(e.name === 'AbortError' ? 'Online okuma zaman aşımına uğradı.' : 'Sunucuya ulaşılamadı (internet bağlantısını kontrol edin).');
  } finally {
    clearTimeout(zamanAsimi);
  }

  if (!yanit.ok) {
    let ayrinti = '';
    try { ayrinti = (await yanit.json())?.error?.message || ''; } catch { /* gövde yok */ }
    if (yanit.status === 401) throw new OnlineHata('API anahtarı geçersiz. Ayarlar\'dan kontrol edin.', { kalici: true });
    if (yanit.status === 403) throw new OnlineHata('Bu API anahtarının yetkisi yok.', { kalici: true });
    if (yanit.status === 429) throw new OnlineHata('Çok sık istek gönderildi ya da hesap limiti doldu; biraz sonra deneyin.');
    if (yanit.status === 400 && /credit|balance/i.test(ayrinti)) throw new OnlineHata('API hesabında yeterli kredi yok.', { kalici: true });
    throw new OnlineHata(`Online okuma başarısız (${yanit.status})${ayrinti ? `: ${ayrinti}` : ''}.`);
  }
  const mesaj = await yanit.json();
  if (mesaj.stop_reason === 'refusal') throw new OnlineHata('Online okuma bu fotoğrafı işlemedi.');
  if (mesaj.stop_reason === 'max_tokens') throw new OnlineHata('Liste çok uzun; sayfayı iki parça hâlinde çekin.');
  const metin = (mesaj.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  let veriler;
  try { veriler = JSON.parse(metin); } catch { throw new OnlineHata('Online okuma beklenmeyen bir yanıt verdi.'); }
  ilerleme(1, 'Bitti');
  return (veriler.ogrenciler || []).map((o) => ({
    no: String(o.no || '').replace(/\D/g, ''),
    ad: String(o.ad || '').trim(),
    soyad: String(o.soyad || '').trim(),
    emin: Boolean(o.emin),
  }));
}

/**
 * API anahtarı penceresi: anahtar ve gizlilik onayı alır. Kaydedilirse true döner.
 * @param {{neden?: string}} secenek  pencerenin üstünde gösterilecek açıklama
 */
export function anahtarPenceresi({ neden = '' } = {}) {
  return new Promise((coz) => {
    let sonuc = false;
    const mevcut = oku(AYAR.anahtar, '');
    const { el, kapat } = pencere(`
      <form class="pencere-ic" id="anahtarForm">
        <h2>Fotoğraftan liste okuma</h2>
        ${neden ? `<p class="uyari">${kacis(neden)}</p>` : ''}
        <p>Fotoğraftaki (el yazısı ya da basılı) sınıf listesi, <b>Claude</b> yapay zekâsıyla <b>online</b> okunur.
          Bunun için kendi <b>Anthropic API anahtarınız</b> gerekir (console.anthropic.com → API Keys). Anahtar yalnızca bu cihazda saklanır,
          yedek dosyasına girmez. Uygulamanın geri kalanı internetsiz çalışmaya devam eder.</p>
        <div class="field"><label for="anahtarGirdi">API anahtarı</label>
          <input id="anahtarGirdi" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" value="${kacis(mevcut)}"></div>
        <label class="onay onay-uzun"><input type="checkbox" id="onayGirdi" ${oku(AYAR.onay, false) ? 'checked' : ''}>
          <span>Okunacak fotoğrafın (öğrenci ad ve numaralarıyla) Anthropic'in sunucularına gönderileceğini biliyorum; okulumun kişisel veri kurallarına uygun kullanacağım.</span></label>
        <p class="hata-liste" id="anahtarHata" hidden></p>
        <p class="muted small">Anahtarınız yoksa listeyi <b>📥 Dosyadan aktar</b> (Excel/CSV) ya da <b>➕ Elle ekle</b> ile girebilirsiniz.</p>
        <div class="iki-dugme">
          <button class="btn" type="submit">Kaydet ve devam et</button>
          <button class="btn btn-secondary" type="button" data-kapat>Vazgeç</button>
        </div>
      </form>`);
    el.querySelector('#anahtarForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const a = el.querySelector('#anahtarGirdi').value.trim();
      const h = el.querySelector('#anahtarHata');
      const hata = !/^sk-ant-\S{10,}$/.test(a) ? 'Geçerli bir Anthropic API anahtarı girin ("sk-ant-" ile başlar).'
        : !el.querySelector('#onayGirdi').checked ? 'Devam etmek için onay kutusunu işaretleyin.' : '';
      h.hidden = !hata;
      h.textContent = hata;
      if (hata) return;
      anahtarKaydet(a);
      onayKaydet(true);
      sonuc = true;
      kapat();
    });
    el.addEventListener('close', () => coz(sonuc));
  });
}
