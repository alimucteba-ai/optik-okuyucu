// Yaygın Türkçe ad ve soyadları. Yazı tanımanın sık yaptığı hataları düzeltmek için kullanılır:
//   - Türkçe harf kaybı: ALI → ALİ, ÖZTURK → ÖZTÜRK, Şahın → Şahin
//   - Tek-iki harf hatası: Ayşa → Ayşe, Kahrarnan → Kahraman
// Yalnızca sözlükteki tek bir isme açıkça yakın olan kelimeler değiştirilir; sözlükte olmayan
// (nadir) isimler olduğu gibi bırakılır. Sonuç her zaman kullanıcıya düzenlenebilir gösterilir.

const ADLAR = `
Abdullah Abdulkadir Abdurrahman Adem Adil Ahmet Ahsen Akif Akın Alara Ali Alican Alihan Alparslan Alper Alperen Alya Amine
Arda Arif Arya Asel Asiye Asya Aslı Aslıhan Asım Ata Atakan Ayaz Ayben Aybüke Ayça Aydın Ayla Aylin Ayşe Ayşegül
Ayşenur Aysel Aysu Aysun Azra Bahar Baran Barış Batuhan Başak Bayram Begüm Belinay Belgin Berat Beren Berfin Berk Berkay
Berke Beril Berra Beyza Bilal Birsen Burak Burcu Burhan Büşra Bünyamin Cafer Can Cansu Ceren Cemal Cemre Cengiz
Cem Ceylin Cihan Cüneyt Çağan Çağla Çağrı Çınar Damla Defne Demet Demir Deniz Derin Derya Doğa Doğan Doğukan Dilan Dilara
Dilek Duru Duygu Ebru Ecrin Ece Ecem Eda Efe Egemen Ekin Ela Elanur Elçin Elif Elifnur Elvan Emel Emin Emine Emir Emirhan
Emre Enes Enis Esra Eslem Esma Esmanur Eylül Eymen Emirkan Ensar Erdem Eren Ergün Erkan Ersin Esila Ezgi Fadime
Fahri Faruk Fatih Fatma Fatmanur Fatih Ferhat Feride Ferit Feyzanur Fırat Filiz Funda Furkan Gamze Gizem Gökay Gökhan
Göktuğ Gül Gülay Gülsüm Gülşen Gülten Güler Hacer Hafsa Hakan Hale Halil Halit Hamza Hande Hanife Hasan Hatice
Hayriye Hazal Helin Hira Hilal Hüseyin Irmak Işıl Işık İbrahim İclal İdil İlayda İlker İlknur İlyas
İpek İrem İsa İshak İsmail İsmet Kaan Kadir Kader Kağan Kemal Kenan Kerem Kerim Kevser Kezban Kübra Kumsal Lale Leyla
Mahmut Mehmet Mehmetcan Melek Melike Meliha Melis Melisa Melike Mert Merve Meryem Mesut Metin Mihriban Miraç Mina Miray
Muhammed Muhammet Murat Mustafa Mücahit Münevver Naz Nazlı Nazife Necla Necmettin Nehir Neslihan Nesrin Nihal Nil Nisa
Nisanur Nur Nuran Nurcan Nurdan Nurgül Nurhan Nursena Nursel Oğuz Oğuzhan Okan Onur Orhan Osman Ömer Ömür Özge Özgür Özlem
Pelin Pınar Rabia Ravza Recep Rukiye Rümeysa Sabri Sadık Saadet Safiye Salih Sami Samet Sarp Sedef Sedat Sefa Selim
Selin Selma Selçuk Sema Semih Semra Sena Senanur Serdar Seren Serhat Serkan Sevda Sevgi Sevil Sevim Sibel Simge Sinan Su
Sude Sudenaz Sueda Sultan Suna Süleyman Sümeyye Şaban Şahin Şerife Şeyma Şevval Şükrü Taha Tahir Talha Tarık Tuana Tuba
Tuğba Tuğçe Tuncay Tunahan Turan Türkan Ufuk Uğur Ulaş Umut Utku Ümit Ümran Ümmühan Vedat Veli Volkan Yağmur Yahya Yakup
Yasin Yasemin Yavuz Yağız Yaren Yasir Yeliz Yeşim Yiğit Yıldız Yılmaz Yunus Yusuf Yüsra Zafer Zehra Zekiye Zeki Zeliha
Zerda Zeynep Zeynepnur Ziya Zübeyde Zümra Betül Gülsün Mehtap Nermin Kardelen Ayten Hayriye Gönül Sevgül Kevser Cennet
Cansel Bengisu Belinay Asude Medine Havva Habibe Ruken Rojda Berivan Dilber Gülistan Esmeray Ecrin Elisa Eliz Masal
`;

