// ============================================================
// GRAFIK – main.js (punkt wejścia)
// ============================================================

import { generujKlucz } from "./config.js";
import {
  getStan, setStan, aktualizuj, subskrybuj, zapiszLokalnie, wczytajLokalnie,
  getKlucz, ustawKlucz, wygenerujIZapiszKlucz,
  getMiesiac, ustawMiesiac, getDaneMiesiaca, ustawKomorke,
  getArchive, doArchiwum, ustawWariantObowiazujacy,
  initFirebase, syncFirebase
} from "./store.js";
import { initDb, dbReady } from "./db.js";
import { PRACOWNICY, KODY, jestSwieto, nazwaSwieta, jestSobota, jestNiedziela,
  dniWMiesiacu, pierwszyDzienMiesiaca, formatDateYMD, jestWeekend } from "./config.js";

const PRACOWNICY_IDS = PRACOWNICY.map(p => p.id);

function kodWpisanyDlaDlaDnia(mc, pracownikId, dzien, manual, object2) {
  const mE = (manual && manual[pracownikId] && manual[pracownikId][dzien]) || null;
  const o2 = (object2 && object2[pracownikId] && object2[pracownikId][dzien]) || null;
  return o2 || mE || null;
}

const VARIANTY = ["1/1", "2/2", "hybryda"];
const workers = {};
let debounceTimer = null;
let ostatnieWyniki = {};

const UI = null;
let runId = 0;
window.__nieaktualne = false;
const LS_W = mc => "grafik_wyniki_" + mc;
function zapiszWyniki(mc) { try { localStorage.setItem(LS_W(mc), JSON.stringify(ostatnieWyniki)); } catch (e) {} }
function wczytajWyniki(mc) { try { return JSON.parse(localStorage.getItem(LS_W(mc)) || "{}") || {}; } catch (e) { return {}; } }
function ustawNieaktualne(v) { window.__nieaktualne = v; }

async function main() {
  await initFirebase();
  wczytajLokalnie();

  let klucz = getKlucz();
  const hash = location.hash.replace("#", "");
  if (hash && hash.length >= 32) {
    klucz = hash;
    ustawKlucz(klucz);
  } else if (!klucz) {
    klucz = wygenerujIZapiszKlucz();
    location.hash = klucz;
  }

  await syncFirebase();

  if (window.ui) {
    window.ui.init();
  }

  const teraz = new Date();
  const mc = `${teraz.getFullYear()}-${String(teraz.getMonth() + 1).padStart(2, "0")}`;
  window.app.ustawMiesiac(mc);
}

function stworzWorker(variant, id) {
  const w = new Worker("./js/solver-worker.js", { type: "module" });
  w.onmessage = (e) => {
    if (id !== runId) return;
    const { typ, wyniki, message } = e.data;
    if (typ === "WYNIK") {
      const kluczWariantu = Object.keys(wyniki)[0] || variant;
      const wynik = wyniki[kluczWariantu] || wyniki;
      ostatnieWyniki[kluczWariantu] = wynik;
      window.app.onSolverWynik(kluczWariantu, wynik);
    } else if (typ === "BLAD") {
      console.error("[Solver]", message);
      window.app.pokazStatus("Błąd solvera: " + message, "error");
    }
  };
  w.onerror = (e) => {
    console.error("[Worker error]", e);
    window.app.pokazStatus("Błąd workera", "error");
  };
  return w;
}

function uruchomSolver(miesiac, manual, object2, prevData) {
  if (debounceTimer) clearTimeout(debounceTimer);
  runId++;
  const id = runId;
  ostatnieWyniki = {};
  ustawNieaktualne(false);
  window.__mcObliczany = miesiac;

  Object.values(workers).forEach(w => { try { w.terminate(); } catch (e) {} });
  Object.keys(workers).forEach(k => delete workers[k]);

  VARIANTY.forEach(variant => {
    workers[variant] = stworzWorker(variant, id);
    workers[variant].postMessage({ typ: "ROZPOCZNIJ", dane: { miesiac, manual, object2, prevData, variant } });
  });

  window.app.pokazStatus("PRZELICZAM...", "info");
}

