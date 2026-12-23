// Canlı kamera ile otomatik kâğıt yakalama.
//
// Kamera görüntüsü saniyede birkaç kez küçültülüp taranır. Dört köşe karesi bulununca ekranda
// çerçeve çizilir (sarı). Kâğıt birkaç kare boyunca kıpırdamadan durursa (yeşil) görüntü tam
// çözünürlükte alınıp `yakala(tuval)` çağrılır. Bir kâğıt okunduktan sonra aynı kâğıdın tekrar
// okunmaması için, kâğıt kadrajdan çıkana kadar yeni çekim yapılmaz.

import { koseleriBul } from './okuyucu.js';

const TARAMA_ARALIGI = 120;    // ms
const TARAMA_BOYUTU = 640;     // tarama için küçültülmüş görüntünün uzun kenarı (px)
const SABIT_KARE = 3;          // otomatik çekim için gereken art arda sabit kare sayısı
const SABIT_HAREKET = 0.015;   // köşelerin kareler arası en fazla kayması (görüntü genişliğine oran)
const EN_AZ_ALAN = 0.1;        // kâğıt görüntünün en az %10'unu kaplamalı
const BOS_KARE = 3;            // "kâğıt kaldırıldı" saymak için art arda boş kare sayısı

export class KameraTarayici {
  /**
   * @param {object} o
   * @param {HTMLVideoElement} o.video
   * @param {HTMLCanvasElement} o.katman      videonun üstündeki çizim katmanı
   * @param {(mesaj:string, tur?:string) => void} o.ipucu  kullanıcıya kısa yönlendirme
   * @param {(tuval:HTMLCanvasElement) => Promise<void>} o.yakala
   * @param {object|null} [o.cerceve]  deneme kâğıdı aranacaksa denemeCercevesi()
   */
  constructor({ video, katman, ipucu, yakala, cerceve = null }) {
    Object.assign(this, { video, katman, ipucu, yakala, cerceve });
    this.akis = null;
    this.calisiyor = false;
    this.duraklatildi = false;
    this.kaldirilmaliMi = false;
    this.sabitSayac = 0;
    this.bosSayac = 0;
    this.onceki = null;
    this.kucuk = document.createElement('canvas');
  }

  static destekleniyor() {
    return !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;
  }

  async baslat() {
    // Testlerde gerçek kamera yerine hazır bir görüntü akışı verilebilir
    this.akis = window.__testKameraAkisi?.() ?? await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } },
    });
    this.video.srcObject = this.akis;
    this.video.setAttribute('playsinline', '');
    this.video.muted = true;
    await this.video.play();
    this.calisiyor = true;
    this.dongu();
  }

  durdur() {
    this.calisiyor = false;
    clearTimeout(this.zamanlayici);
    this.akis?.getTracks().forEach((t) => t.stop());
    this.akis = null;
    this.video.srcObject = null;
  }

  /** Sonuç gösterilirken taramayı beklet. */
  duraklat() { this.duraklatildi = true; this.temizle(); }

  /**
   * Taramaya devam et.
   * @param {boolean} kaldirilmali  true: önce mevcut kâğıdın kadrajdan çıkmasını bekle
   */
  devam(kaldirilmali = true) {
    this.duraklatildi = false;
    this.kaldirilmaliMi = kaldirilmali;
    this.sabitSayac = 0;
    this.bosSayac = 0;
    this.onceki = null;
  }

  temizle() {
    const c = this.katman;
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
  }

  async dongu() {
    if (!this.calisiyor) return;
    try {
      if (!this.duraklatildi && this.video.readyState >= 2 && this.video.videoWidth) await this.kareIsle();
    } catch (e) {
      console.warn('Tarama hatası:', e);
    }
    if (this.calisiyor) this.zamanlayici = setTimeout(() => this.dongu(), TARAMA_ARALIGI);
  }

  async kareIsle() {
    const vw = this.video.videoWidth, vh = this.video.videoHeight;
    const k = Math.min(1, TARAMA_BOYUTU / Math.max(vw, vh));
    this.kucuk.width = Math.round(vw * k);
    this.kucuk.height = Math.round(vh * k);
    this.kucuk.getContext('2d').drawImage(this.video, 0, 0, this.kucuk.width, this.kucuk.height);
    const p = await koseleriBul(this.kucuk, this.cerceve);
    if (this.duraklatildi) return;

    // Kâğıt kaldırılana kadar bekleme durumu
    if (this.kaldirilmaliMi) {
      if (p) {
        this.bosSayac = 0;
        this.ciz(p, k, '#9aa59f');
        this.ipucu('Sonraki kâğıdı yerleştirin.');
        return;
      }
      if (++this.bosSayac >= BOS_KARE) this.kaldirilmaliMi = false;
      this.temizle();
      this.ipucu('Sonraki kâğıdı yerleştirin.');
      return;
    }

    if (!p) {
      this.sabitSayac = 0;
      this.onceki = null;
      this.temizle();
      this.ipucu('Kâğıdın dört köşesindeki siyah kareler görünsün.');
      return;
    }

    const alan = dortgenAlani(p) / (this.kucuk.width * this.kucuk.height);
    if (alan < EN_AZ_ALAN) {
      this.sabitSayac = 0;
      this.ciz(p, k, '#e0a800');
      this.ipucu('Biraz daha yaklaşın.');
      return;
    }

    const hareket = this.onceki ? enBuyukKayma(this.onceki, p) / this.kucuk.width : Infinity;
    this.onceki = p;
    this.sabitSayac = hareket < SABIT_HAREKET ? this.sabitSayac + 1 : 0;

    if (this.sabitSayac < SABIT_KARE) {
      this.ciz(p, k, '#e0a800');
      this.ipucu('Kâğıt bulundu, sabit tutun…');
      return;
    }

    // Yakala: tam çözünürlükte kare
    this.ciz(p, k, '#1a9b5b');
    this.ipucu('Okunuyor…', 'tamam');
    this.duraklatildi = true;
    const tam = document.createElement('canvas');
    tam.width = vw;
    tam.height = vh;
    tam.getContext('2d').drawImage(this.video, 0, 0, vw, vh);
    navigator.vibrate?.(60);
    await this.yakala(tam);
  }

  /** Bulunan dörtgeni video üstündeki katmana çizer. */
  ciz(p, k, renk) {
    const c = this.katman;
    const w = this.video.clientWidth, h = this.video.clientHeight;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const olcek = w / this.video.videoWidth / k; // küçük tuval → ekran
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = renk;
    ctx.fillStyle = renk + '33';
    ctx.lineWidth = 4;
    ctx.beginPath();
    p.forEach((q, i) => (i ? ctx.lineTo(q.x * olcek, q.y * olcek) : ctx.moveTo(q.x * olcek, q.y * olcek)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const q of p) {
      ctx.beginPath();
      ctx.arc(q.x * olcek, q.y * olcek, 9, 0, Math.PI * 2);
      ctx.fillStyle = renk;
      ctx.fill();
    }
  }
}

function dortgenAlani(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[i], r = p[(i + 1) % p.length];
    a += q.x * r.y - r.x * q.y;
  }
  return Math.abs(a) / 2;
}

/** İki dörtgenin köşeleri arasındaki en büyük kayma (köşe sırası farklı olabilir). */
function enBuyukKayma(a, b) {
  return Math.max(...a.map((q) => Math.min(...b.map((r) => Math.hypot(q.x - r.x, q.y - r.y)))));
}