const SOYADLAR = `
Acar Akın Akbaş Akbulut Akçay Akdağ Akdemir Akgül Akgün Akkaya Akköz Aksoy Aktaş Aktürk Akyol Akyüz Alkan Altın Altıntaş
Altun Arslan Aslan Ateş Avcı Aydemir Aydın Aydoğan Ayhan Babacan Balcı Baş Başaran Batur Bayram Bektaş Bilgin Bilgiç
Bozkurt Bulut Can Ceylan Coşkun Cömert Çakır Çakmak Çalışkan Çelik Çetin Çiftçi Çınar Dağ Demir Demirci
Demirel Demirtaş Doğan Dönmez Duman Durmaz Duran Ekinci Er Erdem Erdoğan Eren Ergün Eroğlu Ersoy Ertürk Genç Gök
Gökçe Göktaş Gül Gültekin Gümüş Güler Gündoğdu Güneş Güngör Güven Hakan Işık İnce Kahraman Kaplan Kara Karaca Karadağ
Karakaya Karakuş Karataş Kavak Kaya Kaçar Keskin Kılıç Kılınç Kırmızı Koç Korkmaz Kocabaş Kurt Kuş Kutlu Metin
Oral Oruç Özbek Özcan Özdemir Özer Özgür Özkan Öztürk Polat Sarı Savaş Seven Sevim Sezer Sönmez Şahin Şen Şimşek Taş
Taşkın Tekin Temel Toprak Turan Tunç Tuncer Uçar Uysal Uzun Ünal Üstün Yalçın Yaman Yavuz Yazıcı Yıldırım
Yıldız Yılmaz Yiğit Yücel Yüksel Yurt Zengin Özkaya Akbay Bayrak Cengiz Kılıçarslan Uğur Uslu Karabulut Kocaman Turgut
Sağlam Sevinç Soylu Tatlı Topal Tosun Erol Ekici Ateşoğlu Bingöl Bozdağ Cebeci Dinç Doğru Gezer Güleç Kartal Kocabıyık
`;

const sade = (s) => s.toLocaleLowerCase('tr')
  .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
  .replace(/[âà]/g, 'a').replace(/[îì]/g, 'i').replace(/[ûù]/g, 'u');

function sozluk(metin) {
  const m = new Map();
  for (const k of metin.split(/\s+/).filter(Boolean)) if (!m.has(sade(k))) m.set(sade(k), k);
  return m;
}
const SOZLUK = { ad: sozluk(ADLAR), soyad: sozluk(SOYADLAR) };
// Ad yerine soyad (ya da tersi) yazılmış olabilir; ikincil olarak diğer sözlüğe de bakılır
const DIGER = { ad: 'soyad', soyad: 'ad' };

function mesafe(a, b, sinir) {
  if (Math.abs(a.length - b.length) > sinir) return sinir + 1;
  let onceki = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const simdi = [i];
    let enAz = i;
    for (let j = 1; j <= b.length; j++) {
      simdi[j] = Math.min(onceki[j] + 1, simdi[j - 1] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      enAz = Math.min(enAz, simdi[j]);
    }
    if (enAz > sinir) return sinir + 1;
    onceki = simdi;
  }
  return onceki[b.length];
}

/** Tek bir kelimeyi sözlükteki en yakın isme çevirir (emin değilse olduğu gibi bırakır). */
export function kelimeDuzelt(kelime, tur = 'ad', yakin = true) {
  if (!kelime || kelime.length < 2) return kelime;
  const s = sade(kelime);
  const buyuk = kelime === kelime.toLocaleUpperCase('tr') && kelime.length > 1;
  const bicim = (k) => (buyuk ? k.toLocaleUpperCase('tr') : k);
  for (const t of [tur, DIGER[tur]]) {
    const tam = SOZLUK[t].get(s);
    if (tam) return bicim(tam);
  }
  // Yakın eşleşme: 4-6 harfte 1, 7+ harfte 2 hata. En yakın aday tek olmalı.
  if (s.length < 4 || !yakin) return kelime;
  const sinir = s.length >= 7 ? 2 : 1;
  for (const t of [tur, DIGER[tur]]) {
    let en = null, enD = sinir + 1, esit = false;
    for (const [anahtar, deger] of SOZLUK[t]) {
      const d = mesafe(s, anahtar, sinir);
      if (d < enD) { en = deger; enD = d; esit = false; } else if (d === enD) esit = true;
    }
    if (en && !esit && enD <= sinir) return bicim(en);
  }
  return kelime;
}

/** "Ayse Hatıce" → "Ayşe Hatice". Birden çok kelimeli ad/soyadı kelime kelime düzeltir. */
export function isimDuzelt(metin, tur = 'ad', yakin = true) {
  return (metin || '').split(' ').filter(Boolean).map((k) => kelimeDuzelt(k, tur, yakin)).join(' ');
}
