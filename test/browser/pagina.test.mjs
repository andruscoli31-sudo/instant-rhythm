// Prove della pagina intera in un browser vero, con tocchi come su un telefono (usa Playwright con Chromium).
//   node --test test/browser/pagina.test.mjs
import { test, before, after, describe } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const { chromium } = createRequire(process.env.PLAYWRIGHT_DA || import.meta.url)("playwright");
const radice = new URL("../../", import.meta.url);
const TIPI = { html: "text/html; charset=utf-8", js: "text/javascript" };
let browser, server, URL_PAGINA;
const dormi = ms => new Promise(r => setTimeout(r, ms));

before(async () => {
  server = createServer((q, r) => {
    try { const f = q.url === "/" ? "index.html" : q.url.slice(1); r.setHeader("content-type", TIPI[f.split(".").pop()] || "text/plain"); r.end(readFileSync(new URL(f, radice))); }
    catch (e) { r.statusCode = 404; r.end(); }
  }).listen(0);
  URL_PAGINA = "http://localhost:" + server.address().port + "/";
  browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
});
after(async () => { await browser.close(); server.close(); });

// Apre l'app. viste = istruzioni già confermate; dati = contenuto iniziale di localStorage; extra = codice da eseguire prima della pagina.
async function apri(t, { viste = true, dati = {}, extra, ...ctx } = {}) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, ...ctx });
  t.after(() => c.close());
  const iniziali = { ...dati };
  if (viste) for (const id of ["interval", "group", "sync", "sym", "rec", "resp"]) iniziali["ir_guida_" + id] = "1";
  await c.addInitScript(d => {
    try { if (window.top === window && !localStorage.getItem("__pronto")) { localStorage.setItem("__pronto", "1"); for (const k in d) localStorage.setItem(k, d[k]); } } catch (e) {}
    // annota quando partono i suoni, per sapere dove cadono i battiti
    const start = AudioScheduledSourceNode.prototype.start;
    window.__suoni = [];
    AudioScheduledSourceNode.prototype.start = function (w) { window.__suoni.push({ t: w, c: this.context }); return start.apply(this, arguments); };
  }, iniziali);
  if (extra) await c.addInitScript(extra);
  const p = await c.newPage();
  p.setDefaultTimeout(5000);
  p.errori = [];
  p.on("pageerror", e => p.errori.push(e.message));
  await p.goto(URL_PAGINA);
  const cdp = await c.newCDPSession(p);
  p.dita = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y, id = 0]) => ({ x, y, id })) });
  p.tocca = async (x = 195, y = 450) => { await p.dita("touchStart", [[x, y]]); await p.dita("touchEnd", []); };
  p.numero = () => p.textContent("#rate");
  p.stato = () => p.textContent("#status");
  p.salvato = k => p.evaluate(k => JSON.parse(localStorage.getItem(k)), k);
  return p;
}
const nascondi = (p, si) => p.evaluate(si => {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => si });
  document.dispatchEvent(new Event("visibilitychange"));
}, si);
const vai = (p, i) => p.tap([".c-interval .card-main", ".c-group .card-main", ".c-ext .card-main", ".c-resp .card-main"][i]);
const soglia = n => ({ ir_set_group: JSON.stringify({ threshold: n, stab: false }) });

