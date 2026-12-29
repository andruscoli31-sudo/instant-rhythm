// Costruisce la pagina unica dell'app a partire da src/.
//   node strumenti/costruisci.mjs            scrive index.html e app/src/main/assets/index.html
//   node strumenti/costruisci.mjs --verifica controlla soltanto che siano aggiornati (usato nella compilazione)
import { readFileSync, writeFileSync } from "node:fs";
const base = new URL("../", import.meta.url);
const leggi = p => readFileSync(new URL(p, base), "utf8");
const includi = s => s.replace(/^[ \t]*\/\*@includi (.+?)@\*\/[ \t]*$/gm, (_, f) => includi(leggi("src/" + f)).trimEnd());   // anche dentro i file inclusi

const versione = leggi("app/build.gradle.kts").match(/versionName = "([^"]+)"/)[1];
const ritmo = Buffer.from(includi(leggi("src/ritmo.html"))).toString("base64");
const pagina = includi(leggi("src/app.html")).replace("@RITMO_B64@", () => ritmo).replaceAll("@VERSIONE@", versione);

const uscite = ["index.html", "app/src/main/assets/index.html"];
if (process.argv.includes("--verifica")) {
  const vecchie = uscite.filter(p => leggi(p) !== pagina);
  if (vecchie.length) { console.error("Da ricostruire con «node strumenti/costruisci.mjs»: " + vecchie.join(", ")); process.exit(1); }
  console.log("Pagina aggiornata, versione " + versione);
} else {
  uscite.forEach(p => writeFileSync(new URL(p, base), pagina));
  console.log("Scritte " + uscite.join(" e ") + " (versione " + versione + ")");
}
