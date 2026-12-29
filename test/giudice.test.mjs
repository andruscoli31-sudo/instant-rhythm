import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/comuni/giudice.js", import.meta.url), "utf8");
const creaGiudice = new Function(src + "; return creaGiudice;")();

// Metronomo finto: un battito al secondo, dal secondo 1. Tolleranza 200 ms, precisione destra-sinistra 50 ms.
const battiti = Array.from({ length: 40 }, (_, n) => ({ n, t: n + 1 }));
const nuovo = (tipo, tol = 0.2, prec = 0.05, lista = battiti) => creaGiudice({ tipo, tol: () => tol, prec: () => prec, battiti: () => lista });

// Esegue i tocchi [mano, istante] facendo scorrere il tempo a passi di 25 ms, come nell'app.
function prova(g, tocchi, fine = 12) {
  const eventi = [], coda = [...tocchi].sort((a, b) => a[1] - b[1]);
  for (let ora = 0; ora <= fine; ora += 0.025) {
    while (coda.length && coda[0][1] <= ora) { const [m, t] = coda.shift(); eventi.push(...g.tocco(m, t)); }
    eventi.push(...g.passa(ora));
  }
  return { eventi, finali: eventi.filter(e => e.fase === "finale").map(e => e.esito), verdi: eventi.filter(e => e.fase === "subito" && e.esito === "ok").length };
}

test("sincronia: un tocco per battito entro 200 ms è giusto, ai bordi compresi", () => {
  const r = prova(nuovo("sync"), [["dx", 1], ["dx", 1.8], ["dx", 3.2]]);
  assert.deepEqual(r.finali, ["ok", "ok", "ok"]);
  assert.equal(r.verdi, 3);
});
test("sincronia: oltre la tolleranza è anticipo o ritardo, mai verde", () => {
  const r = prova(nuovo("sync"), [["dx", 0.79], ["dx", 2.21]]);
  assert.deepEqual(r.finali, ["anticipo", "ritardo"]);
  assert.equal(r.verdi, 0);
});
test("sincronia: due tocchi sullo stesso battito non danno mai verde, nemmeno il primo", () => {
  const r = prova(nuovo("sync"), [["dx", 1], ["dx", 1.1]]);
  assert.deepEqual(r.finali, ["multiplo"]);
  assert.equal(r.verdi, 0);
});
test("sincronia: anticipo e poi tocco a tempo sullo stesso battito non è giusto", () => {
  const r = prova(nuovo("sync"), [["dx", 1.6], ["dx", 2]]);
  assert.deepEqual(r.finali, ["multiplo"]);
  assert.equal(r.verdi, 0);
});
test("sincronia: un tocco in più a finestra chiusa toglie il battito dai giusti", () => {
  const r = prova(nuovo("sync"), [["dx", 1], ["dx", 1.4]]);
  assert.deepEqual(r.finali, ["multiplo"]);
});
test("sincronia: tamburellare a caso non produce verdi", () => {
  const tocchi = []; for (let t = 0.6; t < 10; t += 0.13) tocchi.push(["dx", t]);
  const r = prova(nuovo("sync"), tocchi);
  assert.equal(r.verdi, 0);
  assert.ok(!r.finali.includes("ok"));
});
test("sincronia: tamburellare non produce verdi nemmeno con la tolleranza al massimo", () => {
  const tocchi = []; for (let t = 0.6; t < 10; t += 0.2) tocchi.push(["dx", t]);
  const r = prova(nuovo("sync", 5), tocchi);
  assert.equal(r.verdi, 0);
});