describe("Intervallo e Internal Rhythm", { concurrency: 3 }, () => {
  test("Intervallo: il valore arriva al secondo tocco, senza premere AVVIA", async t => {
    const p = await apri(t);
    await vai(p, 0);
    assert.equal(await p.numero(), "--");
    await p.tocca(); assert.equal(await p.numero(), "--");
    await dormi(500); await p.tocca();
    const v = parseFloat((await p.numero()).replace(",", "."));
    assert.ok(v > 80 && v < 125, "valore " + v);
    assert.deepEqual(p.errori, []);
  });
  for (const n of [2, 3, 4, 7, 10]) for (const avvia of [false, true])
    test("Internal Rhythm con soglia " + n + (avvia ? " e AVVIA" : ", solo toccando"), async t => {
      const p = await apri(t, { dati: soglia(n) });
      await vai(p, 1);
      if (avvia) await p.tap("#cAvvia");
      for (let i = 0; i < n; i++) { await p.tocca(); assert.equal(await p.numero(), "--", "tocco " + (i + 1)); await dormi(130); }
      assert.match(await p.stato(), /Primo valore fra 1 tocco$/);
      await p.tocca();
      assert.notEqual(await p.numero(), "--");
      const primo = await p.numero();
      for (let i = 0; i < n; i++) { await dormi(170); await p.tocca(); }
      assert.notEqual(await p.numero(), primo, "si aggiorna al gruppo successivo");
    });
  test("In secondo piano va in pausa; al ritorno RIPRENDI funziona e il tempo fuori non conta", async t => {
    const p = await apri(t);
    await vai(p, 0);
    await p.tocca(); await dormi(200); await p.tocca();
    await nascondi(p, true); await dormi(300); await nascondi(p, false);
    assert.equal(await p.textContent("#cAvvia"), "RIPRENDI");
    const prima = await p.numero();
    await p.tocca(); assert.equal(await p.numero(), prima, "in pausa i tocchi non contano");
    await p.tap("#cAvvia");
    await p.tocca(); await dormi(200); await p.tocca();
    assert.ok(parseFloat((await p.numero()).replace(",", ".")) > 150);
  });
  test("Dito alzato mentre si apre External Rhythm: le misure dopo funzionano ancora", async t => {
    const p = await apri(t);
    await p.dita("touchStart", [[195, 400]]);
    await p.evaluate(() => document.querySelector(".c-ext .card-main").click());
    await dormi(500);
    await p.dita("touchEnd", []);
    await p.tap("text=‹ Home");
    await vai(p, 0);
    await p.tocca(); await dormi(200); await p.tocca();
    assert.notEqual(await p.numero(), "--");
  });
  test("Mani alternate che si sovrappongono: ogni dito conta", async t => {
    const p = await apri(t, { dati: soglia(4) });
    await vai(p, 1);
    const a = [120, 450, 1], b = [270, 450, 2];
    await p.dita("touchStart", [a]);
    for (let i = 0; i < 2; i++) {
      await dormi(120); await p.dita("touchStart", [a, b]); await dormi(30); await p.dita("touchEnd", [b]);
      await dormi(120); await p.dita("touchStart", [b, a]); await dormi(30); await p.dita("touchEnd", [a]);
    }
    assert.notEqual(await p.numero(), "--");
    assert.equal((await p.$$(".detail")).length, 1, "nessun pizzico per sbaglio");
  });
  test("RESET salva la sessione, che si ritrova, si rinomina e si elimina", async t => {
    const p = await apri(t);
    await vai(p, 0);
    for (let i = 0; i < 4; i++) { await p.tocca(); await dormi(150); }
    await p.tap("#cReset");
    assert.equal(await p.numero(), "--");
    let s = await p.salvato("ir_sessions");
    assert.equal(s.length, 1); assert.equal(s[0].taps, 4); assert.equal(s[0].values.length, 3);
    await p.tap("text=Statistiche");
    await p.tap('[aria-label="Rinomina Sessione"]');
    await p.fill('[aria-label="Nome della sessione"]', "Prova A"); await p.keyboard.press("Enter");
    assert.equal((await p.salvato("ir_sessions"))[0].name, "Prova A");
    await p.tap('[aria-label="Elimina Prova A"]');
    assert.equal((await p.salvato("ir_sessions")).length, 1, "il primo tocco chiede conferma");
    await p.tap('[aria-label="Conferma: elimina Prova A"]');
    assert.equal((await p.salvato("ir_sessions")).length, 0);
  });
  test("Cambiare il colore non azzera la misura; cambiare la soglia la salva e riparte", async t => {
    const p = await apri(t, { dati: soglia(2) });
    await vai(p, 1);
    for (let i = 0; i < 3; i++) { await p.tocca(); await dormi(150); }
    const v = await p.numero();
    await p.tap('[aria-label^="Impostazioni di"]'); await p.tap('[aria-label="Colore viola"]'); await p.tap("text=Salva");
    assert.equal(await p.numero(), v);
    await p.tap('[aria-label^="Impostazioni di"]'); await p.fill("#soglia", "5"); await p.tap("text=Salva");
    assert.equal(await p.numero(), "--");
    assert.equal((await p.salvato("ir_sessions")).length, 1);
    assert.equal((await p.salvato("ir_set_group")).threshold, 5);
  });
  test("Dati salvati rovinati: l'app si apre lo stesso", async t => {
    const p = await apri(t, { dati: { ir_sessions: "{rotto", ir_folders: "{\"a\":1}", ir_set_group: '{"threshold":99,"color":-3,"decimals":"x"}', ritmo_prove_v1: "[null,3", ritmo_impostazioni_v1: '{"bpm":"ciao"}' } });
    await vai(p, 1); await p.tap('[aria-label^="Impostazioni di"]');
    assert.equal(await p.inputValue("#soglia"), "10");
    assert.deepEqual(p.errori, []);
  });
});

