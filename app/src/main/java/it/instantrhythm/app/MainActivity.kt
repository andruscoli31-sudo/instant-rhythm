package it.instantrhythm.app

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import android.window.OnBackInvokedDispatcher
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.io.IOException
import org.json.JSONArray
import org.json.JSONObject

/**
 * Contenitore Android dell'app web Instant Rhythm (schede, cartelle, Ritmo e sincronia, Respiro).
 * La pagina è in app/src/main/assets/index.html e viene servita da un indirizzo https locale,
 * così i dati salvati nel browser (localStorage) restano stabili tra un avvio e l'altro.
 */
class MainActivity : Activity() {

    private lateinit var webView: WebView
    private lateinit var root: FrameLayout

    /** Foto e video scelti in "Aiuto e feedback", da allegare all'email. Si usa solo dal thread principale. */
    private val attachments = mutableListOf<Uri>()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this)
        // La pagina sta dentro un contenitore che lascia libero lo spazio di barra di stato,
        // barra di navigazione, fotocamera e tastiera (Android 15+ disegna l'app a tutto schermo).
        root = FrameLayout(this)
        root.addView(webView, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)
        setupSystemBars()
        setupBack()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true                 // salvataggio di sessioni, cartelle e prove
            mediaPlaybackRequiresUserGesture = false // suoni del metronomo e del Respiro
            allowFileAccess = false
            allowContentAccess = false
        }
        applyTextZoom()
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            // Se il motore della pagina si chiude (poca memoria), si riapre l'app invece di andare in crash.
            // I dati sono nel telefono e la sessione in corso viene salvata ogni secondo.
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                recreate()
                return true
            }

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                assetLoader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == WebViewAssetLoader.DEFAULT_DOMAIN) return false
                // I link esterni si aprono nel browser del telefono
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, request.url))
                } catch (e: ActivityNotFoundException) {
                    Toast.makeText(this@MainActivity, "Nessun browser disponibile per aprire il link", Toast.LENGTH_LONG).show()
                }
                return true
            }
        }
        webView.addJavascriptInterface(Bridge(), "AndroidBridge")
        webView.loadUrl("https://${WebViewAssetLoader.DEFAULT_DOMAIN}/assets/index.html")
    }

    /** Barre di sistema: colori uguali alla pagina, icone leggibili, contenuto mai coperto. */
    private fun setupSystemBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            @Suppress("DEPRECATION")
            window.statusBarColor = Color.TRANSPARENT
            @Suppress("DEPRECATION")
            window.navigationBarColor = Color.TRANSPARENT
            root.setOnApplyWindowInsetsListener { v, insets ->
                val b = insets.getInsets(
                    WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime()
                )
                v.setPadding(b.left, b.top, b.right, b.bottom)
                WindowInsets.CONSUMED
            }
        }
        applyBarStyle(dark = isNight())
    }

    /** Testo grande scelto nelle impostazioni del telefono: rispettato fino al 130%, oltre le schermate di misura non ci stanno. */
    private fun applyTextZoom() {
        webView.settings.textZoom = (resources.configuration.fontScale * 100).toInt().coerceIn(100, 130)
    }

    private fun isNight(): Boolean =
        (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES

    /** dark = sfondo scuro con icone chiare (tema scuro o sezione Ritmo); altrimenti sfondo bianco, icone scure. */
    private fun applyBarStyle(dark: Boolean) {
        val bg = if (dark) Color.parseColor(if (isNight()) "#121216" else "#111116") else Color.WHITE
        root.setBackgroundColor(bg)
        window.decorView.setBackgroundColor(bg)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(if (dark) 0 else light, light)
        } else {
            @Suppress("DEPRECATION")
            window.statusBarColor = bg
            @Suppress("DEPRECATION")
            window.navigationBarColor = bg
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = if (dark) 0 else
                (View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR)
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        applyTextZoom()
        // Cambio tema con l'app aperta: External Rhythm e Respiro restano scuri anche con il tema chiaro.
        applyBarStyle(dark = darkSection || isNight())
    }

    private var darkSection = false

    /** Tasto o gesto Indietro: prima naviga dentro l'app, poi la manda in secondo piano. */
    private fun setupBack() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { handleBack() }
        }
    }

    @Deprecated("Usato solo fino ad Android 12L; dalle versioni successive vale setupBack()")
    override fun onBackPressed() {
        handleBack()
    }

    private fun handleBack() {
        webView.evaluateJavascript("(window.irBack && window.irBack()) ? 'si' : 'no'") { result ->
            if (result != "\"si\"") moveTaskToBack(true)
        }
    }

    override fun onPause() {
        webView.onPause()   // la pagina riceve "visibilitychange" e mette in pausa sessioni e metronomo
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onDestroy() {
        root.removeView(webView)
        webView.destroy()
        super.onDestroy()
    }

    /** Funzioni del telefono richiamate dalla pagina (copia/condividi ed export Excel). */
    inner class Bridge {

        @JavascriptInterface
        fun shareText(text: String) {
            // Un testo enorme (centinaia di prove) non passa da un'app all'altra e farebbe chiudere l'app: si salva come file.
            if (text.length > MAX_SHARED_TEXT) {
                val message = try {
                    "Testo molto lungo: salvato in " + save("instant-rhythm-" + System.currentTimeMillis() + ".txt", text.toByteArray(), "text/plain")
                } catch (e: Exception) {
                    "Salvataggio non riuscito"
                }
                runOnUiThread { Toast.makeText(this@MainActivity, message, Toast.LENGTH_LONG).show() }
                return
            }
            runOnUiThread {
                val send = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_TEXT, text)
                }
                try {
                    startActivity(Intent.createChooser(send, "Copia o condividi"))
                } catch (e: ActivityNotFoundException) {
                    Toast.makeText(this@MainActivity, "Nessuna app disponibile per condividere", Toast.LENGTH_LONG).show()
                }
            }
        }

        /** Vibrazione: "60" = una vibrazione di 60 ms; "70,60,70" = vibra, pausa, vibra (ms). */
        @JavascriptInterface
        fun vibrate(pattern: String) {
            try {
                val times = pattern.split(",").map { it.trim().toLong() }
                val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    (getSystemService(VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
                } else {
                    @Suppress("DEPRECATION")
                    getSystemService(VIBRATOR_SERVICE) as Vibrator
                }
                if (times.size == 1) {
                    vibrator.vibrate(VibrationEffect.createOneShot(times[0], VibrationEffect.DEFAULT_AMPLITUDE))
                } else {
                    // il primo valore del vettore Android è la pausa iniziale: 0, poi vibra/pausa alternati
                    vibrator.vibrate(VibrationEffect.createWaveform(longArrayOf(0) + times.toLongArray(), -1))
                }
            } catch (e: Exception) {
                // vibrazione non disponibile: ignorata
            }
        }

        /** La pagina segnala se è aperta la sezione Ritmo (scura): le barre di sistema si adeguano. */
        @JavascriptInterface
        fun setBars(mode: String) {
            runOnUiThread {
                darkSection = mode == "dark"
                applyBarStyle(dark = darkSection || isNight())
            }
        }

        /** Dati tecnici mostrati (e cancellabili) in fondo alle email di feedback. */
        @JavascriptInterface
        fun info(): String {
            val version = packageManager.getPackageInfo(packageName, 0).versionName
            val maker = Build.MANUFACTURER.replaceFirstChar { it.uppercase() }
            val model = if (Build.MODEL.startsWith(maker, ignoreCase = true)) Build.MODEL else "$maker ${Build.MODEL}"
            return JSONObject().put("versione", version).put("modello", model).put("android", Build.VERSION.RELEASE).toString()
        }

        @JavascriptInterface
        fun sendEmail(subject: String, body: String) {
            runOnUiThread {
                if (!composeEmail(subject, body)) webView.evaluateJavascript("window.irPostaAssente && window.irPostaAssente()", null)
            }
        }

        @JavascriptInterface
        fun pickAttachments() {
            runOnUiThread { openPicker() }
        }

        @JavascriptInterface
        fun removeAttachment(id: String) {
            runOnUiThread {
                attachments.removeAll { it.toString() == id }
                sendAttachmentsToPage()
            }
        }

        @JavascriptInterface
        fun clearAttachments() {
            runOnUiThread { attachments.clear() }
        }

        @JavascriptInterface
        fun copyText(text: String) {
            runOnUiThread {
                (getSystemService(CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("Instant Rhythm", text))
            }
        }

        /** Pagina dell'app su Google Play: nell'app Play Store, altrimenti nel browser. */
        @JavascriptInterface
        fun openStore() {
            runOnUiThread {
                for (link in listOf("market://details?id=$STORE_ID", "https://play.google.com/store/apps/details?id=$STORE_ID")) {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link)))
                        return@runOnUiThread
                    } catch (e: ActivityNotFoundException) {
                        // si prova il link successivo
                    }
                }
                Toast.makeText(this@MainActivity, "Google Play non è disponibile su questo telefono", Toast.LENGTH_LONG).show()
            }
        }

        @JavascriptInterface
        fun saveFile(name: String, base64: String, mime: String) {
            val message = try {
                val bytes = Base64.decode(base64, Base64.DEFAULT)
                "Salvato in " + save(name, bytes, mime)
            } catch (e: Exception) {
                "Salvataggio non riuscito"
            }
            runOnUiThread {
                Toast.makeText(this@MainActivity, message, Toast.LENGTH_LONG).show()
            }
        }
    }

    /** Foto e video: selettore del telefono, che non richiede alcun permesso. */
    private fun openPicker() {
        val picker = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Intent(MediaStore.ACTION_PICK_IMAGES).putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, minOf(10, MediaStore.getPickImagesMaxLimit()))
        } else null
        val documents = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/*", "video/*"))
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }
        for (intent in listOfNotNull(picker, documents)) {
            try {
                @Suppress("DEPRECATION")
                startActivityForResult(intent, REQUEST_MEDIA)
                return
            } catch (e: ActivityNotFoundException) {
                // si prova il selettore successivo
            }
        }
        Toast.makeText(this, "Nessuna app disponibile per scegliere foto e video", Toast.LENGTH_LONG).show()
    }

    @Deprecated("Activity di base, senza le librerie androidx")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_MEDIA || resultCode != RESULT_OK || data == null) return
        val clip = data.clipData
        val chosen = if (clip != null) (0 until clip.itemCount).mapNotNull { clip.getItemAt(it).uri } else listOfNotNull(data.data)
        attachments += chosen.filter { it !in attachments }
        sendAttachmentsToPage()
    }

    private fun sendAttachmentsToPage() {
        val list = JSONArray()
        for (uri in attachments) {
            var name = "File"
            var size = -1L
            try {
                contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { c ->
                    if (c.moveToFirst()) {
                        c.getString(0)?.let { name = it }
                        if (!c.isNull(1)) size = c.getLong(1)
                    }
                }
            } catch (e: Exception) {
                // nome o dimensione non disponibili: il file si allega lo stesso
            }
            list.put(JSONObject().put("id", uri.toString()).put("name", name).put("size", size).put("type", contentResolver.getType(uri) ?: "image/*"))
        }
        webView.evaluateJavascript("window.irAllegati && window.irAllegati($list)", null)
    }

    /** Apre l'app di posta con destinatario, oggetto, testo e allegati. Restituisce false se non ce n'è una. */
    private fun composeEmail(subject: String, body: String): Boolean {
        val mailto = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"))
        // Alcuni telefoni senza posta hanno un'app di sistema "azione non supportata" che risponde al posto suo.
        val mailApps = packageManager.queryIntentActivities(mailto, 0)
            .filter { it.activityInfo.packageName != "com.android.fallback" }
            .distinctBy { it.activityInfo.packageName }
        if (mailApps.isEmpty()) return false
        if (attachments.isEmpty()) {
            val link = "mailto:$FEEDBACK_EMAIL?subject=" + Uri.encode(subject) + "&body=" + Uri.encode(body)
            return openMail(Intent(Intent.ACTION_SENDTO, Uri.parse(link)), subject, body)
        }
        // Con gli allegati serve SEND, che da solo mostrerebbe anche chat e social. Si manda quindi a un'app di posta precisa.
        // (Il "selector" mailto, spesso consigliato, da Android 13 viene bloccato.)
        fun sendTo(packageName: String) = Intent(if (attachments.size == 1) Intent.ACTION_SEND else Intent.ACTION_SEND_MULTIPLE).apply {
            val kinds = attachments.map { (contentResolver.getType(it) ?: "image/*").substringBefore('/') }.distinct()
            type = if (kinds.size == 1) kinds[0] + "/*" else "*/*"
            if (attachments.size == 1) putExtra(Intent.EXTRA_STREAM, attachments[0])
            else putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(attachments))
            clipData = ClipData.newRawUri("", attachments[0]).also { c -> attachments.drop(1).forEach { c.addItem(ClipData.Item(it)) } }
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            setPackage(packageName)
        }
        val able = mailApps.filter { packageManager.resolveActivity(sendTo(it.activityInfo.packageName), 0) != null }
        val preferred = packageManager.resolveActivity(mailto, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName
        val direct = able.singleOrNull() ?: able.find { it.activityInfo.packageName == preferred }
        if (direct != null) return openMail(sendTo(direct.activityInfo.packageName), subject, body)
        if (able.isEmpty()) {
            Toast.makeText(this, "La tua app di posta non accetta allegati da altre app: aggiungili con la graffetta", Toast.LENGTH_LONG).show()
            return openMail(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:$FEEDBACK_EMAIL")), subject, body)
        }
        AlertDialog.Builder(this, if (isNight()) android.R.style.Theme_Material_Dialog_Alert else android.R.style.Theme_Material_Light_Dialog_Alert)
            .setTitle("Scrivi con")
            .setItems(able.map { it.loadLabel(packageManager) }.toTypedArray()) { _, n ->
                openMail(sendTo(able[n].activityInfo.packageName), subject, body)
            }
            .show()
        return true
    }

    private fun openMail(intent: Intent, subject: String, body: String): Boolean {
        intent.putExtra(Intent.EXTRA_EMAIL, arrayOf(FEEDBACK_EMAIL))
        intent.putExtra(Intent.EXTRA_SUBJECT, subject)
        intent.putExtra(Intent.EXTRA_TEXT, body)
        return try {
            startActivity(intent)
            true
        } catch (e: ActivityNotFoundException) {
            false
        } catch (e: SecurityException) {      // allegato non più accessibile
            Toast.makeText(this, "Un allegato non è più disponibile: scegli di nuovo i file", Toast.LENGTH_LONG).show()
            attachments.clear()
            sendAttachmentsToPage()
            true
        }
    }

    /** Salva il file nella cartella Download del telefono; restituisce dove è stato salvato. */
    private fun save(name: String, bytes: ByteArray, mime: String): String {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name)
                put(MediaStore.Downloads.MIME_TYPE, mime)
                put(MediaStore.Downloads.IS_PENDING, 1)
            }
            val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                ?: throw IOException("Impossibile creare il file")
            contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                ?: throw IOException("Impossibile scrivere il file")
            values.clear()
            values.put(MediaStore.Downloads.IS_PENDING, 0)
            contentResolver.update(uri, values, null, null)
            return "Download/$name"
        }
        val dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: filesDir
        val file = File(dir, name)
        file.writeBytes(bytes)
        return file.absolutePath
    }

    private companion object {
        const val FEEDBACK_EMAIL = "brusbrus.studio@gmail.com"
        const val STORE_ID = "com.brus_co.instantrithm"
        const val REQUEST_MEDIA = 1
        const val MAX_SHARED_TEXT = 100_000
    }
}
