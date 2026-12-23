// Tüm verileri tek bir dosyaya yedekleme ve geri yükleme.
// Dosya biçimi (JSON):
//   { uygulama: "optik-okuyucu", yedekSurumu: 2, tarih, veriler: { siniflar, ogrenciler, sinavlar, sonuclar,
//     denemeler, denemeSonuclar } }   (son ikisi 1. sürüm yedeklerde yoktur; boş sayılır)
// Okunan kâğıt görüntüleri (Blob) dosyaya "data:image/jpeg;base64,..." metni olarak yazılır.

import { tumVeriler, tumVerileriDegistir, TABLOLAR } from './db.js';

const UYGULAMA = 'optik-okuyucu';
const YEDEK_SURUMU = 2;
const SURUM2_TABLOLARI = ['denemeler', 'denemeSonuclar'];

const blobMetin = (blob) => new Promise((coz, reddet) => {
  const r = new FileReader();
  r.onload = () => coz(r.result);
  r.onerror = () => reddet(r.error);
  r.readAsDataURL(blob);
});

function metinBlob(dataUrl) {
  const [bas, veri] = dataUrl.split(',');
  const tur = /data:([^;]+)/.exec(bas)?.[1] || 'application/octet-stream';
  const ikili = atob(veri);
  const bayt = new Uint8Array(ikili.length);
  for (let i = 0; i < ikili.length; i++) bayt[i] = ikili.charCodeAt(i);
  return new Blob([bayt], { type: tur });
}

/**
 * @param {{gorseller?: boolean}} o  gorseller=false ise kâğıt görüntüleri dosyaya konmaz (dosya çok küçülür)
 * @returns {Promise<{blob: Blob, sayilar: object}>}
 */
export async function yedekOlustur({ gorseller = true } = {}) {
  const veriler = await tumVeriler();
  for (const t of ['sonuclar', 'denemeSonuclar']) {
    veriler[t] = await Promise.all(veriler[t].map(async (s) => ({
      ...s,
      gorsel: gorseller && s.gorsel instanceof Blob ? await blobMetin(s.gorsel) : null,
    })));
  }
  const yedek = { uygulama: UYGULAMA, yedekSurumu: YEDEK_SURUMU, tarih: new Date().toISOString(), veriler };
  return {
    blob: new Blob([JSON.stringify(yedek)], { type: 'application/json' }),
    sayilar: Object.fromEntries(TABLOLAR.map((t) => [t, veriler[t].length])),
  };
}

/** Yedek dosyasını okur ve doğrular (henüz bir şey yazmaz). */
export async function yedekOku(dosya) {
  let yedek;
  try {
    yedek = JSON.parse(await dosya.text());
  } catch {
    throw new Error('Bu dosya okunamadı. Uygulamanın oluşturduğu yedek dosyasını (.json) seçin.');
  }
  if (yedek?.uygulama !== UYGULAMA || !yedek.veriler) {
    throw new Error('Bu dosya Optik Okuyucu yedeği değil.');
  }
  if (yedek.yedekSurumu > YEDEK_SURUMU) {
    throw new Error('Bu yedek uygulamanın daha yeni bir sürümüyle alınmış. Önce uygulamayı güncelleyin.');
  }
  if (!(yedek.yedekSurumu >= 2)) for (const t of SURUM2_TABLOLARI) yedek.veriler[t] ??= [];
  for (const t of TABLOLAR) {
    if (!Array.isArray(yedek.veriler[t])) throw new Error(`Yedek dosyası eksik ya da bozuk ("${t}" bölümü yok).`);
    if (yedek.veriler[t].some((k) => typeof k?.id !== 'number')) throw new Error(`Yedek dosyası bozuk ("${t}" kayıtlarında kimlik yok).`);
  }
  return {
    yedek,
    tarih: yedek.tarih ? new Date(yedek.tarih) : null,
    sayilar: Object.fromEntries(TABLOLAR.map((t) => [t, yedek.veriler[t].length])),
  };
}

/** Doğrulanmış yedeği yükler: mevcut tüm veriler silinir, yedektekiler yazılır. */
export async function yedekYukle(yedek) {
  const v = yedek.veriler;
  const gorselliYap = (liste) => liste.map((s) => ({
    ...s,
    gorsel: typeof s.gorsel === 'string' && s.gorsel.startsWith('data:') ? metinBlob(s.gorsel) : null,
  }));
  await tumVerileriDegistir({ ...v, sonuclar: gorselliYap(v.sonuclar), denemeSonuclar: gorselliYap(v.denemeSonuclar) });
}