describe("Cursori", { concurrency: 3 }, () => {
  const pieno = n => parseFloat(getComputedStyle(n).getPropertyValue("--f"));
  test("Soglia: vuota a 2, piena a 10, a metà a 6", async t => {
    const p = await apri(t);
    await p.tap('[aria-label="Impostazioni di Internal Rhythm"]');
    for (const [v, f] of [[2, 0], [10, 100], [6, 50]]) { await p.fill("#soglia", "" + v); assert.equal(await p.$eval("#soglia", pieno), f); }
  });
  test("Tutti gli altri cursori: vuoti al minimo e pieni al massimo", async t => {
    const p = await apri(t);
    const prova = async (dove, q) => {
      const n = await dove.$$eval(q, l => l.length); assert.ok(n > 0, q);
      for (let i = 0; i < n; i++) for (const lato of ["min", "max"]) {
        const f = await dove.evaluate(([q, i, lato]) => {
          let r = document.querySelectorAll(q)[i]; r.value = r[lato]; r.dispatchEvent(new Event("input", { bubbles: true }));
          r = document.querySelectorAll(q)[i]; return [parseFloat(getComputedStyle(r).getPropertyValue("--f")), r.getAttribute("aria-label")];
        }, [q, i, lato]);
        assert.ok(Math.abs(f[0] - (lato === "min" ? 0 : 100)) < 3, f[1] + " " + lato + ": " + f[0]);
      }
    };
    await vai(p, 0); await p.tap(".stab-apri"); await prova(p, "input[type=range]"); await p.tap('[aria-label^="Torna"]');
    await vai(p, 2); await dormi(300);
    const f = p.frames()[1];
    await f.tap("#mtoggle"); await prova(f, "#drawer input[type=range]"); await f.tap("#mtoggle");
    for (const s of ["Sincronia", "Bilaterale simmetrica"]) { await f.tap(".tile >> text=" + s); await prova(f, "#sections input[type=range]"); await f.tap(".bk"); }
    await p.tap("text=‹ Home"); await vai(p, 3); await dormi(300); await prova(f, "#sections input[type=range]");
    assert.deepEqual(p.errori, []);
  });
});

// ---------- External Rhythm ----------
// Avvia la prova e tocca seguendo un piano: { n: battito, ms: scarto, lato }. Restituisce esiti salvati e colori comparsi.
async function esegui(t, tile, piano, { tol = 20, bpm = 100 } = {}) {
  const p = await apri(t, { dati: { ritmo_impostazioni_v1: JSON.stringify({ bpm, tolSync: tol, tolPrec: 8 }) } });
  await vai(p, 2); await dormi(300);
  const f = p.frames()[1];
  await f.tap(".tile >> text=" + tile);
  await f.evaluate(() => {
    window.__colori = [];
    new MutationObserver(l => {
      const prima = new Map();                            // un lampo = più ritocchi alle classi nello stesso istante
      l.forEach(m => { if (!prima.has(m.target)) prima.set(m.target, (m.oldValue || "").split(" ")); });
      prima.forEach((e, n) => ["g", "green", "r", "red", "y", "p"].forEach(k => { if (n.classList.contains(k) && !e.includes(k)) window.__colori.push(k); }));
    }).observe(document.getElementById("sections"), { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
    window.__suoni.length = 0;
  });
  await f.tap(".bigbtn");
  await f.evaluate(async ({ piano, bpm }) => {
    while (!window.__suoni.length) await new Promise(r => setTimeout(r, 5));
    const { t: t0, c } = window.__suoni[0];
    await new Promise(r => setTimeout(r, 300));
    const s = c.getOutputTimestamp();
    const quando = x => s.performanceTime + (t0 + x.n * 60 / bpm - s.contextTime) * 1000 + x.ms;
    const pad = document.querySelector(".pad, .pad2"), r = pad.getBoundingClientRect();
    for (const x of piano.map(x => ({ ...x, q: quando(x) })).sort((a, b) => a.q - b.q)) {
      while (performance.now() < x.q - 8) await new Promise(k => setTimeout(k, 3));
      while (performance.now() < x.q);
      pad.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: r.left + r.width * (x.lato === "sx" ? .25 : .75), clientY: r.top + r.height / 2 }));
    }
    await new Promise(k => setTimeout(k, 45000 / bpm));
  }, { piano, bpm });
  const testo = await f.textContent(".big"), conta = await f.textContent(".conta");
  await f.tap(".bigbtn");
  const esiti = (await p.salvato("ritmo_prove_v1") || []).map(r => r.esito).reverse();
  return { p, f, testo, conta, esiti, colori: await f.evaluate(() => window.__colori) };
}
const verdi = c => c.filter(k => k === "g" || k === "green").length;

