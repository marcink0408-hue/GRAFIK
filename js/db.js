// Warstwa danych: jedno API dla Firebase i trybu demo (pamięć + localStorage)
// Wszystkie wywołania w try/catch (pkt 9 SPEC)

import { PRACOWNICY } from "./config.js";
import { normalizujD2, denormalizujD2, normalizujListe, formatDaty } from "./util.js";

const STORAGE_DEMO = "grafik_demo_";

let _db = null;
let _connected = false;
let _firebaseMod = null;

// Eksportuj funkcje Firebase dla modułów które ich potrzebują (przeplyw.js)
export function _getFirebaseMod() {
  return _firebaseMod;
}
export function _getDb() {
  return _db;
}

function _czyPlaceholder(cfg) {
  if (!cfg) return true;
  const vals = Object.values(cfg).filter(v => typeof v === "string");
  return vals.some(v => /TWOJ|YOUR|placeholder/i.test(v)) || !cfg.databaseURL;
}

async function _zainicjujFirebase() {
  const firebaseDb = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js");
  _firebaseMod = firebaseDb;
  return firebaseDb;
}

export async function inicjuj() {
  try {
    const { firebaseConfig, FUNCTION_URL } = await import("./firebase-config.js");

    if (_czyPlaceholder(firebaseConfig) || /TWOJ|YOUR|placeholder/i.test(FUNCTION_URL || "")) {
      console.warn("[db] Wykryto placeholders — tryb demo");
      return { tryb: "demo", polaczono: true };
    }

    await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js");
    const firebaseDb = await _zainicjujFirebase();
    const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js");

    const app = initializeApp(firebaseConfig);
    _db = firebaseDb.getDatabase(app);

    const connectedRef = firebaseDb.ref(_db, ".info/connected");
    firebaseDb.onValue(connectedRef, (snap) => {
      _connected = snap.val() === true;
    });

    return { tryb: "firebase", polaczono: _connected };
  } catch (err) {
    console.error("[db] Błąd inicjalizacji Firebase, fallback demo:", err);
    return { tryb: "demo", polaczono: true };
  }
}

// Stan demo (pamięć + localStorage)
let _demoDb = {};

function _demoKlucz(miesiac) { return STORAGE_DEMO + miesiac; }

function _demoZapisz(miesiac, dane) {
  try { localStorage.setItem(_demoKlucz(miesiac), JSON.stringify(dane)); } catch (e) {}
  _demoDb[miesiac] = dane;
}

function _demoOdczytaj(miesiac) {
  if (_demoDb[miesiac]) return _demoDb[miesiac];
  try {
    const raw = localStorage.getItem(_demoKlucz(miesiac));
    if (raw) { _demoDb[miesiac] = JSON.parse(raw); return _demoDb[miesiac]; }
  } catch (e) {}
  return null;
}

// subskrybujMiesiac(miesiac, cb) -> unsubscribe
let _firebaseUnsub = null;

export function subskrybujMiesiac(miesiac, cb) {
  if (_db && _firebaseMod) {
    const { ref, onValue } = _firebaseMod;
    const miesiacRef = ref(_db, "miesiace/" + miesiac);
    const unsub = onValue(miesiacRef, (snap) => {
      cb(snap.val() || null);
    });
    _firebaseUnsub = unsub;
    return () => {
      if (unsub) unsub();
      _firebaseUnsub = null;
    };
  }

  const dane = _demoOdczytaj(miesiac);
  cb(dane || null);
  return () => {};
}
// zapiszKody(miesiac, idOsoby, kody, swieta?)
export async function zapiszKody(miesiac, idOsoby, kody, swieta) {
  try {
    if (_db && _firebaseMod) {
      const { ref, update } = _firebaseMod;
      const updates = { [`miesiace/${miesiac}/kody/${idOsoby}`]: kody, [`miesiace/${miesiac}/wejscieZmienione`]: Date.now() };
      if (swieta) updates[`miesiace/${miesiac}/ustawienia/swieta`] = swieta;
      await update(ref(_db), updates);
    } else {
      const dane = _demoOdczytaj(miesiac) || {};
      dane.kody = dane.kody || {};
      dane.kody[idOsoby] = kody;
      if (swieta) { dane.ustawienia = dane.ustawienia || {}; dane.ustawienia.swieta = swieta; }
      _demoZapisz(miesiac, dane);
    }
    return { ok: true };
  } catch (err) {
    throw new Error("Zapis kodów nie powiódł się: " + (err && err.message ? err.message : err));
  }
}

