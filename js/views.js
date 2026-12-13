// Widoki aplikacji: siatka, kalendarz, godziny, stan pusty (pkt 4, 6 SPEC)
import { renderSiatka } from "./grid.js";
import { renderKalendarz } from "./calendar.js";
import { renderMojeDni } from "./edycja.js";
import { renderujWidokZmiana } from "./przeplyw.js";
import { renderDziennik, renderArchiwum, renderStatus } from "./widoki-dodatkowe.js";
import { PRACOWNICY, KODY } from "./config.js";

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
    let html = `<div class="okno" style="max-width:520px;padding:1.5rem;display:flex;flex-direction:column;gap:0.75rem;">
      <div style="font-family:'Orbitron',system-ui;font-weight:900;text-transform:uppercase;letter-spacing:0.18em;color:var(--c-neon);">OZNACZENIA KODÓW</div>
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:0.5rem;">`;
    for (const [kod, info] of Object.entries(KODY)) {
      html += `<div style="display:flex;align-items:center;gap:0.5rem;"><span class="kod-przyklad ${info.klasa}" style="min-width:40px;height:40px;font-size:1rem;"><span class="kod-litera">${kod}</span></span><div style="font-size:0.8rem;color:var(--c-srebro);">${info.nazwa}</div></div>`;
    }
    html += `</div><div style="font-size:0.7rem;color:var(--c-srebro6);">! = ostrzeżenie · • = dzień zgłoszony przez osobę</div></div>`;
    dlg.innerHTML = html;
    dlg.showModal();
  });
  pasek.appendChild(btnOznaczenia);

  if (typ === "siatka") {
    renderSiatkaWidok(kontener, dane, wersja, opcjeDodatkowe);
  } else if (typ === "kalendarz") {
    renderKalendarzWidok(kontener, dane, opcjeDodatkowe);
  } else if (typ === "moje-dni") {
    renderMojeDni(kontener, dane, opcjeDodatkowe);
  } else if (typ === "zmiana") {
    renderujWidokZmiana(kontener, dane, opcjeDodatkowe);
  } else if (typ === "dziennik") {
    renderDziennik(kontener, dane, opcjeDodatkowe);
  } else if (typ === "archiwum") {
    renderArchiwum(kontener, dane, opcjeDodatkowe);
  } else if (typ === "status") {
    renderStatus(kontener, dane, opcjeDodatkowe);
  } else if (typ == "godziny") {
    renderGodzinyWidok(kontener, dane);
  } else {
    renderPusty(kontener, typ);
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
  ["1na1", "2na2", "AKTUALNY", "POPRZEDNIA"].forEach(z => {
    const b = document.createElement("button");
    b.className = "btn btn-ghost";
    b.textContent = z;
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

function renderGodzinyWidok(kontener, dane) {
  const tytul = document.createElement("div");
  tytul.style.fontFamily = "'Orbitron', system-ui";
  tytul.style.fontWeight = "900";
  tytul.style.fontSize = "1.1rem";
  tytul.style.textTransform = "uppercase";
  tytul.style.letterSpacing = "0.15em";
  tytul.style.color = "var(--c-srebro)";
  tytul.textContent = "GODZINY";
  tytul.style.marginBottom = "0.5rem";
  kontener.appendChild(tytul);

  const tabela = document.createElement("table");
  tabela.style.width = "100%";
  tabela.style.borderCollapse = "collapse";
  const thead = document.createElement("thead");
  const trH = document.createElement("tr");
  ["Osoba", "Obiekt 1 h", "Obiekt 2 h", "Razem", "Cel", "Nadgodziny"].forEach(h => {
    const th = document.createElement("th");
    th.textContent = h;
    th.style.padding = "6px";
    th.style.border = "1px solid var(--c-srebro6)";
    th.style.color = "var(--c-srebro4)";
    th.style.fontFamily = "'Orbitron', system-ui";
    th.style.fontSize = "0.8rem";
    trH.appendChild(th);
  });
  thead.appendChild(trH);
  tabela.appendChild(thead);

  const tbody = document.createElement("tbody");
  PRACOWNICY.forEach(p => {
    const tr = document.createElement("tr");
    for (let i = 0; i < 6; i++) {
      const td = document.createElement("td");
      td.style.padding = "6px";
      td.style.border = "1px solid var(--c-srebro6)";
      td.style.color = "var(--c-srebro)";
      td.style.fontSize = "0.85rem";
      tr.appendChild(td);
    }
    tr.children[0].textContent = p.nazwa;
    tr.children[1].textContent = "—";
    tr.children[2].textContent = "—";
    tr.children[3].textContent = "—";
    tr.children[4].textContent = "168h";
    tr.children[5].textContent = "0h";
    tbody.appendChild(tr);
  });
  tabela.appendChild(tbody);
  kontener.appendChild(tabela);
}

function renderPusty(kontener, typ) {
  const nazwa = {
    siatka: "SIATKA GRAFIKU",
    kalendarz: "KALENDARZ",
    godziny: "GODZINY",
    moje_dni: "MOJE DNI",
    zmiana: "ZMIANA",
    archiwum: "ARCHIWUM",
    dziennik: "DZIENNIK",
    status: "STATUS"
  }[typ] || typ;

  kontener.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:400px;text-align:center;">
      <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="var(--c-srebro6)" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
      <div style="font-family:'Orbitron',system-ui;font-weight:900;text-transform:uppercase;letter-spacing:0.2em;color:var(--c-srebro);margin-top:1rem;">BRAK GRAFIKU NA TEN MIESIĄC</div>
      <div style="margin-top:0.5rem;color:var(--c-srebro6);font-size:0.9rem;">Użyj przycisku PRZELICZ GRAFIK aby wygenerować propozycję.</div>
    </div>
  `;
}
}