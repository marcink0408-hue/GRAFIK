// js/main.js — Punkt wejścia aplikacji. Inicjalizacja UI najpierw, dane potem (błąd danych nie blokuje UI).
// Eksponuje window.__otworzPaleta, window.__zapiszKodKomorki, window.__otworzArchiwum dla modułów.

import { store } from "./store.js";
import { initDb, getTryb, zapiszKody, glosuj, publikuj, subskrybujMiesiac, dziennik, archiwum, wolajFunkcje } from "./db.js";
import { demo } from "./demo.js";
import { applyMotyw, renderTozsamosc, renderNaglowek, renderStatbar, renderStepper, renderBanerZmiana, pokazZakladke, pokazToast } from "./views.js";
import { initGrid, renderGrid, podswietlKomorke } from "./grid.js";
import { initCalendar, renderCalendar, renderGodziny } from "./calendar.js";
import { otworzModalTozsamosc, zamknijModal, renderModalTozsamosc, otworzPaleta, otworzArchiwum } from "./modals.js";
import { PRACOWNICY, PRACOWNICY_ETYKIETA, ETAPY, KODA_WOLNE } from "./config.js";
import { miesiacKlucz, warsawDzis, dniWMiesiacu } from "./util.js";

let unsubMiesiac = null;
let unsubDziennik = null;
let unsubArchiwum = null;

window.__otworzPaleta = otworzPaleta;
window.__otworzArchiwum = otworzArchiwum;

// ---------- Inicjalizacja ----------
document.addEventListener("DOMContentLoaded", init);

async function init() {
  try {
    // (1) ZAWSZE wyrenderuj UI lokalnie najpierw — nie czekaj na dane.
    store.wczytajTozsamosc();
    store.wczytajMiesiac();
    store.wczytajMotyw();

    const t = store.getK().tozsamosc;
    renderTozsamosc(t);
    if (!t) {
      otworzModalTozsamosc();
    }

    const { rok, miesiac } = store.getK().miesiac || warsawDzis();
    renderNaglowek(rok, miesiac, store.getK().etap);
    renderStepper(store.getK().etap);
    renderStatbar({});
    renderBanerZmiana(store.getK());
    pokazZakladke("grafik");
    renderGrid(null); // pusta siatka (szkielet)
    applyMotyw(store.getK().motyw);

    inicjalizujNadzor(); // przyciski, nawigacja, motyw, tożsamość

    // (2) Dopiero potem dane — błąd danych nigdy nie blokuje UI.
    await inicjalizujDane();
  } catch (e) {
    console.error("init:", e);
    pokazToast("Błąd inicjalizacji aplikacji: " + (e && e.message ? e.message : String(e)), "błąd");
  }
}

