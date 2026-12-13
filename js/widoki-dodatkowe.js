// Widoki dodatkowe: archiwum, druk (pozostałe widoki usunięte - brak nawigacji do nich)
import { PRACOWNICY } from "./config.js";
import { kluczDnia, formatDaty, nazwaMiesiaca } from "./util.js";
import { pobierz, ustaw } from "./store.js";
import * as dbMod from "./db.js";
import * as demoMod from "./demo.js";

function _aktywnyModul() {
  const s = pobierz();
  return s.tryb === "demo" ? demoMod : dbMod;
}

function przesunMiesiacLocal(rrrrMm, delta) {
  const [r, m] = rrrrMm.split("-").map(Number);
  let total = r * 12 + (m - 1) + delta;
  const nr = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return nr + "-" + String(nm).padStart(2, "0");
}

export function renderArchiwum(kontener, dane, opcje = {}) {
  if (!kontener) return;
  const s = pobierz();

  kontener.innerHTML = "";

  const tytul = document.createElement("div");
  tytul.style.fontFamily = "'Orbitron', system-ui";
  tytul.style.fontWeight = "900";
  tytul.style.textTransform = "uppercase";
  tytul.style.letterSpacing = "0.15em";
  tytul.style.color = "var(--c-srebro)";
  tytul.textContent = "ARCHIWUM GRAFIKÓW";
  tytul.style.marginBottom = "0.75rem";
  kontener.appendChild(tytul);

  const selektor = document.createElement("div");
  selektor.style.display = "flex";
  selektor.style.gap = "0.5rem";
  selektor.style.alignItems = "center";
  selektor.style.marginBottom = "1rem";

  const lbl = document.createElement("div");
  lbl.textContent = "MIESIĄC:";
  lbl.style.fontFamily = "'Orbitron', system-ui";
  lbl.style.fontWeight = "900";
  lbl.style.fontSize = "0.8rem";
  lbl.style.color = "var(--c-srebro5)";
  lbl.style.textTransform = "uppercase";
  selektor.appendChild(lbl);

  const selectMies = document.createElement("select");
  selectMies.style.padding = "0.4rem 0.6rem";
  selectMies.style.background = "var(--c-tlo2)";
  selectMies.style.border = "1px solid var(--c-srebro6)";
  selectMies.style.color = "var(--c-srebro)";
  selectMies.style.clipPath = "polygon(4px 0%,100% 0%,100% calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,0% 4px)";
  for (let i = 0; i < 12; i++) {
    const ym = przesunMiesiacLocal(s.miesiac, -i);
    const o = document.createElement("option");
    o.value = ym;
    o.textContent = nazwaMiesiaca(...ym.split("-").map(Number));
    if (ym === s.miesiac) o.selected = true;
    selectMies.appendChild(o);
  }
  selectMies.addEventListener("change", () => {
    ustaw({ miesiac: selectMies.value });
    renderujWidokArchiwum(selectMies.value, kartyKontener);
  });
  selektor.appendChild(selectMies);
  kontener.appendChild(selektor);

  const kartyKontener = document.createElement("div");
  kartyKontener.style.display = "flex";
  kartyKontener.style.flexDirection = "column";
  kartyKontener.style.gap = "0.75rem";
  kontener.appendChild(kartyKontener);

  renderujWidokArchiwum(s.miesiac, kartyKontener);
}
async function renderujWidokArchiwum(miesiac, kontener) {
  kontener.innerHTML = "";
  let archiwum = [];
  try {
    archiwum = await _aktywnyModul().listaArchiwum(miesiac);
  } catch (err) {
    kontener.innerHTML = `<div class=\"placeholder\">Błąd pobierania archiwum</div>`;
    return;
  }

  archiwum.sort((a, b) => (b.zapisano || 0) - (a.zapisano || 0));

  if (archiwum.length === 0) {
    kontener.innerHTML = `<div class=\"placeholder\">Brak wersji w archiwum</div>`;
    return;
  }

  archiwum.forEach((wersja, idx) => {
    const karta = document.createElement("div");
    karta.className = "okno";
    karta.style.padding = "1rem";
    karta.style.clipPath = "polygon(4px 0%,100% 0%,100% calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,0% 4px)";
    karta.style.border = "1px solid var(--c-srebro6)";
    karta.style.cursor = "pointer";

    const ktoWywolal = PRACOWNICY.find(p => p.id === wersja.kto) || { nazwa: wersja.kto || "—", skrot: "??" };
    const ktoOpublikowal = PRACOWNICY.find(p => p.id === wersja.opublikowal) || { nazwa: wersja.opublikowal || "—", skrot: "??" };

    const zatwierdziliHtml = Object.entries(wersja.zatwierdzili || {}).map(([id, ts]) => {
      const os = PRACOWNICY.find(p => p.id === id) || { skrot: id };
      return os.skrot + " " + formatDaty(ts);
    }).join(", ") || "—";

    karta.innerHTML =
      "<div style=\"display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;\">" +
      "<div style=\"font-family:'Orbitron',system-ui; font-weight:900; text-transform:uppercase; letter-spacing:0.1em; color:var(--c-srebro); font-size:0.9rem;\">WERSJA " + wersja.wersja + "</div>" +
      "<div style=\"font-family:'Orbitron',system-ui; font-weight:900; text-transform:uppercase; letter-spacing:0.1em; color:var(--c-neon); font-size:0.8rem;\">" + wersja.wariant.toUpperCase() + "</div>" +
      "</div>" +
      "<div style=\"font-size:0.8rem; color:var(--c-srebro6); margin-bottom:0.5rem;\">" + (wersja.opis || "—") + "</div>" +
      "<div style=\"display:grid; grid-template-columns: 1fr 1fr; gap:0.5rem; font-size:0.75rem; color:var(--c-srebro5); margin-bottom:0.5rem;\">" +
      "<div><strong>KTO WYWOŁAŁ:</strong> " + ktoWywolal.nazwa + " (" + ktoWywolal.skrot + ")</div>" +
      "<div><strong>KTO OPUBLIKOWAŁ:</strong> " + ktoOpublikowal.nazwa + " (" + ktoOpublikowal.skrot + ")</div>" +
      "<div><strong>DATA:</strong> " + formatDaty(wersja.zapisano) + "</div>" +
      "<div><strong>ZATWIERDZILI:</strong> " + zatwierdziliHtml + "</div>" +
      "</div>" +
      "<button class=\"btn btn-ghost\" style=\"width:100%; font-size:0.75rem; padding:0.4rem;\">PODGLĄD WERSJI</button>";

    const btnPodglad = karta.querySelector("button");
    btnPodglad.addEventListener("click", () => {
      const dlg = document.getElementById("dlg-podglad");
      if (!dlg) return;
      dlg.innerHTML =
        "<div class=\"okno\" style=\"max-width:900px; max-height:80vh; overflow:auto; padding:1rem; display:flex; flex-direction:column; gap:1rem;\">" +
        "<div style=\"font-family:'Orbitron',system-ui; font-weight:900; text-transform:uppercase; letter-spacing:0.18em; color:var(--c-neon);\">PODGLĄD WERSJA " + wersja.wersja + "</div>" +
        "<div id=\"podglad-siatka\" style=\"min-height:400px;\"></div>" +
        "<div style=\"display:flex; gap:0.5rem;\">" +
        "<button id=\"btn-zamknij-podglad\" class=\"btn btn-glowny\">ZAMKNIJ</button>" +
        "</div></div>";
      const siatkaPodglad = dlg.querySelector("#podglad-siatka");
      import("./grid.js").then(mod => {
        const kody = {};
        if (wersja.grafik) {
          Object.entries(wersja.grafik).forEach(([pid, dni]) => {
            kody[pid] = {};
            Object.entries(dni).forEach(([klucz, kodSolver]) => {
              let kod = kodSolver;
              if (kodSolver === "D1") kod = "D";
              else if (kodSolver === "N1") kod = "N";
              else if (kodSolver === "D2") kod = "Z";
              else if (kodSolver === "OFF") kod = "X";
              kody[pid][klucz] = { kod };
            });
          });
        }
        mod.renderSiatka(siatkaPodglad, { kody, dane: { _miesiac: miesiac, etap: "opublikowany" } });
      });

      dlg.querySelector("#btn-zamknij-podglad").addEventListener("click", () => dlg.close());
      dlg.showModal();
    });

    kontener.appendChild(karta);
  });
}
export function inicjalizujDrukowanie() {
  const btn = document.getElementById("btn-drukuj");
  if (!btn) return;
  btn.addEventListener("click", () => {
    window.print();
  });

  const stylPrint = document.createElement("style");
  stylPrint.media = "print";
  stylPrint.textContent = `
    @page { size: landscape; margin: 1cm; }
    body { background: #fff !important; color: #000 !important; }
    #tlo, #toasty, dialog, .btn, .btn-ikona, .badge, .kropki, .sciana-lewa, .sciana-prawa {
      display: none !important;
    }
    #app { background: #fff !important; box-shadow: none !important; border: none !important; }
    .okno { background: #fff !important; border: 1px solid #000 !important; box-shadow: none !important; clip-path: none !important; }
    .okno-tytul { border-bottom: 1px solid #000 !important; background: #f0f0f0 !important; color: #000 !important; }
    .baner-czesc.czerwony { background: #000 !important; color: #fff !important; }
    .baner-czesc.srebrny { background: #e0e0e0 !important; color: #000 !important; }
    .kod-d { background: #e0e0e0 !important; color: #000 !important; border: 1px solid #000 !important; }
    .kod-n { background: #000 !important; color: #fff !important; border: 1px solid #000 !important; }
    .kod-z { background: #8c8c8c !important; color: #fff !important; border: 1px solid #000 !important; }
    .kod-x { background: #3a3a3a !important; color: #f4f6fb !important; border: 1px solid #000 !important; }
    .kod-u { background: #3a3f55 !important; color: #f4f6fb !important; border: 1px solid #6c7290 !important; }
    .kod-ch { background: #a00000 !important; color: #fff !important; border: 1px solid #fff !important; }
    .siatka th { background: #e0e0e0 !important; color: #000 !important; border: 1px solid #000 !important; }
    .siatka td { border: 1px solid #000 !important; background: #fff !important; color: #000 !important; }
    .kod-komorka { border: 1px solid #000 !important; background: #fff !important; color: #000 !important; }
    #nawigacja, #ramka-zmiana, #ramka-status, #ramka-feed, #baner-akceptacje, #baner-propozycja, #sloty, .stopka-siatka, .stepper, .przyciski-glowne {
      display: none !important;
    }
    #okno-glowne { clip-path: none !important; border: none !important; box-shadow: none !important; }
    #kalendarz-container { width: 100% !important; min-height: auto !important; }
  `;
  document.head.appendChild(stylPrint);
}