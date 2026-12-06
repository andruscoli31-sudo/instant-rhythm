# Instant Rhythm: app Android

Questa app contiene la versione completa: Intervallo, Gruppi di tocchi, cartelle pazienti,
Ritmo e sincronia (metronomo, sincronia, bilaterale) e Respiro.
La pagina dell'app è in `app/src/main/assets/index.html`.

## Generare l'APK

1. Installa Android Studio da developer.android.com/studio e avvialo una volta (accetta le impostazioni proposte).
2. File → Open → seleziona la cartella `InstantRhythmApp` → OK. Se chiede "Trust project", scegli Trust.
3. Attendi la fine della sincronizzazione (barra in basso). La prima volta scarica Gradle e l'SDK: alcuni minuti.
4. Menu Build → Build App Bundle(s) / APK(s) → Build APK(s).
5. Al termine clicca "locate" nella notifica: il file è `app/build/outputs/apk/debug/app-debug.apk`.

## Installarlo sul telefono

1. Invia `app-debug.apk` al telefono (cavo, Drive, email o WhatsApp come documento).
2. Aprilo dal telefono; se Android lo chiede, consenti l'installazione da questa origine.
3. Tocca Installa e poi Apri.

## Aggiornare l'app con una nuova versione della pagina

Sostituisci `app/src/main/assets/index.html` con il nuovo `InstantRhythm-demo.html`
(rinominandolo `index.html`), poi ripeti Build APK(s). I dati salvati restano.

## Note

- L'export Excel scarica la sua libreria da internet: senza connessione usa "Copia tutte".
- Copia e condividi aprono il menu di condivisione del telefono (WhatsApp, mail, appunti).
- Il file Excel viene salvato nella cartella Download.