describe("External Rhythm: un tocco per battito", { concurrency: 2 }, () => {
  test("Sincronia: a tempo verde; doppio e fuori tempo mai", async t => {
    const r = await esegui(t, "Sincronia", [{ n: 2, ms: 0 }, { n: 3, ms: -40 }, { n: 3, ms: 60 }, { n: 4, ms: 250 }, { n: 5, ms: -240 }, { n: 6, ms: 150 }]);
    assert.deepEqual(r.esiti, ["Sincrono", "Tocchi multipli sullo stesso battito", "Ritardo", "Anticipo", "Sincrono"]);
    assert.equal(verdi(r.colori), 2); assert.match(r.conta, /2 su 5/);
  });
  test("Reciproca: mani alternate, tutto verde", async t => {
    const r = await esegui(t, "Bilaterale reciproca", [2, 3, 4, 5].map(n => ({ n, ms: 20, lato: n % 2 ? "sx" : "dx" })));
    assert.deepEqual(r.esiti, ["Sincrono · destra", "Sincrono · sinistra", "Sincrono · destra", "Sincrono · sinistra"]);
    assert.equal(verdi(r.colori), 4); assert.match(r.conta, /4 su 4/);
  });
  test("Reciproca: destra e sinistra sullo stesso battito = «Modo non corretto», mai verde", async t => {
    const r = await esegui(t, "Bilaterale reciproca", [{ n: 2, ms: 0, lato: "dx" }, { n: 3, ms: 0, lato: "sx" }, { n: 3, ms: 30, lato: "dx" }]);
    assert.equal(r.testo, "Modo non corretto");
    assert.match(r.esiti[1], /^Modo non corretto/); assert.equal(verdi(r.colori), 1); assert.match(r.conta, /1 su 2/);
  });
  test("Reciproca: mano sbagliata, doppio e fuori tempo", async t => {
    const r = await esegui(t, "Bilaterale reciproca", [{ n: 2, ms: 0, lato: "sx" }, { n: 3, ms: 0, lato: "sx" }, { n: 4, ms: 0, lato: "sx" }, { n: 4, ms: 80, lato: "sx" }, { n: 5, ms: 260, lato: "dx" }]);
    assert.deepEqual(r.esiti, ["Sincrono · sinistra", "Mano sbagliata: attesa destra", "Tocchi multipli sullo stesso battito", "Ritardo · destra"]);
    assert.equal(verdi(r.colori), 1);
  });
  test("Simmetrica: insieme verde; un tocco in più lo toglie", async t => {
    const r = await esegui(t, "Bilaterale simmetrica", [{ n: 2, ms: 0, lato: "sx" }, { n: 2, ms: 10, lato: "dx" }, { n: 3, ms: 0, lato: "sx" }, { n: 3, ms: 10, lato: "dx" }, { n: 3, ms: 90, lato: "dx" }]);
    assert.match(r.esiti[0], /^Verde/); assert.match(r.esiti[1], /^Tocchi multipli/);
    assert.equal(verdi(r.colori), 2, "solo i due lati del primo battito"); assert.match(r.conta, /1 su 2/);
  });
  test("Raffica di tocchi veloci: nessun verde", async t => {
    const piano = []; for (let ms = 1200; ms < 3000; ms += 75) piano.push({ n: 0, ms, lato: (ms / 75) % 2 ? "sx" : "dx" });
    const r = await esegui(t, "Bilaterale reciproca", piano);
    assert.equal(verdi(r.colori), 0); assert.match(r.conta, /: ?0 su/);
  });
  test("Excel: il file contiene le prove", async t => {
    const r = await esegui(t, "Sincronia", [{ n: 2, ms: 0 }]);
    await r.f.tap(".bk"); await r.f.tap(".tile >> text=Dati e statistiche");
    const [d] = await Promise.all([r.p.waitForEvent("download"), r.f.tap("button:has-text('Excel')")]);
    assert.match(d.suggestedFilename(), /\.xlsx$/);
    assert.deepEqual(r.p.errori, []);
  });
});

