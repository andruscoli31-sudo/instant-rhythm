  // ---------- Pagine: Impostazioni e Aiuto e feedback ----------
  const POSTA = "brusbrus.studio@gmail.com", PACCHETTO = "com.brus_co.instantrithm";
  const PRIVACY = "https://andruscoli31-sudo.github.io/instant-rhythm/privacy.html";
  const CONTATTI = {
    problema: { titolo: "Segnala un problema", breve: "Qualcosa non funziona come dovrebbe", oggetto: "[InstantRhythm - Problema]", icona: "bug", tinta: "#ffab91",
      testo: "Scrivi che cosa stavi facendo, che cosa è successo e che cosa ti aspettavi. Uno screenshot aiuta molto." },
    idea: { titolo: "Suggerisci un'idea", breve: "Una funzione o una prova che vorresti", oggetto: "[InstantRhythm - Idea]", icona: "idea", tinta: "#ffe082",
      testo: "Racconta che cosa vorresti fare con l'app e in quale situazione ti servirebbe." },
    domanda: { titolo: "Fai una domanda", breve: "Un dubbio su come funziona", oggetto: "[InstantRhythm - Domanda]", icona: "domanda", tinta: "#90cdff",
      testo: "Scrivi pure la tua domanda. Prima dai un'occhiata alle domande frequenti: forse la risposta c'è già." },
    feedback: { titolo: "Invia feedback", breve: "Che cosa ti piace e che cosa no", oggetto: "[InstantRhythm - Feedback]", icona: "posta", tinta: "#a5e0a9",
      testo: "Dicci come ti trovi con l'app: che cosa ti è utile e che cosa cambieresti." }
  };
  const FAQ = [
    ["Perché il numero resta su «--»?", "Il primo valore compare solo quando c'è qualcosa da misurare. In Intervallo servono due tocchi. In Internal Rhythm deve completarsi un gruppo: con la soglia a 2 il numero arriva al terzo tocco, con la soglia a 4 al quinto. Se leggi «In pausa», premi RIPRENDI: in pausa i tocchi non contano."],
    ["Come rivedo le istruzioni di una prova?", "Apri la prova e premi il pulsante «?» in alto. Da Impostazioni puoi anche farle ricomparire tutte al prossimo utilizzo."],
    ["Che cos'è la stabilità ritmica?", "I primi battiti fissano il tuo ritmo di riferimento, che è la loro media. Da lì in poi ogni intervallo viene confrontato con quel ritmo: se te ne allontani più della tolleranza, in percentuale, lo schermo lampeggia di rosso. Puoi cambiare tolleranza e numero di battiti iniziali, oppure spegnere il controllo."],
    ["Quando un tocco è giusto in External Rhythm?", "Quando cade entro la tolleranza impostata, prima o dopo il battito, ed è l'unico su quel battito. Con 200 ms, per esempio, va bene da 200 ms prima a 200 ms dopo. Il verde arriva un attimo dopo il tocco perché l'app aspetta di sapere che non ne arrivi un secondo."],
    ["Che cosa vuol dire «Modo non corretto»?", "Nella Bilaterale reciproca le mani si alternano: un battito con la destra, il successivo con la sinistra. Se tocchi tutte e due sullo stesso battito compare «Modo non corretto» e quel battito non conta tra i giusti."],
    ["E se salto un battito nella Bilaterale reciproca?", "L'alternanza va avanti lo stesso: il lato da toccare è quello con la cornice gialla. Per ripartire dalla mano che vuoi premi «Ricomincia l'alternanza»."],
    ["Con le cuffie Bluetooth risulto sempre in ritardo", "Le cuffie senza fili fanno sentire il suono più tardi. L'app corregge il ritardo comunicato dal telefono, ma non tutti i modelli lo comunicano bene. Per misure precise usa l'altoparlante o cuffie con il filo."],
    ["Non sento il metronomo", "Alza il volume multimediale del telefono mentre il metronomo è acceso. Poi apri Regola e controlla il volume dell'app e che i tempi non siano su Silenzio: sono i cerchi tratteggiati."],
    ["Perché la prova si è fermata da sola?", "Quando esci dall'app, arriva una chiamata o si spegne lo schermo, le misure vanno in pausa e il metronomo si ferma. Così il tempo passato fuori non falsa i risultati."],
    ["Come divido le misure per paziente?", "Crea una cartella dalla schermata iniziale, meglio con un codice o le iniziali. Poi, nella misura, scegli la cartella in basso a sinistra: le sessioni verranno salvate lì. Le prove di External Rhythm restano invece tutte insieme in Dati e statistiche."],
    ["Come esporto i risultati?", "Da External Rhythm, in Dati e statistiche, puoi esportare un file Excel o copiare tutto. Le sessioni di Intervallo e Internal Rhythm si copiano come testo dal pulsante Statistiche."],
    ["Dove sono salvati i miei dati?", () => androidBridge() ? "Solo su questo telefono: l'app non ha accesso a internet. Se la disinstalli o ne cancelli i dati, le misure si perdono, quindi prima esporta ciò che ti serve." : "Solo in questo browser. Se cancelli i dati di navigazione, o usi una finestra in incognito, le misure si perdono: esporta ciò che ti serve."]
  ];

  let pagine = [];                                       // percorso aperto, per esempio ["impostazioni", "aiuto", "problema"]
  let allegati = [], postaAssente = false, spiaPosta = null;
  function apriPagina(p) { pausaTutto(); pagine.push(p); postaAssente = false; render(); }
  function chiudiPagina() { pagine.pop(); postaAssente = false; clearTimeout(spiaPosta); render(); }

  // Dati tecnici aggiunti in fondo all'email. Nell'app li dà il telefono; sul web si ricavano dal browser.
  let dispositivo = { versione: VERSIONE + " (demo web)", modello: "non disponibile", android: "non disponibile" };
  (function () {
    const AB = androidBridge();
    try { if (AB && AB.info) { dispositivo = JSON.parse(AB.info()); return; } } catch (e) {}
    const ua = navigator.userAgent, a = ua.match(/Android ([\d.]+)(?:; ([^;)]+))?/), ios = ua.match(/(iPhone|iPad).*?OS ([\d_]+)/);
    const altro = ios ? "iOS " + ios[2].replace(/_/g, ".") : (/Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "sistema sconosciuto");
    if (a) { dispositivo.android = a[1]; if (a[2] && a[2] !== "K") dispositivo.modello = a[2].replace(/ Build.*/, ""); }
    else { dispositivo.modello = ios ? ios[1] : "computer"; dispositivo.android = "nessuna (" + altro + ")"; }
    const uad = navigator.userAgentData;
    if (a && uad && uad.getHighEntropyValues) uad.getHighEntropyValues(["model", "platformVersion"]).then(v => {
      if (v.model) dispositivo.modello = v.model;
      if (v.platformVersion) dispositivo.android = v.platformVersion.replace(/(\.0)+$/, "");
      if (CONTATTI[pagine[pagine.length - 1]]) render();
    }).catch(() => {});
  })();
  const righeTecniche = () => [["Versione dell'app", dispositivo.versione], ["Modello del telefono", dispositivo.modello], ["Versione di Android", dispositivo.android]];
  const corpoEmail = () => "\n\n\n\n----------\n" + righeTecniche().map(([k, v]) => k + ": " + v).join("\n") + "\n";

  function scriviEmail(tipo) {
    const c = CONTATTI[tipo], AB = androidBridge();
    postaAssente = false;
    if (AB && AB.sendEmail) { AB.sendEmail(c.oggetto, corpoEmail()); return; }    // se manca un'app di posta risponde con irPostaAssente
    const a = el("a", { href: "mailto:" + POSTA + "?subject=" + encodeURIComponent(c.oggetto) + "&body=" + encodeURIComponent(corpoEmail().replace(/\n/g, "\r\n")) });
    // Il browser non dice se esiste un'app di posta: se la pagina resta in primo piano, si mostra l'indirizzo.
    const uscita = () => clearTimeout(spiaPosta);
    window.addEventListener("blur", uscita, { once: true });
    clearTimeout(spiaPosta);
    spiaPosta = setTimeout(() => { window.removeEventListener("blur", uscita); if (!document.hidden) window.irPostaAssente(); }, 1800);
    document.body.appendChild(a); a.click(); a.remove();
  }
  window.irPostaAssente = () => {
    if (!CONTATTI[pagine[pagine.length - 1]]) return;
    postaAssente = true; render();
    const n = document.querySelector(".manca-posta");
    if (n) n.scrollIntoView({ block: "center" });
  };
  window.irAllegati = lista => { allegati = lista; if (CONTATTI[pagine[pagine.length - 1]]) render(); };
  function copiaIndirizzo() {
    const AB = androidBridge();
    if (AB && AB.copyText) { AB.copyText(POSTA); toast("Indirizzo copiato"); return; }
    copyText(POSTA);
  }
  function apriEsterno(url) {
    if (androidBridge()) { location.href = url; return; }         // il contenitore Android lo passa al browser del telefono
    window.open(url, "_blank", "noopener");
  }
  function valuta() {
    const AB = androidBridge();
    if (AB && AB.openStore) AB.openStore(); else apriEsterno("https://play.google.com/store/apps/details?id=" + PACCHETTO);
  }

  const MB = 1024 * 1024;
  const peso = b => (b <= 0 ? "dimensione sconosciuta" : b < MB ? Math.max(1, Math.round(b / 1024)) + " KB" : (b / MB).toFixed(1).replace(".", ",") + " MB");

  function voce(icona, tinta, titolo, sotto, onclick, fine) {
    return el("button", { class: "voce", onclick }, [
      el("span", { class: "tondo", style: { "--t": tinta } }, [ic(icona)]),
      el("span", { class: "txtv" }, [document.createTextNode(titolo), sotto ? el("small", { text: sotto }) : null]),
      fine === false ? null : ic(fine || "avanti")
    ]);
  }
  const gruppo = t => el("div", { class: "gruppo-t", role: "heading", "aria-level": "2", text: t });

  function renderPagina() {
    const p = pagine[pagine.length - 1], c = CONTATTI[p];
    const titolo = c ? c.titolo : { impostazioni: "Impostazioni", aiuto: "Aiuto e feedback", faq: "Domande frequenti" }[p];
    const corpo = c ? paginaContatto(p, c) : { impostazioni: paginaImpostazioni, aiuto: paginaAiuto, faq: paginaFaq }[p]();
    const h = el("h1", { text: titolo, tabindex: "-1" });
    const n = el("div", { class: "pagina", "data-pagina": p }, [
      el("div", { class: "pag-barra" }, [el("button", { class: "iconbtn", "aria-label": "Indietro", onclick: chiudiPagina }, [ic("indietro")]), h]),
      el("div", { class: "pag-corpo" }, corpo)
    ]);
    return n;
  }
  function paginaImpostazioni() {
    const segnali = { none: "nessun segnale", sound: "suono", vibration: "vibrazione", both: "suono e vibrazione" };
    const riga = i => {
      const s = sections[i], c = s.settings, dec = c.decimals === 1 ? "1 decimale" : c.decimals + " decimali";
      return voce(s.mode, i ? "#a5e0a9" : "#ffe082", MODES[i].label, (i ? "Gruppi di " + c.threshold + " tocchi, " : "") + dec + ", " + segnali[c.feedback], () => { selected = i; overlay = { type: "settings" }; render(); });
    };
    return [
      gruppo("Misure"), riga(0), riga(1),
      gruppo("Istruzioni"),
      voce("ripeti", "#d6c4ff", "Mostra di nuovo le istruzioni", "Ricompaiono alla prossima apertura di ogni prova", () => { Guida.azzera(); toast("Le istruzioni ricompariranno in ogni prova"); }, false),
      gruppo("Assistenza"),
      voce("aiuto", "#90cdff", "Aiuto e feedback", "Domande frequenti, segnalazioni e idee", () => apriPagina("aiuto")),
      gruppo("Informazioni"),
      voce("scudo", "#b2dfdb", "Informativa sulla privacy", "Si apre nel browser", () => apriEsterno(androidBridge() ? PRIVACY : "privacy.html"), "esci"),
      el("div", { class: "voce", style: { cursor: "default" } }, [el("span", { class: "tondo", style: { "--t": "#e0dbe8" } }, [ic("info")]), el("span", { class: "txtv" }, [document.createTextNode("Versione dell'app"), el("small", { text: dispositivo.versione })])])
    ];
  }
  function paginaAiuto() {
    return [
      gruppo("Trova una risposta"),
      voce("faq", "#d6c4ff", "Domande frequenti", "Come funzionano prove, colori e dati", () => apriPagina("faq")),
      gruppo("Contattaci"),
      ...Object.entries(CONTATTI).map(([k, c]) => voce(c.icona, c.tinta, c.titolo, c.breve, () => { allegati = []; try { const AB = androidBridge(); if (AB && AB.clearAttachments) AB.clearAttachments(); } catch (e) {} apriPagina(k); })),
      gruppo("Sostieni l'app"),
      voce("stella", "#ffd54f", "Valuta l'app", "Apre la pagina di Google Play", valuta, "esci")
    ];
  }
  function paginaFaq() {
    return [
      ...FAQ.map(([d, r]) => el("details", { class: "faq" }, [el("summary", {}, [el("span", { text: d }), ic("giu")]), el("p", { text: typeof r === "function" ? r() : r })])),
      el("div", { class: "scheda", style: { marginTop: "22px" } }, [
        el("p", { text: "Non hai trovato la risposta?" }),
        el("button", { class: "pieno chiaro", onclick: () => { pagine.pop(); apriPagina("domanda"); } }, [ic("domanda"), document.createTextNode("Fai una domanda")])
      ])
    ];
  }
  function paginaContatto(tipo, c) {
    const AB = androidBridge(), nativo = !!(AB && AB.pickAttachments);
    const totale = allegati.reduce((t, a) => t + Math.max(0, a.size), 0), troppo = totale > 25 * MB;
    const indirizzo = el("div", { class: "indirizzo" }, [el("b", { text: POSTA }), el("button", { class: "txt", text: "Copia", "aria-label": "Copia l'indirizzo email", onclick: copiaIndirizzo })]);
    return [
      el("div", { class: "scheda testata", style: { "--t": c.tinta } }, [ic(c.icona), el("span", { text: c.testo })]),
      el("div", { class: "gruppo-t", text: "Foto e video" }),
      el("div", { class: "scheda" }, [
        ...(nativo ? [
          el("button", { class: "pieno chiaro", onclick: () => AB.pickAttachments() }, [ic("foto"), document.createTextNode(allegati.length ? "Aggiungi altri file" : "Scegli foto e video")]),
          ...allegati.map(a => el("div", { class: "allegato" }, [
            ic(String(a.type).startsWith("video") ? "video" : "foto"), el("span", { class: "taglia", text: a.name }), el("span", { class: "sub", text: peso(a.size) }),
            el("button", { class: "iconbtn", "aria-label": "Togli " + a.name, onclick: () => AB.removeAttachment(String(a.id)) }, [ic("chiudi")])
          ]))
        ] : [el("p", { text: "Per aggiungere foto o video, allegali dall'app di posta con la graffetta, prima di inviare." })]),
        el("div", { class: "nota" + (troppo ? " rossa" : ""), style: { marginTop: "12px" }, role: troppo ? "alert" : "note" }, [ic("info"),
          el("span", { text: troppo ? "Gli allegati pesano " + peso(totale) + ": oltre circa 25 MB l'email può non partire. Togline qualcuno o accorcia il video." : "Se gli allegati superano in tutto circa 25 MB, l'email può non partire." })])
      ]),
      el("div", { class: "gruppo-t", text: "Dati aggiunti all'email" }),
      el("div", { class: "scheda" }, [
        el("div", { class: "tecnici" }, righeTecniche().map(([k, v]) => el("div", {}, [document.createTextNode(k + ": "), el("b", { text: v })]))),
        el("div", { class: "sub", style: { marginTop: "8px" }, text: "Ci aiutano a capire. Li vedrai in fondo al messaggio e puoi cancellarli." })
      ]),
      el("div", { class: "scheda" }, [el("button", { class: "pieno", onclick: () => scriviEmail(tipo) }, [ic("posta"), document.createTextNode("Scrivi l'email")])]),
      postaAssente
        ? el("div", { class: "scheda manca-posta", role: "alert" }, [el("p", { text: "Non si è aperta nessuna app di posta. Copia l'indirizzo e scrivici da dove preferisci: nell'oggetto metti " + c.oggetto + "." }), indirizzo])
        : el("div", { class: "scheda" }, [el("div", { class: "sub", style: { margin: "0 0 8px 4px" }, text: "Oppure scrivi da un altro dispositivo a:" }), indirizzo])
    ];
  }
