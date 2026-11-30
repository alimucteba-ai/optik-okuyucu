// Okunan cevapları sınavın cevap anahtarıyla karşılaştırıp puanlar.
//
// secimler: her soru için öğrencinin işareti
//   ''   → boş
//   'A'  → tek işaret
//   'AB' → çift (birden fazla) işaret: puan almaz, "çift işaretleme" olarak sayılır
//
// Yanlış cevap kuralı (sinav.yanlisKurali):
//   { tur: 'yok' }                     → yanlışlar puanı etkilemez (eski sınavlarda alan hiç yoksa da böyle)
//   { tur: 'ozel', yanlis: 4, dogru: 1 } → öğretmenin seçtiği: "4 yanlış 1 doğruyu götürür"
//   { tur: 'ulusal' }                  → LGS kuralı (MEB): 3 yanlış 1 doğruyu götürür
// Yanlış götüren kurallarda çift işaretli sorular da yanlış sayılır (yaygın optik okuma uygulaması; MEB kılavuzunda
// açıkça doğrulanamadı); boşlar etkilemez.
// Her yanlış, kendi sorusunun puanının (dogru / yanlis) katı kadar puan düşürür. Puan 0'ın altına inmez.

/** Ulusal sınav kuralı: LGS (4 seçenekli) — net = doğru − yanlış ÷ 3. */
export const ULUSAL_KURAL = { yanlis: 3, dogru: 1, ad: 'LGS' };

/** Sınavın yanlış kuralını { oran, yanlis, dogru, tur } olarak verir. oran 0 ise yanlış etkisizdir. */
export function yanlisOrani(sinav) {
  const k = sinav?.yanlisKurali;
  if (k?.tur === 'ulusal') return { tur: 'ulusal', ...ULUSAL_KURAL, oran: ULUSAL_KURAL.dogru / ULUSAL_KURAL.yanlis };
  if (k?.tur === 'ozel' && k.yanlis > 0 && k.dogru > 0) return { tur: 'ozel', yanlis: k.yanlis, dogru: k.dogru, oran: k.dogru / k.yanlis };
  return { tur: 'yok', yanlis: 0, dogru: 0, oran: 0 };
}

/** Kuralı kısa yazı olarak verir: "Yanlışlar etkilemez", "4 yanlış 1 doğruyu götürür", ... */
export function yanlisKuraliYazisi(sinav) {
  const k = yanlisOrani(sinav);
  if (!k.oran) return 'Yanlışlar doğruları etkilemez';
  const yazi = `${k.yanlis} yanlış ${k.dogru} doğruyu götürür`;
  return k.tur === 'ulusal' ? `Ulusal sınav kuralı (${k.ad}): ${yazi}` : yazi;
}

/** Sonucun hangi kitapçık anahtarıyla puanlanacağı. */
export function etkinKitapcik(sinav, kitapcik) {
  if (!sinav.kitapcikli) return 'A';
  return kitapcik === 'B' ? 'B' : 'A';
}

const yuvarla = (x) => Math.round(x * 100) / 100;

/**
 * @returns {{sorular: {secim:string, dogruCevap:string, durum:'dogru'|'yanlis'|'bos'|'coklu', puan:number}[],
 *            dogru:number, yanlis:number, bos:number, coklu:number, puan:number, toplamPuan:number,
 *            net:number, ceza:number, hamPuan:number}}
 */
export function puanla(sinav, secimler, kitapcik) {
  const anahtar = sinav.anahtar[etkinKitapcik(sinav, kitapcik)];
  const { oran } = yanlisOrani(sinav);
  const sonuc = { sorular: [], dogru: 0, yanlis: 0, bos: 0, coklu: 0, puan: 0, toplamPuan: 0, net: 0, ceza: 0, hamPuan: 0 };
  anahtar.forEach((dogruCevap, i) => {
    const secim = secimler[i] || '';
    const durum = !secim ? 'bos' : secim.length > 1 ? 'coklu' : secim === dogruCevap ? 'dogru' : 'yanlis';
    const soruPuani = sinav.puanlar[i];
    let puan = durum === 'dogru' ? soruPuani : 0;
    if (oran && (durum === 'yanlis' || durum === 'coklu')) {
      puan = -soruPuani * oran; // bu yanlışın götürdüğü puan
      sonuc.ceza += soruPuani * oran;
    }
    sonuc.sorular.push({ secim, dogruCevap, durum, puan: yuvarla(puan) });
    sonuc[durum]++;
    if (durum === 'dogru') sonuc.hamPuan += soruPuani;
    sonuc.toplamPuan += soruPuani;
  });
  // Kayan nokta hatalarını temizle (ör. 0.1 + 0.2)
  sonuc.hamPuan = yuvarla(sonuc.hamPuan);
  sonuc.ceza = yuvarla(sonuc.ceza);
  sonuc.puan = Math.max(0, yuvarla(sonuc.hamPuan - sonuc.ceza));
  sonuc.toplamPuan = yuvarla(sonuc.toplamPuan);
  sonuc.net = yuvarla(sonuc.dogru - (sonuc.yanlis + sonuc.coklu) * oran);
  return sonuc;
}

/** Bir sonuç kaydının özet alanlarını (puan, sayılar) güncel anahtarla yeniden hesaplar. */
export function ozetiGuncelle(kayit, sinav) {
  const p = puanla(sinav, kayit.secimler, kayit.kitapcik);
  return {
    ...kayit, puan: p.puan, toplamPuan: p.toplamPuan, dogru: p.dogru, yanlis: p.yanlis, bos: p.bos, coklu: p.coklu,
    net: p.net, ceza: p.ceza,
  };
}
