// Valutazione dei tocchi contro i battiti del metronomo (External Rhythm).
// Nessun accesso alla pagina: riceve tocchi e battiti, restituisce esiti. Provato in test/giudice.test.mjs.
//
// Regole
// - Ogni tocco appartiene al battito più vicino.
// - Sincronia e Bilaterale reciproca: un battito accetta UN SOLO tocco, della mano attesa, entro la tolleranza.
//   Nella reciproca le mani si alternano a ogni battito (anche se un battito viene saltato);
//   il primo tocco giusto decide da quale mano si parte.
// - Bilaterale simmetrica: un battito accetta un solo tocco destro e un solo tocco sinistro.
// - Il verde arriva solo quando la finestra del battito si è chiusa: prima un secondo tocco lo annullerebbe.
//   Un tocco in più arrivato dopo, ma ancora sullo stesso battito, toglie comunque il battito dai giusti.
function creaGiudice(o) {
  // o: { tipo: "sync" | "rec" | "sym", tol(): secondi, prec(): secondi, battiti(): [{ n, t }] in ordine, con il prossimo in fondo }
  const EPS = 1e-6;
  const altra = m => (m === "dx" ? "sx" : "dx");
  let celle = new Map(), partenza = null;

  function vicino(t) {
    let best = null;
    for (const b of o.battiti()) if (!best || Math.abs(b.t - t) < Math.abs(best.t - t)) best = b;
    return best;
  }
  // Istante in cui il battito non può più ricevere tocchi: a metà strada verso il successivo.
  function chiusura(c) {
    const next = o.battiti().find(b => b.n === c.n + 1);
    return next ? (c.t + next.t) / 2 : Infinity;
  }
  function attesa(n) {
    if (o.tipo !== "rec" || !partenza) return null;
    return (n - partenza.n) % 2 === 0 ? partenza.mano : altra(partenza.mano);
  }

  function valuta(c) {
    const dx = c.tocchi.filter(k => k.mano === "dx"), sx = c.tocchi.filter(k => k.mano === "sx");
    const fuori = k => Math.abs(k.err) > o.tol() + EPS;
    if (o.tipo === "sym") {
      const L = sx[0] || null, R = dx[0] || null;
      const r = { n: c.n, sx: L && L.err, dx: R && R.err, scarto: L && R ? Math.abs(L.t - R.t) : null };
      if (dx.length > 1 || sx.length > 1) return { ...r, esito: "multiplo", mano: dx.length > 1 ? "dx" : "sx" };
      const badL = !!L && fuori(L), badR = !!R && fuori(R);
      const manca = !L ? "sx" : (!R ? "dx" : null);
      const imprecisi = !!manca || r.scarto > o.prec() + EPS;
      const dopo = manca || (L.t > R.t ? "sx" : "dx");
      if ((badL || badR) && imprecisi) return { ...r, esito: "viola", manca, badL, badR, dopo };
      if (badL || badR) return { ...r, esito: "rosso", manca, badL, badR, dopo };
      if (imprecisi) return { ...r, esito: "giallo", manca, dopo };
      return { ...r, esito: "ok" };
    }
    const k = c.tocchi[c.tocchi.length - 1];
    const r = { n: c.n, mano: k.mano, err: c.tocchi[0].err, attesa: attesa(c.n) };
    if (c.tocchi.length > 1) return { ...r, esito: o.tipo === "rec" && dx.length && sx.length ? "entrambe" : "multiplo" };
    if (r.attesa && k.mano !== r.attesa) return { ...r, esito: "mano" };
    if (fuori(k)) return { ...r, esito: k.err < 0 ? "anticipo" : "ritardo" };
    return { ...r, esito: "ok" };
  }

  // Restituisce gli avvisi da mostrare subito. "attesa" = tocco ricevuto, esito fra poco (nessun colore di giudizio).
  function tocco(mano, t) {
    const b = vicino(t);
    if (!b) return [];
    let c = celle.get(b.n);
    if (!c) celle.set(b.n, c = { n: b.n, t: b.t, tocchi: [], sospeso: false, decidi: 0 });
    if (c.chiuso) return [];
    c.tocchi.push({ mano, t, err: t - b.t });
    const r = valuta(c);
    const primo = c.tocchi.length === 1;
    if (o.tipo === "rec") {
      if (primo && r.esito === "ok" && !partenza) { partenza = { n: c.n, mano }; r.attesa = mano; }
      else if (!primo && partenza && partenza.n === c.n) partenza = null;    // la partenza non era valida: si sceglie di nuovo
    }
    const solo = o.tipo === "sym" && r.manca;               // simmetrica: si aspetta l'altra mano
    if (r.esito === "ok" || solo) {
      c.sospeso = true;
      c.decidi = solo ? Math.max(c.t + o.tol(), t + o.prec()) : c.t + o.tol();
      return [{ fase: "attesa", mano, n: c.n }];
    }
    c.sospeso = false;
    return [{ fase: "subito", mano, ...r }];
  }

  // Da chiamare spesso: scioglie le attese e chiude i battiti passati ("finale" = da contare e salvare, una volta sola).
  function passa(ora) {
    const out = [];
    for (const c of [...celle.values()]) {
      const fine = chiusura(c);
      if (c.sospeso && ora >= Math.min(c.decidi, fine)) { c.sospeso = false; out.push({ fase: "subito", ...valuta(c) }); }
      if (ora >= fine) { celle.delete(c.n); out.push({ fase: "finale", ...valuta(c) }); }
    }
    return out;
  }
  // Prova fermata: quello che è già stato toccato viene chiuso adesso.
  function chiudi() {
    const out = [];
    for (const c of celle.values()) {
      if (c.sospeso) out.push({ fase: "subito", ...valuta(c) });
      out.push({ fase: "finale", ...valuta(c) });
    }
    celle = new Map(); partenza = null;
    return out;
  }
  // Mano attesa dal prossimo tocco utile (solo reciproca; null = a scelta).
  function prossima(ora) {
    const b = vicino(ora);
    if (!b || !partenza) return null;
    return attesa(celle.has(b.n) || ora > b.t + o.tol() ? b.n + 1 : b.n);
  }
  return { tocco, passa, chiudi, prossima, ricomincia() { partenza = null; } };
}
