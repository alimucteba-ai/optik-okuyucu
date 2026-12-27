// Öğrencinin linkten açtığı plan (plan.html). İşaretler yalnızca bu telefonda durur;
// haftalık durum, öğrencinin kendi WhatsApp'ından öğretmene gönderilir.
import { planCoz, whatsappLinki } from './calisma-link.js';
import { gunMetni, gunYazisi, haftalaraBol } from './calisma-plani.js';
import { kacis, bugun, oku, yaz } from './ui.js';

const icerik = document.getElementById('icerik');

function ciz() {
  const kod = location.hash.slice(1);
  const plan = planCoz(kod);
  if (!plan) {
    icerik.innerHTML = '<div class="card empty"><h2>Plan açılamadı</h2><p class="muted">Link eksik kopyalanmış olabilir. Öğretmeninden linki yeniden iste ya da kâğıttaki karekodu okut.</p></div>';
    return;
  }
  const anahtar = `plan:${plan.no}:${plan.bas}:${kod.slice(-24)}`;
  const kayit = { bitti: {}, not: {}, ...oku(anahtar, {}) };
  const haftalar = haftalaraBol(plan.gunler);
  const t = bugun();
  const simdiki = (haftalar.find((h) => h.gunler[h.gunler.length - 1].tarih >= t) ?? haftalar[haftalar.length - 1]).no;
  // Pazar günü biten haftanın durumu gönderilir: o hafta da açık kalsın
  const pazar = new Date(`${t}T12:00:00`).getDay() === 0;
  const acik = (h) => h.no === simdiki || (pazar && h.no === simdiki - 1);
  const aralik = (h) => `${gunYazisi(h.gunler[0].tarih)} – ${gunYazisi(h.gunler[h.gunler.length - 1].tarih)}`;

  icerik.innerHTML = `
    <div class="card"><h2 class="sinif-ad">${kacis(plan.kisi)}</h2>
      <p class="muted small">No ${kacis(plan.no)} · ${kacis(plan.sinif)}</p>
      <p>Yaptığın işi işaretle. Her pazar <b>Haftamı gönder</b> düğmesiyle durumunu öğretmenine yolla.</p>
      <p class="muted small">İşaretlerin yalnızca bu telefonda durur. Hep aynı linkten gir.</p></div>
    ${haftalar.map((h) => `<details class="card ps-hafta" ${acik(h) ? 'open' : ''}>
      <summary><b>${h.no}. hafta</b> <span class="muted small">${aralik(h)}</span> <span class="ps-sayi" data-sayi="${h.no}"></span></summary>
      ${h.gunler.map((g) => {
        const m = gunMetni(g);
        return `<div class="ps-gun ${g.tarih === t ? 'ps-bugun' : ''}">
          <label><input type="checkbox" data-gun="${g.tarih}" ${kayit.bitti[g.tarih] ? 'checked' : ''}>
            <span><small class="muted">${gunYazisi(g.tarih)} · ${m.etiket}</small><b>${kacis(m.konu)}</b>${kacis(m.is)}</span></label>
          ${m.yeniden ? `<p class="small"><b>Yeniden çöz:</b> ${kacis(m.yeniden)}</p>` : ''}
          ${m.oneriler.length ? `<details><summary class="small">Nasıl çalışmalıyım?</summary><ul class="small">${m.oneriler.map((x) => `<li>${kacis(x)}</li>`).join('')}</ul></details>` : ''}
        </div>`;
      }).join('')}
      <div class="field"><label for="not${h.no}">Öğretmenime notum</label>
        <textarea id="not${h.no}" data-not="${h.no}" rows="3" maxlength="600" placeholder="Yapamadığım sorular, deneme cevaplarım…">${kacis(kayit.not[h.no] ?? '')}</textarea></div>
      <a class="btn" data-gonder="${h.no}" target="_blank" rel="noopener">📤 ${h.no}. haftamı gönder</a>
      <p class="muted small">WhatsApp açılır${plan.tel ? '' : ', öğretmenini sen seçersin'}; mesajı göndermek için gönder tuşuna basmayı unutma.</p>
    </details>`).join('')}`;

  const guncelle = () => haftalar.forEach((h) => {
    const yapilan = h.gunler.filter((g) => kayit.bitti[g.tarih]).length;
    icerik.querySelector(`[data-sayi="${h.no}"]`).textContent = `${yapilan}/${h.gunler.length}`;
    const not = (kayit.not[h.no] ?? '').trim();
    const mesaj = [`Fen çalışma planı – ${h.no}. hafta (${aralik(h)})`, `${plan.kisi} · No ${plan.no} · ${plan.sinif}`, `Yapılan: ${yapilan}/${h.gunler.length}`, '',
      ...h.gunler.map((g) => `${kayit.bitti[g.tarih] ? '✅' : '❌'} ${gunYazisi(g.tarih, true)}: ${gunMetni(g).konu}`), ...(not ? ['', `Notum: ${not}`] : [])].join('\n');
    icerik.querySelector(`[data-gonder="${h.no}"]`).href = whatsappLinki(mesaj, plan.tel);
  });
  icerik.oninput = (e) => {
    const { gun, not } = e.target.dataset;
    if (gun) kayit.bitti[gun] = e.target.checked;
    if (not) kayit.not[not] = e.target.value;
    yaz(anahtar, kayit);
    guncelle();
  };
  guncelle();
}
window.addEventListener('hashchange', ciz);
ciz();
