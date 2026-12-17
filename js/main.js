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

const VARIANTY = ["1/1", "2/2", "hybryda"];
const workers = {};
let debounceTimer = null;
let ostatnieWyniki = {};

const UI = null;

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

function stworzWorker(variant) {
  const w = new Worker("./js/solver-worker.js", { type: "module" });
  w.onmessage = (e) => {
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

  Object.values(workers).forEach(w => { try { w.terminate(); } catch (e) {} });
  Object.keys(workers).forEach(k => delete workers[k]);

  VARIANTY.forEach(variant => {
    workers[variant] = stworzWorker(variant);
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
      window.ui.render(ostatnieWyniki);
      this.pokazStatus("Gotowe", "ok");
    }
    syncFirebase();
  },

  ustawMiesiac(mc) {
    ustawMiesiac(mc);
    window.ui.render();
    const dane = getDaneMiesiaca(mc);
    this.uruchomSolver(mc, dane.manual, dane.object2, { ostatnieDni: [] });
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