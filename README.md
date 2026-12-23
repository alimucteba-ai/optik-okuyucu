# Optik Okuyucu

Telefonda tarayıcıdan açılan, kurulabilir (PWA) optik form okuma uygulaması.
Sunucu veya hesap gerekmez; veriler cihazda kalır ve uygulama internetsiz çalışır.

## Klasör yapısı

| Dosya / klasör | Ne işe yarar |
|---|---|
| `index.html` | Uygulamanın açılış sayfası |
| `css/style.css` | Görünüm (renkler, düğmeler, yazdırma ayarları) |
| `js/app.js` | Menü ve ekranlar arası geçiş |
| `js/ekranlar/` | Her sekmenin ekranı (form, sınıflar, sınıf ayrıntısı) |
| `js/db.js` | Cihazda veri saklama (sınıflar, öğrenciler) |
| `js/import.js` | Excel (.xlsx) ve CSV okuma, okul numarasını 4 haneye tamamlama |
| `js/ui.js` | Ortak küçük parçalar (pencere, bildirim) |
| `js/anahtar.js` | Cevap anahtarını "1a 2b 3c ..." yazısından okur |
| `js/kamera.js` | Canlı kamera: köşeleri izler, kâğıt sabit durunca otomatik çeker |
| `js/puanlama.js` | Okunan cevapları anahtarla karşılaştırıp puanlar |
| `js/sonuc-panel.js` | Sonuç paneli: puan, sayılar, elle düzeltme, öğrenci seçme |
| `js/rapor.js`, `js/xlsx.js` | Rapor hesapları ve Excel (.xlsx) dosyası üretimi |
| `js/yedek.js` | Tüm verileri tek dosyaya yedekleme ve geri yükleme |
| `js/okuyucu.js` | Fotoğraftan cevap kâğıdı okuma (köşe bulma, düzleştirme, baloncuk okuma) |
| `js/deneme.js` | Deneme sınavları (LGS gibi, 1-4 oturum): veri modeli, şablonlar, net hesabı, öğrenci eşleme |
| `js/deneme-form.js` | Deneme optik formunun ölçüleri ve çizimi. **Formlar basıldıktan sonra değiştirilmemeli.** |
| `js/deneme-panel.js`, `js/deneme-rapor.js` | Deneme kâğıdı sonuç paneli; branş, öğrenci, soru ve okuma analizi, Excel |
| `tools/deneme-test.html` | Deneme formu okumanın otomatik testi (yapay fotoğraflarla) |
| `vendor/opencv.js` | Görüntü işleme kütüphanesi OpenCV.js 4.10 (resmî siteden, 10 MB) |
| `ornekler/` | Deneme için örnek öğrenci listeleri ve örnek kâğıt fotoğrafları |
| `tools/okuyucu-test.html` | Okuyucunun otomatik testi (yapay fotoğraflarla) |
| `js/claude-liste.js` | Fotoğraftan sınıf listesini Claude API ile okur (tek online özellik; anahtar penceresi) |
| `js/liste-oku.js` | İnternetsiz satır satır liste okuyucu (tablo yapısı, numara, ad soyad); fotoğraf şeritlerini üretir |
| `js/rakam.js`, `js/rakam-model.js` | El yazısı rakam tanıyıcı (küçük yapay sinir ağı, internetsiz) |
| `js/isimler.js` | Yaygın Türkçe ad/soyadlar: okunan isimdeki harf hatalarını düzeltir |
| `tools/liste-test.html` | Liste okumanın otomatik testi: yapay el yazısı/basılı listeler + `tools/test-veri/` içindeki gerçek fotoğraflar (depoya konmaz) |
| `tools/rakam-uret.html`, `tools/rakam_egit.py` | Rakam tanıyıcının eğitim verisini üretir ve eğitir (`js/rakam-model.js` yazılır) |
| `js/layout.js` | Cevap kâğıdının ölçüleri. **Kâğıtlar basıldıktan sonra değiştirilmemeli.** |
| `js/form-sheet.js` | Cevap kâğıdını çizer (4'lü ve 1'li düzen, kesim çizgileri) |
| `js/pdf.js` | Kâğıdı 300 DPI PDF dosyasına dönüştürür (internetsiz) |
| `sw.js` | İnternetsiz çalışmayı sağlar. Güncelleme yayınlarken içindeki `SURUM` değerini artırın. |
| `manifest.webmanifest`, `icons/` | "Ana ekrana ekle" için gereken bilgiler ve ikonlar |
| `tools/make_icons.py` | İkonları yeniden üretir |
| `baslat.bat` | Bilgisayarda çift tıklayınca uygulamayı açar |
| `js/android.js` | Android uygulamasında indirme, paylaşma, yazdırma ve geri tuşunu telefona bağlar |
| `android/` | Android uygulaması (APK) projesi — ayrıntılar `android/README.md` |

