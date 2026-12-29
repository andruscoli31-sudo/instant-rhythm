// Istruzioni delle prove, condivise tra la pagina principale e la sezione Ritmo.
// Alla prima apertura di una prova il foglio va confermato; poi si riapre con il pulsante "?".
const Guida = (() => {
  const mano = (x, y, cls, stile) => '<g transform="translate(' + x + ' ' + y + ')"><g class="gs-mano ' + (cls || "") + '" style="' + (stile || "") + '">' +
    '<path d="M-7 4V-26a7 7 0 0 1 14 0V-8l15 4a9 9 0 0 1 7 10l-3 17a11 11 0 0 1-11 9H4a12 12 0 0 1-9-4L-20 13a6.5 6.5 0 0 1 9-9z" fill="#fff" stroke="#14141a" stroke-width="3.4" stroke-linejoin="round"/></g></g>';
  const area = (x, w, nome) => '<rect x="' + x + '" y="62" width="' + w + '" height="96" rx="16" fill="rgba(255,255,255,.55)" stroke="#14141a" stroke-width="3"/>' +
    (nome ? '<text x="' + (x + w / 2) + '" y="80" text-anchor="middle" font-size="12" font-weight="800" fill="#14141a">' + nome + "</text>" : "");
  const onda = (x, w, cls, stile) => '<rect class="gs-onda ' + (cls || "") + '" style="' + (stile || "") + '" x="' + (x + 1.5) + '" y="63.5" width="' + (w - 3) + '" height="93" rx="14.5"/>';
  const battiti = lab => [58, 126, 194, 262].map((x, i) => '<circle class="gs-batt" style="--d:' + i + 's" cx="' + x + '" cy="24" r="9"/>' +
    (lab ? '<text x="' + x + '" y="52" text-anchor="middle" font-size="13" font-weight="800" fill="#14141a">' + lab[i] + "</text>" : "")).join("");
  const valore = (n, d) => '<g class="gs-val" style="--d:' + (d || "0s") + '"><rect x="112" y="6" width="96" height="42" rx="14" fill="#fff"/><text x="160" y="35" text-anchor="middle" font-size="23" font-weight="800" fill="#14141a">' + n + "</text></g>";
  const svg = (testo, dentro) => '<svg viewBox="0 0 320 172" role="img" aria-label="' + testo + '" font-family="system-ui, Roboto, sans-serif">' + dentro + "</svg>";

  const PROVE = {
    interval: {
      titolo: "Intervallo", colore: "#ffd54f",
      scena: () => svg("Un dito tocca l'area a intervalli regolari e il numero si aggiorna a ogni tocco",
        valore("60/min") + area(60, 200) + onda(60, 200, "", "--p:1s") + mano(160, 116, "", "--p:1s")),
      quando: "Quando vuoi tu, a intervalli regolari. Non c'è un suono da seguire.",
      passi: ["Tocca l'area grande seguendo il ritmo che hai in mente: il primo tocco avvia la prova.",
        "Dal secondo tocco vedi quanti eventi al minuto stai tenendo.",
        "I primi battiti fissano il tuo ritmo. Poi cerca di mantenerlo."],
      si: "Punto nella zona verde: il ritmo è stabile.", no: "Lampo rosso: hai accelerato o rallentato troppo."
    },
    group: {
      titolo: "Internal Rhythm", colore: "#7ccf80",
      scena: () => svg("Ogni gruppo di quattro tocchi il numero si aggiorna",
        [44, 68, 92, 116].map((x, i) => '<circle cx="' + x + '" cy="27" r="8.5" fill="none" stroke="#14141a" stroke-width="3"/><circle class="gs-pieno" style="animation-name:gs-p' + (i + 1) + '" cx="' + x + '" cy="27" r="8.5" fill="#14141a"/>').join("") +
        '<path d="M136 27h22m-7-7 7 7-7 7" fill="none" stroke="#14141a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<g transform="translate(66 0)">' + valore("60/min") + "</g>" + area(60, 200) + onda(60, 200, "", "--p:1s") + mano(160, 116, "", "--p:1s")),
      quando: "Quando vuoi tu, a intervalli regolari. Non c'è un suono da seguire.",
      passi: ["Tocca l'area grande tenendo il tuo ritmo: il primo tocco avvia la prova.",
        "Il numero si aggiorna a ogni gruppo di tocchi, non a ogni tocco. Sotto leggi quanti ne mancano.",
        "La grandezza del gruppo si sceglie con l'ingranaggio, da 2 a 10 tocchi."],
      si: "Punto nella zona verde: il gruppo è stabile.", no: "Lampo rosso: hai accelerato o rallentato troppo."
    },
    sync: {
      titolo: "Sincronia", colore: "#4fb3ff",
      scena: () => svg("A ogni battito del metronomo il dito tocca una volta",
        battiti() + area(60, 200) + onda(60, 200, "", "--p:1s") + mano(160, 116, "", "--p:1s")),
      quando: "Sul suono del metronomo: un tocco solo per ogni battito.",
      passi: ["Premi AVVIA LA PROVA e ascolta qualche battito.", "Tocca il riquadro insieme al suono, con la mano che preferisci."],
      si: "Verde: tocco a tempo.", no: "Rosso: in anticipo, in ritardo o più tocchi sullo stesso battito."
    },
    sym: {
      titolo: "Bilaterale simmetrica", colore: "#5fd068",
      scena: () => svg("A ogni battito le due mani toccano insieme, ciascuna sul proprio lato",
        battiti() + area(24, 130, "SINISTRA") + area(166, 130, "DESTRA") + onda(24, 130, "", "--p:1s") + onda(166, 130, "", "--p:1s") + mano(89, 120, "", "--p:1s") + mano(231, 120, "", "--p:1s")),
      quando: "Sul suono del metronomo: destra e sinistra nello stesso momento.",
      passi: ["Premi AVVIA LA PROVA e ascolta qualche battito.", "A ogni battito tocca i due lati insieme, una volta ciascuno."],
      si: "Verde: tutte e due le mani a tempo.", no: "Giallo: mani sfasate. Rosso o viola: fuori tempo. Più tocchi della stessa mano non valgono."
    },
    rec: {
      titolo: "Bilaterale reciproca", colore: "#ffb03a",
      scena: () => svg("Le mani si alternano: un battito la destra, un battito la sinistra",
        battiti(["DX", "SX", "DX", "SX"]) + area(24, 130, "SINISTRA") + area(166, 130, "DESTRA") +
        onda(166, 130, "lenta", "--p:2s") + onda(24, 130, "lenta alt", "--p:2s;--d:1s") + mano(231, 120, "lenta", "--p:2s") + mano(89, 120, "lenta", "--p:2s;--d:1s")),
      quando: "Sul suono del metronomo: un battito con la destra, il successivo con la sinistra.",
      passi: ["Premi AVVIA LA PROVA e ascolta qualche battito.", "Comincia dalla mano che vuoi, poi cambia mano a ogni battito.", "Il lato con la cornice gialla è quello da toccare."],
      si: "Verde: mano giusta e a tempo.", no: "«Modo non corretto»: hai toccato destra e sinistra sullo stesso battito."
    },
    resp: {
      titolo: "Respiro", colore: "#f48fb1",
      scena: () => svg("Una pallina corre lungo la curva; si tocca il lato del muro che raggiunge",
        '<g transform="translate(0 -8)"><path d="M42 104C100 104 118 28 160 28S220 104 278 104" fill="none" stroke="#14141a" stroke-width="4" stroke-linecap="round"/><path d="M30 18V112M290 18V112" stroke="#14141a" stroke-width="5" stroke-linecap="round"/><circle class="gs-palla" r="10" fill="#fff" stroke="#14141a" stroke-width="3.4"/></g>' +
        '<g transform="translate(0 74) scale(1 .56)">' + area(24, 130) + area(166, 130) + onda(24, 130, "resp", "--p:4s") + onda(166, 130, "resp alt", "--p:4s;--d:2s") + "</g>" +
        '<text x="89" y="140" text-anchor="middle" font-size="12" font-weight="800" fill="#14141a">SINISTRA</text><text x="231" y="140" text-anchor="middle" font-size="12" font-weight="800" fill="#14141a">DESTRA</text>'),
      quando: "Quando la pallina arriva al muro: a sinistra per il muro sinistro, a destra per il destro.",
      passi: ["Premi AVVIA e segui la pallina con lo sguardo e col respiro.", "Il suono scende mentre la pallina sale e tace vicino ai muri.", "Se vuoi solo respirare, spegni il tasto Touch."],
      si: "Verde e una vibrazione breve: sei in sintonia.", no: "Rosso: troppo presto, troppo tardi o lato sbagliato."
    }
  };

  const chiave = id => "ir_guida_" + id;
  const viste = {};                                   // riserva se il telefono non salva
  const vista = id => { try { return !!viste[id] || localStorage.getItem(chiave(id)) === "1"; } catch (e) { return !!viste[id]; } };
  const segna = id => { viste[id] = true; try { localStorage.setItem(chiave(id), "1"); } catch (e) {} };
  const azzera = () => Object.keys(PROVE).forEach(id => { delete viste[id]; try { localStorage.removeItem(chiave(id)); } catch (e) {} });

  let aperta = null;
  // prima = true: il pulsante conferma la lettura; con Indietro non si conferma e la prova si chiude (onAnnulla).
  function apri(id, { prima = false, onAnnulla } = {}) {
    chiudi();
    const g = PROVE[id], d = document.createElement("div"), ritorno = document.activeElement;
    d.className = "guida";
    d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", "Istruzioni: " + g.titolo);
    d.style.setProperty("--gc", g.colore);
    d.innerHTML = '<div class="guida-scorri"><div class="guida-scena">' + g.scena() + '</div><div class="guida-corpo"><h2 tabindex="-1">' + g.titolo + "</h2>" +
      '<div class="guida-quando"><svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="17" cy="17" r="13.5"/><path d="M17 9v8l5.5 4"/></svg><div><small>QUANDO TOCCARE</small>' + g.quando + "</div></div>" +
      "<ol>" + g.passi.map((p, i) => "<li><i>" + (i + 1) + "</i><span>" + p + "</span></li>").join("") + "</ol>" +
      '<div class="guida-esiti"><div class="si"><b>✓</b><span>' + g.si + '</span></div><div class="no"><b>✕</b><span>' + g.no + "</span></div></div></div></div>" +
      '<div class="guida-piede"><button class="guida-ok">' + (prima ? "Ho capito" : "Torna alla prova") + "</button></div>";
    const ok = d.querySelector(".guida-ok");
    ok.addEventListener("click", () => { segna(id); chiudi(); });
    // la tastiera resta dentro il foglio
    d.addEventListener("keydown", e => {
      if (e.key === "Tab") { e.preventDefault(); ok.focus(); }
      if (e.key === "Escape") { e.preventDefault(); indietro(); }
    });
    ["pointerdown", "click"].forEach(t => d.addEventListener(t, e => e.stopPropagation()));
    document.body.appendChild(d);
    aperta = { d, prima, onAnnulla, ritorno };
    d.querySelector("h2").focus();
  }
  function chiudi() {
    if (!aperta) return;
    const { d, ritorno } = aperta;
    aperta = null; d.remove();
    try { if (ritorno && ritorno.isConnected) ritorno.focus({ preventScroll: true }); } catch (e) {}
  }
  function indietro() {
    if (!aperta) return false;
    const { prima, onAnnulla } = aperta;
    chiudi();
    if (prima && onAnnulla) onAnnulla();
    return true;
  }
  return { apri, chiudi, indietro, vista, azzera, aperta: () => !!aperta };
})();
