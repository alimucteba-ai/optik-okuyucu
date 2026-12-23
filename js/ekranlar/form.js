// "Form" sekmesi: cevap kâğıdı PDF'i üretme ve yazdırma.
import { sayfaSvg } from '../form-sheet.js';
import { pdfUret } from '../pdf.js';
import { A4, FORM } from '../layout.js';
import { kacis, oku, yaz } from '../ui.js';

function dosyaIndir(blob, ad) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = ad;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export default {
  baslik: 'Cevap Kâğıdı',
  ciz(icerik) {
    const ayar = { baslik: '', duzen: 'dortlu', sayfa: 1, ...oku('kagitAyarlari', {}) };

    icerik.innerHTML = `
      <a class="dns-kisayol" href="#/denemeler">🎯 <span><b>LGS / deneme optik formu mu basacaksınız?</b> Deneme bölümüne gidin.</span> ›</a>
      <div class="card">
        <h2>Cevap kâğıdı</h2>
        <p class="muted small">${FORM.soruSayisi} soru · ${FORM.harfler.join('-')} şıkları · ${FORM.haneSayisi} haneli öğrenci numarası · A/B kitapçık</p>
        <div class="field">
          <label for="kBaslik">Kâğıt başlığı (isteğe bağlı)</label>
          <input id="kBaslik" maxlength="34" placeholder="CEVAP KÂĞIDI" value="${kacis(ayar.baslik)}">
        </div>
        <div class="field">
          <label>Çıktı düzeni</label>
          <div class="secim">
            <label class="secenek">
              <input type="radio" name="duzen" value="dortlu" ${ayar.duzen !== 'tekli' ? 'checked' : ''}>
              <span><b>4'lü</b><small>A4'e 4 kâğıt, kesilerek</small></span>
            </label>
            <label class="secenek">
              <input type="radio" name="duzen" value="tekli" ${ayar.duzen === 'tekli' ? 'checked' : ''}>
              <span><b>1'li</b><small>A4'e tek büyük kâğıt</small></span>
            </label>
          </div>
        </div>
        <div class="field">
          <label for="kSayfa">Sayfa sayısı</label>
          <input id="kSayfa" type="number" inputmode="numeric" min="1" max="50" value="${ayar.sayfa}">
          <small class="muted" id="kOzet"></small>
        </div>
      </div>

      <div class="card">
        <h2>Önizleme</h2>
        <div class="preview" id="onizleme"></div>
        <button class="btn" id="pdfBtn">📄 PDF indir</button>
        <div style="height:10px"></div>
        <button class="btn btn-secondary" id="yazdirBtn">🖨️ Doğrudan yazdır</button>
        <p class="muted small">Yazdırırken kâğıt boyutu <b>A4</b>, ölçek <b>%100 / Gerçek boyut</b> olmalı.
        "Sayfaya sığdır" seçeneği kâğıdı küçültür.</p>
      </div>`;

    const al = () => {
      const s = Math.min(50, Math.max(1, Math.round(Number(icerik.querySelector('#kSayfa').value)) || 1));
      return {
        baslik: icerik.querySelector('#kBaslik').value.trim(),
        duzen: icerik.querySelector('input[name="duzen"]:checked').value,
        sayfa: s,
      };
    };

    const yenile = () => {
      const a = al();
      icerik.querySelector('#onizleme').innerHTML = sayfaSvg(a.duzen, a.baslik, { genislik: '100%', yukseklik: '100%' });
      const kagit = a.duzen === 'tekli' ? a.sayfa : a.sayfa * 4;
      icerik.querySelector('#kOzet').textContent = `${a.sayfa} A4 sayfa = ${kagit} cevap kâğıdı`;
      yaz('kagitAyarlari', a);
    };

    icerik.querySelectorAll('input').forEach((el) => {
      el.addEventListener('input', yenile);
      el.addEventListener('change', yenile);
    });
    icerik.querySelector('#kSayfa').addEventListener('change', (e) => { e.target.value = al().sayfa; });

    const pdfBtn = icerik.querySelector('#pdfBtn');
    pdfBtn.addEventListener('click', async () => {
      const a = al();
      const eski = pdfBtn.textContent;
      pdfBtn.disabled = true;
      pdfBtn.textContent = 'PDF hazırlanıyor…';
      try {
        const blob = await pdfUret((boyut) => sayfaSvg(a.duzen, a.baslik, boyut), a.sayfa, A4);
        dosyaIndir(blob, `cevap-kagidi-${a.duzen === 'tekli' ? '1li' : '4lu'}.pdf`);
      } catch (e) {
        console.error(e);
        alert('PDF oluşturulamadı. "Doğrudan yazdır" düğmesini kullanabilirsiniz.');
      } finally {
        pdfBtn.disabled = false;
        pdfBtn.textContent = eski;
      }
    });

    icerik.querySelector('#yazdirBtn').addEventListener('click', () => {
      const a = al();
      document.getElementById('yazdirAlani').innerHTML = sayfaSvg(a.duzen, a.baslik).repeat(a.sayfa);
      window.print();
    });

    yenile();
  },
};
