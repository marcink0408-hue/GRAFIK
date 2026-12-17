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
  dniWMiesiacu, pierwszyDzienMiesiaca, formatDateYMD } from "./config.js";

let worker = null;
let workerBusy = false;
let workerQueue = null;
let debounceTimer = null;

const UI = null; // ustawiane po załadowaniu ui.js

async function main() {
  // Inicjalizuj Firebase
  await initFirebase();

  // Wczytaj stan z localStorage
  wczytajLokalnie();

  // Klucz grafik
  let klucz = getKlucz();
  const hash = location.hash.replace("#", "");
  if (hash && hash.length >= 32) {
    klucz = hash;
    ustawKlucz(klucz);
  } else if (!klucz) {
    klucz = wygenerujIZapiszKlucz();
    location.hash = klucz;
  }

  // Synchronizuj z Firebase
  await syncFirebase();

  // Utwórz Worker
  if (typeof Worker !== "undefined") {
    worker = new Worker("./js/solver-worker.js", { type: "module" });
    worker.onmessage = (e) => {
      const { typ, wyniki, message } = e.data;
      if (typ === "WYNIK") {
        workerBusy = false;
        window.app.onSolverWynik(wyniki);
        if (workerQueue) {
          const q = workerQueue; workerQueue = null;
          setTimeout(() => uruchomSolver(q.miesiac, q.manual, q.object2, q.prevData), 50);
        }
      } else if (typ === "BLAD") {
        workerBusy = false;
        console.error("[Solver]", message);
        window.app.pokazStatus("Błąd solvera: " + message, "error");
      }
    };
    worker.onerror = (e) => {
      workerBusy = false;
      console.error("[Worker error]", e);
      window.app.pokazStatus("Błąd workera", "error");
    };
  }

  // Inicjalizuj UI
  if (window.ui) {
    window.ui.init();
  }

  // Pierwszy miesiąc: bieżący
  const teraz = new Date();
  const mc = `${teraz.getFullYear()}-${String(teraz.getMonth() + 1).padStart(2, "0")}`;
  window.app.ustawMiesiac(mc);
}

window.app = {
  worker,
  workerBusy,
  setWorkerBusy(v) { workerBusy = v; },
  getWorkerBusy() { return workerBusy; },
  setWorkerQueue(q) { workerQueue = q; },
  getWorkerQueue() { return workerQueue; },
  setDebounceTimer(t) { debounceTimer = t; },
  getDebounceTimer() { return debounceTimer; },

  uruchomSolver(miesiac, manual, object2, prevData) {
    if (workerBusy) {
      workerQueue = { miesiac, manual, object2, prevData };
      return;
    }
    workerBusy = true;
    this.pokazStatus("PRZELICZAM...", "info");
    worker.postMessage({ typ: "ROZPOCZNIJ", dane: { miesiac, manual, object2, prevData } });
  },

  onSolverWynik(wyniki) {
    // Wyniki dostępne dla UI
    this.ostatnieWyniki = wyniki;
    window.ui.renderGodzinyIalerty(wyniki);
    this.pokazStatus("Gotowe", "ok");
    syncFirebase();
  },

  ustawMiesiac(mc) {
    ustawMiesiac(mc);
    window.ui.render();
    const dane = getDaneMiesiaca(mc);
    // Prev data: z ostatniego archiwum lub pusty
    const prevData = { ostatnieDni: [] };
    this.uruchomSolver(mc, dane.manual, dane.object2, prevData);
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
    this.pokazStatus("Zmiany zapisane (lokalnie)", "ok");
    this.przelicz();
  },

  przelicz() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const mc = getMiesiac();
      const dane = getDaneMiesiaca(mc);
      this.uruchomSolver(mc, dane.manual, dane.object2, { ostatnieDni: [] });
    }, 500);
  },

  czyZablokowane(dzien, mc) {
    const dzis = new Date();
    dzis.setHours(0, 0, 0, 0);
    const [rok, mcNum] = mc.split("-").map(Number);
    const d = new Date(rok, mcNum - 1, dzien);
    return d < dzis;
  },

  ustawWariantObowiazujacy(wariant) {
    const mc = getMiesiac();
    // Przenieś obecny do archiwum
    const wyniki = this.ostatnieWyniki;
    if (wyniki && wyniki[wariant]) {
      doArchiwum({
        miesiac: mc,
        wariant,
        klucz: getKlucz(),
        dane: { manual: getDaneMiesiaca(mc).manual, object2: getDaneMiesiaca(mc).object2 },
        wyniki: wyniki[wariant]
      });
    }
    ustawWariantObowiazujacy(wariant);
    zapiszLokalnie();
    syncFirebase();
    this.pokazStatus(`Wariant ${wariant} ustawiony jako obowiązujący`, "ok");
    window.ui.render();
  }
};

main();