test("reciproca: destra e sinistra alternate a ogni battito sono giuste", () => {
  const r = prova(nuovo("rec"), [["dx", 1], ["sx", 2.1], ["dx", 2.95], ["sx", 4]]);
  assert.deepEqual(r.finali, ["ok", "ok", "ok", "ok"]);
});
test("reciproca: si può partire anche da sinistra", () => {
  const r = prova(nuovo("rec"), [["sx", 1], ["dx", 2], ["sx", 3]]);
  assert.deepEqual(r.finali, ["ok", "ok", "ok"]);
});
test("reciproca: destra e sinistra sullo stesso battito = Modo non corretto, mai verde", () => {
  for (const d of [0, 0.03, 0.15, 0.35]) {
    const r = prova(nuovo("rec"), [["dx", 1], ["sx", 2], ["dx", 3], ["sx", 3 + d]]);
    assert.deepEqual(r.finali, ["ok", "ok", "entrambe"], "distanza " + d);
    if (d < 0.2) assert.equal(r.verdi, 2, "distanza " + d);
  }
});
test("reciproca: due mani insieme a ogni battito non danno mai un battito giusto", () => {
  const tocchi = []; for (let n = 1; n < 9; n++) tocchi.push(["dx", n], ["sx", n + 0.02]);
  const r = prova(nuovo("rec"), tocchi);
  assert.equal(r.verdi, 0);
  assert.deepEqual([...new Set(r.finali)], ["entrambe"]);
});
test("reciproca: la stessa mano su due battiti di fila è mano sbagliata", () => {
  const r = prova(nuovo("rec"), [["dx", 1], ["dx", 2], ["dx", 3]]);
  assert.deepEqual(r.finali, ["ok", "mano", "ok"]);
});
test("reciproca: l'alternanza segue i battiti anche quando se ne salta uno", () => {
  assert.deepEqual(prova(nuovo("rec"), [["dx", 1], ["dx", 3]]).finali, ["ok", "ok"]);
  assert.deepEqual(prova(nuovo("rec"), [["dx", 1], ["sx", 3]]).finali, ["ok", "mano"]);
});
test("reciproca: stessa mano due volte sullo stesso battito = tocchi multipli", () => {
  const r = prova(nuovo("rec"), [["dx", 1], ["sx", 2], ["sx", 2.1]]);
  assert.deepEqual(r.finali, ["ok", "multiplo"]);
});
test("reciproca: fuori tolleranza con la mano giusta non è verde", () => {
  const r = prova(nuovo("rec"), [["dx", 1], ["sx", 2.3]]);
  assert.deepEqual(r.finali, ["ok", "ritardo"]);
  assert.equal(r.verdi, 1);
});
test("reciproca: una partenza con due mani non fissa il lato", () => {
  const r = prova(nuovo("rec"), [["dx", 1], ["sx", 1.05], ["sx", 2], ["dx", 3]]);
  assert.deepEqual(r.finali, ["entrambe", "ok", "ok"]);
});
test("reciproca: la mano attesa mostrata cambia a ogni battito", () => {
  const g = nuovo("rec");
  assert.equal(g.prossima(0.9), null);
  g.tocco("dx", 1);
  assert.equal(g.prossima(1.1), "sx");
  assert.equal(g.prossima(2.1), "sx");
  assert.equal(g.prossima(2.3), "dx");
});

test("simmetrica: un destro e un sinistro insieme sono verdi", () => {
  const r = prova(nuovo("sym"), [["dx", 1], ["sx", 1.03], ["sx", 2], ["dx", 2.04]]);
  assert.deepEqual(r.finali, ["ok", "ok"]);
});
test("simmetrica: una mano sola, sfasate, fuori tempo o multiple non sono mai verdi", () => {
  const r = prova(nuovo("sym"), [["dx", 1], ["dx", 2], ["sx", 2.1], ["dx", 3.3], ["sx", 3.32], ["dx", 4], ["sx", 4], ["dx", 4.1], ["sx", 5.3]]);
  assert.deepEqual(r.finali, ["giallo", "giallo", "rosso", "multiplo", "viola"]);
  assert.equal(r.verdi, 0);
});

test("ogni battito viene contato una sola volta, anche fermando la prova", () => {
  const g = nuovo("sync");
  g.tocco("dx", 1);
  const f = g.chiudi().filter(e => e.fase === "finale");
  assert.equal(f.length, 1);
  assert.equal(f[0].esito, "ok");
  assert.equal(g.chiudi().length, 0);
});
test("metronomo velocissimo (500 BPM): un tocco per battito resta giusto, due no", () => {
  const veloce = Array.from({ length: 60 }, (_, n) => ({ n, t: 1 + n * 0.12 }));
  assert.deepEqual(prova(nuovo("sync", 0.2, 0.05, veloce), [["dx", 1], ["dx", 1.12], ["dx", 1.24]], 3).finali, ["ok", "ok", "ok"]);
  assert.deepEqual(prova(nuovo("sync", 0.2, 0.05, veloce), [["dx", 1], ["dx", 1.04]], 3).finali, ["multiplo"]);
});
test("nessun battito ancora partito: il tocco è ignorato", () => {
  assert.deepEqual(nuovo("sync", 0.2, 0.05, []).tocco("dx", 1), []);
});
