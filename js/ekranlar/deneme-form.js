// Deneme sınavının optik formları: oturum başına önizleme, PDF, yazdırma, paylaşma.
import { denemeGetir, denemeOgrencileri } from '../db.js';
import { oturumSoruSayisi } from '../deneme.js';
import { denemeFormSvg, sigmaSorunu } from '../deneme-form.js';
import { oturumSeridi } from '../deneme-panel.js';
import { pdfUret } from '../pdf.js';
import { A4 } from '../layout.js';
import { kacis, bildirim, dosyaIndir, dosyaPaylas } from '../ui.js';

const EN_COK_SAYFA = 500;
const EN_COK_YAZDIR = 60; // doğrudan yazdırmada her kâğıt ayrı çizilir; çok sayfa telefonu yorar

const dosyaAdi = (deneme, o) =>
  `${deneme.ad} - ${o.no}. oturum (${o.ad}).pdf`.replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim();

export default {
  baslik: 'Optik Formlar',
  async ciz(icerik, param) {
    const deneme = await denemeGetir(Number(param));
    if (!deneme) {
      icerik.innerHTML = '<div class="card empty"><h2>Deneme bulunamadı</h2><a class="btn btn-secondary" href="#/denemeler">Denemelere dön</a></div>';
      return;
    }
    const ogrenciSayisi = (await denemeOgrencileri(deneme)).length;
    const varsayilan = Math.min(EN_COK_SAYFA, ogrenciSayisi || 30);
    const cok = deneme.oturumlar.length > 1;
    const paylasilir = !!navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] });

    icerik.innerHTML = `
      <a class="geri" href="#/deneme/${deneme.id}">‹ ${kacis(deneme.ad)}</a>
      <div class="uyari-kutu">🖨️ Yazdırırken kâğıt <b>A4</b>, ölçek <b>%100 / Gerçek boyut</b> olmalı; "Sayfaya sığdır" seçmeyin.
        Kâğıdın <b>tek yüzüne</b> basın.${cok ? ` <b>${deneme.oturumlar.length} oturumun kâğıdı ayrıdır</b>; hepsini basmayı unutmayın.` : ''}</div>
      ${deneme.oturumlar.map((o) => {
        const sorun = sigmaSorunu(o);
        return `
        <div class="card" data-oturum="${o.no}">
          ${oturumSeridi(o)}
          ${sorun ? `<p class="hata-yazi">${kacis(sorun)}</p><a class="btn btn-secondary" href="#/deneme-duzenle/${deneme.id}">Dersleri düzenle</a>` : `
          <p class="muted small">${oturumSoruSayisi(o)} soru · ${o.dersler.map((d) => kacis(d.ad)).join(', ')}</p>
          <div class="preview">${denemeFormSvg(deneme, o, { genislik: '100%', yukseklik: '100%' })}</div>
          <div class="field">
            <label for="sayfa${o.no}">Kaç kâğıt?</label>
            <input id="sayfa${o.no}" class="sayfa" type="number" inputmode="numeric" min="1" max="${EN_COK_SAYFA}" value="${varsayilan}">
            <small class="muted">${ogrenciSayisi ? `Denemedeki öğrenci sayısı: ${ogrenciSayisi}. ` : ''}Birkaç yedek kâğıt eklemeyi unutmayın.</small>
          </div>
          <button class="btn" data-is="pdf">📄 ${cok ? `${o.no}. oturum ` : ''}PDF indir</button>
          <div class="iki-dugme">
            <button class="btn btn-secondary" data-is="yazdir">🖨️ Yazdır</button>
            <button class="btn btn-secondary" data-is="paylas" ${paylasilir ? '' : 'hidden'}>📤 Paylaş</button>
          </div>`}
        </div>`;
      }).join('')}`;

    const sayfaAl = (kart) => {
      const el = kart.querySelector('.sayfa');
      const n = Math.min(EN_COK_SAYFA, Math.max(1, Math.round(Number(el.value)) || 1));
      el.value = n;
      return n;
    };
    icerik.querySelectorAll('.sayfa').forEach((el) => el.addEventListener('change', () => sayfaAl(el.closest('[data-oturum]'))));

    icerik.querySelectorAll('[data-is]').forEach((b) => b.addEventListener('click', async () => {
      const kart = b.closest('[data-oturum]');
      const o = deneme.oturumlar.find((x) => x.no === Number(kart.dataset.oturum));
      const sayfa = sayfaAl(kart);
      if (b.dataset.is === 'yazdir') {
        if (sayfa > EN_COK_YAZDIR) {
          bildirim(`Doğrudan yazdırma en çok ${EN_COK_YAZDIR} kâğıt içindir. Daha fazlası için PDF indirin.`, 'hata');
          return;
        }
        document.getElementById('yazdirAlani').innerHTML = denemeFormSvg(deneme, o).repeat(sayfa);
        window.print();
        return;
      }
      const eski = b.textContent;
      b.disabled = true;
      b.textContent = 'Hazırlanıyor…';
      try {
        const blob = await pdfUret((boyut) => denemeFormSvg(deneme, o, boyut), sayfa, A4);
        const ad = dosyaAdi(deneme, o);
        if (b.dataset.is === 'pdf') {
          dosyaIndir(blob, ad);
          bildirim(`${o.no}. oturum PDF'i hazır (${sayfa} sayfa).`);
        } else if (!await dosyaPaylas(blob, ad)) {
          bildirim('Bu cihaz dosya paylaşmayı desteklemiyor; "PDF indir"i kullanın.', 'hata');
        }
      } catch (e) {
        console.error(e);
        bildirim(b.dataset.is === 'pdf' ? 'PDF oluşturulamadı. "Yazdır" düğmesini kullanabilirsiniz.' : `Paylaşılamadı: ${e.message}`, 'hata');
      } finally {
        b.disabled = false;
        b.textContent = eski;
      }
    }));
  },
};
