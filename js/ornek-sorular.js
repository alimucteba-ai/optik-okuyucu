// Kazanım başına iki özgün örnek soru. Sorular kitaptan alınmadı; denemelerde ölçülen beceri ve sık düşülen
// tuzaklar esas alınarak yazıldı. Biçim: [soru, [A, B, C, D], doğru harf, çözüm ve tuzak]
import { KAZANIM } from './kazanim-hazir.js';

const R = ['#1f5fbf', '#c0143c', '#2f6b2a', '#8a6a00'];
const svg = (w, h, ic) => `<svg class="os-sekil" viewBox="0 0 ${w} ${h}" role="img" aria-label="Soru şekli"><rect width="${w}" height="${h}" fill="#fff"/>${ic}</svg>`;
const yazi = (x, y, t, ek = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-size="12" font-family="sans-serif" fill="#111" ${ek}>${t}</text>`;
const tablo = (...s) => `<table class="os-tablo">${s.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</table>`;
const maddeler = (...m) => `<br>${m.map((x, i) => `${['I', 'II', 'III', 'IV'][i]}. ${x}`).join('<br>')}<br>`;
/** Işın demeti: aynı kalınlıkta demet, yüzeyle yaptığı açı değişir. */
const isin = (l) => svg(l.length * 150, 120, l.map(([aci, ad], i) => {
  const x = i * 150 + 75, r = (aci * Math.PI) / 180, yari = 14 / Math.sin(r), dx = 75 / Math.tan(r);
  const cizgi = [-yari, 0, yari].map((k) => `<line x1="${x + k - Math.min(dx, 60)}" y1="${95 - Math.min(75, 60 * Math.tan(r))}" x2="${x + k}" y2="95" stroke="#e08a00" stroke-width="2"/>`).join('');
  return `${cizgi}<line x1="${i * 150 + 8}" y1="95" x2="${i * 150 + 142}" y2="95" stroke="#111" stroke-width="2"/><line x1="${x - yari}" y1="97" x2="${x + yari}" y2="97" stroke="#c0143c" stroke-width="4"/>${yazi(x, 115, ad)}`;
}).join(''));
const golgeGrafik = (v) => svg(300, 150, `<path d="M40 10V115H290" fill="none" stroke="#111" stroke-width="1.5"/>${yazi(14, 65, 'Gölge boyu', 'transform="rotate(-90 14 65)"')}
  <polyline points="${v.map((y, i) => `${70 + i * 65},${115 - y}`).join(' ')}" fill="none" stroke="${R[0]}" stroke-width="2.5"/>${v.map((y, i) => `<circle cx="${70 + i * 65}" cy="${115 - y}" r="3.5" fill="${R[0]}"/>${yazi(70 + i * 65, 134, ['21 Mart', '21 Haz.', '23 Eylül', '21 Ara.'][i])}`).join('')}`);
/** Kap: [genişlik, sıvı yüksekliği, ad, [[tabandan yükseklik, nokta adı]]] */
const kap = (l) => svg(l.length * 120, 150, l.map(([w, h, ad, n = []], i) => {
  const x = i * 120 + 60 - w / 2;
  return `<rect x="${x}" y="${122 - h}" width="${w}" height="${h}" fill="#bfe0f7"/><path d="M${x} 12V122H${x + w}V12" fill="none" stroke="#111" stroke-width="2"/>${n.map(([y, a]) => `<circle cx="${i * 120 + 54}" cy="${122 - y}" r="3" fill="#111"/>${yazi(i * 120 + 66, 126 - y, a)}`).join('')}${yazi(i * 120 + 60, 142, ad)}`;
}).join(''));
const blok = (l) => svg(l.length * 110, 125, `<line x1="0" y1="100" x2="${l.length * 110}" y2="100" stroke="#111" stroke-width="2"/>${l.map(([w, h, ad], i) => `<rect x="${i * 110 + 55 - w / 2}" y="${100 - h}" width="${w}" height="${h}" fill="#e9b98f" stroke="#5a3520"/>${yazi(i * 110 + 55, 118, ad)}`).join('')}`);
const kup = (l) => svg(l.length * 110, 95, `<line x1="0" y1="70" x2="${l.length * 110}" y2="70" stroke="#111" stroke-width="2"/>${l.map(([s, ad], i) => s.map((n, k) => Array.from({ length: n }, (_, j) => `<rect x="${i * 110 + 55 - s.length * 12 + k * 24}" y="${46 - j * 24}" width="24" height="24" fill="#dfe6ff" stroke="#3344aa"/>`).join('')).join('') + yazi(i * 110 + 55, 88, ad)).join('')}`);
const say = (a, b, c, d) => [a, b, c, d];
const I2 = 'Yalnız I', I12 = 'I ve II', I13 = 'I ve III', I23 = 'II ve III', I123 = 'I, II ve III';

const SORU = {
  M: {
    EE: [
      [`Dünya’nın dönme ekseni eğik olmasaydı;${maddeler('Her yerde gece ve gündüz süreleri yıl boyunca eşit olurdu.', 'Gece ve gündüz oluşmazdı.', 'Bir şehirde yıl içinde belirgin mevsim değişimi yaşanmazdı.')}yargılarından hangileri doğru olur?`, say(I2, I12, I13, I23), 'C', 'Gece-gündüz, Dünya’nın kendi ekseni etrafında dönmesiyle oluşur; eksen dik olsa da oluşurdu. Tuzak: eksen eğikliği ile dönmeyi karıştırmak (II).'],
      ['Aşağıdaki olaylardan hangisinin nedeni eksen eğikliği <u>değildir</u>?', say('Bir şehirde sabah gölgesinin öğle gölgesinden uzun olması', 'Aynı tarihte iki yarım kürede farklı mevsimlerin yaşanması', 'Ankara’da yazın gündüzlerin geceden uzun olması', 'Ankara’da öğle vakti gölge boyunun aydan aya değişmesi'), 'A', 'Gün içindeki gölge değişimi, Dünya’nın kendi ekseni etrafında dönmesinden kaynaklanır. Diğerleri yıllık değişimlerdir.'],
    ],
    GG: [
      [`K, L ve M şehirlerinin 21 Haziran’daki gündüz süreleri tablodadır.${tablo(['Şehir', 'Gündüz süresi'], ['K', '15 saat'], ['L', '12 saat'], ['M', '9,5 saat'])}Buna göre 21 Aralık’ta aşağıdakilerden hangisi gerçekleşir?`, say('K’de gündüz 15 saatten uzun olur.', 'L’de gündüz, M’dekinden uzun olur.', 'M’de gündüz, geceden uzun olur.', 'Üç şehirde gündüz süreleri eşit olur.'), 'C', 'K Kuzey, L Ekvator, M Güney Yarım Küre’dedir. 21 Aralık’ta Güney’de yaz başlar, M’de gündüz geceden uzundur.'],
      ['Kuzey Yarım Küre’deki bir şehirde 23 Eylül ile 21 Aralık arasında gündüz süresi için hangisi doğrudur?', say('Uzar ve gece süresinden uzundur.', 'Kısalır ve gece süresinden kısadır.', 'Kısalır ama gece süresinden uzundur.', 'Uzar ama gece süresinden kısadır.'), 'B', '23 Eylül’de eşitlik vardır; sonra gündüzler 21 Aralık’a kadar kısalır ve geceden kısa kalır.'],
    ],
    GA: [
      [`Özdeş ışın demetleri K ve L yüzeylerine şekildeki gibi gelmektedir.${isin([[90, 'K'], [35, 'L']])}Buna göre hangisi <u>yanlıştır</u>?`, say('K’de aydınlanan alan daha küçüktür.', 'Aynı sürede K yüzeyi daha çok ısınır.', 'L’ye gelen ışınlar daha geniş alana yayılır.', 'L’de birim yüzeye düşen enerji daha fazladır.'), 'D', 'Aynı enerji L’de daha geniş alana yayıldığı için birim yüzeye düşen enerji azalır. Tuzak: “geniş alan = çok enerji” sanmak.'],
      [`İlk sıcaklıkları 20 °C olan özdeş X, Y ve Z levhaları aynı lambayla, aynı uzaklıktan, eşit süre ısıtılıyor. Işınların levhalarla yaptığı açılar birbirinden farklıdır; her biri 30°, 60° ve 90°’den biridir.${tablo(['Levha', 'Son sıcaklık'], ['X', '26 °C'], ['Y', '34 °C'], ['Z', '30 °C'])}Buna göre açılar hangisinde doğru verilmiştir?`, say('X: 30°, Y: 90°, Z: 60°', 'X: 90°, Y: 30°, Z: 60°', 'X: 30°, Y: 60°, Z: 90°', 'X: 60°, Y: 90°, Z: 30°'), 'A', 'Açı büyüdükçe ısınma artar: en çok ısınan Y 90°, en az ısınan X 30°. Tuzak: sonucu okumadan sırayla eşleştirmek.'],
    ],
    YK: [
      ['Güney Yarım Küre’deki bir şehirde yaşayan Elif, 21 Haziran’da Ankara’daki arkadaşına mesaj yazıyor. Elif’in mesajı hangisi olabilir?', say('“Burada bugün kış başladı, gece gündüzden uzun.”', '“Burada bugün yaz başladı, gündüz geceden uzun.”', '“Burada bugün kış başladı, gündüz geceden uzun.”', '“Burada bugün gece ile gündüz eşit.”'), 'A', '21 Haziran’da Kuzey’de yaz, Güney’de kış başlar. Kış başlayan yarım kürede gece daha uzundur.'],
      ['10 Haziran’da Ankara’da ve 10 Ocak’ta Güney Yarım Küre’deki Cape Town’da yaşanan mevsimler hangisinde doğru verilmiştir?', say('Yaz – Kış', 'Yaz – Yaz', 'İlkbahar – Kış', 'İlkbahar – Yaz'), 'D', 'Kuzey’de yaz 21 Haziran’da başlar; 10 Haziran hâlâ ilkbahardır. Ocakta Güney’de yaz yaşanır.'],
    ],
    DD: [
      [`Aşağıdaki olaylardan hangileri yalnızca Dünya’nın kendi ekseni etrafında dönmesinin sonucudur?${maddeler('Gece ve gündüzün birbirini izlemesi', 'Mevsimlerin oluşması', 'Gölgenin gün içinde yön değiştirmesi')}`, say(I2, I13, I23, I123), 'B', 'Mevsimler, dolanma ve eksen eğikliğinin birlikte sonucudur. Gün içindeki değişimler dönmeyle ilgilidir.'],
      ['Dünya kendi ekseni etrafında dönmeyi sürdürüp Güneş etrafında dolanmasaydı Ankara’da ne gözlenirdi?', say('Gece ve gündüz oluşmazdı.', 'Gölge boyu gün boyunca aynı kalırdı.', 'Mevsimler birbirini izlemezdi.', 'Gece ve gündüz yılda iki kez eşit olurdu.'), 'C', 'Dolanma olmazsa Güneş ışınlarının geliş açısı yıl içinde değişmez, mevsim değişmez. Gece-gündüz dönmeyle sürer.'],
    ],
    GB: [
      [`Bir şehirde öğle vakti ölçülen gölge boyları grafiktedir.${golgeGrafik([45, 18, 45, 88])}Bu şehir için hangisi <u>söylenemez</u>?`, say('Kuzey Yarım Küre’dedir.', 'En uzun gece 21 Aralık’ta yaşanır.', 'Işınlar en büyük açıyla 21 Haziran’da gelir.', '21 Haziran’da ışınlar dik gelir.'), 'D', '21 Haziran’da gölge en kısadır ama sıfır değildir; ışınlar dik gelseydi gölge oluşmazdı. Tuzak: “en büyük açı” ile “dik açı”yı aynı sanmak.'],
      ['21 Haziran’da öğle vakti; Yengeç Dönencesi’ndeki K, Ekvator’daki L ve Oğlak Dönencesi’ndeki M noktalarına özdeş çubuklar dikiliyor. Gölge boylarının sıralaması hangisidir?', say('K &lt; L &lt; M', 'M &lt; L &lt; K', 'L &lt; K &lt; M', 'K = L = M'), 'A', '21 Haziran’da ışınlar Yengeç’e dik gelir, K’de gölge oluşmaz. Uzaklaştıkça gölge uzar. Tuzak: “Ekvator’da gölge hep en kısadır” ezberi.'],
    ],
    MD: [
      [`Bir öğrenci eksen eğikliğinin yüzey sıcaklığına etkisini araştıracaktır.${tablo(['Düzenek', 'Kürenin eğikliği', 'Lambaya uzaklık', 'Lamba'], ['1', '23°', '30 cm', '60 W'], ['2', '0°', '30 cm', '60 W'], ['3', '23°', '50 cm', '60 W'], ['4', '0°', '30 cm', '100 W'])}Hangi iki düzeneği kullanmalıdır?`, say('1 ve 2', '1 ve 3', '2 ve 4', '3 ve 4'), 'A', 'Yalnızca araştırılan değişken (eğiklik) farklı olmalıdır: 1 ve 2.'],
      ['Eksenli bir küre, kuzeyi lambaya eğik olacak biçimde konuyor; kuzeydeki termometre daha yüksek değer gösteriyor. Eksenin yönü değiştirilmeden küre lambanın karşı tarafına taşınıp yeterince bekleniyor. Ne gözlenir?', say('Kuzey yine daha sıcaktır; 21 Haziran modellenir.', 'Güney daha sıcaktır; 21 Aralık modellenir.', 'İki termometre aynı değeri gösterir; 21 Mart modellenir.', 'Kuzey daha sıcaktır; 21 Aralık modellenir.'), 'B', 'Karşı konumda güney lambaya eğik olur ve ışınları daha büyük açıyla alır. Bu 21 Aralık konumudur.'],
    ],
  },
  I: {
    BR: [
      [`Birbirine eşit uzaklıktaki üç merkezin hava basınçları tablodadır.${tablo(['Merkez', 'Basınç'], ['K', '1020 mb'], ['L', '1005 mb'], ['M', '1012 mb'])}Buna göre hangisi <u>yanlıştır</u>?`, say('K’den L’ye rüzgâr eser.', 'K’den M’ye rüzgâr eser.', 'L’den M’ye rüzgâr eser.', 'En hızlı rüzgâr K ile L arasında oluşur.'), 'C', 'Rüzgâr yüksek basınçtan alçağa eser: M’den L’ye. Basınç farkı büyüdükçe hızlanır.'],
      ['Düz bir ovada bacadan çıkan duman batıdan doğuya savrulmaktadır. Rüzgâr yalnızca sıcaklık farkından oluştuğuna göre hangisi doğrudur?', say('Doğuda yüksek basınç vardır.', 'Batıda hava yükselmektedir.', 'İki bölgenin basınçları eşittir.', 'Batıda hava, doğudakinden daha soğuktur.'), 'D', 'Rüzgâr batıdan estiği için batı yüksek basınçtır; soğuk hava alçalır ve yüksek basınç oluşturur.'],
    ],
    YA: [
      ['Bir bölgede ısınan hava sürekli yükselmektedir. Bu bölge için hangisi beklenir?', say('Alçak basınç ve artan yağış olasılığı', 'Yüksek basınç ve açık gökyüzü', 'Alçak basınç ve açık gökyüzü', 'Yüksek basınç ve artan yağış olasılığı'), 'A', 'Yükselen hava alçak basınç oluşturur; soğuyup yoğuşunca bulut ve yağış oluşabilir.'],
      [`Güneşli bir yaz gününde kara, denizden daha çabuk ısınmıştır. Kıyı için;${maddeler('Kara üzerindeki hava yükselir.', 'Rüzgâr denizden karaya eser.', 'Deniz üzerinde alçak basınç oluşur.')}yargılarından hangileri doğrudur?`, say(I2, I12, I23, I123), 'B', 'Serin deniz üzerinde hava alçalır, yüksek basınç oluşur; rüzgâr oradan karaya eser.'],
    ],
    IH: [
      ['Aşağıdaki cümlelerden hangisi iklimle ilgilidir?', say('Yarın İstanbul’da sağanak bekleniyor.', 'Dün gece Ankara’da don oldu.', 'Akdeniz kıyılarında yazlar sıcak ve kurak geçer.', 'Hafta sonu Bursa’da rüzgâr kuvvetli esecek.'), 'C', 'İklim, geniş bölgede uzun yılların ortalamasıdır; diğerleri kısa süreli hava olaylarıdır.'],
      [`Aşağıdakilerden hangileri hava olaylarının özelliğidir?${maddeler('En az 30 yıllık verilerin ortalamasıyla belirlenir.', 'Kısa sürede değişebilir.', 'Dar bir bölgede geçerlidir.')}`, say(I2, I12, I13, I23), 'D', 'Uzun yılların ortalaması iklimi tanımlar. Hava olayları dar bölgede ve kısa sürede görülür.'],
    ],
    YG: [
      ['Hangi seçenekteki oluşumların tamamı yeryüzüne yakın yerde gerçekleşir?', say('Çiy, kırağı, sis', 'Kar, çiy, sis', 'Yağmur, kırağı, çiy', 'Dolu, sis, kırağı'), 'A', 'Yağmur, kar ve dolu yükseklerde; çiy, kırağı ve sis yeryüzüne yakın yerde oluşur.'],
      ['Gece sıcaklığın 0 °C’nin altına düştüğü bir sabah, yapraklar üzerinde ince buz kristalleri görülüyor; gökyüzünden yağış düşmediği biliniyor. Bu oluşum hangisidir?', say('Çiy', 'Kırağı', 'Kar', 'Dolu'), 'B', 'Su buharının soğuk yüzeyde doğrudan buz kristaline dönüşmesi kırağıdır. Çiy sıvı damladır.'],
    ],
  },
  IB: {
    UZ: [
      ['Aşağıdaki çalışmalardan hangisini bir iklim bilimci (klimatolog) yapar?', say('Yarınki en yüksek sıcaklığı tahmin etmek', 'Fırtına için saatlik uyarı yayımlamak', 'Bir bölgenin 40 yıllık yağış verilerini karşılaştırmak', 'Hafta sonu hava durumunu sunmak'), 'C', 'İklim bilimci uzun yılların verisini inceler; günlük tahmin meteoroloğun işidir.'],
      [`Bir bölgenin uzun yıllar ortalaması tablodadır.${tablo(['Mevsim', 'Sıcaklık', 'Yağış'], ['Yaz', 'Yüksek', 'Çok az'], ['Kış', 'Ilık', 'Çok'])}Bu bölgede görülen iklim hangisidir?`, say('Karasal iklim', 'Karadeniz iklimi', 'Kutup iklimi', 'Akdeniz iklimi'), 'D', 'Yazı sıcak ve kurak, kışı ılık ve yağışlı olan iklim Akdeniz iklimidir.'],
    ],
    KI: [
      ['Aşağıdakilerden hangisi küresel ısınmanın sonucu değil, <u>nedenidir</u>?', say('Fosil yakıt kullanımının artması', 'Buzulların erimesi', 'Deniz seviyesinin yükselmesi', 'Kuraklık görülen bölgelerin artması'), 'A', 'Fosil yakıtlar sera gazlarını artırır; diğerleri ısınmanın sonuçlarıdır.'],
      ['Aşağıdaki uygulamalardan hangisi atmosferdeki sera gazlarını <u>artırır</u>?', say('Toplu taşımayı yaygınlaştırmak', 'Kömürle çalışan santral sayısını artırmak', 'Orman alanlarını genişletmek', 'Binalara ısı yalıtımı yapmak'), 'B', 'Kömür yanınca karbondioksit açığa çıkar. Diğerleri yakıt tüketimini ya da karbondioksiti azaltır.'],
    ],
  },
  D: {
    G: [
      ['Genetik yapılar küçükten büyüğe doğru hangisinde doğru sıralanmıştır?', say('Gen – nükleotit – DNA – kromozom', 'Nükleotit – gen – DNA – kromozom', 'Nükleotit – DNA – gen – kromozom', 'Gen – DNA – nükleotit – kromozom'), 'B', 'Nükleotitler geni, genler DNA’nın bölümlerini oluşturur; DNA proteinlerle kromozomu oluşturur.'],
      [`DNA ile ilgili;${maddeler('Yapı birimi nükleotittir.', 'Görev birimi gendir.', 'Tek başına bir organik baz, bir nükleotittir.')}yargılarından hangileri doğrudur?`, say(I2, I13, I12, I123), 'C', 'Nükleotit; fosfat, şeker ve organik bazdan oluşur. Tuzak: gen ile yapı birimini, baz ile nükleotidi karıştırmak.'],
    ],
    Y: [
      ['60 nükleotitten oluşan bir DNA molekülünde 18 adenin vardır. Bu DNA için hangisi <u>yanlıştır</u>?', say('18 timin vardır.', '60 deoksiriboz şekeri vardır.', '60 fosfat vardır.', '24 guanin vardır.'), 'D', 'A = T = 18, geriye 24 nükleotit kalır. Bunun 12’si guanin, 12’si sitozindir. Tuzak: 24’ü ikiye bölmemek.'],
      ['Bir DNA zincirinin dizilimi A – G – C – T – T – A biçimindedir. Karşısındaki zincir hangisidir?', say('T – C – G – A – A – T', 'A – G – C – T – T – A', 'G – A – T – C – C – G', 'T – G – C – A – A – T'), 'A', 'Adenin timinle, guanin sitozinle eşleşir.'],
    ],
    E: [
      ['DNA’nın kendini eşlemesi ile ilgili hangisi <u>yanlıştır</u>?', say('Zincirler birbirinden ayrılır.', 'Yeni DNA’lardan birinin iki zinciri de tamamen yenidir.', 'Serbest nükleotitler karşılıklı bazlarla eşleşir.', 'Oluşan iki DNA birbirinin aynısıdır.'), 'B', 'Her yeni DNA’da bir eski, bir yeni zincir bulunur.'],
      ['1000 nükleotitli bir DNA, hata olmadan art arda iki kez eşleniyor. Bu süreçte ortamdan toplam kaç nükleotit kullanılır?', say('1000', '2000', '3000', '4000'), 'C', 'İki eşlenme sonunda 4 DNA, 4000 nükleotit olur; 1000’i başta vardı. 4000 – 1000 = 3000.'],
    ],
  },
  KL: {
    KV: [
      ['Bezelyede mor çiçek (M) beyaz çiçeğe (m) baskındır. Mm genotipli bezelye için hangisi doğrudur?', say('Saf döldür, mor çiçeklidir.', 'Melez döldür, beyaz çiçeklidir.', 'Saf döldür, beyaz çiçeklidir.', 'Melez döldür, mor çiçeklidir.'), 'D', 'Farklı iki alel melez demektir; baskın alel etkisini gösterir ve çiçek mor olur.'],
      ['Baskın sarı, çekinik yeşil tohum rengi için hangi bezelyenin genotipi yalnızca görünüşüne bakılarak <u>kesin</u> bilinir?', say('Yeşil tohumlu', 'Sarı tohumlu', 'İkisi de', 'Hiçbiri'), 'A', 'Çekinik özellik yalnızca saf dölde görülür (ss). Sarı tohumlu SS ya da Ss olabilir.'],
    ],
    CP: [
      [`Sarı tohum (S) yeşile (s) baskındır. Bir çaprazlama tablodadır.${tablo(['', 's', 's'], ['S', 'Ss', 'Ss'], ['s', 'ss', 'ss'])}Oluşacak bezelyelerin yeşil tohumlu olma olasılığı kaçtır?`, say('%25', '%50', '%75', '%100'), 'B', 'Dört kutunun ikisi ss’dir: 2/4 = %50.'],
      ['Sarı tohum (S) yeşile (s) baskındır. İki bezelyenin çaprazlanmasıyla 302 sarı ve 98 yeşil tohumlu bezelye oluşuyor. Ata bireylerin genotipleri hangisidir?', say('SS × ss', 'SS × Ss', 'Ss × Ss', 'Ss × ss'), 'C', 'Oran yaklaşık 3 : 1’dir. Yeşil (ss) yavru için iki ata da s taşımalıdır: Ss × Ss.'],
    ],
    CI: [
      ['Üç kız çocuğu olan bir ailenin dördüncü çocuğunun erkek olma olasılığı kaçtır?', say('%25', '%50', '%75', '%100'), 'B', 'Her doğum öncekilerden bağımsızdır: XX × XY çaprazlamasında olasılık yine %50’dir.'],
      ['İnsanda bebeğin cinsiyetinin erkek olması hangi üreme hücrelerinin birleşmesiyle gerçekleşir?', say('X yumurta – X sperm', 'Y yumurta – X sperm', 'Y yumurta – Y sperm', 'X yumurta – Y sperm'), 'D', 'Yumurta her zaman X taşır; cinsiyeti spermin X ya da Y taşıması belirler.'],
    ],
    AK: [
      ['Çekinik genle (a) taşınan bir hastalık için anne ve baba taşıyıcıdır (Aa). Çocuklarının hasta olma olasılığı kaçtır?', say('%25', '%50', '%75', '%0'), 'A', 'Aa × Aa → AA, Aa, Aa, aa. Yalnızca aa hastadır: 1/4. Taşıyıcılar hasta değildir.'],
      ['Akraba evliliklerinde çocuklarda kalıtsal hastalık görülme olasılığının artmasının nedeni hangisidir?', say('Akrabalarda mutasyonun daha sık olması', 'Çocukların kromozom sayısının azalması', 'Aynı çekinik hastalık genini taşıma olasılığının yüksek olması', 'Hastalık genlerinin baskın hâle gelmesi'), 'C', 'Ortak atadan aynı çekinik gen gelebilir. Gen baskın hâle dönüşmez, iki çekinik gen bir araya gelir.'],
    ],
  },
  MM: {
    MU: [
      ['Aşağıdakilerden hangisi mutasyona örnektir?', say('İnsanda altı parmaklılık', 'Spor yapanın kaslarının gelişmesi', 'Güneşte tenin bronzlaşması', 'Karahindibanın dağda kısa boylu olması'), 'A', 'Altı parmaklılık genlerin yapısındaki değişimden kaynaklanır. Diğerleri modifikasyondur.'],
      ['Bir babanın yalnızca deri hücrelerinde, zararlı ışınların etkisiyle mutasyon oluşuyor. Bu mutasyon için hangisi doğrudur?', say('Bütün çocuklarına geçer.', 'Yalnızca kız çocuklarına geçer.', 'Genlerin yapısını değiştirmemiştir.', 'Çocuklarına aktarılmaz.'), 'D', 'Yalnızca üreme hücrelerindeki mutasyonlar yavrulara aktarılabilir.'],
    ],
    MO: [
      ['Çuha çiçeği 25 °C’nin altında kırmızı, üstünde beyaz açar. 30 °C’de beyaz açan bir çuha çiçeğinin tohumu 20 °C’de yetiştirilirse çiçeği hangi renkte olur?', say('Beyaz', 'Kırmızı', 'Pembe', 'Yarısı beyaz, yarısı kırmızı'), 'B', 'Sıcaklık genlerin işleyişini değiştirir, yapısını değiştirmez. Uygun sıcaklıkta yeniden kırmızı açar.'],
      ['Aşağıdakilerden hangisi modifikasyon <u>değildir</u>?', say('Ağırlık çalışan sporcunun kaslarının gelişmesi', 'Arı larvalarının beslenmeye göre kraliçe ya da işçi olması', 'Orak hücreli anemi hastalığı', 'Yazın ten renginin koyulaşması'), 'C', 'Orak hücreli anemi gen yapısındaki değişimle ilgilidir ve kalıtsaldır.'],
    ],
    FA: [
      ['X olayında genlerin yapısı, Y olayında yalnızca genlerin işleyişi değişmektedir. Hangisi doğrudur?', say('X üreme hücresinde olursa yavrulara geçebilir.', 'Y yavrulara mutlaka geçer.', 'X modifikasyon, Y mutasyondur.', 'Y’nin etkisi hiçbir zaman ortadan kalkmaz.'), 'A', 'X mutasyon, Y modifikasyondur. Modifikasyon kalıtsal değildir.'],
      ['Mutasyon ve modifikasyonun <u>ortak</u> yönü hangisidir?', say('Genlerin yapısını değiştirmeleri', 'Yavrulara aktarılmaları', 'Her zaman zararlı olmaları', 'Çevre etkisiyle ortaya çıkabilmeleri'), 'D', 'Işın ve kimyasallar mutasyona; sıcaklık ve beslenme gibi etkenler modifikasyona yol açabilir.'],
    ],
  },
  A: {
    OR: [
      ['Kaktüsün yapraklarının diken biçiminde olması öncelikle hangi yararı sağlar?', say('Daha çok ışık almasını', 'Su kaybının azalmasını', 'Kökten daha çok su almasını', 'Daha hızlı üremesini'), 'B', 'Yüzeyi küçülen yaprak terlemeyle daha az su kaybeder; su gövdede depolanır.'],
      ['Aşağıdaki adaptasyon – yarar eşleştirmelerinden hangisi <u>yanlıştır</u>?', say('Devenin uzun kirpikleri – kumdan korunma', 'Ördeğin perdeli ayakları – yüzme kolaylığı', 'Kutup ayısının kalın yağ tabakası – ısı kaybını artırma', 'Nilüferin geniş yaprakları – suda yüzebilme'), 'C', 'Kalın yağ tabakası ısı kaybını azaltır.'],
    ],
    CO: [
      ['Çöl tilkisinin kulakları büyük, kutup tilkisinin kulakları küçüktür. Bu farkın temel nedeni hangisidir?', say('Kutup tilkisinin daha iyi duyması', 'Çöl tilkisinin daha yaşlı olması', 'İki tilkinin farklı besinler yemesi', 'Vücuttan ısı kaybının ortama göre ayarlanması'), 'D', 'Büyük kulak ısı kaybını artırır (sıcak ortam), küçük kulak azaltır (soğuk ortam).'],
      ['Kutup ayısı, kutup tilkisi ve kar baykuşunun açık renkli olması hangi sonucu destekler?', say('Aynı ortamda yaşayan farklı türler benzer adaptasyonlar gösterebilir.', 'Açık renkli canlılar aynı türdendir.', 'Canlının rengi yaşadığı ortamdan bağımsızdır.', 'Bütün kutup canlıları aynı besini yer.'), 'A', 'Farklı türler, aynı çevre koşullarında yaşama şansını artıran benzer özellikler taşıyabilir.'],
    ],
    KT: [
      ['Aşağıdakilerden hangisi taklide (mimikri) örnektir?', say('Çekirgenin yeşil yapraklar arasında fark edilmemesi', 'Zararsız bir sineğin arıya benzeyen renkleriyle avcıları uzak tutması', 'Kar tavşanının kışın beyaz olması', 'Dil balığının kum zeminde görünmemesi'), 'B', 'Taklitte canlı, tehlikeli başka bir canlıya benzer. Diğerlerinde ortama uyum, yani kamuflaj vardır.'],
      ['Kışın tüyleri beyazlaşan kar tavşanlarının yaşadığı bölgede karlar o yıl çok erken eriyor. Tavşanların beyaz olduğu bu dönemde ne beklenir?', say('Tavşanların daha kolay gizlenmesi', 'Avcıların tavşanları görememesi', 'Tavşanların tür değiştirmesi', 'Tavşanların daha kolay avlanması'), 'D', 'Koyu zeminde beyaz tüy kamuflaj sağlamaz, tavşanlar kolay fark edilir.'],
    ],
    VD: [
      ['Bir tarlada yıllarca aynı böcek ilacı kullanılıyor. İlk yıl böceklerin çoğu ölürken yıllar sonra ilaç çok az böceği öldürüyor. En uygun açıklama hangisidir?', say('Dirençli böcekler hayatta kalıp daha çok üremiştir.', 'İlaç, her böceği dirençli olmaya zorlamıştır.', 'Böcekler ilaca alışmayı birbirinden öğrenmiştir.', 'Böceklerin genleri arasında hiç fark yoktur.'), 'A', 'Dirençli bireyler zaten vardı (varyasyon); doğal seçilimle oranları arttı. Tuzak: canlının isteyerek değiştiğini sanmak.'],
      ['Aşağıdakilerden hangisi varyasyona örnektir?', say('Kedi ile köpeğin farklı görünmesi', 'Kuş ile yarasanın uçabilmesi', 'Aynı anneden doğan yavru kedilerin farklı tüy desenleri', 'Bir ağacın sonbaharda yaprak dökmesi'), 'C', 'Varyasyon, aynı tür içindeki bireyler arasındaki kalıtsal çeşitliliktir.'],
    ],
    AY: [
      [`Aşağıdaki örnekler hangi seçenekte doğru adlandırılmıştır?${maddeler('Flamingonun yediği besinlerle pembeleşmesi', 'Kutup ayısının kalın kürklü olması', 'Van kedisinde gözlerin farklı renkte olması')}`, say('I. Adaptasyon, II. Modifikasyon, III. Mutasyon', 'I. Modifikasyon, II. Adaptasyon, III. Mutasyon', 'I. Mutasyon, II. Adaptasyon, III. Modifikasyon', 'I. Modifikasyon, II. Mutasyon, III. Adaptasyon'), 'B', 'Besinle renk değişimi kalıtsal değildir (modifikasyon); kalın kürk ortama uyumdur; göz rengi farkı gen yapısıyla ilgilidir.'],
      ['Aşağıdaki özelliklerden hangisi yavrulara <u>aktarılmaz</u>?', say('Devenin hörgüçlü olması', 'Bukalemunun renk değiştirebilmesi', 'Üreme hücresindeki bir mutasyon', 'Haltercinin gelişmiş kasları'), 'D', 'Antrenmanla kasın gelişmesi modifikasyondur, kalıtsal değildir. Adaptasyonlar kalıtsaldır.'],
    ],
  },
  B: {
    GM: [
      ['İnsana ait insülin geni bir bakteriye yerleştiriliyor ve bakteri insan insülini üretiyor. Bu uygulama hangisidir?', say('Klonlama', 'Yapay seçilim', 'Gen aktarımı', 'Modifikasyon'), 'C', 'Bir canlının geninin başka bir canlıya verilmesi gen aktarımıdır.'],
      ['X koyununun vücut hücresinden alınan çekirdek, Y koyununun çekirdeği çıkarılmış yumurtasına konuyor. Oluşan embriyo Z koyununun rahmine yerleştiriliyor. Doğan kuzu hangi koyuna genetik olarak en çok benzer?', say('X’e', 'Y’ye', 'Z’ye', 'Üçüne de eşit derecede'), 'A', 'Çekirdek DNA’sı X’ten gelir. Tuzak: doğuran koyunu genetik anne sanmak.'],
    ],
    YZ: [
      ['Aşağıdakilerden hangisi biyoteknolojik uygulamaların olası <u>zararlarından</u> biridir?', say('Hastalığa dayanıklı bitki elde edilmesi', 'Tek tip ürünlerin yaygınlaşmasıyla biyoçeşitliliğin azalması', 'Aşı ve hormon üretilmesi', 'Atık suların bakterilerle temizlenmesi'), 'B', 'Yerel çeşitlerin yerini tek tip ürünlerin alması çeşitliliği azaltabilir; diğerleri yarardır.'],
      [`Aşağıdakilerden hangileri biyoteknolojinin yararlarındandır?${maddeler('Bakterilere ilaç ham maddesi ürettirilmesi', 'Petrolü parçalayan bakterilerle denizin temizlenmesi', 'Kişilerin genetik bilgilerinin izinsiz kullanılması')}`, say(I2, I13, I12, I123), 'C', 'Genetik bilgilerin izinsiz kullanılması etik bir sorundur.'],
    ],
    GE: [
      ['Gelecekte hastanın kendi hücrelerinden organ üretilebilirse organ nakillerindeki hangi sorun azalır?', say('Vücudun nakledilen organı reddetmesi', 'Hastanelerde doktor gerekmesi', 'Kalıtsal özelliklerin yavrulara geçmesi', 'Hücrelerin bölünmesi'), 'A', 'Organ kendi hücrelerinden olduğu için doku uyuşmazlığı azalır.'],
      ['“Gelecekte bebeklerin göz rengi ve boyu istenildiği gibi seçilmemelidir.” diyen biri görüşünü hangi gerekçeyle en iyi destekler?', say('Genler yalnızca bitkilerde bulunur.', 'Göz rengi kalıtsal değildir.', 'Bu uygulama DNA ile ilgili değildir.', 'Bu uygulama etik sorunlara ve ayrımcılığa yol açabilir.'), 'D', 'Tartışmalı uygulamalarda etik gerekçeler öne çıkar; diğer cümleler bilimsel olarak yanlıştır.'],
    ],
  },
  KB: {
    YA: [
      [`Aynı tuğla, zemine farklı yüzeyleriyle konuyor.${blok([[78, 26, 'K'], [78, 40, 'L'], [40, 78, 'M']])}Taban alanları K &gt; L &gt; M olduğuna göre zemine yapılan basınçların sıralaması hangisidir?`, say('K &gt; L &gt; M', 'M &gt; L &gt; K', 'L &gt; M &gt; K', 'K = L = M'), 'B', 'Ağırlık aynıdır; temas yüzeyi küçüldükçe basınç artar.'],
      ['Yatay zeminde duran dikdörtgen prizma biçimindeki takoz, tepesinden tabanına dik olarak iki eş parçaya kesilip parçalardan biri kaldırılıyor. Kalan parçanın zemine yaptığı basınç nasıl değişir?', say('Yarıya iner.', 'İki katına çıkar.', 'Değişmez.', 'Dört katına çıkar.'), 'C', 'Ağırlık da temas yüzeyi de yarıya iner, oran aynı kalır. Tuzak: yalnızca ağırlığa bakmak.'],
    ],
    IK: [
      [`Üç cismin ağırlığı ve zemine temas alanı tablodadır.${tablo(['Cisim', 'Ağırlık', 'Temas alanı'], ['K', '40 N', '2 m²'], ['L', '60 N', '4 m²'], ['M', '30 N', '1 m²'])}Zemine yapılan basınçların sıralaması hangisidir?`, say('M &gt; K &gt; L', 'L &gt; K &gt; M', 'K &gt; M &gt; L', 'M &gt; L &gt; K'), 'A', 'Basınç = ağırlık / alan: K 20, L 15, M 30 Pa. Tuzak: en ağır cismin basıncını en büyük sanmak.'],
      [`Özdeş küplerle X, Y ve Z cisimleri yapılmıştır.${kup([[[1], 'X'], [[2, 2], 'Y'], [[1, 1, 1], 'Z']])}Zemine yapılan basınçlar için hangisi doğrudur?`, say('X &lt; Z &lt; Y', 'X = Y = Z', 'X &lt; Y &lt; Z', 'X = Z &lt; Y'), 'D', 'X: 1/1, Y: 4/2 = 2, Z: 3/3 = 1. Küp sayısı değil, küp sayısının taban karesine oranı önemlidir.'],
    ],
    GH: [
      ['Aşağıdakilerden hangisinde amaç basıncı <u>azaltmaktır</u>?', say('Bıçağın bilenmesi', 'Çivinin ucunun sivri yapılması', 'Karda geniş tabanlı ayakkabı giyilmesi', 'Futbolcunun krampon giymesi'), 'C', 'Geniş taban temas yüzeyini büyütür, basıncı azaltır ve kara batmayı önler.'],
      ['Ağır yük taşıyan bir kamyonun tekerlek sayısı fazladır. Bunun yola etkisi hangisidir?', say('Temas yüzeyi ve basınç artar.', 'Temas yüzeyi artar, basınç azalır.', 'Kamyonun ağırlığı azalır.', 'Temas yüzeyi azalır, basınç artar.'), 'B', 'Ağırlık daha büyük yüzeye dağılır. Tekerlek, kamyonu hafifletmez.'],
    ],
    DN: [
      [`“Ağırlık artarsa katı basıncı artar.” hipotezini sınamak için süngere konan cisimler tablodadır.${tablo(['Cisim', 'Ağırlık', 'Temas alanı'], ['1', '10 N', '20 cm²'], ['2', '20 N', '20 cm²'], ['3', '20 N', '40 cm²'], ['4', '30 N', '10 cm²'])}Hangi iki cisim kullanılmalıdır?`, say('1 ve 2', '1 ve 3', '2 ve 3', '3 ve 4'), 'A', 'Yalnızca ağırlık farklı, temas alanı aynı olmalıdır: 1 ve 2.'],
      ['Aynı tuğla, aynı süngere önce geniş, sonra dar yüzeyiyle konup süngerdeki çökme ölçülüyor. Değişkenler hangisinde doğrudur?', say('Bağımsız: çökme – Bağımlı: ağırlık', 'Bağımsız: ağırlık – Bağımlı: çökme', 'Bağımsız: sünger – Bağımlı: temas alanı', 'Bağımsız: temas alanı – Bağımlı: çökme'), 'D', 'Değiştirilen (bağımsız) temas alanı, ölçülen (bağımlı) çökmedir. Ağırlık ve sünger sabit tutulur.'],
    ],
  },
  SB: {
    DR: [
      [`Kaplarda su vardır. K ve L noktaları tabandan eşit yüksekliktedir.${kap([[70, 55, '1. kap', [[20, 'K']]], [70, 95, '2. kap', [[20, 'L']]]])}K ve L noktalarındaki sıvı basınçları için hangisi doğrudur?`, say('Eşittir, çünkü tabandan yükseklikleri aynıdır.', 'L’de daha büyüktür, çünkü su yüzeyine uzaklığı fazladır.', 'K’de daha büyüktür, çünkü yüzeye yakındır.', 'Eşittir, çünkü kapların genişliği aynıdır.'), 'B', 'Derinlik tabandan değil, su yüzeyinden ölçülür.'],
      ['Baraj duvarlarının alt kısmının üst kısmından kalın yapılmasının nedeni hangisidir?', say('Suyun altta daha az yoğun olması', 'Suyun altta daha sıcak olması', 'Alttaki suyun hareket etmemesi', 'Derinlik arttıkça sıvı basıncının artması'), 'D', 'En derin yerde basınç en büyüktür, duvar orada daha dayanıklı olmalıdır.'],
    ],
    YO: [
      [`Özdeş kaplara eşit yükseklikte sıvı konuyor.${tablo(['Sıvı', 'Yoğunluk (g/cm³)'], ['Su', '1'], ['Zeytinyağı', '0,9'], ['Cıva', '13,6'])}Kap tabanlarındaki sıvı basınçlarının sıralaması hangisidir?`, say('Su &gt; zeytinyağı &gt; cıva', 'Zeytinyağı &gt; su &gt; cıva', 'Cıva &gt; su &gt; zeytinyağı', 'Üçü eşittir'), 'C', 'Derinlik eşitken yoğunluğu büyük olan sıvının basıncı daha büyüktür.'],
      [`Üç kaptaki sıvıların yoğunluğu ve yüksekliği tablodadır.${tablo(['Kap', 'Yoğunluk (g/cm³)', 'Yükseklik'], ['K', '1', '20 cm'], ['L', '3', '10 cm'], ['M', '0,8', '30 cm'])}Tabanlardaki sıvı basınçlarının sıralaması hangisidir?`, say('L &gt; M &gt; K', 'M &gt; K &gt; L', 'K &gt; M &gt; L', 'L &gt; K &gt; M'), 'A', 'Yoğunluk × yükseklik: K 20, L 30, M 24. Tuzak: yalnızca yüksekliğe bakmak.'],
    ],
    KP: [
      [`Genişlikleri farklı kaplarda aynı yükseklikte su vardır.${kap([[30, 80, 'K'], [60, 80, 'L'], [96, 80, 'M']])}Kap tabanlarındaki sıvı basınçları için hangisi doğrudur?`, say('M &gt; L &gt; K', 'K &gt; L &gt; M', 'L &gt; K = M', 'K = L = M'), 'D', 'Sıvı basıncı kabın genişliğine ve su miktarına değil; derinliğe ve yoğunluğa bağlıdır.'],
      ['Tabanı geniş, ağzı dar ve kapağı kapalı bir şişenin yarısından azı suyla doludur. Şişe ters çevrilip dik tutulunca kapağa yapılan sıvı basıncı, ilk durumda tabana yapılan sıvı basıncına göre nasıldır?', say('Küçüktür, çünkü yüzey daralmıştır.', 'Büyüktür, çünkü su yüksekliği artmıştır.', 'Eşittir, çünkü su miktarı aynıdır.', 'Eşittir, çünkü sıvı aynıdır.'), 'B', 'Dar bölümde aynı miktar su daha çok yükselir, derinlik ve basınç artar.'],
    ],
    GH: [
      ['Aşağıdakilerden hangisinin çalışması Pascal prensibine <u>dayanmaz</u>?', say('Hidrolik fren', 'Su cenderesi', 'Bıçak', 'Berber koltuğu'), 'C', 'Bıçak katı basıncıyla ilgilidir. Diğerlerinde kapalı kaptaki sıvı basıncı her yöne iletir.'],
      ['Mahallenin su deposu yüksek bir tepeye yapılmıştır. Bunun temel yararı hangisidir?', say('Evlere ulaşan suyun basıncının artması', 'Suyun yoğunluğunun azalması', 'Depodaki suyun buharlaşmaması', 'Suyun sıcaklığının sabit kalması'), 'A', 'Depo ile musluk arasındaki yükseklik farkı arttıkça sıvı basıncı artar.'],
    ],
    DN: [
      [`Sıvının cinsinin basınca etkisini araştıran öğrenci hangi iki ölçümü karşılaştırmalıdır?${tablo(['Ölçüm', 'Sıvı', 'Derinlik'], ['1', 'Su', '10 cm'], ['2', 'Su', '20 cm'], ['3', 'Alkol', '10 cm'], ['4', 'Tuzlu su', '20 cm'], ['5', 'Alkol', '30 cm'])}`, say('1 ve 2', '1 ve 3', '2 ve 5', '3 ve 4'), 'B', 'Yalnızca sıvı farklı, derinlik aynı olmalıdır: 1 ve 3.'],
      ['Su dolu şişeye farklı yüksekliklerde üç özdeş delik açılıyor. En alttaki delikten çıkan su en hızlı fışkırıyor. Bu deneyin bağımsız değişkeni hangisidir?', say('Deliklerin su yüzeyine uzaklığı', 'Suyun fışkırma hızı', 'Sıvının cinsi', 'Deliklerin büyüklüğü'), 'A', 'Değiştirilen derinliktir. Fışkırma hızı ölçülen (bağımlı), sıvı ve delik büyüklüğü sabit değişkendir.'],
    ],
  },
  GZ: {
    TB: [
      ['Deniz seviyesinde yapılan Toriçelli deneyinde cıva yüksekliği 76 cm’dir. Hangi yargı <u>yanlıştır</u>?', say('Deney yüksek bir dağda yapılırsa cıva yüksekliği azalır.', 'Cıva yerine su kullanılırsa sıvı daha çok yükselir.', 'Daha geniş boru kullanılırsa cıva yüksekliği azalır.', 'Cıvayı boruda tutan, açık hava basıncıdır.'), 'C', 'Cıva yüksekliği borunun genişliğine bağlı değildir.'],
      ['Aynı yerde yapılan Toriçelli deneylerinde X sıvısı 76 cm, Y sıvısı 152 cm yükseliyor. Hangisi doğrudur?', say('Y’nin yoğunluğu X’in iki katıdır.', 'X’in yoğunluğu Y’nin iki katıdır.', 'Açık hava basıncı Y için daha büyüktür.', 'Yoğunlukları eşittir.'), 'B', 'Dengelenen basınç aynıdır; yoğunluğu küçük olan sıvı daha çok yükselir.'],
    ],
    YU: [
      [`Üç şehirde aynı gün ölçülen açık hava basınçları tablodadır.${tablo(['Şehir', 'Cıva yüksekliği'], ['K', '76 cm'], ['L', '70 cm'], ['M', '60 cm'])}Yalnızca yükseltileri farklı olduğuna göre hangisi doğrudur?`, say('En yüksekte olan M’dir.', 'En yüksekte olan K’dir.', 'L, M’den daha yüksektedir.', 'Üçü aynı yükseltidedir.'), 'A', 'Yükseldikçe açık hava basıncı azalır; en düşük basınç en yüksektedir.'],
      ['Deniz kıyısında alınan kapalı bir cips paketi dağın tepesinde şişkinleşiyor. Sıcaklık değişmediğine göre nedeni hangisidir?', say('Paketteki gaz miktarının artması', 'Açık hava basıncının artması', 'Paketin ağırlığının azalması', 'Açık hava basıncının azalması'), 'D', 'Dış basınç azalınca içteki gaz paketi dışarı doğru iter. Paket kapalıdır, gaz miktarı değişmez.'],
    ],
    KG: [
      ['Ucu kapalı bir şırınganın pistonu yavaşça itiliyor. İçerideki hava için hangisi doğrudur?', say('Hacmi artar, basıncı azalır.', 'Hacmi azalır, basıncı azalır.', 'Hacmi azalır, basıncı artar.', 'Hacmi ve basıncı değişmez.'), 'C', 'Aynı miktar gaz küçük hacimde çeperlere daha sık çarpar ve basınç artar.'],
      ['Yazın uzun yolculuktan sonra araç lastiğinin basıncının arttığı ölçülüyor. Lastiğe hava eklenmediğine göre temel neden hangisidir?', say('Lastikteki havanın ısınması', 'Lastikteki hava miktarının artması', 'Aracın hafiflemesi', 'Açık hava basıncının artması'), 'A', 'Isınan gazın tanecikleri hızlanır, çeperlere daha çok basınç yapar.'],
    ],
    GH: [
      ['Pipetle meyve suyu içerken sıvının yükselmesinin nedeni hangisidir?', say('Pipetin içindeki basıncın artması', 'Açık hava basıncının sıvıyı pipete doğru itmesi', 'Sıvının yoğunluğunun azalması', 'Sıvının pipette ısınması'), 'B', 'Pipetteki hava çekilince basınç azalır; bardaktaki sıvıya etki eden açık hava basıncı sıvıyı iter.'],
      ['Aşağıdakilerden hangisi açık hava basıncıyla değil, <u>kapalı kaptaki gazın</u> basıncıyla açıklanır?', say('Vantuzun cama yapışması', 'Magdeburg kürelerinin zor ayrılması', 'Aracın hava yastığının şişmesi', 'Pipetle ayran içilmesi'), 'C', 'Hava yastığını içinde oluşan gazın basıncı şişirir.'],
    ],
  },
};

const BANKA = new Map(Object.entries(SORU).flatMap(([g, l]) => Object.entries(l).map(([k, liste]) => [KAZANIM[g][k],
  liste.map(([soru, siklar, cevap, cozum], i) => ({ kod: `${g}${k}${i + 1}`, soru, siklar, cevap, cozum }))])));

/** Kazanımın örnek soruları (yoksa boş liste). */
export const ornekSorular = (kazanim) => BANKA.get(kazanim) ?? [];