describe("Istruzioni", { concurrency: 3 }, () => {
  test("Compaiono al primo utilizzo, vanno confermate, poi solo con «?»", async t => {
    const p = await apri(t, { viste: false });
    for (const i of [0, 1]) {
      await vai(p, i);
      assert.equal(await p.textContent(".guida-ok"), "Ho capito");
      await p.tap(".guida-ok"); await p.tap('[aria-label^="Torna"]');
      await vai(p, i); assert.equal(await p.$(".guida"), null);
      await p.tap('[aria-label^="Istruzioni"]'); assert.ok(await p.$(".guida")); await p.tap(".guida-ok"); await p.tap('[aria-label^="Torna"]');
    }
    await vai(p, 2); await dormi(300);
    const f = p.frames()[1];
    for (const s of ["Sincronia", "Bilaterale simmetrica", "Bilaterale reciproca"]) {
      await f.tap(".tile >> text=" + s); assert.equal(await f.textContent(".guida-ok"), "Ho capito"); await f.tap(".guida-ok");
      await f.tap(".aiuto"); await f.tap(".guida-ok"); await f.tap(".bk");
      await f.tap(".tile >> text=" + s); assert.equal(await f.$(".guida"), null); await f.tap(".bk");
    }
    await p.tap("text=‹ Home"); await vai(p, 3); await dormi(200); await f.tap(".guida-ok");
    await p.tap('[aria-label="Istruzioni: Respiro"]'); assert.ok(await f.$(".guida"));
    assert.deepEqual(p.errori, []);
  });
  test("Indietro senza confermare: torna alla schermata iniziale e la prossima volta ricompaiono", async t => {
    const p = await apri(t, { viste: false });
    await vai(p, 0); await p.goBack(); await dormi(200);
    assert.ok(await p.$(".overview")); assert.equal(await p.$(".guida"), null);
    await vai(p, 0); assert.ok(await p.$(".guida"));
  });
});

