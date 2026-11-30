package com.optikokuyucu.app

import android.content.Context
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import java.io.IOException

/**
 * Web uygulamasının dosyalarını APK içindeki assets/www klasöründen verir.
 *
 * Sayfa https://appassets.androidplatform.net/ adresinden açılır. Bu adres "güvenli bağlam"
 * sayıldığı için canlı kamera (getUserMedia), IndexedDB ve ES modülleri tarayıcıdaki gibi çalışır;
 * hiçbir dosya internetten indirilmez.
 */
class WebVarlikYukleyici(private val context: Context) : WebViewAssetLoader.PathHandler {

    override fun handle(path: String): WebResourceResponse? {
        var yol = path.substringBefore('?').substringBefore('#').trimStart('/')
        if (yol.isEmpty() || yol.endsWith("/")) yol += "index.html"
        if (yol.split('/').any { it == ".." }) return bulunamadi()

        return try {
            val akis = context.assets.open("www/$yol")
            val tur = mimeTuru(yol)
            val karakterSeti = if (metinMi(tur)) "utf-8" else null
            WebResourceResponse(tur, karakterSeti, akis).apply {
                responseHeaders = mapOf(
                    "Cache-Control" to "no-cache",
                    "X-Content-Type-Options" to "nosniff",
                )
            }
        } catch (e: IOException) {
            bulunamadi()
        }
    }

    private fun bulunamadi() = WebResourceResponse(
        "text/plain", "utf-8", 404, "Not Found", emptyMap(),
        ByteArrayInputStream("Bulunamadı".toByteArray()),
    )

    private fun metinMi(tur: String) =
        tur.startsWith("text/") || tur.endsWith("javascript") || tur.endsWith("json") || tur.endsWith("+xml")

    private fun mimeTuru(yol: String): String = when (yol.substringAfterLast('.', "").lowercase()) {
        "html", "htm" -> "text/html"
        "js", "mjs" -> "text/javascript"
        "css" -> "text/css"
        "json" -> "application/json"
        "webmanifest" -> "application/manifest+json"
        "svg" -> "image/svg+xml"
        "png" -> "image/png"
        "jpg", "jpeg" -> "image/jpeg"
        "webp" -> "image/webp"
        "gif" -> "image/gif"
        "ico" -> "image/x-icon"
        "wasm" -> "application/wasm"
        "woff2" -> "font/woff2"
        "woff" -> "font/woff"
        "ttf" -> "font/ttf"
        "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        "csv" -> "text/csv"
        "pdf" -> "application/pdf"
        else -> "application/octet-stream"
    }
}
