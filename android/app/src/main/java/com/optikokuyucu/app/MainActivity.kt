package com.optikokuyucu.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.provider.Settings
import android.text.InputType
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import java.io.File
import java.util.concurrent.Executors

/**
 * Optik Okuyucu'nun Android kabuğu.
 *
 * Uygulamanın kendisi (okuma, puanlama, sınıflar, raporlar) optik-okuyucu klasöründeki web
 * uygulamasıdır ve APK'nın içinde gelir; internet gerekmez. Bu aktivite onu tam ekran bir
 * WebView'de açar ve tarayıcıda olup WebView'de olmayan her şeyi Android'e bağlar:
 *  - canlı kamera izni, "Fotoğraf çek" (kamera uygulaması), "Galeriden seç" ve dosya seçme
 *  - PDF / Excel / yedek dosyasını İndirilenler'e kaydetme ve paylaşma
 *  - yazdırma, alert / confirm / prompt pencereleri, geri tuşu
 */
class MainActivity : AppCompatActivity() {

    companion object {
        const val ALAN = "appassets.androidplatform.net"
        const val ADRES = "https://$ALAN/index.html"
        private const val ASGARI_WEBVIEW = 90
        private const val TEMA_RENGI = 0xFF1F6F5C.toInt()
        private const val ARKA_PLAN = 0xFFF6F7F5.toInt()
    }

    private lateinit var kok: FrameLayout
    private lateinit var webView: WebView
    private lateinit var varlikYukleyici: WebViewAssetLoader
    private val arkaPlanIsleri = Executors.newSingleThreadExecutor()

    // ---------------- İzinler ve dosya seçme sonuçları ----------------

    private var dosyaGeriCagri: ValueCallback<Array<Uri>>? = null
    private var cekilenFoto: File? = null
    private val kameraIzniBekleyenler = mutableListOf<(Boolean) -> Unit>()
    private var depolamaIzniSonrasi: ((Boolean) -> Unit)? = null

