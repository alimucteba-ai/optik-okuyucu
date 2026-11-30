import java.io.File
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// ---------------------------------------------------------------------------
// Web uygulaması (optik-okuyucu klasörü) APK'nın içine kopyalanır.
// Tek kaynak: web dosyalarında yapılan her değişiklik bir sonraki derlemede
// Android uygulamasına da girer. Ayrıca kopya tutmaya gerek yoktur.
// ---------------------------------------------------------------------------
val webKlasoru = rootProject.projectDir.parentFile // .../optik-okuyucu
val webVarlikHedefi: File = layout.buildDirectory.dir("generated/webVarliklari").get().asFile

val webVarliklariniKopyala by tasks.registering(Sync::class) {
    description = "optik-okuyucu web dosyalarini APK varliklarina (assets/www) kopyalar."
    from(webKlasoru) {
        include(
            "index.html",
            "manifest.webmanifest",
            "css/**",
            "js/**",
            "icons/**",
            "vendor/**",
        )
    }
    into(File(webVarlikHedefi, "www"))
}

// Sürüm imzası (isteğe bağlı): android/keystore.properties varsa release APK imzalanır.
val imzaDosyasi = rootProject.file("keystore.properties")
val imza = Properties().apply { if (imzaDosyasi.exists()) imzaDosyasi.inputStream().use { load(it) } }

android {
    namespace = "com.optikokuyucu.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.optikokuyucu.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    signingConfigs {
        if (imzaDosyasi.exists()) {
            create("surum") {
                storeFile = rootProject.file(imza.getProperty("storeFile"))
                storePassword = imza.getProperty("storePassword")
                keyAlias = imza.getProperty("keyAlias")
                keyPassword = imza.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".deneme"
            versionNameSuffix = "-deneme"
        }
        release {
            isMinifyEnabled = false
            if (imzaDosyasi.exists()) signingConfig = signingConfigs.getByName("surum")
        }
    }

    sourceSets["main"].assets.srcDir(webVarlikHedefi)

    androidResources {
        // Büyük JS dosyaları (opencv.js) sıkıştırılmadan saklanır: açılış daha hızlı olur.
        noCompress += listOf("js", "wasm")
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        buildConfig = true
    }
}

tasks.named("preBuild") { dependsOn(webVarliklariniKopyala) }

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