## Bilgisayarda deneme

1. `baslat.bat` dosyasına çift tıklayın. Siyah bir pencere açılır, tarayıcıda uygulama gelir.
2. Gelmezse tarayıcıya `http://localhost:8080` yazın.
3. İşiniz bitince siyah pencereyi kapatın.

> `index.html` dosyasına doğrudan çift tıklamak işe yaramaz; uygulama mutlaka bir sunucu üzerinden açılmalıdır.

## Cevap kâğıdı

- 20 soru, A-B-C-D şıkları; 4 haneli öğrenci numarası (her hane 0-9)
- Kitapçık türü (A / B) alanı, öğrenci numarasının altında. Sonradan eklendi; bu alan olmadan
  basılmış eski kâğıtlar da okunur, yalnızca kitapçık "işaretlenmemiş" görünür.
- Ad Soyad, Sınıf, Sınav yazı alanları
- Dört köşede siyah kare (kamera kâğıdı bunlarla bulur), sol üstte yön için küçük bir kare daha
- Tek kâğıt A6 boyutunda (105 x 148,5 mm). **4'lü** düzende A4'e 2x2 basılır, kesim çizgileri vardır.
  **1'li** düzende aynı kâğıt A4'ü kaplayacak şekilde büyütülür. İkisi de aynı şekilde okunur.
- Yazdırırken ölçek mutlaka **%100 / Gerçek boyut** olmalı.

## Sınıflar ve öğrenciler

- **Sınıflar** sekmesinden sınıf oluşturulur (ör. 8-A).
- Öğrenciler Excel (.xlsx) veya CSV dosyasından aktarılır. Dosyada **Okul No**, **Ad**, **Soyad** sütunları aranır.
  "Adı Soyadı" tek sütunsa son kelime soyad kabul edilir. Başlık satırı yoksa sütun sırası No, Ad, Soyad sayılır.
- Okul numarası 4 haneye tamamlanır (58 → 0058). 4 haneden uzun, harf içeren veya tekrar eden numaralar
  aktarılmaz; önizlemede satır numarasıyla gösterilir.
- Aynı dosyayı tekrar aktarmak listeyi bozmaz: yeni numaralar eklenir, var olanların adı güncellenir.
- Eski Excel biçimi (.xls) okunamaz; Excel'de "Farklı Kaydet → .xlsx" yapın.
- Öğrenciye dokununca düzenleme penceresi açılır (numara, ad, soyad değiştirme veya silme).
- **📷 Listeyi fotoğraftan oku (online, Claude API):** basılı ya da **elle yazılmış** sınıf listesinin fotoğrafı
  Claude yapay zekâsıyla okunur (`js/claude-liste.js`). Uygulamada internete bağlanan **tek** işlem budur; geri kalan her şey
  internetsiz çalışır.
  - İlk kullanımda öğretmenin kendi **Anthropic API anahtarı** ve fotoğrafın (öğrenci ad/numaralarıyla) Anthropic'e
    gönderileceğine dair **onayı** istenir. Anahtar yalnızca cihazda (tarayıcı deposu) durur, yedeğe girmez; Ayarlar'dan
    değiştirilir ya da silinir. Anahtar girmek istemeyen öğretmen listeyi **Dosyadan aktar** (Excel/CSV) ya da **Elle ekle** ile girer.
  - Okunan liste **düzenlenebilir bir tabloda** gösterilir. Her satırın üstünde fotoğraftaki hâli vardır; bu şeritleri
    internetsiz okuyucu (`js/liste-oku.js`) hazırlar. Yapay zekânın emin olmadığı satırlar sarıdır. Aktarmadan önce kontrol edin.
  - İnternet yoksa, anahtar geçersizse ya da kredi bittiyse anlaşılır bir uyarı çıkar; geçersiz anahtarda anahtar penceresi yeniden açılır.

