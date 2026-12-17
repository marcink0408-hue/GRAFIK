// ============================================================
// GRAFIK – integracja z Firebase Realtime Database
// ============================================================

import { firebaseConfig, firebaseConfigIsReady } from "./firebase-config.js";

let db = null;
let ready = false;
let initPromise = null;

const CDN = "https://www.gstatic.com/firebasejs/10.7.1";

export function dbReady() {
  return ready;
}

export async function initDb() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!firebaseConfigIsReady()) {
      ready = false;
      db = null;
      console.log("[DB] Firebase niezakonfigurowane – tryb lokalny (localStorage).");
      return { ready: false };
    }
    try {
      const appMod = await import(`${CDN}/firebase-app.js`);
      const dbMod = await import(`${CDN}/firebase-database.js`);
      const { initializeApp } = appMod;
      const { getDatabase } = dbMod;

      const app = initializeApp(firebaseConfig);
      db = getDatabase(app);
      ready = true;
      console.log("[DB] Firebase Realtime Database połączony.");
      return { ready: true };
    } catch (e) {
      console.error("[DB] Błąd inicjalizacji Firebase:", e);
      ready = false;
      db = null;
      return { ready: false };
    }
  })();
  return initPromise;
}

function sciezka(klucz) {
  return `g/${klucz}`;
}

function dbMod() {
  if (!db) throw new Error("Baza niezaimportowana");
  return db;
}

export async function zapiszGrafik(klucz, dane) {
  if (!db || !ready) return false;
  try {
    const m = await import(`${CDN}/firebase-database.js`);
    const { set, ref } = m;
    await set(ref(getDb(), sciezka(klucz)), dane);
    return true;
  } catch (e) {
    console.error("[DB] Błąd zapisu:", e);
    return false;
  }
}

export async function pobierzGrafik(klucz) {
  if (!db || !ready) return null;
  try {
    const m = await import(`${CDN}/firebase-database.js`);
    const { get, ref } = m;
    const snap = await get(ref(getDb(), sciezka(klucz)));
    return snap.exists() ? snap.val() : null;
  } catch (e) {
    console.error("[DB] Błąd odczytu:", e);
    return null;
  }
}

function getDb() {
  if (!db) throw new Error("Baza niezaimportowana");
  return db;
}