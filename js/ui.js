// Ekranlarda ortak kullanılan küçük yardımcılar.

export const kacis = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function oku(anahtar, vars) {
  try { const v = localStorage.getItem(anahtar); return v ? JSON.parse(v) : vars; } catch { return vars; }
}
export function yaz(anahtar, deger) {
  try { localStorage.setItem(anahtar, JSON.stringify(deger)); } catch { /* özel pencere vb. */ }
}

/**
 * Ekranın ortasında bir pencere açar.
 * @param {string} html  pencere içeriği
 * @returns {{el: HTMLDialogElement, kapat: () => void}}
 */
export function pencere(html) {
  const el = document.createElement('dialog');
  el.className = 'pencere';
  el.innerHTML = html;
  document.body.appendChild(el);
  const kapat = () => { el.close(); el.remove(); };
  el.addEventListener('cancel', (e) => { e.preventDefault(); kapat(); });
  el.addEventListener('click', (e) => { if (e.target === el) kapat(); }); // dışına dokununca kapan
  el.querySelectorAll('[data-kapat]').forEach((b) => b.addEventListener('click', kapat));
  el.showModal();
  return { el, kapat };
}

/** "2026-11-30" → "30 Kasım 2026" */
export function tarihYaz(t) {
  if (!t) return 'tarihsiz';
  const [y, a, g] = t.split('-').map(Number);
  return new Date(y, a - 1, g).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Bugünün tarihi "2026-11-30" biçiminde (cihazın saatine göre). */
export function bugun() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Puanı Türkçe biçimde yazar: 2.5 → "2,5" */
export const puanYaz = (p) => Number(p).toLocaleString('tr-TR', { maximumFractionDigits: 2 });

/** Bir dosyayı (Blob) cihaza indirir. */
export function dosyaIndir(blob, ad) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = ad;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Dosyayı telefonun paylaşım menüsüyle gönderir (WhatsApp, Drive, e-posta…).
 * Desteklenmiyorsa false döner.
 */
export async function dosyaPaylas(blob, ad) {
  const dosya = new File([blob], ad, { type: blob.type });
  if (!navigator.canShare?.({ files: [dosya] })) return false;
  try {
    await navigator.share({ files: [dosya], title: ad });
  } catch (e) {
    if (e.name !== 'AbortError') throw e;
  }
  return true;
}

let bildirimZamani;
/** Ekranın altında kısa süreli bir mesaj gösterir. */
export function bildirim(mesaj, tur = 'bilgi') {
  let el = document.getElementById('bildirim');
  if (!el) {
    el = document.createElement('div');
    el.id = 'bildirim';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = mesaj;
  el.className = `bildirim goster ${tur}`;
  clearTimeout(bildirimZamani);
  bildirimZamani = setTimeout(() => { el.className = 'bildirim'; }, 3500);
}
