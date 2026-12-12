# Instant Rhythm: app Android

Questa app contiene la versione completa: Intervallo, Gruppi di tocchi, cartelle pazienti,
Ritmo e sincronia (metronomo, sincronia, bilaterale) e Respiro.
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

- L'export Excel scarica la sua libreria da internet: senza connessione usa "Copia tutte".
- Copia e condividi aprono il menu di condivisione del telefono (WhatsApp, mail, appunti).
- Il file Excel viene salvato nella cartella Download.