// zapiszUstawienia(miesiac, ustawienia)
export async function zapiszUstawienia(miesiac, ustawienia) {
  try {
    if (_db && _firebaseMod) {
      const { ref, update } = _firebaseMod;
      await update(ref(_db, "miesiace/" + miesiac), { ustawienia, wejscieZmienione: Date.now() });
    } else {
      const dane = _demoOdczytaj(miesiac) || {};
      dane.ustawienia = ustawienia;
      _demoZapisz(miesiac, dane);
    }
    return { ok: true };
  } catch (err) {
    throw new Error("Zapis ustawień nie powiódł się: " + (err && err.message ? err.message : err));
  }
}
// glosuj(miesiac, idOsoby, wariant, wersja)
export async function glosuj(miesiac, idOsoby, wariant, wersja) {
  try {
    if (_db && _firebaseMod) {
      const { ref, runTransaction } = _firebaseMod;
      const zatRef = ref(_db, `miesiace/${miesiac}/zatwierdzenia/${idOsoby}`);
      await runTransaction(zatRef, (obecne) => {
        return { wariant, wersja, kiedy: Date.now() };
      });
    } else {
      const dane = _demoOdczytaj(miesiac) || {};
      dane.zatwierdzenia = dane.zatwierdzenia || {};
      dane.zatwierdzenia[idOsoby] = { wariant, wersja, kiedy: Date.now() };
      _demoZapisz(miesiac, dane);
    }
    return { ok: true };
  } catch (err) {
    throw new Error("Głos nie został oddany: " + (err && err.message ? err.message : err));
  }
}

// publikuj(miesiac, wariant, wersja, danePelne)
export async function publikuj(miesiac, wariant, wersja, danePelne) {
  try {
    if (_db && _firebaseMod) {
      const { ref, set, push } = _firebaseMod;
      await set(ref(_db, "miesiace/" + miesiac), {
        etap: "opublikowany", wariant, wersja,
        grafik: danePelne.grafik, sumyGodzin: danePelne.sumyGodzin, zatwierdzono: Date.now(),
        wolne: danePelne.wolne, d2: danePelne.d2, kody: danePelne.kody,
        przypiete: danePelne.przypiete, ustawienia: danePelne.ustawienia
      });

      const archRef = ref(_db, "archiwum/" + miesiac);
      const nowy = push(archRef);
      await set(nowy, {
        zapisano: Date.now(), wariant, wersja,
        grafik: danePelne.grafik, sumyGodzin: danePelne.sumyGodzin,
        wolne: danePelne.wolne, d2: danePelne.d2, kody: danePelne.kody,
        ustawienia: danePelne.ustawienia
      });
    } else {
      const dane = _demoOdczytaj(miesiac) || {};
      dane.etap = "opublikowany";
      dane.wariant = wariant; dane.wersja = wersja;
      dane.grafik = danePelne.grafik; dane.sumyGodzin = danePelne.sumyGodzin;
      dane.zatwierdzono = Date.now();
      dane.wolne = danePelne.wolne; dane.d2 = danePelne.d2;
      dane.kody = danePelne.kody; dane.przypiete = danePelne.przypiete;
      dane.ustawienia = danePelne.ustawienia;
      dane.archiwum = dane.archiwum || [];
      dane.archiwum.push({
        zapisano: Date.now(), wariant, wersja,
        grafik: danePelne.grafik, sumyGodzin: danePelne.sumyGodzin,
        wolne: danePelne.wolne, d2: danePelne.d2, kody: danePelne.kody,
        ustawienia: danePelne.ustawienia
      });
      _demoZapisz(miesiac, dane);
    }
    return { ok: true };
  } catch (err) {
    throw new Error("Publikacja nie powiodła się: " + (err && err.message ? err.message : err));
  }
}

// wpiszDziennik(miesiac, wpis)
export async function wpiszDziennik(miesiac, wpis) {
  try {
    const wpisPelny = { ...wpis, kiedy: Date.now() };
    if (_db && _firebaseMod) {
      const { ref, push } = _firebaseMod;
      await push(ref(_db, "miesiace/" + miesiac + "/dziennik"), wpisPelny);
    } else {
      const dane = _demoOdczytaj(miesiac) || {};
      dane.dziennik = dane.dziennik || {};
      const id = "push_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
      dane.dziennik[id] = wpisPelny;
      _demoZapisz(miesiac, dane);
    }
    return { ok: true };
  } catch (err) {
    throw new Error("Zapis dziennika nie powiódł się: " + (err && err.message ? err.message : err));
  }
}
// listaArchiwum(miesiac) -> Promise<tablica>
export async function listaArchiwum(miesiac) {
  try {
    if (_db && _firebaseMod) {
      const { ref, get } = _firebaseMod;
      const snap = await get(ref(_db, "archiwum/" + miesiac));
      const raw = snap.val() || {};
      return Object.entries(raw).map(([id, v]) => ({ id, ...v }));
    }
    const dane = _demoOdczytaj(miesiac);
    return (dane && dane.archiwum) ? dane.archiwum.map((v, i) => ({ id: "arch_" + i, ...v })) : [];
  } catch (err) {
    throw new Error("Pobranie archiwum nie powiodło się: " + (err && err.message ? err.message : err));
  }
}

