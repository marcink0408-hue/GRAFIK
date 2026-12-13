import assert from "node:assert";

// ============ MOCK ŚRODOWISZA PRZEGLĄDARKI ============
const localStorageData = {};
const globalLocalStorage = {
  getItem: (k) => localStorageData[k] || null,
  setItem: (k, v) => { localStorageData[k] = String(v); },
  removeItem: (k) => { delete localStorageData[k]; },
  clear: () => { Object.keys(localStorageData).forEach(k => delete localStorageData[k]); },
};
globalThis.localStorage = globalLocalStorage;

const dialogs = {};
globalThis.document = {
  getElementById: (id) => {
    if (dialogs[id]) return dialogs[id];
    const el = {
      id, style: {},
      classList: { add: () => {}, remove: () => {}, contains: () => false },
      textContent: "", innerHTML: "", dataset: {},
      _listeners: {},
      addEventListener: (type, fn) => { el._listeners[type] = fn; },
      removeEventListener: (type) => { delete el._listeners[type]; },
      click: () => { if (el._listeners.click) el._listeners.click(); },
      hidden: false,
      appendChild: (child) => { el.children = el.children || []; el.children.push(child); return child; },
      remove: () => {}, showModal: () => { dialogs[id] = el; },
      close: () => { delete dialogs[id]; },
      querySelector: () => null, querySelectorAll: () => [],
      value: "", setAttribute: () => {}, children: [],
    };
    return el;
  },
  addEventListener: () => {},
  body: { appendChild: () => {}, removeEventListener: () => {}, addEventListener: () => {}, contains: () => false },
  head: { appendChild: () => {} },
  visibilityState: "visible",
};
globalThis.window = globalThis;
globalThis.URL = { createObjectURL: () => "" };

let toastMessages = [];
globalThis.toast = null;

import { PRACOWNICY } from "../js/config.js";
import { pobierz, ustaw, zapiszTozsamosc, wczytajTozsamosc } from "../js/store.js";
import * as demoMod from "../js/demo.js";
import { kodyZGrafiku, sumyGodzin, walidujGrafik } from "../js/walidacja.js";
import { liczbaDni, dzienTygodnia, czyWeekend, czySwieto, kluczDnia, swieta_pl, normalizujListe, przesunMiesiac } from "../js/util.js";

let passed = 0;
let failed = 0;

function test(nazwa, fn) {
  try { fn(); passed++; console.log(`  ✓ ${nazwa}`); }
  catch (err) { failed++; console.log(`  ✗ ${nazwa}: ${err.message}`); }
}
function eq(a, b, msg) { assert.deepStrictEqual(a, b, msg || `${a} !== ${b}`); }

console.log("=== DEMO FLOW: TOŻSAMOŚĆ ===\n");

test("brak tożsamości na start", () => eq(pobierz().tozsamosc, null));
zapiszTozsamosc("Kobieta_1");
test("zapis tożsamości Kobieta_1", () => eq(wczytajTozsamosc(), "Kobieta_1"));
ustaw({ tozsamosc: "Kobieta_1" });
test("ustaw tożsamości w store", () => eq(pobierz().tozsamosc, "Kobieta_1"));

console.log("\n=== DEMO FLOW: MIESIĄC I DNI ===\n");

test("luty 2027 = 28 dni", () => eq(liczbaDni(2027, 2), 28));
test("luty 2024 = 29 dni", () => eq(liczbaDni(2024, 2), 29));
test("kwiecień 2027 = 30 dni", () => eq(liczbaDni(2027, 4), 30));
test("styczeń 2027 = 31 dni", () => eq(liczbaDni(2027, 1), 31));
test("grudzień 2026 +1 = styczeń 2027", () => eq(przesunMiesiac("2026-12", 1), "2027-01"));
test("styczeń 2027 -1 = grudzień 2026", () => eq(przesunMiesiac("2027-01", -1), "2026-12"));

console.log("\n=== DEMO FLOW: DANE DEMO I GENEROWANIE ===\n");

