// Android uygulaması içinde çalışırken, tarayıcıda olup Android WebView'de olmayan
// özellikleri telefona bağlar: dosya indirme, paylaşma, yazdırma ve geri tuşu.
// Tarayıcıda (PWA olarak) açıldığında hiçbir şey yapmaz.
(function () {
  'use strict';
  const kopru = window.OptikAndroid;
  if (!kopru) return;

  document.documentElement.classList.add('android-uygulama');

  // 768 KB: 3'ün katı olduğu için her parça ayrı ayrı düzgün base64'e çevrilir.
  const PARCA = 768 * 1024;

  function base64(blob) {
    return new Promise((coz, reddet) => {
      const r = new FileReader();
      r.onload = () => coz(String(r.result).split(',')[1] || '');
      r.onerror = () => reddet(r.error);
      r.readAsDataURL(blob);
    });
  }

  /** Dosyayı parça parça Android'e gönderir. islem: 'kaydet' | 'paylas' */
  async function androideGonder(blob, ad, islem) {
    const id = kopru.aktarimBaslat(ad || 'dosya', blob.type || 'application/octet-stream');
    try {
      for (let i = 0; i < blob.size; i += PARCA) {
        if (!kopru.aktarimParca(id, await base64(blob.slice(i, i + PARCA)))) throw new Error('Dosya aktarılamadı');
      }
    } catch (e) {
      kopru.aktarimIptal(id);
      throw e;
    }
    if (!kopru.aktarimBitir(id, islem)) throw new Error('Dosya kaydedilemedi');
  }

  // İndirme: uygulama <a download href="blob:..."> ile indirir; WebView bunu yapamaz, burada yakalanır.
  document.addEventListener('click', async (e) => {
    const a = e.target instanceof Element ? e.target.closest('a[download]') : null;
    if (!a || !/^(blob|data):/.test(a.href)) return;
    e.preventDefault();
    try {
      const blob = await (await fetch(a.href)).blob();
      await androideGonder(blob, a.getAttribute('download') || 'dosya', 'kaydet');
    } catch (hata) {
      console.error(hata);
      alert('Dosya kaydedilemedi: ' + (hata && hata.message ? hata.message : hata));
    }
  }, true);

  // Paylaşma: navigator.share WebView'de yok; Android paylaşım menüsüne bağlanır.
  Object.defineProperty(navigator, 'canShare', {
    configurable: true,
    value: (veri) => !!(veri && veri.files && veri.files.length),
  });
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: async (veri) => {
      const dosya = veri && veri.files && veri.files[0];
      if (!dosya) throw new TypeError('Paylaşılacak dosya yok');
      await androideGonder(dosya, dosya.name, 'paylas');
    },
  });

  // Yazdırma: Android yazdırma ekranı (yazıcı ya da "PDF olarak kaydet").
  window.print = () => kopru.yazdir(document.title || 'Optik Okuyucu');

  // Geri tuşu: açık bir pencere varsa onu kapatır. true dönerse Android başka bir şey yapmaz.
  window.__androidGeri = () => {
    const acik = Array.from(document.querySelectorAll('dialog[open]')).pop();
    if (!acik) return false;
    if (acik.dispatchEvent(new Event('cancel', { cancelable: true }))) acik.close();
    return true;
  };
})();
