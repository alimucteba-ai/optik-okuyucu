// Okunan cevapları sınavın cevap anahtarıyla karşılaştırıp puanlar.
//
// secimler: her soru için öğrencinin işareti
//   ''   → boş
//   'A'  → tek işaret
//   'AB' → çift (birden fazla) işaret: puan almaz, "çift işaretleme" olarak sayılır

/** Sonucun hangi kitapçık anahtarıyla puanlanacağı. */
export function etkinKitapcik(sinav, kitapcik) {
  if (!sinav.kitapcikli) return 'A';
  return kitapcik === 'B' ? 'B' : 'A';
}

/**
 * @returns {{sorular: {secim:string, dogruCevap:string, durum:'dogru'|'yanlis'|'bos'|'coklu', puan:number}[],
 *            dogru:number, yanlis:number, bos:number, coklu:number, puan:number, toplamPuan:number}}
 */
export function puanla(sinav, secimler, kitapcik) {
  const anahtar = sinav.anahtar[etkinKitapcik(sinav, kitapcik)];
  const sonuc = { sorular: [], dogru: 0, yanlis: 0, bos: 0, coklu: 0, puan: 0, toplamPuan: 0 };
  anahtar.forEach((dogruCevap, i) => {
    const secim = secimler[i] || '';
    const durum = !secim ? 'bos' : secim.length > 1 ? 'coklu' : secim === dogruCevap ? 'dogru' : 'yanlis';
    const puan = durum === 'dogru' ? sinav.puanlar[i] : 0;
    sonuc.sorular.push({ secim, dogruCevap, durum, puan });
    sonuc[durum]++;
    sonuc.puan += puan;
    sonuc.toplamPuan += sinav.puanlar[i];
  });
  // Kayan nokta hatalarını temizle (ör. 0.1 + 0.2)
  sonuc.puan = Math.round(sonuc.puan * 100) / 100;
  sonuc.toplamPuan = Math.round(sonuc.toplamPuan * 100) / 100;
  return sonuc;
}

/** Bir sonuç kaydının özet alanlarını (puan, sayılar) güncel anahtarla yeniden hesaplar. */
export function ozetiGuncelle(kayit, sinav) {
  const p = puanla(sinav, kayit.secimler, kayit.kitapcik);
  return { ...kayit, puan: p.puan, toplamPuan: p.toplamPuan, dogru: p.dogru, yanlis: p.yanlis, bos: p.bos, coklu: p.coklu };
}
