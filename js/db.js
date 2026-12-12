// js/db.js — Warstwa dostępu do danych. Dwie implementacje: Firebase RTDB i tryb demo.
// API: subskrybujMiesiac, zapiszKody, glosuj, publikuj, dziennik, archiwum, wolajFunkcje.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, onValue, set, update, push, remove } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { firebaseConfig, FUNCTION_URL } from "../firebase-config.js";
import { store } from "./store.js";
import { demo } from "./demo.js";

let tryb = "demo";
let rtdb;

function jestPlaceholder() {
  if (!firebaseConfig) return true;
  const api = String(firebaseConfig.apiKey || "");
  const url = String(firebaseConfig.databaseURL || "");
  return api.includes("TWOJ") || api.includes("YOUR") || !api
    || url.includes("TWOJ") || url.includes("YOUR") || !url
    || !FUNCTION_URL || FUNCTION_URL.includes("TWOJ") || FUNCTION_URL.includes("YOUR");
}

export function initDb() {
  if (jestPlaceholder()) {
    tryb = "demo";
    store.set({ demo: true });
    store.patch("status", { stan: "demo", komunikat: "Tryb demonstracyjny" });
    return { tryb: "demo" };
  }
  tryb = "firebase";
  const app = initializeApp(firebaseConfig);
  rtdb = getDatabase(app);
  store.set({ demo: false });
  return { tryb: "firebase" };
}

export function getTryb() { return tryb; }

// ---- subskrypcja miesiąca ----
export function subskrybujMiesiac(klucz, onChange) {
  if (tryb === "demo") return demo.subskrybujMiesiac(klucz, onChange);
  const r = ref(rtdb, `miesiace/${klucz}`);
  const unsub = onValue(r, (snap) => {
    try { onChange(snap.val() || null); } catch (e) { console.error("subskrybujMiesiac onChange:", e); }
  });
  return () => { try { rtdb && ref(rtdb, `miesiace/${klucz}`); } catch (e) {}; unsub(); };
}

// ---- zapis kodów (jeden atomowy update) ----
export function zapiszKody(klucz, kto, kody) {
  // kody: { pracownik: { dXX: { kod, godziny? } } }
  const aktualizacje = {};
  const wolne = {};
  const d2 = {};
  const przypiete = {};
  const dziennik = [];
  const dzien = new Date().toISOString();

  for (const p of Object.keys(kody)) {
    const dni = kody[p] || {};
    const wolneP = [];
    const d2P = {};
    const przypieteP = {};
    for (const [dKlucz, wpis] of Object.entries(dni)) {
      if (!wpis) { continue; }
      const kod = wpis.kod;
      if (["X","U","CH"].includes(kod)) wolneP.push(parseInt(dKlucz.replace("d",""),10));
      if (kod === "Z" && wpis.godziny != null) d2P[dKlucz] = wpis.godziny;
      if (kod === "D") przypieteP[parseInt(dKlucz.replace("d",""),10)] = "D1";
      if (kod === "N") przypieteP[parseInt(dKlucz.replace("d",""),10)] = "N1";
    }
    aktualizacje[`kody/${p}`] = dni;
    wolne[p] = wolneP;
    d2[p] = d2P;
    przypiete[p] = przypieteP;
  }

  const zapis = {
    kody: aktualizacje.kody || {},
    wolne,
    d2,
    przypiete,
    ostatniaZmiana: { kto, kiedy: Date.now()/1000, opis: `Edycja dni: ${kto}` },
  };
  // dziennik push
  const refDziennik = tryb === "firebase" ? ref(rtdb, `miesiace/${klucz}/dziennik`) : null;
  if (refDziennik) {
    push(refDziennik, { kto, kiedy: Date.now()/1000, akcja: "edycja_dni", opis: `Edycja dni: ${kto}` });
  }

  return tryb === "firebase"
    ? update(ref(rtdb, `miesiace/${klucz}`), zapis).then(() => zapis)
    : demo.zapiszKody(klucz, kto, zapis);
}

// ---- głosowanie / akceptacja wariantu ----
export function glosuj(klucz, kto, wariant) {
  if (tryb === "demo") return demo.glosuj(klucz, kto, wariant);
  return update(ref(rtdb, `miesiace/${klucz}/zatwierdzenia`), { [kto]: wariant }).then(() => true);
}

// ---- publikacja ----
export function publikuj(klucz, kto, wariant, wersja) {
  if (tryb === "demo") return demo.publikuj(klucz, kto, wariant, wersja);
  const refM = ref(rtdb, `miesiace/${klucz}`);
  return update(refM, {
    etap: "opublikowany",
    zatwierdzenia: {},
    ostatniaZmiana: { kto, kiedy: Date.now()/1000, opis: `Opublikowano wersję ${wersja} (${kto})` },
  }).then(() => {
    return push(ref(rtdb, `archiwum/${klucz}`), {
      ktoWywołał: kto, ktoOpublikował: kto, zatwierdzili: Object.keys(store.getK().zatwierdzenia || {}),
      wariant, wersja, opis: `Publikacja wersji ${wersja}`,
    });
  }).then(() => true);
}

// ---- dziennik ----
export function dziennik(klucz, onChange) {
  if (tryb === "demo") return demo.dziennik(klucz, onChange);
  const r = ref(rtdb, `miesiace/${klucz}/dziennik`);
  return onValue(r, (snap) => {
    const raw = snap.val() || [];
    const lista = Object.entries(raw).map(([id, v]) => ({ id, ...v })).sort((a,b)=>(b.kiedy||0)-(a.kiedy||0));
    onChange(lista.slice(0, 50));
  });
}

// ---- archiwum ----
export function archiwum(klucz, onChange) {
  if (tryb === "demo") return demo.archiwum(klucz, onChange);
  const r = ref(rtdb, `archiwum/${klucz}`);
  return onValue(r, (snap) => {
    const raw = snap.val() || {};
    const lista = Object.entries(raw).map(([id, v]) => ({ id, ...v })).sort((a,b)=>(b.wersja||0)-(a.wersja||0));
    onChange(lista);
  });
}

// ---- wywołanie funkcji Cloud (przelicz grafik) ----
export async function wolajFunkcje(payload) {
  if (tryb === "demo") return demo.wolajFunkcje(payload);
  const odp = await fetch(FUNCTION_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
  if (!odp.ok) throw new Error(`HTTP ${odp.status}`);
  return await odp.json();
}
