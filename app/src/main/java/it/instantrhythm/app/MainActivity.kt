package it.instantrhythm.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.MediaStore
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

/**
 * Contenitore Android dell'app web Instant Rhythm (schede, cartelle, Ritmo e sincronia, Respiro).
 * La pagina è in app/src/main/assets/index.html e viene servita da un indirizzo https locale,
 * così i dati salvati nel browser (localStorage) restano stabili tra un avvio e l'altro.
 */
class MainActivity : Activity() {

    private lateinit var webView: WebView
    private lateinit var root: FrameLayout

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
            textZoom = 100
        }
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
                    // nessuna app può aprire il link: lo ignoriamo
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
        applyBarStyle(dark = isNight())   // cambio tema chiaro/scuro con l'app aperta
    }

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
        webView.destroy()
        super.onDestroy()
    }

    /** Funzioni del telefono richiamate dalla pagina (copia/condividi ed export Excel). */
    inner class Bridge {

        @JavascriptInterface
        fun shareText(text: String) {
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

        /** true se l'app è stata aggiornata almeno una volta, false se è la prima installazione. */
        @JavascriptInterface
        fun isUpdated(): Boolean = try {
            val info = packageManager.getPackageInfo(packageName, 0)
            info.lastUpdateTime > info.firstInstallTime
        } catch (e: Exception) {
            false
        }

        /** La pagina segnala se è aperta la sezione Ritmo (scura): le barre di sistema si adeguano. */
        @JavascriptInterface
        fun setBars(mode: String) {
            runOnUiThread { applyBarStyle(dark = mode == "dark" || isNight()) }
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
}
