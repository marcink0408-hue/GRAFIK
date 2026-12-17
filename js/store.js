// ============================================================
// GRAFIK – stan aplikacji, localStorage, sync z Firebase
// ============================================================

import { generujKlucz } from "./config.js";
import { zapiszGrafik, pobierzGrafik, initDb, dbReady } from "./db.js";

let stan = {
  klucz: null,
  miesiac: null, // "YYYY-MM"
  obowiazujacyMiesiac: null, // "YYYY-MM" miesiąc z obowiązującym grafikiem
  lastView: null, // "YYYY-MM" ostatnio oglądany
  manual: {}, // klucz: "YYYY-MM" -> { [pracownikId]: { [dzien]: kod } }
  object2: {}, // klucz: "YYYY-MM" -> { [pracownikId]: { [dzien]: "Z12"|"Z9" } }
  archive: [], // lista archiwalnych wersji { klucz, miesiac, wariant, dataZapisu, dane }
  ustawionyWariant: null, // "1/1" | "2/2" | "hybryda"
  lastSync: null
};

let subskrybenci = [];
let firebaseInitDone = false;

export function getStan() {
  return stan;
}

export function setStan(nowy) {
  stan = { ...stan, ...nowy };
  powiadom();
}

export function aktualizuj(cb) {
  cb(stan);
  zapiszLokalnie();
  powiadom();
  syncFirebase();
}

export function subskrybuj(fn) {
  subskrybenci.push(fn);
  return () => {
    subskrybenci = subskrybenci.filter(f => f !== fn);
  };
}

function powiadom() {
  subskrybenci.forEach(fn => fn(stan));
}

// ---------- localStorage ----------

const LS_PREFIX = "grafik_";

function lsKlucz(k) {
  return LS_PREFIX + k;
}

export function zapiszLokalnie() {
  try {
    localStorage.setItem(lsKlucz("stan"), JSON.stringify(stan));
  } catch (e) {
    console.error("[LS] Błąd zapisu:", e);
  }
}

export function wczytajLokalnie() {
  try {
    const raw = localStorage.getItem(lsKlucz("stan"));
    if (raw) {
      const s = JSON.parse(raw);
      stan = { ...stan, ...s };
      return true;
    }
  } catch (e) {
    console.error("[LS] Błąd odczytu:", e);
  }
  return false;
}

// ---------- klucz grafik (40 znaków) ----------

export function getKlucz() {
  return stan.klucz;
}

export function ustawKlucz(klucz) {
  stan.klucz = klucz;
  zapiszLokalnie();
}

export function wygenerujIZapiszKlucz() {
  const k = generujKlucz();
  stan.klucz = k;
  zapiszLokalnie();
  return k;
}

// ---------- miesiąc ----------

export function getMiesiac() {
  return stan.miesiac;
}

export function ustawMiesiac(m) {
  stan.miesiac = m;
  zapiszLokalnie();
}

// ---------- dane miesiąca (manual + object2) ----------

export function getDaneMiesiaca(miesiac) {
  return {
    manual: (stan.manual && stan.manual[miesiac]) || {},
    object2: (stan.object2 && stan.object2[miesiac]) || {}
  };
}

export function ustawKomorke(miesiac, pracownikId, dzien, kod, typ = "manual") {
  if (!stan.manual) stan.manual = {};
  if (!stan.manual[miesiac]) stan.manual[miesiac] = {};
  if (!stan.manual[miesiac][pracownikId]) stan.manual[miesiac][pracownikId] = {};

  if (typ === "object2") {
    if (!stan.object2) stan.object2 = {};
    if (!stan.object2[miesiac]) stan.object2[miesiac] = {};
    if (!stan.object2[miesiac][pracownikId]) stan.object2[miesiac][pracownikId] = {};
    if (kod === null || kod === "") {
      delete stan.object2[miesiac][pracownikId][dzien];
      if (Object.keys(stan.object2[miesiac][pracownikId]).length === 0)
        delete stan.object2[miesiac][pracownikId];
    } else {
      stan.object2[miesiac][pracownikId][dzien] = kod;
    }
  } else {
    if (kod === null || kod === "") {
      delete stan.manual[miesiac][pracownikId][dzien];
      if (Object.keys(stan.manual[miesiac][pracownikId]).length === 0)
        delete stan.manual[miesiac][pracownikId];
    } else {
      stan.manual[miesiac][pracownikId][dzien] = kod;
    }
  }
}

// ---------- archive ----------

export function getArchive() {
  return stan.archive || [];
}

export function doArchiwum(wpis) {
  if (!stan.archive) stan.archive = [];
  stan.archive.unshift({
    id: Date.now().toString() + Math.random().toString(36).slice(2),
    data: new Date().toISOString(),
    ...wpis
  });
  // max 50 pozycji
  if (stan.archive.length > 50) stan.archive.length = 50;
}

export function ustawWariantObowiazujacy(wariant) {
  stan.ustawionyWariant = wariant;
}

// ---------- Firebase sync ----------

export async function initFirebase() {
  if (firebaseInitDone) return;
  firebaseInitDone = true;
  try {
    await initDb();
    if (dbReady() && stan.klucz) {
      const zdalne = await pobierzGrafik(stan.klucz);
      if (zdalne) {
        // scal: zdalne nadpisuje localStorage jeśli jest nowsze
        const zLast = zdalne.lastSync || 0;
        const lLast = stan.lastSync || 0;
        if (zLast > lLast) {
          stan = { ...stan, ...zdalne };
        }
      }
    }
  } catch (e) {
    console.error("[SYNC] Błąd inicjalizacji sync:", e);
  }
  zapiszLokalnie();
}

export async function syncFirebase() {
  if (!dbReady() || !stan.klucz) return;
  stan.lastSync = Date.now();
  try {
    await zapiszGrafik(stan.klucz, stan);
    zapiszLokalnie();
  } catch (e) {
    console.error("[SYNC] Błąd synchronizacji:", e);
  }
}