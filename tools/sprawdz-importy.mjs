// ============================================================================
// Narzędzie diagnostyki importów i referencji ID dla GRAFIK (GitHub Pages: case-sensitive)
// Uruchomienie: node tools/sprawdz-importy.mjs
// ============================================================================
import fs from "fs";
import path from "path";

const ROOT = "c:\\Users\\Marcin\\Desktop\\GRAFIK";
const JS_DIR = path.join(ROOT, "js");
const HTML = path.join(ROOT, "index.html");
const PAGES_YML = path.join(ROOT, ".github", "workflows", "pages.yml");

let bledy = 0;
let ostrzezenia = 0;

function log(tekst, typ = "info") {
  const prefixy = { blad: "❌ BŁĄD:", ostrzezenie: "⚠️ OSTRZEŻENIE:", ok: "✅", info: "ℹ️" };
  console.log((prefixy[typ] || "") + " " + tekst);
  if (typ === "blad") bledy++;
  else if (typ === "ostrzezenie") ostrzezenia++;
}

let htmlId = new Set();
try {
  const html = fs.readFileSync(HTML, "utf8");
  const reId = /id\s*=\s*["']([^"']+)["']/g;
  let m;
  while ((m = reId.exec(html)) !== null) htmlId.add(m[1]);
} catch (e) {
  log("Nie można odczytać index.html: " + e.message, "blad");
}


let jsIdRefs = [];
const plikiJS = fs.readdirSync(JS_DIR).filter(f => f.endsWith(".js")).sort();
for (const plik of plikiJS) {
  const full = path.join(JS_DIR, plik);
  const linie = fs.readFileSync(full, "utf8").split("\n");
  linie.forEach((linia, i) => {
    const re1 = /getElementById\(\s*["']([^"']+)["']\)/g;
    let m;
    while ((m = re1.exec(linia)) !== null) jsIdRefs.push({ plik, linia: i + 1, id: m[1], src: "getElementById" });
    const re2 = /querySelector\(\s*["']#([^"']+)["']\)/g;
    while ((m = re2.exec(linia)) !== null) jsIdRefs.push({ plik, linia: i + 1, id: m[1], src: 'querySelector("#")' });
  });
}
for (const ref of jsIdRefs) {
  if (!htmlId.has(ref.id)) {
    log(ref.plik + ":" + ref.linia + " — " + ref.src + " \"" + ref.id + "\" nie istnieje w index.html", "blad");
  }

function pobierzEksporty(full) {
  try {
    const zaw = fs.readFileSync(full, "utf8");
    const eksporty = new Set();
    const re = /export\s+(?:function\s+(\w+)|const\s+(\w+)|let\s+(\w+)|var\s+(\w+)|class\s+(\w+)|\{([^}]*)\}|async\s+function\s+(\w+))/g;
    let m;
    while ((m = re.exec(zaw)) !== null) {
      if (m[1]) eksporty.add(m[1]);
      else if (m[2]) eksporty.add(m[2]);
      else if (m[3]) eksporty.add(m[3]);
      else if (m[4]) eksporty.add(m[4]);
      else if (m[5]) eksporty.add(m[5]);
      else if (m[6]) {
        m[6].split(",").forEach(czesc => {
          const cz = czesc.trim().replace(/[{}]/g, "");
          const parts = cz.split(/\s+as\s+/);
          const nazwa = (parts.length > 1 ? parts[1] : parts[0]).trim();
          if (nazwa) eksporty.add(nazwa);
        });
      }
      else if (m[7]) eksporty.add(m[7]);
    }
    return eksporty;
  } catch (e) {
    return null;
  }
}

const importyRe = /import\s+(?:\{[^}]*\}|\w+|\*\s+as\s+\w+)\s+from\s+["'](\.\/[^"']+)["']/g;
for (const plik of plikiJS) {
  const full = path.join(JS_DIR, plik);
  const zaw = fs.readFileSync(full, "utf8");
  let m;
  while ((m = importyRe.exec(zaw)) !== null) {
    let cel = m[1];
    if (!cel.endsWith(".js")) continue;
    const celFull = path.join(JS_DIR, cel);
    if (!fs.existsSync(celFull)) {
      const dir = path.dirname(celFull);
      const base = path.basename(cel);
      const istniejące = fs.readdirSync(dir).filter(f => f.toLowerCase() === base.toLowerCase());
      if (istniejące.length === 0) {
        log(plik + ': import "' + cel + '" — plik nie istnieje (wielkość liter: "' + base + '")', "blad");
      } else {
        log(plik + ': import "' + cel + '" — plik istnieje jako "' + istniejące[0] + '" (błędna wielkość liter)', "blad");
      }
      continue;
    }
    const eksporty = pobierzEksporty(celFull);
    if (eksporty === null) {
      log(plik + ': import "' + cel + '" — nie można przeanalizować eksportów', "ostrzezenie");
      continue;
    }
    const importKlauzula = m[0];
    const nazwyImport = [];
    const nawiasy = importKlauzula.match(/\{([^}]*)\}/);
    if (nawiasy) {
      nawiasy[1].split(",").forEach(czesc => {
        const n = czesc.trim().split(/\s+as\s+/)[0].trim();
        if (n) nazwyImport.push(n);
      });
    } else {
      const domyslny = importKlauzula.match(/import\s+(\w+)\s+from/);
      if (domyslny) nazwyImport.push(domyslny[1]);
    }
    for (const nazwa of nazwyImport) {
      if (!eksporty.has(nazwa)) {
        log(plik + ': import "' + nazwa + '" z "' + cel + '" — nie jest eksportowany', "blad");
      }
    }
  }
}


let pagesOk = true;
try {
  const yml = fs.readFileSync(PAGES_YML, "utf8");
  if (!yml.includes("cp index.html _site/")) { log("pages.yml: brak kopiowania index.html", "blad"); pagesOk = false; }
  if (!yml.includes("cp style.css _site/")) { log("pages.yml: brak kopiowania style.css", "blad"); pagesOk = false; }
  if (!yml.includes("cp firebase-config.js _site/")) { log("pages.yml: brak kopiowania firebase-config.js", "blad"); pagesOk = false; }
  if (!yml.includes("cp -r js _site/")) { log("pages.yml: brak kopiowania folderu js/", "blad"); pagesOk = false; }
  const linieYml = yml.split("\n");
  linieYml.forEach((linia, i) => {
    if (linia.includes("cp ") && (/[A-Za-z]:\\|\/\//.test(linia))) {
      log("pages.yml:" + (i + 1) + " — ścieżka bezwzględna: " + linia.trim(), "blad");
      pagesOk = false;
    }
  });
  if (pagesOk) log("pages.yml: kopiuje index.html, style.css, firebase-config.js i js/ ścieżkami względnymi", "ok");
} catch (e) {
  log("Nie można odczytać pages.yml: " + e.message, "blad");
}

console.log("\n================================================");
console.log("Wynik: " + bledy + " błąd(ów), " + ostrzezenia + " ostrzeżeń");
process.exit(bledy > 0 ? 1 : 0);

}
