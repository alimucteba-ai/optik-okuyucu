package com.optikokuyucu.app

import android.util.Base64
import android.webkit.JavascriptInterface
import java.io.File
import java.io.FileOutputStream
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/**
 * Web sayfasının (js/android.js) çağırdığı Android işlevleri. Sayfada `window.OptikAndroid` olarak görünür.
 *
 * Dosyalar (PDF, Excel, yedek) sayfadan parça parça (base64) gelir ve önce önbelleğe yazılır;
 * böylece büyük dosyalarda bellek taşmaz. Sonra kaydedilir ya da paylaşılır.
 *
 * Not: Bu metotlar WebView'in kendi iş parçacığında çalışır, ekranla ilgili her iş aktiviteye devredilir.
 */
class AndroidKoprusu(private val aktivite: MainActivity) {

    private class Aktarim(val dosya: File, val tur: String, val akis: FileOutputStream)

    private val aktarimlar = ConcurrentHashMap<String, Aktarim>()

    @JavascriptInterface
    fun aktarimBaslat(ad: String, tur: String): String {
        val id = UUID.randomUUID().toString()
        val klasor = File(File(aktivite.cacheDir, "paylas"), id).apply { mkdirs() }
        val dosya = File(klasor, guvenliAd(ad))
        aktarimlar[id] = Aktarim(dosya, tur.ifBlank { "application/octet-stream" }, FileOutputStream(dosya))
        return id
    }

    @JavascriptInterface
    fun aktarimParca(id: String, base64: String): Boolean {
        val a = aktarimlar[id] ?: return false
        return try {
            a.akis.write(Base64.decode(base64, Base64.DEFAULT))
            true
        } catch (e: Exception) {
            aktarimIptal(id)
            false
        }
    }

    /** @param islem "kaydet" (İndirilenler klasörüne) ya da "paylas" (paylaşım menüsü) */
    @JavascriptInterface
    fun aktarimBitir(id: String, islem: String): Boolean {
        val a = aktarimlar.remove(id) ?: return false
        return try {
            a.akis.close()
            when (islem) {
                "paylas" -> aktivite.dosyaPaylas(a.dosya, a.tur)
                else -> aktivite.dosyaKaydet(a.dosya, a.tur)
            }
            true
        } catch (e: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun aktarimIptal(id: String) {
        aktarimlar.remove(id)?.let { a ->
            runCatching { a.akis.close() }
            a.dosya.parentFile?.deleteRecursively()
        }
    }

    /** Sayfayı Android yazdırma ekranıyla yazdırır (yazıcı ya da "PDF olarak kaydet"). */
    @JavascriptInterface
    fun yazdir(baslik: String) = aktivite.yazdir(baslik)

    @JavascriptInterface
    fun surum(): String = BuildConfig.VERSION_NAME

    companion object {
        fun guvenliAd(ad: String): String {
            val temiz = ad.replace(Regex("[\\\\/:*?\"<>|\\p{Cntrl}]"), "_").trim().trim('.')
            return temiz.take(120).ifBlank { "dosya" }
        }
    }
}