// subskrybujDziennik(miesiac, cb) -> unsubscribe (limitToLast 50)
export function subskrybujDziennik(miesiac, cb) {
  if (_db && _firebaseMod) {
    const { ref, onValue } = _firebaseMod;
    const dzRef = ref(_db, "miesiace/" + miesiac + "/dziennik");
    const unsub = onValue(dzRef, (snap) => {
      const raw = snap.val() || {};
      const wpisy = Object.entries(raw).map(([id, v]) => ({ id, ...v }));
      wpisy.sort((a, b) => (b.kiedy || 0) - (a.kiedy || 0));
      cb(wpisy.slice(0, 50));
    });
    return () => { if (unsub) unsub(); };
  }
  cb([]);
  return () => {};
}

// wolajFunkcje(payload) — POST na FUNCTION_URL, ponowienie przy 409
export async function wolajFunkcje(payload) {
  const { FUNCTION_URL } = await import("./firebase-config.js");
  if (/TWOJ|YOUR|placeholder/i.test(FUNCTION_URL || "")) {
    throw new Error("FUNCTION_URL nie jest skonfigurowany (placeholder). Uzupełnij firebase-config.js.");
  }

  let ostatniBlad = null;
  for (let proba = 1; proba <= 3; proba++) {
    try {
      const resp = await fetch(FUNCTION_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (resp.status === 409) {
        ostatniBlad = new Error("Solver jest zajęty (przeliczanie w toku). Spróbuj ponownie za 2 minuty.");
        await new Promise(r => setTimeout(r, 10000));
        continue;
      }

      if (!resp.ok) {
        throw new Error("HTTP " + resp.status + " " + resp.statusText);
      }

      return await resp.json();
    } catch (err) {
      ostatniBlad = err;
      if (proba < 3) await new Promise(r => setTimeout(r, 10000));
    }
  }
  throw ostatniBlad || new Error("Wywołanie funkcji nie powiodło się");
}

// helper
export function polaczono() {
  return _connected;
}

// ============================================================================
// GIEŁDA ZAMIAN — operacje na Firebase (pkt 12)
// ============================================================================

// odczytajGielda(miesiac) -> Promise<tablica>
export async function odczytajGielda(miesiac) {
  try {
    if (!_db || !_firebaseMod) return [];
    const { ref, get } = _firebaseMod;
    const snap = await get(ref(_db, "miesiace/" + miesiac + "/gielda"));
    const raw = snap.val() || {};
    return Object.entries(raw)
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => (b.utworzono || 0) - (a.utworzono || 0));
  } catch (err) {
    throw new Error("Odczyt giełdy nie powiódł się: " + (err && err.message ? err.message : err));
  }
}

// zapiszProśba(miesiac, dane) -> Promise<{ok, id}>
export async function zapiszProśba(miesiac, dane) {
  try {
    if (!_db || !_firebaseMod) throw new Error("Firebase nie zainicjalizowany");
    const { ref, push, set } = _firebaseMod;
    const teraz = Date.now();
    const wpis = {
      ...dane,
      utworzono: teraz,
      stan: "oczekuje",
      glosy: {},
      przyjal: null,
      przyjeto: null,
      blad: null
    };
    const nowy = push(ref(_db, "miesiace/" + miesiac + "/gielda"));
    await set(nowy, wpis);
    return { ok: true, id: nowy.key };
  } catch (err) {
    throw new Error("Zapis prośby nie powiódł się: " + (err && err.message ? err.message : err));
  }
}

// oddajGlos(miesiac, prosbaId, idOsoby, decyzja) -> Promise<{ok, stan, przyjal?, przyjeto?}>
// Używa runTransaction (dokładnie raz)
export async function oddajGlos(miesiac, prosbaId, idOsoby, decyzja) {
  try {
    if (!_db || !_firebaseMod) throw new Error("Firebase nie zainicjalizowany");
    const { ref, runTransaction } = _firebaseMod;
    const prosbaRef = ref(_db, "miesiace/" + miesiac + "/gielda/" + prosbaId);

    const wynik = await runTransaction(prosbaRef, (p) => {
      if (!p) return null;

      if (p.glosy && p.glosy[idOsoby]) return p; // już głosował

      const teraz = Date.now();
      const glosy = { ...(p.glosy || {}) };
      glosy[idOsoby] = { decyzja, kiedy: teraz };

      let nowyStan = p.stan;
      let przyjalId = p.przyjal;
      let przyjetoTs = p.przyjeto;
      const inneOsoby = PRACOWNICY.filter(x => x.id !== p.autor);

      if (decyzja === "przyjmuje") {
        if (!przyjalId) {
          przyjalId = idOsoby;
          przyjetoTs = teraz;
          nowyStan = "przyjeta";
        }
      } else if (decyzja === "odrzuca") {
        const odrzucili = Object.values(glosy).filter(g => g.decyzja === "odrzuca").length;
        if (odrzucili >= inneOsoby.length) {
          nowyStan = "odrzucona";
        }
      }

      p.glosy = glosy;
      p.stan = nowyStan;
      p.przyjal = przyjalId;
      p.przyjeto = przyjetoTs;
      return p;
    });

    return {
      ok: true,
      stan: wynik.stan,
      przyjal: wynik.przyjal,
      przyjeto: wynik.przyjeto
    };
  } catch (err) {
    throw new Error("Głos nie został oddany: " + (err && err.message ? err.message : err));
  }
}