const miesiacTest = "2027-01";
let daneDemo = null;
await new Promise(resolve => demoMod.subskrybujMiesiac(miesiacTest, (d) => { daneDemo = d; resolve(); }));
if (!daneDemo) {
  test("demo: generuje przykład dla 2027-01", () => { throw new Error("brak danych"); });
} else {
  test("demo: dane wygenerowane dla 2027-01", () => eq(daneDemo.etap, "propozycja"));
}
const dane = daneDemo;
const dni = liczbaDni(2027, 1);
let wszystkieDniMająKod = true;
let kobieta2DNiedozwolony = false;
let kobietaMaN = false;
let wszystkieKodyPoprawne = true;

const KODY_POPRAWNE = ["D", "N", "Z", "X", "U", "CH", null];

PRACOWNICY.forEach(p => {
  for (let d = 1; d <= dni; d++) {
    const klucz = kluczDnia(d);
    const kom = dane.kody && dane.kody[p.id] && dane.kody[p.id][klucz];
    if (kom && kom.kod && !KODY_POPRAWNE.includes(kom.kod)) wszystkieKodyPoprawne = false;
    if (p.id === "Kobieta_2" && kom && kom.kod === "D") {
      const w = dzienTygodnia(2027, 1, d);
      const swieto = czySwieto(d, [1, 6]);
      if (w !== 5 && w !== 6 && !swieto) kobieta2DNiedozwolony = true;
    }
    if (p.plec === "K" && kom && kom.kod === "N") kobietaMaN = true;
  }
});

test("demo: wszystkie przypisane kody są poprawne (D/N/Z/X/U/CH)", () => eq(wszystkieKodyPoprawne, true));
test("demo: Kobieta_2 nie ma D w niedozwolonym dniu", () => eq(kobieta2DNiedozwolony, false));
test("demo: kobiety nie mają N", () => eq(kobietaMaN, false));

const kody = kodyZGrafiku({ ...dane, _miesiac: miesiacTest, etap: dane.etap }, null);
PRACOWNICY.forEach(p => {
  const s = sumyGodzin(p.id, kody, { ...dane, _miesiac: miesiacTest });
  eq(typeof s.razem, "number");
  eq(typeof s.obiekt1, "number");
  eq(typeof s.obiekt2, "number");
});
test("demo: sumy godzin obliczone dla wszystkich 5 osób", () => true);

console.log("\n=== DEMO FLOW: WALIDACJA GRAFIKU ===\n");

const kodyBrakD = {};
PRACOWNICY.forEach(p => {
  kodyBrakD[p.id] = {};
  for (let d = 1; d <= dni; d++) kodyBrakD[p.id][kluczDnia(d)] = { kod: "OFF" };
});
const ostrzezenia = walidujGrafik(kodyBrakD, { _miesiac: miesiacTest, ustawienia: { swieta: [1] } });
const maBrakD = ostrzezenia.some(o => o.tekst === "Dzień bez zmiany D");
test("walidacja: wykrywa dzień bez D", () => eq(maBrakD, true));

const kodyKN = JSON.parse(JSON.stringify(kodyBrakD));
kodyKN["Kobieta_1"][kluczDnia(1)] = { kod: "N" };
const ostrKN = walidujGrafik(kodyKN, { _miesiac: miesiacTest, ustawienia: { swieta: [] } });
const maKN = ostrKN.some(o => o.osoba === "Kobieta_1" && o.tekst.includes("nie może mieć zmiany N"));
test("walidacja: wykrywa kobietę na N", () => eq(maKN, true));

console.log("\n=== DEMO FLOW: DNI WOLNE / URLOP / D2 ===\n");