describe("Aiuto e feedback", { concurrency: 3 }, () => {
  const VOCI = { "Segnala un problema": "Problema", "Suggerisci un'idea": "Idea", "Fai una domanda": "Domanda", "Invia feedback": "Feedback" };
  const spia = () => { window.__link = []; HTMLAnchorElement.prototype.click = function () { window.__link.push(this.href); }; window.open = u => { window.__link.push(u); }; };
  test("Le quattro voci preparano l'email giusta e, senza app di posta, mostrano l'indirizzo con Copia", async t => {
    const p = await apri(t, { extra: spia, permissions: ["clipboard-read", "clipboard-write"], userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36" });
    await p.tap('[aria-label="Impostazioni e aiuto"]'); await p.tap("text=Aiuto e feedback");
    for (const [voce, tag] of Object.entries(VOCI)) {
      await p.tap(".voce >> text=" + voce);
      await p.tap("text=Scrivi l'email");
      const u = new URL(await p.evaluate(() => window.__link.pop()));
      assert.equal(u.pathname, "brusbrus.studio@gmail.com");
      const q = Object.fromEntries(u.search.slice(1).split("&").map(x => x.split("=").map(decodeURIComponent)));
      assert.equal(q.subject, "[InstantRhythm - " + tag + "]");
      assert.match(q.body, /^\r\n\r\n/); assert.match(q.body, /Versione dell'app: 1\.\d.*\r\nModello del telefono: Pixel 8\r\nVersione di Android: 14/);
      if (tag === "Problema") {
        await p.waitForSelector(".manca-posta"); await p.tap(".manca-posta button");
        assert.equal(await p.evaluate(() => navigator.clipboard.readText()), "brusbrus.studio@gmail.com");
      }
      await p.tap('.pagina [aria-label="Indietro"]');
    }
    await p.tap("text=Valuta l'app");
    assert.equal(await p.evaluate(() => window.__link.pop()), "https://play.google.com/store/apps/details?id=com.brus_co.instantrithm");
    await p.tap("text=Domande frequenti");
    assert.ok((await p.$$(".faq")).length >= 10);
    for (let i = 0; i < 3; i++) { await p.goBack(); await dormi(80); }
    assert.equal(await p.$(".pagina"), null, "il tasto Indietro chiude una pagina alla volta");
    assert.deepEqual(p.errori, []);
  });
  test("Android: scelta degli allegati, peso oltre 25 MB, rimozione, posta assente", async t => {
    const p = await apri(t, { extra: () => {
      const c = window.__chiamate = [];
      const f = n => (...a) => { c.push([n, ...a]); };
      window.AndroidBridge = { info: () => JSON.stringify({ versione: "1.3", modello: "Prova X", android: "14" }), sendEmail: f("sendEmail"), pickAttachments: f("pick"), removeAttachment: f("remove"),
        clearAttachments: f("clear"), copyText: f("copy"), openStore: f("store"), setBars: f("bars"), vibrate: f("vibra"), shareText: f("share"), saveFile: f("save") };
    } });
    await p.tap('[aria-label="Impostazioni e aiuto"]'); await p.tap("text=Aiuto e feedback"); await p.tap("text=Segnala un problema");
    await p.tap("text=Scegli foto e video");
    await p.evaluate(() => window.irAllegati([{ id: "a", name: "<b>x</b>.jpg", size: 2e6, type: "image/jpeg" }, { id: "b", name: "video.mp4", size: 3e7, type: "video/mp4" }]));
    assert.match(await p.textContent(".nota.rossa"), /25 MB/); assert.match(await p.textContent(".allegato"), /<b>x<\/b>/);
    await p.tap('[aria-label="Togli video.mp4"]'); await p.tap("text=Scrivi l'email");
    await p.evaluate(() => window.irPostaAssente()); await p.tap(".manca-posta button");
    const c = await p.evaluate(() => window.__chiamate.filter(x => x[0] !== "bars"));
    assert.deepEqual(c.map(x => x[0]), ["clear", "pick", "remove", "sendEmail", "copy"]);
    assert.equal(c[2][1], "b"); assert.equal(c[3][1], "[InstantRhythm - Problema]"); assert.match(c[3][2], /Modello del telefono: Prova X/);
    assert.deepEqual(p.errori, []);
  });
});

describe("Schermi", { concurrency: 3 }, () => {
  for (const [w, h] of [[320, 568], [360, 640], [844, 390], [568, 320], [800, 1280]])
    test(w + "×" + h + ": niente esce dallo schermo", async t => {
      const p = await apri(t, { viewport: { width: w, height: h } });
      const largo = async (d, dove) => assert.ok(await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), dove + " più larga dello schermo");
      const visibile = async (sel, dove) => { const b = await (await p.$(sel)).boundingBox(); assert.ok(b.y >= 0 && b.y + b.height <= h + 1 && b.x >= 0 && b.x + b.width <= w + 1, dove + " " + JSON.stringify(b)); };
      await largo(p, "Home");
      for (const i of [0, 1]) {
        await vai(p, i); await largo(p, "Misura");
        for (const s of ["#rate", "#status", "#cAvvia", "#cReset", "text=Statistiche"]) await visibile(s, s);
        await p.tap('[aria-label^="Istruzioni"]'); await visibile(".guida-ok", "conferma"); await p.tap(".guida-ok");
        await p.tap('[aria-label^="Torna"]');
      }
      await vai(p, 2); await dormi(300);
      const f = p.frames()[1]; await largo(f, "Elenco");
      for (const s of ["Sincronia", "Bilaterale simmetrica", "Bilaterale reciproca", "Dati e statistiche"]) { await f.tap(".tile >> text=" + s); await largo(f, s); await f.tap(".bk"); }
      await p.tap("text=‹ Home"); await vai(p, 3); await dormi(200); await largo(f, "Respiro");
      assert.deepEqual(p.errori, []);
    });
});
