// Widoki aplikacji: siatka, kalendarz, archiwum (pozostałe widoki usunięte - brak nawigacji do nich)
import { renderSiatka } from "./grid.js";
import { renderKalendarz } from "./calendar.js";
import { PRACOWNICY, KODY, nazwaWariantu } from "./config.js";

export function renderWidok(kontener, typ, dane, wersja = null, opcjeDodatkowe = {}) {
  if (!kontener) return;
  kontener.innerHTML = "";

  const pasek = document.createElement("div");
  pasek.style.display = "flex";
  pasek.style.gap = "0.5rem";
  pasek.style.marginBottom = "0.75rem";
  pasek.style.flexWrap = "wrap";
  kontener.appendChild(pasek);

  const btnOznaczenia = document.createElement("button");
  btnOznaczenia.className = "btn btn-ghost";
  btnOznaczenia.textContent = "OZNACZENIA";
  btnOznaczenia.addEventListener("click", () => {
    const dlg = document.getElementById("dlg-podglad");
    if (!dlg) return;
    let html = "<div class=\"okno\" style=\"max-width:520px;padding:1.5rem;display:flex;flex-direction:column;gap:0.75rem;\">";
    html += "<div style=\"font-family:'Orbitron',system-ui;font-weight:900;text-transform:uppercase;letter-spacing:0.18em;color:var(--c-neon);\">OZNACZENIA KODÓW</div>";
    html += "<div style=\"display:grid;grid-template-columns:repeat(2,1fr);gap:0.5rem;\">";
    for (const [kod, info] of Object.entries(KODY)) {
      html += "<div style=\"display:flex;align-items:center;gap:0.5rem;\"><span class=\"kod-przyklad " + info.klasa + "\" style=\"min-width:40px;height:40px;font-size:1rem;\"><span class=\"kod-litera\">" + kod + "</span></span><div style=\"font-size:0.8rem;color:var(--c-srebro);\">" + info.nazwa + "</div></div>";
    }
    html += "</div><div style=\"font-size:0.7rem;color:var(--c-srebro6);\">! = ostrzeżenie · • = dzień zgłoszony przez osobę</div></div>";
    dlg.innerHTML = html;
    dlg.showModal();
  });
  pasek.appendChild(btnOznaczenia);

  if (typ === "siatka") {
    renderSiatkaWidok(kontener, dane, wersja, opcjeDodatkowe);
  } else if (typ === "kalendarz") {
    renderKalendarzWidok(kontener, dane, opcjeDodatkowe);
  } else if (typ === "archiwum") {
    // Archiwum jest renderowane osobno przez renderArchiwum z widoki-dodatkowe.js
    kontener.innerHTML = "<div style=\"padding:2rem;color:var(--c-srebro6);text-align:center;\">Użyj nawigacji ARCHIWUM.</div>";
  } else {
    renderPusty(kontener, typ);
  }
}

function renderSiatkaWidok(kontener, dane, wersja, opcje) {
  const kody = opcje.kody || {};
  const naglowek = document.createElement("div");
  naglowek.style.display = "flex";
  naglowek.style.justifyContent = "space-between";
  naglowek.style.alignItems = "center";
  naglowek.style.marginBottom = "0.5rem";

  const tytul = document.createElement("div");
  tytul.style.fontFamily = "'Orbitron', system-ui";
  tytul.style.fontWeight = "900";
  tytul.style.fontSize = "1.1rem";
  tytul.style.textTransform = "uppercase";
  tytul.style.letterSpacing = "0.15em";
  tytul.style.color = "var(--c-srebro)";
  tytul.textContent = "SIATKA GRAFIKU";
  naglowek.appendChild(tytul);

  const zakladki = document.createElement("div");
  zakladki.style.display = "flex";
  zakladki.style.gap = "0.25rem";
  ["1na1", "2na2", "hybryda", "AKTUALNY", "POPRZEDNIA"].forEach(z => {
    const b = document.createElement("button");
    b.className = "btn btn-ghost";
    b.textContent = z === "AKTUALNY" ? "AKTUALNY" : (z === "POPRZEDNIA" ? "POPRZEDNIA" : nazwaWariantu(z));
    b.style.fontSize = "0.7rem";
    b.style.padding = "0.25rem 0.6rem";
    if (z === (wersja || "1na1")) b.style.color = "var(--c-neon)";
    zakladki.appendChild(b);
  });
  naglowek.appendChild(zakladki);
  kontener.appendChild(naglowek);

  const siatkaKontener = document.createElement("div");
  siatkaKontener.id = "siatka-grid";
  kontener.appendChild(siatkaKontener);

  renderSiatka(siatkaKontener, { kody, dane, wersja, naKlik: null });
}

function renderKalendarzWidok(kontener, dane, opcje) {
  const kody = opcje.kody || {};
  const tytul = document.createElement("div");
  tytul.style.fontFamily = "'Orbitron', system-ui";
  tytul.style.fontWeight = "900";
  tytul.style.fontSize = "1.1rem";
  tytul.style.textTransform = "uppercase";
  tytul.style.letterSpacing = "0.15em";
  tytul.style.color = "var(--c-srebro)";
  tytul.textContent = "KALENDARZ";
  tytul.style.marginBottom = "0.5rem";
  kontener.appendChild(tytul);

  const kalKontener = document.createElement("div");
  kalKontener.id = "kalendarz-grid";
  kontener.appendChild(kalKontener);

  renderKalendarz(kalKontener, { kody, dane });
}

function renderPusty(kontener, typ) {
  kontener.innerHTML =
    "<div style=\"display:flex;flex-direction:column;align-items:center;justify-content:center;height:400px;text-align:center;\">" +
    "<svg width=\"120\" height=\"120\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"var(--c-srebro6)\" stroke-width=\"1.5\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/></svg>" +
    "<div style=\"font-family:'Orbitron',system-ui;font-weight:900;text-transform:uppercase;letter-spacing:0.2em;color:var(--c-srebro);margin-top:1rem;\">BRAK DANYCH</div>" +
    "<div style=\"margin-top:0.5rem;color:var(--c-srebro6);font-size:0.9rem;\">Użyj przycisku PRZELICZ GRAFIK aby wygenerować propozycję.</div>" +
    "</div>";
}