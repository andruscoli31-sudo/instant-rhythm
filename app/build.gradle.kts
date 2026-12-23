plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "it.instantrhythm.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.brus_co.instantrithm"
        minSdk = 26
        targetSdk = 36
        versionCode = 6
        versionName = "1.1"
    }

    // Chiave di prova (solo per l'APK da installare a mano): gli aggiornamenti si installano sopra senza perdere i dati.
    // NON è la chiave del Play Store: il bundle .aab per Google Play esce senza firma e va firmato con la chiave di caricamento,
    // che non sta in questo repository.
    signingConfigs {
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isDebuggable = false
        }
    }

    lint {
        abortOnError = false   // il rapporto viene salvato tra gli artifact senza fermare la compilazione
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.11.0")
}
