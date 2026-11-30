# Optik Okuyucu — Android uygulaması

Bu klasör, `optik-okuyucu` web uygulamasını **Android telefona kurulan gerçek bir uygulama (APK)**
hâline getirir. Okuma, puanlama, sınıflar, raporlar birebir aynı koddur; derleme sırasında web dosyaları
otomatik olarak APK'nın içine kopyalanır. Uygulama **internetsiz** çalışır, https adresi ya da sunucu gerekmez.

## Android'e özel olarak bağlananlar

| Özellik | Nasıl çalışır |
|---|---|
| Canlı kamera | İlk kullanımda kamera izni sorulur. Uygulama arka plana alınınca kamera kapanır, dönünce açılır. |
| Fotoğraf çek | Telefonun kamera uygulaması açılır, çekilen fotoğraf okunur. |
| Galeriden seç | Birden çok fotoğraf seçilebilir. |
| Excel / CSV / yedek seçme | Dosya seçici açılır (Drive, İndirilenler, WhatsApp dosyaları…). |
| PDF, Excel raporu, yedek | **İndirilenler › Optik Okuyucu** klasörüne kaydedilir; "Aç" ve "Paylaş" düğmeleri çıkar. |
| Paylaş | Android paylaşım menüsü (WhatsApp, Drive, e-posta…). |
| Doğrudan yazdır | Android yazdırma ekranı (Wi-Fi yazıcı ya da "PDF olarak kaydet"). Ölçek %100 kalmalı. |
| Geri tuşu | Önce açık pencereyi kapatır, sonra önceki ekrana döner, en sonda uygulamadan çıkar. |
| Veriler | Telefonda kalır (uygulama silinirse silinir — düzenli **Ayarlar → Yedek al** yapın). |

En düşük sürüm: **Android 7.0**. Telefonda "Android System WebView" (ya da Chrome) güncel olmalı;
çok eskiyse uygulama Play Store'dan güncellemeyi önerir.

## APK'yı almanın iki yolu

### 1) Bilgisayara hiçbir şey kurmadan (GitHub)

1. `optik-okuyucu` klasörünün tamamını bir GitHub deposuna yükleyin (`.github` klasörü dahil).
2. Depoda **Actions** sekmesi → **Android APK** → derleme kendiliğinden başlar (ya da **Run workflow**).
3. Yaklaşık 3–5 dakika sonra sayfanın altındaki **optik-okuyucu-apk** dosyasını indirin, zip'i açın.
4. İçindeki `app-debug.apk` dosyasını telefona gönderin ve açın
   ("Bilinmeyen kaynaklardan yükleme" izni istenirse verin).

### 2) Android Studio ile

1. [Android Studio](https://developer.android.com/studio) kurun.
2. **Open** → bu `android` klasörünü seçin. İlk açılışta gerekli parçaları kendisi indirir.
3. Telefonu USB ile bağlayın (Geliştirici seçenekleri → USB hata ayıklama açık) ve ▶ **Run**'a basın.
   APK dosyası için: **Build → Build APK(s)** → `app/build/outputs/apk/debug/app-debug.apk`.

Komut satırından (Gradle ve JDK 17 kuruluysa): `cd android` ve `gradle assembleDebug`.

## Deneme ve asıl sürüm

- `debug` (deneme) APK'sının adı telefonda **Optik Okuyucu**, paket adı `com.optikokuyucu.app.deneme`.
  Doğrudan kurulup kullanılabilir.
- Play Store'a ya da kalıcı dağıtım için imzalı sürüm: bir anahtar oluşturun
  (`keytool -genkey -v -keystore optik.jks -keyalg RSA -keysize 2048 -validity 10000 -alias optik`),
  `android/keystore.properties` dosyası yazın:

  ```
  storeFile=optik.jks
  storePassword=...
  keyAlias=optik
  keyPassword=...
  ```

  sonra `gradle assembleRelease` (ya da Play Store için `gradle bundleRelease`).
  **Anahtar dosyasını ve şifreyi kaybetmeyin**: güncellemeler aynı anahtarla imzalanmak zorundadır.
  Bu dosyalar `.gitignore`'dadır, depoya yüklenmez.

## Güncelleme yaparken

Web dosyalarında (js, css, index.html) bir şey değiştirdiğinizde yeniden derlemeniz yeterli.
Telefona yeni sürüm kurarken `app/build.gradle.kts` içindeki `versionCode` değerini bir artırın
(1 → 2) ve `versionName`'i değiştirin; üzerine kurulur, veriler silinmez.

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `app/src/main/java/.../MainActivity.kt` | Uygulama penceresi: WebView, izinler, kamera, dosya seçme, kaydetme, yazdırma, geri tuşu |
| `app/src/main/java/.../AndroidKoprusu.kt` | Web sayfasının çağırdığı Android işlevleri (`window.OptikAndroid`) |
| `app/src/main/java/.../WebVarlikYukleyici.kt` | Web dosyalarını APK içinden güvenli `https://appassets.androidplatform.net` adresiyle verir |
| `../js/android.js` | Web tarafı: indirme / paylaşma / yazdırma / geri tuşunu Android'e bağlar (tarayıcıda hiçbir şey yapmaz) |
| `app/build.gradle.kts` | Sürüm numarası, web dosyalarını kopyalama, imza |
| `../tools/make_android_icons.py` | Başlatıcı ikonlarını yeniden üretir |
