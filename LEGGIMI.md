# Instant Rhythm: app Android

Questa app contiene la versione completa: Intervallo e Internal Rhythm (gruppi di tocchi) con training
della stabilità ritmica, cartelle pazienti, External Rhythm (Ritmo e sincronia: metronomo, sincronia, bilaterali) e Respiro.
La pagina dell'app è in `app/src/main/assets/index.html`.

## Generare l'APK

1. Installa Android Studio da developer.android.com/studio e avvialo una volta (accetta le impostazioni proposte).
2. File → Open → seleziona la cartella del repository → OK. Se chiede "Trust project", scegli Trust.
3. Attendi la fine della sincronizzazione (barra in basso). La prima volta scarica Gradle e l'SDK: alcuni minuti.
4. Menu Build → Build App Bundle(s) / APK(s) → Build APK(s).
5. Al termine clicca "locate" nella notifica: il file è `app/build/outputs/apk/debug/app-debug.apk`.

## Installarlo sul telefono

1. Invia `app-debug.apk` al telefono (cavo, Drive, email o WhatsApp come documento).
2. Aprilo dal telefono; se Android lo chiede, consenti l'installazione da questa origine.
3. Tocca Installa e poi Apri.

## Struttura del repository

- `index.html` (radice): la pagina web, pubblicata con GitHub Pages.
- `app/src/main/assets/index.html`: la stessa pagina, usata dall'app Android. **Le due copie devono essere identiche**: dopo ogni modifica copia il file (`cp index.html app/src/main/assets/index.html`); la compilazione si ferma se sono diverse.
- `app/src/main/java/...`: il contenitore Android (WebView, condivisione, salvataggio file, vibrazione).
- `.github/workflows/build-apk.yml`: compila l'APK a ogni push su `main` e lo pubblica nelle Releases.

## Link web (GitHub Pages)

Settings → Pages → Source: **Deploy from a branch**, branch `main`, cartella `/ (root)`.
Indirizzo: `https://andruscoli31-sudo.github.io/instant-rhythm/`.

## Aggiornare l'app

Modifica `index.html`, copialo in `app/src/main/assets/index.html` e fai push su `main`: APK e link web si aggiornano da soli.
I dati salvati restano.

## Note

- L'export Excel funziona senza internet: la libreria è il file `xlsx.full.min.js` (radice e assets, devono coincidere).
- L'app non ha il permesso INTERNET: tutto resta sul telefono.
- Copia e condividi aprono il menu di condivisione del telefono (WhatsApp, mail, appunti).
- Il file Excel viene salvato nella cartella Download.

## Google Play

- Ogni compilazione pubblica nelle Releases anche `instant-rhythm-play-NON-FIRMATO.aab`.
- Prima di caricarlo su Play Console va firmato con la **chiave di caricamento** (`instant-rhythm-upload.jks`),
  che NON sta in questo repository e va conservata in un posto sicuro insieme alla sua password:
  `jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore instant-rhythm-upload.jks file.aab upload`
- A ogni nuova versione aumenta `versionCode` e `versionName` in `app/build.gradle.kts` e aggiungi una voce in cima a `NEWS`
  in `index.html` con lo stesso numero di versione: è la schermata "Novità" che appare una volta dopo l'aggiornamento.
- Informativa sulla privacy: `privacy.html` (con GitHub Pages: `https://andruscoli31-sudo.github.io/instant-rhythm/privacy.html`).
- La versione del Play Store ha una firma diversa dall'APK di prova: per passare dall'una all'altra bisogna disinstallare,
  e i dati salvati sul telefono si perdono. Prima esporta o copia ciò che serve.