// wycofajProśba(miesiac, prosbaId, idAutora) -> Promise<{ok}>
export async function wycofajProśba(miesiac, prosbaId, idAutora) {
  try {
    if (!_db || !_firebaseMod) throw new Error("Firebase nie zainicjalizowany");
    const { ref, runTransaction } = _firebaseMod;
    const prosbaRef = ref(_db, "miesiace/" + miesiac + "/gielda/" + prosbaId);

    await runTransaction(prosbaRef, (p) => {
      if (!p) return null;
      if (p.autor !== idAutora) return null;
      if (p.stan !== "oczekuje") return p;
      p.stan = "wycofana";
      return p;
    });

    await wpiszDziennik(miesiac, { kto: idAutora, akcja: "wycofaj_zamiane", opis: "Wycofano prośbę zamiany" });

    return { ok: true };
  } catch (err) {
    throw new Error("Wycofanie nie powiodło się: " + (err && err.message ? err.message : err));
  }
}

// zapiszWynikZmiany(miesiac, prosbaId, wariantPo, zmienionoSystem) -> Promise<void>
export async function zapiszWynikZmiany(miesiac, prosbaId, wariantPo, zmienionoSystem) {
  try {
    if (_db && _firebaseMod) {
      const { ref, update } = _firebaseMod;
      const updates = {};
      updates[`miesiace/${miesiac}/gielda/${prosbaId}/wariantPo`] = wariantPo;
      updates[`miesiace/${miesiac}/gielda/${prosbaId}/zmienionoSystem`] = !!zmienionoSystem;
      await update(ref(_db), updates);
    }
    return { ok: true };
  } catch (err) {
    throw new Error("Zapis wyniku zmiany nie powiódł się: " + (err && err.message ? err.message : err));
  }
}

// setSciezka(sciezka, wartość) — zapis pod dowolną ścieżką Firebase
export async function setSciezka(sciezka, wartosc) {
  try {
    if (_db && _firebaseMod) {
      const { ref, set } = _firebaseMod;
      await set(ref(_db, sciezka), wartosc);
    } else {
      throw new Error("Firebase nie zainicjalizowany");
    }
    return { ok: true };
  } catch (err) {
    throw new Error("Zapis ścieżki nie powiódł się: " + (err && err.message ? err.message : err));
  }
}

// updateSciezka(sciezka, dane) — aktualizacja pod dowolną ścieżką Firebase
export async function updateSciezka(sciezka, dane) {
  try {
    if (_db && _firebaseMod) {
      const { ref, update } = _firebaseMod;
      await update(ref(_db, sciezka), dane);
    } else {
      throw new Error("Firebase nie zainicjalizowany");
    }
    return { ok: true };
  } catch (err) {
    throw new Error("Aktualizacja ścieżki nie powiodła się: " + (err && err.message ? err.message : err));
  }
}

// pushSciezka(sciezka, dane) — dodanie nowego wpisu pod ścieżką
export async function pushSciezka(sciezka, dane) {
  try {
    if (_db && _firebaseMod) {
      const { ref, push, set } = _firebaseMod;
      const nowy = push(ref(_db, sciezka));
      await set(nowy, dane);
      return { ok: true, id: nowy.key };
    } else {
      throw new Error("Firebase nie zainicjalizowany");
    }
  } catch (err) {
    throw new Error("Push ścieżki nie powiódł się: " + (err && err.message ? err.message : err));
  }
}

// oznaczaBlad(miesiac, prosbaId, blad) -> Promise<void>
export async function oznaczaBlad(miesiac, prosbaId, blad) {
  try {
    if (!_db || !_firebaseMod) return;
    const { ref, update } = _firebaseMod;
    const updates = {};
    updates["miesiace/" + miesiac + "/gielda/" + prosbaId + "/stan"] = "przyjeta";
    updates["miesiace/" + miesiac + "/gielda/" + prosbaId + "/blad"] = blad || null;
    await update(ref(_db), updates);
  } catch (err) {
    // ignoruj błędy oznaczania
  }
}