window.app = {
  worker: null,
  getWorkerBusy() { return false; },
  setDebounceTimer(t) { debounceTimer = t; },
  getDebounceTimer() { return debounceTimer; },

  uruchomSolver(miesiac, manual, object2, prevData) {
    uruchomSolver(miesiac, manual, object2, prevData);
  },

  onSolverWynik(wariant, wynik) {
    const wszystkie = VARIANTY.every(v => !!ostatnieWyniki[v]);
    if (wszystkie) {
      zapiszWyniki(window.__mcObliczany);
      window.ui.render(ostatnieWyniki);
      this.pokazStatus("Gotowe", "ok");
    }
    syncFirebase();
  },

  getPrevData(mc) {
    const [rok, mcNum] = mc.split("-").map(Number);
    let prevMcNum = mcNum - 1;
    let prevRok = rok;
    if (prevMcNum < 1) { prevMcNum = 12; prevRok = rok - 1; }
    const prevMc = `${prevRok}-${String(prevMcNum).padStart(2, "0")}`;
    const nPrev = dniWMiesiacu(prevRok, prevMcNum - 1);
    const ostatnieDni = [];
    const manualPrev = (getStan().manual && getStan().manual[prevMc]) || {};
    const object2Prev = (getStan().object2 && getStan().object2[prevMc]) || {};
    for (let d = Math.max(1, nPrev - 3); d <= nPrev; d++) {
      const date = new Date(prevRok, prevMcNum - 1, d);
      PRACOWNICY_IDS.forEach(id => {
        const kod = kodWpisanyDlaDlaDnia(prevMc, id, d - 1, manualPrev, object2Prev);
        if (kod) {
          ostatnieDni.push({
            osobaId: id,
            kod: kod,
            dzienRelatywny: - (nPrev - d + 1),
            jestWeekend: jestWeekend(date),
            jestSwieto: jestSwieto(date)
          });
        }
      });
    }
    const gen = wczytajWyniki(prevMc);
    const wGen = gen["1/1"] || gen["2/2"] || gen["hybryda"];
    if (wGen && wGen.przypisania) {
      for (let d = Math.max(1, nPrev - 3); d <= nPrev; d++) {
        const a = wGen.przypisania[d - 1];
        PRACOWNICY_IDS.forEach(id => {
          if (!a || ostatnieDni.some(w => w.osobaId === id && w.dzienRelatywny === -(nPrev - d + 1))) return;
          const kod = a.D === id ? "D" : a.N === id ? "N" : null;
          if (kod) ostatnieDni.push({ osobaId: id, kod, dzienRelatywny: -(nPrev - d + 1) });
        });
      }
    }
    return { ostatnieDni };
  },

  ustawMiesiac(mc) {
    ustawMiesiac(mc);
    runId++;
    Object.values(workers).forEach(w => { try { w.terminate(); } catch (e) {} });
    Object.keys(workers).forEach(k => delete workers[k]);
    ostatnieWyniki = wczytajWyniki(mc);
    window.__mcObliczany = mc;
    ustawNieaktualne(false);
    window.ui.render(ostatnieWyniki);
    this.pokazStatus(Object.keys(ostatnieWyniki).length ? "Wczytano ostatni wynik" : "Puste. Wpisz dni i kliknij PRZELICZ", "info");
  },

  pokazStatus(tekst, typ) {
    window.ui.pokazStatus(tekst, typ);
  },

  handleCellClick(pobId, dzien, kod, typ = "manual") {
    const mc = getMiesiac();
    if (this.czyZablokowane(dzien, mc)) {
      this.pokazStatus("Dni sprzed dzisiaj są zablokowane", "warn");
      return;
    }
    aktualizuj((stan) => {
      ustawKomorke(mc, pobId, dzien, kod, typ);
    });
    ustawNieaktualne(true);
    window.ui.render(ostatnieWyniki);
    this.pokazStatus("Zmiany zapisane (lokalnie). Kliknij PRZELICZ", "ok");
  },

  przelicz() {
    const mc = getMiesiac();
    const dane = getDaneMiesiaca(mc);
    window.ui.render({});
    this.uruchomSolver(mc, dane.manual, dane.object2, this.getPrevData(mc));
  },

  czyZablokowane(dzien, mc) {
    const mcObowiazujacy = getStan().obowiazujacyMiesiac;
    if (mc !== mcObowiazujacy) return false;
    const dzis = new Date();
    dzis.setHours(0, 0, 0, 0);
    const [rok, mcNum] = mc.split("-").map(Number);
    const d = new Date(rok, mcNum - 1, dzien);
    return d < dzis;
  },

  ustawWariantObowiazujacy(wariant) {
    const mc = getMiesiac();
    if (window.__nieaktualne) { this.pokazStatus("Najpierw kliknij PRZELICZ", "warn"); return; }
    const wyniki = ostatnieWyniki;
    if (wyniki && wyniki[wariant]) {
      doArchiwum({
        miesiac: mc,
        wariant,
        klucz: getKlucz(),
        dane: { manual: getDaneMiesiaca(mc).manual, object2: getDaneMiesiaca(mc).object2 },
        wyniki: wyniki[wariant]
      });
    }
    const s = getStan();
    s.obowiazujacyMiesiac = mc;
    setStan({ obowiazujacyMiesiac: mc });
    ustawWariantObowiazujacy(wariant);
    zapiszLokalnie();
    syncFirebase();
    this.pokazStatus(`Wariant ${wariant} ustawiony jako obowiązujący`, "ok");
    window.ui.render();
  }
};

main();