Örnek dosyalar: `ornekler/ornek-8A.xlsx` (düzgün liste), `ornekler/ornek-8B.csv` (bilerek 3 hatalı satır içerir).

## Sınavlar ve cevap anahtarı

- **Sınavlar** sekmesinde "Yeni sınav": ad, tarih (varsayılan bugün) ve sınıf seçilir.
- Cevap anahtarı tek satır yazılır: `1a 2b 3c 4d ...`. Büyük/küçük harf, boşluk ve araya konan
  `, ; . ) - :` işaretleri önemsizdir (`1A2B3C`, `1 a, 2 b`, `1)A 2.B` hepsi aynı). Numarasız da yazılabilir (`abcd...`).
- Yazarken anında kontrol edilir: tekrar eden soru, eksik soru, olmayan şık (E) ve 20'den büyük numara
  hata olarak gösterilir. Okunan anahtar hemen altında tablo olarak görünür.
- Soru sayısı anahtardaki son numaradır (20'den az olabilir; kâğıttaki fazla sorular dikkate alınmaz).
- Her soru varsayılan 1 puan. "Her soru [5] → Hepsine uygula" ile hepsi birden, "Soru soru puan ver" ile tek tek değiştirilir.
- İsteğe bağlı A ve B kitapçığı için iki ayrı anahtar. Puanlar soru numarasına göredir (iki kitapçıkta aynı).
- **Anahtarı hızlı yükleme** (her anahtar kutusunun altında):
  - **📷 Fotoğraftan:** basılı ya da elle yazılmış anahtarın fotoğrafı (kamera veya galeri). "1-A", "1. A", "1) A",
    iki sütunlu listeler ve "üstte numaralar, altta harfler" tabloları tanınır. Okunan ham yazı da gösterilir.
  - **📄 Dosyadan:** .txt, .csv ya da .xlsx dosyası.
  - **📋 Yapıştır:** kopyalanmış yazı (ör. WhatsApp'tan gelen anahtar).
  Yüklenen anahtar hemen kontrol tablosunda görünür; eksik/hatalı sorular uyarı olarak çıkar.
- **Yanlış cevaplar** (3 seçenek): yanlışlar bir şey değiştirmesin · "kaç yanlış kaç doğruyu götürür" öğretmen seçsin ·
  ulusal sınav kuralı (LGS: 3 yanlış 1 doğruyu götürür, net = doğru − yanlış ÷ 3; boşlar etkilemez). Yanlış götüren
  kurallarda çift işaret de yanlış sayılır ve puan 0'ın altına inmez. Sonuç panelinde ve raporda **net** gösterilir.

## Kâğıtları okutma ve puanlama

Sınavın sayfasında **📷 Kâğıtları okut** (ya da **Tara** sekmesinden sınavı seçin):

- **Canlı kamera:** Kâğıt kameraya gösterilir. Dört köşe bulununca çerçeve sarı, kâğıt sabit durunca yeşil olur ve
  otomatik çekilir. Okunan kâğıt kadrajdan çıkmadan ikinci kez okunmaz. Kamera yalnızca **https** adreslerinde
  (ya da bilgisayarda `localhost`'ta) açılır.
- **Fotoğraf çek / Galeriden seç:** Kamera açılmazsa ya da önceden çekilmiş fotoğraflar varsa. Birden çok fotoğraf
  seçilirse sırayla gösterilir.
- **Sonuç hemen görünür:** öğrencinin adı, puanı, doğru / yanlış / boş / çift işaret sayıları ve soru soru cevaplar
  (yeşil doğru, kırmızı yanlış, gri boş, turuncu çift; yanlış ve boşlarda doğru cevap küçük yazılır).
- **Puanlama:** tek ve belirgin işaret cevap sayılır; birden fazla işaret "çift işaretleme", hiç işaret "boş".
  Yalnızca doğru cevaplar puan alır. Kitapçıklı sınavda kâğıttaki A/B işaretine göre anahtar seçilir; işaretlenmemişse
  A ile puanlanır ve uyarı gösterilir, A/B düğmeleriyle değiştirilebilir.
- **Elle düzeltme:** bir soruya dokunup A/B/C/D/Boş seçilir; puan hemen güncellenir ve kaydedilir. Düzeltilen
  sorular kesik çerçeve ve ✎ ile işaretlenir (okunan ilk hâl de saklanır).
- **Numara listede yoksa:** kâğıt yine kaydedilir, "⚠️ ... numarası sınıf listesinde yok" uyarısı ve **Öğrenci seç**
  düğmesi çıkar. Bu kâğıtlar sınav sayfasında en üstte listelenir.
- **Aynı öğrenci ikinci kez okutulursa:** kaydetmeden önce uyarı verilir: "Eskisini sil, bunu kaydet" ya da "Bunu kaydetme".
  Elle seçilen öğrencinin zaten sonucu varsa da sorulur.
- Sınavın anahtarı ya da puanları sonradan değiştirilirse okutulmuş kâğıtlar otomatik yeniden puanlanır.
- Sınav sayfasında: okutulan / toplam öğrenci, ortalama, her öğrencinin puanı; okutulmayan öğrenciler listesi.
  Bir sonuca dokununca okunan kâğıdın görüntüsüyle birlikte açılır ve düzeltilebilir.

## Raporlar ve Excel

Sınav sayfasında **📊 Rapor ve Excel**:

- **Özet:** sınıf ortalaması (puan ve %), en yüksek ve en düşük puan (öğrenci adlarıyla), okutulan / mevcut.
- **Öğrenci tablosu:** okul no, ad soyad, (kitapçık), doğru, yanlış, boş, (çift), puan, yüzde. No'ya ya da puana göre sıralanır;
  satıra dokununca kâğıt açılır.
- **Soru analizi:** her soruda kaç öğrencinin A/B/C/D işaretlediği, boş ve çift sayısı, doğru yapılma yüzdesi (doğru şık yeşil;
  %40'ın altı kırmızı). Kitapçıklı sınavda A ve B ayrı gösterilir, çünkü soruların sırası farklıdır.
- Öğrencisi belirlenmemiş kâğıtlar rapora girmez (uyarı gösterilir).
- **Excel indir:** 4 sayfalı .xlsx dosyası: Sonuçlar, Cevaplar (öğrenci × soru), Soru Analizi, Özet. Ek kütüphane kullanılmaz;
  dosya openpyxl ile doğrulandı. Telefonda **Paylaş** düğmesiyle doğrudan WhatsApp/Drive/e-postaya gönderilebilir.

## Yedekleme

Üstteki **⚙️** düğmesi → **Ayarlar ve Yedek**:

- **Yedek dosyası indir / Paylaş:** tüm sınıflar, öğrenciler, sınavlar ve sonuçlar tek bir `optik-yedek-TARİH.json` dosyasına yazılır.
  "Okunan kâğıt görüntülerini de ekle" kapatılırsa dosya çok küçülür (görüntüler hariç her şey yedeklenir).
- **Geri yükle:** dosya seçilince önce içeriği gösterilir; onaylanırsa bu cihazdaki **tüm veriler silinip** yedektekiler yüklenir.
  İşlem tek adımda yapılır: yarıda kalırsa mevcut veriler değişmez. Başka bir dosya seçilirse uyarı verilir.

## Kâğıt okuma

**Tara** sekmesinden fotoğraf çekilir ya da galeriden (birden çok) fotoğraf seçilir. Okuyucu:

1. Dört köşe karesini bulur, kâğıdı düzleştirir (eğik çekim sorun olmaz).
2. Sol üstteki küçük kareye bakarak ters çekilmiş kâğıdı çevirir.
3. Her baloncuğun doluluğunu ışığa dayanıklı iki ölçümün ortalamasıyla bulur:
   **uyarlamalı eşikleme** (her piksel kendi ≈13 mm'lik çevresinin ortalamasıyla karşılaştırılır; sert gölge,
   parlama ve karanlık ortamda da çalışır) ve **gölge dengeleme** (her piksel çevresindeki kâğıt rengine bölünür;
   silgi izlerini gerçek işaretten iyi ayırır).
4. Eşiği öğrencinin kendi kalemine göre ayarlar: silgi izleri işaret sayılmaz, açık renk kalem de okunur.
5. Okul numarasını sınıf listelerinde arayıp öğrencinin adını gösterir.

Renkler: yeşil = okunan işaret, turuncu = çift işaret, sarı çerçeve = emin olunamadı, kontrol edin.

**Otomatik test:** `baslat.bat` açıkken tarayıcıda `http://localhost:8080/tools/okuyucu-test.html?tekrar=4`
adresine gidin. Eğik, ters, gölgeli, uzaktan, bulanık, açık kalemli ve silgi izli 15 farklı durumda
yapay fotoğraflar üretilip okunur. 21 durum vardır; sert kenarlı ve çok koyu gölge, parlama, karanlık oda,
açık kalem ve kötü silinmiş izler dahil. Son çalıştırmada (`?tekrar=4`, 84 kâğıt): 1671/1680 soru (%99,5) ve
83/84 öğrenci numarası doğru; hataların tamamı bilerek aşırı zorlaştırılmış iki durumda (çok koyu sert gölge;
gölge + parlama + açık kalem birlikte) ve çift işaret ya da okunamayan numara olarak görünür hâlde.
Ölçüm yöntemi adres çubuğundan karşılaştırılabilir: `?olcum=normal|uyarlamali|karma&c=45`.

Örnek fotoğraflar (`ornekler/ornek-foto-1..3.jpg`) `ornek-8A.xlsx` listesindeki öğrencilere aittir:
1. fotoğraf eğik çekilmiş, 2. fotoğraf ters ve gölgeli, 3. fotoğrafta çift işaret ve silgi izi var.

## Yol haritası

- [x] **Aşama 1:** Uygulama iskeleti (PWA) ve cevap kâğıdı PDF'i
- [x] **Aşama 2:** Sınıflar ve öğrenci listesi (Excel/CSV aktarma, elle düzenleme)
- [x] **Aşama 3:** Fotoğraftan kâğıt okuma (OpenCV.js)
- [x] **Aşama 4:** Sınav ve cevap anahtarı (A/B kitapçık, soru başına puan)
- [x] **Aşama 5:** Canlı kamerayla okutma, puanlama, sonuçları kaydetme, elle düzeltme, tekrar okutma uyarısı
- [x] **Aşama 6:** Raporlar, soru analizi, Excel, yedekleme / geri yükleme
- [ ] **Aşama 7:** İnternete yükleme (https) ve telefona kurulum
- [ ] **Aşama 4:** Kamerayla canlı okuma
- [ ] **Aşama 5:** Sonuçlar, soru analizi ve Excel'e aktarma
- [ ] **Aşama 6:** İnternete yükleme (GitHub Pages / Netlify) ve telefona kurulum
- [x] **Android uygulaması:** aynı kod APK olarak telefona kurulur (`android/README.md`)

## İnternete yükleme (kısa özet; ayrıntısı Aşama 6'da)

Telefon kamerası yalnızca **https** adreslerinde çalışır. Bu yüzden uygulamayı ücretsiz bir barındırma hizmetine yüklemek gerekir:

- **Netlify (en kolay):** app.netlify.com/drop adresine girip `optik-okuyucu` klasörünü sürükleyip bırakın. Size `https://...netlify.app` adresi verilir.
- **GitHub Pages:** GitHub'da bir depo açın, bu klasörün içindekileri yükleyin, *Settings → Pages* bölümünden "main" dalını seçin. Adres `https://kullaniciadi.github.io/depo-adi/` olur.

## Android uygulaması

Uygulama ayrıca Android telefona kurulan bir APK olarak da derlenebilir (internet ve https gerekmez).
Nasıl alınacağı ve kurulacağı: [`android/README.md`](android/README.md).