    private val kameraIzni = registerForActivityResult(ActivityResultContracts.RequestPermission()) { verildi ->
        if (!verildi && !shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)) ayarlaraYonlendir()
        val bekleyenler = kameraIzniBekleyenler.toList()
        kameraIzniBekleyenler.clear()
        bekleyenler.forEach { it(verildi) }
    }

    private val depolamaIzni = registerForActivityResult(ActivityResultContracts.RequestPermission()) { verildi ->
        depolamaIzniSonrasi?.invoke(verildi)
        depolamaIzniSonrasi = null
    }

    private val fotoCek = registerForActivityResult(ActivityResultContracts.TakePicture()) { tamam ->
        val dosya = cekilenFoto
        cekilenFoto = null
        // Bazı kamera uygulamaları "tamam" demeden de dosyayı yazar; dosyaya bakmak daha güvenli.
        if (dosya != null && (tamam || dosya.length() > 0) && dosya.length() > 0) {
            dosyaSonucu(arrayOf(fotoUri(dosya)))
        } else {
            dosya?.delete()
            dosyaSonucu(null)
        }
    }

    private val dosyaSec = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { sonuc ->
        val veri = sonuc.data
        val uriler: Array<Uri>? = if (sonuc.resultCode == RESULT_OK && veri != null) {
            val klip = veri.clipData
            when {
                klip != null && klip.itemCount > 0 -> Array(klip.itemCount) { klip.getItemAt(it).uri }
                veri.data != null -> arrayOf(veri.data!!)
                else -> null
            }
        } else null
        dosyaSonucu(uriler)
    }

    // ---------------- Yaşam döngüsü ----------------

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        eskiGeciciDosyalariSil()

        // Uygulama tüm ekranı kullanır; durum çubuğu ve alt çubuk için boşluk bırakılır.
        WindowCompat.setDecorFitsSystemWindows(window, false)
        kok = FrameLayout(this).apply { setBackgroundColor(TEMA_RENGI) }
        setContentView(kok)
        WindowCompat.getInsetsController(window, kok).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
        ViewCompat.setOnApplyWindowInsetsListener(kok) { v, insets ->
            val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime() or WindowInsetsCompat.Type.displayCutout())
            v.setPadding(b.left, b.top, b.right, b.bottom)
            WindowInsetsCompat.CONSUMED
        }

        varlikYukleyici = WebViewAssetLoader.Builder()
            .setDomain(ALAN)
            .addPathHandler("/", WebVarlikYukleyici(this))
            .build()

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        webViewKur()
        webView.loadUrl(ADRES)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() = geriTusu(this)
        })

        webViewSurumunuDenetle()
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) webView.onResume()
    }

    override fun onPause() {
        // WebView sayfası "gizli" olur; kâğıt okutma ekranı kamerayı kendisi kapatır, dönünce yeniden açar.
        if (::webView.isInitialized) webView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        dosyaSonucu(null)
        if (::webView.isInitialized) {
            kok.removeView(webView)
            webView.destroy()
        }
        arkaPlanIsleri.shutdown()
        super.onDestroy()
    }

    // ---------------- WebView ----------------

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    private fun webViewKur() {
        webView = WebView(this).apply {
            setBackgroundColor(ARKA_PLAN)
            overScrollMode = WebView.OVER_SCROLL_NEVER
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true // localStorage
                @Suppress("DEPRECATION")
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false // canlı kamera görüntüsü kendiliğinden oynasın
                allowFileAccess = false
                allowContentAccess = true // seçilen fotoğraf / Excel dosyalarını okuyabilmek için
                javaScriptCanOpenWindowsAutomatically = false
                setSupportMultipleWindows(false)
                builtInZoomControls = false
                displayZoomControls = false
                setSupportZoom(false)
                loadWithOverviewMode = true
                useWideViewPort = true
                cacheMode = android.webkit.WebSettings.LOAD_NO_CACHE
            }
            addJavascriptInterface(AndroidKoprusu(this@MainActivity), "OptikAndroid")
            webViewClient = SayfaIstemcisi()
            webChromeClient = TarayiciIstemcisi()
            setDownloadListener { url, _, _, _, _ ->
                // blob: indirmeleri js/android.js yakalar; başka bir bağlantı gelirse tarayıcıda açılır.
                if (url.startsWith("http")) disaridaAc(Uri.parse(url))
            }
        }
        kok.addView(webView, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    }

    private inner class SayfaIstemcisi : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
            varlikYukleyici.shouldInterceptRequest(request.url)

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val uri = request.url
            if (uri.host == ALAN) return false
            disaridaAc(uri)
            return true
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            // Görüntü işleme sırasında bellek yetmezse WebView çökebilir: uygulamayı kapatmadan yeniden kur.
            kok.removeView(webView)
            webView.destroy()
            webViewKur()
            webView.loadUrl(ADRES)
            Toast.makeText(this@MainActivity, "Uygulama yeniden başlatıldı (bellek yetersiz kaldı).", Toast.LENGTH_LONG).show()
            return true
        }
    }

    private inner class TarayiciIstemcisi : WebChromeClient() {

        // Canlı kamera (getUserMedia)
        override fun onPermissionRequest(request: PermissionRequest) {
            runOnUiThread {
                val kamera = request.resources.filter { it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }.toTypedArray()
                if (request.origin.host != ALAN || kamera.isEmpty()) {
                    request.deny()
                    return@runOnUiThread
                }
                kameraIzniIste { verildi -> if (verildi) request.grant(kamera) else request.deny() }
            }
        }

        // <input type="file">: fotoğraf çek, galeriden seç, Excel/CSV/yedek dosyası seç
        override fun onShowFileChooser(
            view: WebView,
            geriCagri: ValueCallback<Array<Uri>>,
            parametreler: WebChromeClient.FileChooserParams,
        ): Boolean {
            dosyaSonucu(null) // yarım kalan önceki seçim
            dosyaGeriCagri = geriCagri
            val turler = parametreler.acceptTypes
                .flatMap { it.split(',') }
                .map { it.trim().lowercase() }
                .filter { it.isNotEmpty() }
            val sadeceResim = turler.isNotEmpty() && turler.all { it.startsWith("image/") }
            val coklu = parametreler.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE

            if (parametreler.isCaptureEnabled && sadeceResim) {
                kameraIzniIste { verildi -> if (verildi) kameraUygulamasiniAc() else dosyaSeciciyiAc(true, coklu) }
            } else {
                dosyaSeciciyiAc(sadeceResim, coklu)
            }
            return true
        }

        override fun onJsAlert(view: WebView, url: String, mesaj: String, sonuc: JsResult): Boolean {
            AlertDialog.Builder(this@MainActivity)
                .setMessage(mesaj)
                .setPositiveButton("Tamam") { _, _ -> sonuc.confirm() }
                .setOnCancelListener { sonuc.confirm() }
                .show()
            return true
        }

        override fun onJsConfirm(view: WebView, url: String, mesaj: String, sonuc: JsResult): Boolean {
            AlertDialog.Builder(this@MainActivity)
                .setMessage(mesaj)
                .setPositiveButton("Evet") { _, _ -> sonuc.confirm() }
                .setNegativeButton("Vazgeç") { _, _ -> sonuc.cancel() }
                .setOnCancelListener { sonuc.cancel() }
                .show()
            return true
        }

        override fun onJsPrompt(view: WebView, url: String, mesaj: String, varsayilan: String?, sonuc: JsPromptResult): Boolean {
            val kutu = EditText(this@MainActivity).apply {
                setText(varsayilan ?: "")
                setSelection(text.length)
                inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
                isSingleLine = true
            }
            val kenar = (20 * resources.displayMetrics.density).toInt()
            val kap = FrameLayout(this@MainActivity).apply {
                setPadding(kenar, kenar / 2, kenar, 0)
                addView(kutu)
            }
            AlertDialog.Builder(this@MainActivity)
                .setMessage(mesaj)
                .setView(kap)
                .setPositiveButton("Tamam") { _, _ -> sonuc.confirm(kutu.text.toString()) }
                .setNegativeButton("Vazgeç") { _, _ -> sonuc.cancel() }
                .setOnCancelListener { sonuc.cancel() }
                .show()
            return true
        }

        override fun onConsoleMessage(m: ConsoleMessage): Boolean {
            if (BuildConfig.DEBUG) android.util.Log.d("OptikWeb", "${m.message()} (${m.sourceId()}:${m.lineNumber()})")
            return true
        }
    }

    // ---------------- Geri tuşu ----------------

    private fun geriTusu(geri: OnBackPressedCallback) {
        // Önce açık pencere varsa onu kapat, yoksa önceki ekrana dön, en sonda uygulamadan çık.
        webView.evaluateJavascript("window.__androidGeri ? window.__androidGeri() : false") { sonuc ->
            when {
                sonuc == "true" -> Unit
                webView.canGoBack() -> webView.goBack()
                else -> {
                    geri.isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                    geri.isEnabled = true
                }
            }
        }
    }

    // ---------------- Kamera ve dosya seçme ----------------

    private fun kameraIzniIste(sonra: (Boolean) -> Unit) {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            sonra(true)
            return
        }
        kameraIzniBekleyenler += sonra
        if (kameraIzniBekleyenler.size == 1) kameraIzni.launch(Manifest.permission.CAMERA)
    }

    private fun ayarlaraYonlendir() {
        AlertDialog.Builder(this)
            .setTitle("Kamera izni kapalı")
            .setMessage("Kâğıtları kamerayla okutmak için kamera izni gerekir. Ayarlar → İzinler → Kamera bölümünden izin verebilirsiniz.\n\nİzin vermeden de \"Galeriden seç\" ile okutabilirsiniz.")
            .setPositiveButton("Ayarları aç") { _, _ ->
                startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
            }
            .setNegativeButton("Kapat", null)
            .show()
    }

    private fun kameraUygulamasiniAc() {
        val klasor = File(cacheDir, "fotograflar").apply { mkdirs() }
        val dosya = File(klasor, "kagit-${System.currentTimeMillis()}.jpg")
        cekilenFoto = dosya
        try {
            fotoCek.launch(fotoUri(dosya))
        } catch (e: ActivityNotFoundException) {
            cekilenFoto = null
            Toast.makeText(this, "Kamera uygulaması bulunamadı. Galeriden seçebilirsiniz.", Toast.LENGTH_LONG).show()
            dosyaSeciciyiAc(true, false)
        }
    }

    private fun dosyaSeciciyiAc(sadeceResim: Boolean, coklu: Boolean) {
        // Excel, CSV ve yedek (.json) dosyaları telefonlarda farklı türlerle kayıtlı olabilir;
        // bu yüzden onlar için tüm dosyalar gösterilir, uygun olup olmadığına uygulama karar verir.
        val niyet = Intent(Intent.ACTION_GET_CONTENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = if (sadeceResim) "image/*" else "*/*"
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, coklu)
        }
        try {
            dosyaSec.launch(Intent.createChooser(niyet, if (sadeceResim) "Fotoğraf seç" else "Dosya seç"))
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(this, "Dosya seçecek uygulama bulunamadı.", Toast.LENGTH_LONG).show()
            dosyaSonucu(null)
        }
    }

    private fun dosyaSonucu(uriler: Array<Uri>?) {
        dosyaGeriCagri?.onReceiveValue(uriler)
        dosyaGeriCagri = null
    }

    private fun fotoUri(dosya: File): Uri = FileProvider.getUriForFile(this, "$packageName.dosyalar", dosya)

    // ---------------- Kaydetme, paylaşma, yazdırma (AndroidKoprusu çağırır) ----------------

    /** Dosyayı İndirilenler › Optik Okuyucu klasörüne kaydeder. */
    fun dosyaKaydet(gecici: File, tur: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            arkaPlanIsleri.execute {
                val uri = runCatching { mediaStoreyeKaydet(gecici, tur) }.getOrNull()
                runOnUiThread { kaydetmeSonucu(uri, gecici, tur) }
            }
            return
        }
        runOnUiThread {
            val izinVar = ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) ==
                PackageManager.PERMISSION_GRANTED
            val kaydet = {
                arkaPlanIsleri.execute {
                    val uri = runCatching { eskiYontemleKaydet(gecici) }.getOrNull()
                    runOnUiThread { kaydetmeSonucu(uri, gecici, tur) }
                }
            }
            if (izinVar) {
                kaydet()
            } else {
                depolamaIzniSonrasi = { verildi ->
                    if (verildi) kaydet() else {
                        Toast.makeText(this, "Kaydetme izni verilmedi; dosyayı paylaşarak kaydedebilirsiniz.", Toast.LENGTH_LONG).show()
                        dosyaPaylas(gecici, tur)
                    }
                }
                depolamaIzni.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
            }
        }
    }

    @androidx.annotation.RequiresApi(Build.VERSION_CODES.Q)
    private fun mediaStoreyeKaydet(gecici: File, tur: String): Uri {
        val degerler = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, gecici.name)
            put(MediaStore.Downloads.MIME_TYPE, tur)
            put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/Optik Okuyucu")
            put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val cozumleyici = contentResolver
        val uri = cozumleyici.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, degerler)
            ?: error("İndirilenler klasörüne yazılamadı")
        try {
            cozumleyici.openOutputStream(uri)!!.use { cikis -> gecici.inputStream().use { it.copyTo(cikis) } }
            degerler.clear()
            degerler.put(MediaStore.Downloads.IS_PENDING, 0)
            cozumleyici.update(uri, degerler, null, null)
        } catch (e: Exception) {
            cozumleyici.delete(uri, null, null)
            throw e
        }
        return uri
    }

    @Suppress("DEPRECATION")
    private fun eskiYontemleKaydet(gecici: File): Uri {
        val klasor = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Optik Okuyucu")
        klasor.mkdirs()
        val ad = gecici.nameWithoutExtension
        val uzanti = gecici.extension.let { if (it.isEmpty()) "" else ".$it" }
        var hedef = File(klasor, gecici.name)
        var n = 1
        while (hedef.exists()) hedef = File(klasor, "$ad (${n++})$uzanti")
        gecici.copyTo(hedef)
        MediaScannerConnection.scanFile(this, arrayOf(hedef.absolutePath), null, null)
        return FileProvider.getUriForFile(this, "$packageName.dosyalar", hedef)
    }

    private fun kaydetmeSonucu(uri: Uri?, gecici: File, tur: String) {
        if (isFinishing || isDestroyed) return
        if (uri == null) {
            AlertDialog.Builder(this)
                .setMessage("Dosya kaydedilemedi. Paylaşım menüsünden Drive'a, e-postaya ya da başka bir uygulamaya gönderebilirsiniz.")
                .setPositiveButton("Paylaş") { _, _ -> dosyaPaylas(gecici, tur) }
                .setNegativeButton("Kapat", null)
                .show()
            return
        }
        AlertDialog.Builder(this)
            .setTitle("Dosya kaydedildi")
            .setMessage("\"${gecici.name}\"\nİndirilenler › Optik Okuyucu klasörüne kaydedildi.")
            .setPositiveButton("Aç") { _, _ -> dosyayiAc(uri, tur) }
            .setNeutralButton("Paylaş") { _, _ -> dosyaPaylas(gecici, tur) }
            .setNegativeButton("Tamam", null)
            .show()
    }

    private fun dosyayiAc(uri: Uri, tur: String) {
        val niyet = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, tur)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        try {
            startActivity(niyet)
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(this, "Bu dosyayı açacak bir uygulama yok. Dosyalar uygulamasından ulaşabilirsiniz.", Toast.LENGTH_LONG).show()
        }
    }

    /** Dosyayı Android paylaşım menüsüyle gönderir (WhatsApp, Drive, e-posta…). */
    fun dosyaPaylas(dosya: File, tur: String) {
        runOnUiThread {
            val uri = FileProvider.getUriForFile(this, "$packageName.dosyalar", dosya)
            val niyet = Intent(Intent.ACTION_SEND).apply {
                type = tur
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_TITLE, dosya.name)
                clipData = ClipData.newRawUri(dosya.name, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            try {
                startActivity(Intent.createChooser(niyet, dosya.name))
            } catch (e: ActivityNotFoundException) {
                Toast.makeText(this, "Paylaşacak uygulama bulunamadı.", Toast.LENGTH_LONG).show()
            }
        }
    }

    /** Cevap kâğıdını Android yazdırma ekranıyla yazdırır (yazıcı ya da "PDF olarak kaydet"). */
    fun yazdir(baslik: String) {
        runOnUiThread {
            val yazdirma = getSystemService(PRINT_SERVICE) as PrintManager
            val ad = baslik.ifBlank { getString(R.string.app_name) }
            val nitelikler = PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .setColorMode(PrintAttributes.COLOR_MODE_MONOCHROME)
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                .build()
            yazdirma.print(ad, webView.createPrintDocumentAdapter(ad), nitelikler)
        }
    }

    // ---------------- Yardımcılar ----------------

    private fun disaridaAc(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(this, "Bağlantı açılamadı.", Toast.LENGTH_SHORT).show()
        }
    }

    /** Önceki açılışlardan kalan geçici fotoğraf ve paylaşım dosyalarını siler. */
    private fun eskiGeciciDosyalariSil() {
        val sinir = System.currentTimeMillis() - 6 * 60 * 60 * 1000L
        listOf("fotograflar", "paylas").forEach { ad ->
            File(cacheDir, ad).listFiles()?.forEach { if (it.lastModified() < sinir) it.deleteRecursively() }
        }
        // Önceki sürümlerden kalan yeniden sıkıştırılmış varlıklar (bkz. WebVarlikYukleyici)
        File(cacheDir, "gz-varliklar").listFiles()?.forEach {
            if (it.name != BuildConfig.VERSION_CODE.toString()) it.deleteRecursively()
        }
    }

    /** Çok eski "Android System WebView" sürümlerinde uygulama düzgün çalışmaz; güncellemeyi önerir. */
    private fun webViewSurumunuDenetle() {
        val paket = WebViewCompat.getCurrentWebViewPackage(this) ?: return
        val ana = paket.versionName?.substringBefore('.')?.toIntOrNull() ?: return
        if (ana >= ASGARI_WEBVIEW) return
        AlertDialog.Builder(this)
            .setTitle("Güncelleme gerekli")
            .setMessage("Telefonunuzdaki \"Android System WebView\" çok eski (sürüm $ana). Uygulamanın düzgün çalışması için Play Store'dan güncelleyin.")
            .setPositiveButton("Play Store'u aç") { _, _ ->
                disaridaAc(Uri.parse("market://details?id=${paket.packageName}"))
            }
            .setNegativeButton("Sonra", null)
            .show()
    }
}