async function inicjalizujDane() {
  try {
    const dbInfo = initDb();
    const tryb = getTryb();

    if (tryb === "demo") {
      const brakuje = [];
      const cfg = window.firebaseConfig || {};
      if (!cfg.apiKey || cfg.apiKey.includes("TWOJ")) brakuje.push("apiKey");
      if (!cfg.databaseURL || cfg.databaseURL.includes("TWOJ")) brakuje.push("databaseURL");
      if (!window.FUNCTION_URL || window.FUNCTION_URL.includes("TWOJ")) brakuje.push("FUNCTION_URL");
      pokazBanerDemo(brakuje);
      pokazToast("Tryb demonstracyjny — dane w pamięci, bez backendu.", "info");
    }

    const klucz = miesiacKlucz(store.getK().miesiac.rok, store.getK().miesiac.miesiac);
    demo.inicjalizuj();

    if (unsubMiesiac) unsubMiesiac();
    unsubMiesiac = subskrybujMiesiac(klucz, (dane) => {
      try {
        renderujStan(dane);
      } catch (e) {
        console.error("renderujStan:", e);
        pokazToast("Błąd renderowania danych: " + (e && e.message ? e.message : String(e)), "błąd");
      }
    });

    if (unsubDziennik) unsubDziennik();
    unsubDziennik = dziennik(klucz, (lista) => renderPanelDziennik(lista));
    if (unsubArchiwum) unsubArchiwum();
    unsubArchiwum = archiwum(klucz, (lista) => renderPanelArchiwum(lista));

  } catch (e) {
    console.error("inicjalizujDane:", e);
    pokazToast("Błąd połączenia z danymi: " + (e && e.message ? e.message : String(e)), "błąd");
  }
}
// ---------- Render stanu z bazy ----------
function renderujStan(dane) {
  store.set({
    etap: dane.etap || "zbieranie",
    propozycja: dane.propozycja || null,
    opublikowany: dane.opublikowany || null,
    zatwierdzenia: dane.zatwierdzenia || {},
    wolne: dane.wolne || {},
    d2: dane.d2 || {},
    kody: dane.kody || {},
    przypiete: dane.przypiete || {},
    swieta: dane.swieta || [],
    status: dane.status || { stan: "brak", komunikat: "" },
    ostatniaZmiana: dane.ostatniaZmiana || null,
  });
  const { rok, miesiac } = store.getK().miesiac || warsawDzis();
  renderNaglowek(rok, miesiac, store.getK().etap);
  renderStepper(store.getK().etap);
  renderBanerZmiana(store.getK());
  renderStatbar(obliczStatystyki(dane));
  const zak = store.getK().zakladka;
  if (zak === "grafik" || zak === "mojedni") {
    renderGrid(dane, { edycja: czyEdycjaDozwolona(dane) });
  } else if (zak === "kalendarz") {
    renderCalendar(dane, { edycja: czyEdycjaDozwolona(dane) });
  } else if (zak === "godziny") {
    renderGodziny(dane);
  } else if (zak === "status") {
    renderPanelStatus(store.getK().status, diagnostyka());
  }
}

function czyEdycjaDozwolona(dane) {
  return !dane || dane.etap !== "opublikowany";
}

function obliczStatystyki(dane) {
  if (!dane || !dane.kody) return { obsadzenie: 0, pracujacy: 0, naruszenia: 0 };
  const n = dniWMiesiacuBez(dane);
  const kody = dane.kody;
  let dniZObsada = 0;
  for (let d = 1; d <= n; d++) {
    const kl = kluczDnia(d);
    let jakasPraca = false;
    for (const p of PRACOWNICY) {
      const w = (kody[p]||{})[kl];
      if (w && w.kod && !KODA_WOLNE.includes(w.kod)) { jakasPraca = true; break; }
    }
    if (jakasPraca) dniZObsada++;
  }
  const pracujacy = PRACOWNICY.filter((p) => Object.values(kody[p]||{}).some((w) => w && w.kod && !KODA_WOLNE.includes(w.kod))).length;
  return { obsadzenie: n ? Math.round((dniZObsada / n) * 100) : 0, pracujacy, naruszenia: 0 };
}
function dniWMiesiacuBez(dane) { return dniWMiesiacu(dane.rok || 2027, dane.miesiac || 1); }
function kluczDnia(d) { return `d${String(d).padStart(2,"0")}`; }

function diagnostyka() {
  const t = store.getK().tozsamosc;
  const { rok, miesiac } = store.getK().miesiac || warsawDzis();
  return {
    config: getTryb() === "firebase",
    baza: getTryb() === "firebase",
    funkcja: !!window.FUNCTION_URL && !window.FUNCTION_URL.includes("TWOJ"),
    tozsamosc: t ? t.imie : "�",
    miesiac: `${miesiac}/${rok}`,
    blad: store.getK().ostatniBlad || "�",
  };
}

function pokazBanerDemo(brakuje) {
  const b = el("banerConfig");
  const sz = el("banerConfigSzczegoly");
  if (!b) return;
  b.classList.remove("ukryty");
  b.classList.add("baner-demo");
  b.setAttribute("role", "alert");
  b.setAttribute("aria-live", "polite");
  if (sz) sz.textContent = "Tryb demonstracyjny � uzupe�nij firebase-config.js (brakuje: " + (brakuje.length ? brakuje.join(", ") : "wszystko") + ").";
}