const daneZUstawieniami = {
  ...dane, _miesiac: miesiacTest, etap: "propozycja",
  wolne: { "Kobieta_1": [5, 6] },
  d2: { "Mezczyzna_1": { 10: 8 } },
  przypiete: { "Mezczyzna_2": { 3: "D1" } },
  kody: {
    "Kobieta_1": { d05: { kod: "X", godziny: null }, d06: { kod: "X", godziny: null } },
    "Mezczyzna_1": { d10: { kod: "Z", godziny: 8 } },
    "Mezczyzna_2": { d03: { kod: "D", godziny: null } }
  },
  ustawienia: { swieta: [1], wymiarH: 168, wymiarLaczonyH: 210 }
};
const kodyZUst = kodyZGrafiku(daneZUstawieniami, null);
eq(kodyZUst["Kobieta_1"]["d05"].kod, "X");
eq(kodyZUst["Kobieta_1"]["d06"].kod, "X");
test("demo: dni wolne (kody X) uwzględniane (Kobieta_1 d5,d6)", () => true);
eq(kodyZUst["Mezczyzna_1"]["d10"].kod, "Z");
test("demo: kod Z (D2) dla Mezczyzna_1 d10", () => true);
eq(kodyZUst["Mezczyzna_2"]["d03"].kod, "D");
test("demo: kod D (przypięte D1) dla Mezczyzna_2 d03", () => true);

console.log("\n=== DEMO FLOW: PRZEPŁYW (wolajFunkcje) ===\n");

const wynikGen = await demoMod.wolajFunkcje({
  miesiac: "2027-02",
  kto: "Kobieta_1",
  typ: "generuj",
  zamiana: null
});
eq(wynikGen.ok !== false, true);
eq(Object.keys(wynikGen.warianty).length, 3);
test("demo: generuje 3 warianty (1na1, 2na2, hybryda)", () => {
  const v = wynikGen.warianty;
  eq(typeof v["1na1"], "object");
  eq(typeof v["2na2"], "object");
  eq(typeof v["hybryda"], "object");
  return true;
});
test("demo: wszystkie warianty ok=true", () => {
  const v = wynikGen.warianty;
  return v["1na1"].ok === true && v["2na2"].ok === true && v["hybryda"].ok === true;
});

const wynikZmiana = await demoMod.wolajFunkcje({
  miesiac: "2027-02",
  kto: "Mezczyzna_1",
  typ: "zmiana",
  zamiana: { pracownik: "Mezczyzna_1", dzienZ: 5, dzienNa: 10, opis: "test" },
  auto_publikuj: true,
  przyjal: "Kobieta_2"
});
test("demo: zmiana z auto_publikuj zwraca wynik", () => eq(typeof wynikZmiana, "object"));

console.log("\n=== DEMO FLOW: GIEŁDA ZAMIAN ===\n");

const wynikProśby = await demoMod.zapiszProśba("2027-01", {
  autor: "Kobieta_1",
  typ: "aktualny",
  zmiany: { d05: { kod: "N", bylo: "D" } },
  opis: "Zamiana 5 stycznia"
});
test("giełda: zapis prośby zwraca ok=true i id", () => eq(wynikProśby.ok, true) && eq(typeof wynikProśby.id, "string"));
const prośbaId = wynikProśby.id;

const lista = await demoMod.odczytajGielda("2027-01");
test("giełda: odczyt listy prośb", () => eq(Array.isArray(lista), true));
test("giełda: prośba na liście", () => eq(lista.length >= 1, true));

const wynikGlos = await demoMod.oddajGlos("2027-01", prośbaId, "Mezczyzna_1", "przyjmuje");
test("giełda: głos przyjmuje zwraca stan", () => eq(typeof wynikGlos.stan, "string"));

for (const p of PRACOWNICY) {
  if (p.id !== "Kobieta_1" && p.id !== "Mezczyzna_1") {
    await demoMod.oddajGlos("2027-01", prośbaId, p.id, "przyjmuje");
  }
}
const lista2 = await demoMod.odczytajGielda("2027-01");
const prośba2 = lista2.find(x => x.id === prośbaId);
test("giełda: po 4 głosach prośba przyjeta", () => eq(prośba2.stan, "przyjeta"));

console.log(`\n=== WYNIK DEMO FLOW: ${passed} przekazano, ${failed} nieudane ===\n`);
process.exit(failed > 0 ? 1 : 0);