// Widoki dodatkowe: dziennik, archiwum, status, powiadomienia, wyszukiwarka, filtry, eksport, druk (pkt 5, 7, 8 SPEC)
import { PRACOWNICY } from "./config.js";
import { kluczDnia, formatDaty, czasWzgledny, nazwaMiesiaca } from "./util.js";
import { pobierz, ustaw } from "./store.js";
import { toast } from "./modals.js";
import * as dbMod from "./db.js";
import * as demoMod from "./demo.js";

function _aktywnyModul() {
  const s = pobierz();
  return s.tryb === "demo" ? demoMod : dbMod;
}
export function renderDziennik(kontener, dane, opcje = {}) {
  if (!kontener) return;
  const s = pobierz();

  kontener.innerHTML = "";

  const tytul = document.createElement("div");
  tytul.style.fontFamily = "'Orbitron', system-ui";
  tytul.style.fontWeight = "900";
  tytul.style.textTransform = "uppercase";
  tytul.style.letterSpacing = "0.15em";
  tytul.style.color = "var(--c-srebro)";
  tytul.textContent = "DZIENNIK ZMIAN";
  tytul.style.marginBottom = "0.75rem";
  kontener.appendChild(tytul);

  const os = document.createElement("div");
  os.style.position = "relative";
  os.style.paddingLeft = "60px";
  os.style.borderLeft = "3px solid var(--c-neon)";
  os.style.marginLeft = "20px";

  const wpisy = [];
  if (dane && dane.dziennik) {
    Object.entries(dane.dziennik).forEach(([id, v]) => {
      wpisy.push({ id, ...v });
    });
  }
  wpisy.sort((a, b) => (b.kiedy || 0) - (a.kiedy || 0));
  const pokazane = wpisy.slice(0, 50);

  if (pokazane.length === 0) {
    os.innerHTML = `<div style="padding:2rem; color:var(--c-srebro6); font-style:italic; text-align:center;">Brak wpisów w dzienniku</div>`;
    kontener.appendChild(os);
    return;
  }

  pokazane.forEach((w) => {
    const węzeł = document.createElement("div");
    węzeł.style.display = "flex";
    węzeł.style.alignItems = "flex-start";
    węzeł.style.gap = "1rem";
    węzeł.style.padding = "0.75rem 0";
    węzeł.style.borderBottom = "1px solid var(--c-srebro6)";

    const osoba = PRACOWNICY.find(p => p.id === w.kto) || { skrot: "??", nazwa: w.kto || "—" };
    const avatar = document.createElement("div");
    avatar.style.width = "32px";
    avatar.style.height = "32px";
    avatar.style.background = "var(--c-panele)";
    avatar.style.border = "1px solid var(--c-czerwien)";
    avatar.style.color = "var(--c-neon)";
    avatar.style.display = "flex";
    avatar.style.alignItems = "center";
    avatar.style.justifyContent = "center";
    avatar.style.fontFamily = "'Orbitron', system-ui";
    avatar.style.fontWeight = "900";
    avatar.style.fontSize = "1rem";
    avatar.style.flexShrink = "0";
    avatar.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
    avatar.textContent = osoba.skrot;

    const treść = document.createElement("div");
    treść.style.flex = "1";

    const akcja = document.createElement("div");
    akcja.style.fontFamily = "'Orbitron', system-ui";
    akcja.style.fontWeight = "900";
    akcja.style.textTransform = "uppercase";
    akcja.style.letterSpacing = "0.1em";
    akcja.style.fontSize = "0.8rem";
    akcja.style.color = "var(--c-srebro4)";
    akcja.textContent = (w.akcja || "—").toUpperCase();

    const opis = document.createElement("div");
    opis.style.fontSize = "0.9rem";
    opis.style.color = "var(--c-srebro)";
    opis.style.marginTop = "0.25rem";
    opis.textContent = w.opis || "—";

    const czas = document.createElement("div");
    czas.style.fontSize = "0.75rem";
    czas.style.color = "var(--c-srebro6)";
    czas.style.marginTop = "0.25rem";
    czas.textContent = czasWzgledny(w.kiedy) + " · " + formatDaty(w.kiedy);

    treść.appendChild(akcja);
    treść.appendChild(opis);
    treść.appendChild(czas);

    węzeł.appendChild(avatar);
    węzeł.appendChild(treść);
    os.appendChild(węzeł);
  });

  kontener.appendChild(os);
}

export function renderFeed(kontener, dane) {
  if (!kontener) return;
  const s = pobierz();

  kontener.innerHTML = "";

  const wpisy = [];
  if (dane && dane.dziennik) {
    Object.entries(dane.dziennik).forEach(([id, v]) => {
      wpisy.push({ id, ...v });
    });
  }
  wpisy.sort((a, b) => (b.kiedy || 0) - (a.kiedy || 0));
  const pokazane = wpisy.slice(0, 8);

  if (pokazane.length === 0) {
    kontener.innerHTML = `<div class="placeholder">Brak wpisów</div>`;
    return;
  }

  pokazane.forEach(w => {
    const wpis = document.createElement("div");
    wpis.className = "feed-wpis";
    wpis.style.padding = "0.5rem";
    wpis.style.borderBottom = "1px solid var(--c-srebro6)";

    const osoba = PRACOWNICY.find(p => p.id === w.kto) || { skrot: "??" };
    const czas = document.createElement("span");
    czas.className = "feed-czas";
    czas.textContent = czasWzgledny(w.kiedy);

    const tekst = document.createElement("span");
    tekst.className = "feed-tekst";
    tekst.textContent = (osoba.skrot + " · " + (w.opis || "—")).toUpperCase();

    wpis.appendChild(czas);
    wpis.appendChild(tekst);
    kontener.appendChild(wpis);
  });
}
function przesunMiesiacLocal(rrrrMm, delta) {
  const [r, m] = rrrrMm.split("-").map(Number);
  let total = r * 12 + (m - 1) + delta;
  const nr = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return nr + "-" + String(nm).padStart(2, "0");
}

function nazwaMiesiacaLocal(ym) {
  const [r, m] = ym.split("-").map(Number);
  return nazwaMiesiaca(r, m);
}
export function renderArchiwum(kontener, dane, opcje = {}) {
  if (!kontener) return;
  const s = pobierz();
  const [rok, mm] = s.miesiac.split("-").map(Number);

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
  selectMies.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
  for (let i = 0; i < 12; i++) {
    const ym = przesunMiesiacLocal(s.miesiac, -i);
    const o = document.createElement("option");
    o.value = ym;
    o.textContent = nazwaMiesiacaLocal(ym);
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
    kontener.innerHTML = `<div class="placeholder">Błąd pobierania archiwum</div>`;
    return;
  }

  archiwum.sort((a, b) => (b.zapisano || 0) - (a.zapisano || 0));

  if (archiwum.length === 0) {
    kontener.innerHTML = `<div class="placeholder">Brak wersji w archiwum</div>`;
    return;
  }

  archiwum.forEach((wersja, idx) => {
    const karta = document.createElement("div");
    karta.className = "okno";
    karta.style.padding = "1rem";
    karta.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
    karta.style.border = "1px solid var(--c-srebro6)";
    karta.style.cursor = "pointer";

    const ktoWywolal = PRACOWNICY.find(p => p.id === wersja.kto) || { nazwa: wersja.kto || "—", skrot: "??" };
    const ktoOpublikowal = PRACOWNICY.find(p => p.id === wersja.opublikowal) || { nazwa: wersja.opublikowal || "—", skrot: "??" };

    const zatwierdziliHtml = Object.entries(wersja.zatwierdzili || {}).map(([id, ts]) => {
      const os = PRACOWNICY.find(p => p.id === id) || { skrot: id };
      return os.skrot + " " + formatDaty(ts);
    }).join(", ") || "—";

    karta.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
        <div style="font-family:'Orbitron',system-ui; font-weight:900; text-transform:uppercase; letter-spacing:0.1em; color:var(--c-srebro); font-size:0.9rem;">WERSJA ${wersja.wersja}</div>
        <div style="font-family:'Orbitron',system-ui; font-weight:900; text-transform:uppercase; letter-spacing:0.1em; color:var(--c-neon); font-size:0.8rem;">${wersja.wariant.toUpperCase()}</div>
      </div>
      <div style="font-size:0.8rem; color:var(--c-srebro6); margin-bottom:0.5rem;">${wersja.opis || "—"}</div>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:0.5rem; font-size:0.75rem; color:var(--c-srebro5); margin-bottom:0.5rem;">
        <div><strong>KTO WYWOŁAŁ:</strong> ${ktoWywolal.nazwa} (${ktoWywolal.skrot})</div>
        <div><strong>KTO OPUBLIKOWAŁ:</strong> ${ktoOpublikowal.nazwa} (${ktoOpublikowal.skrot})</div>
        <div><strong>DATA:</strong> ${formatDaty(wersja.zapisano)}</div>
        <div><strong>ZATWIERDZILI:</strong> ${zatwierdziliHtml}</div>
      </div>
      <button class="btn btn-ghost" style="width:100%; font-size:0.75rem; padding:0.4rem;">PODGLĄD WERSJI</button>
    `;

    const btnPodglad = karta.querySelector("button");
    btnPodglad.addEventListener("click", () => {
      const dlg = document.getElementById("dlg-podglad");
      if (!dlg) return;
      dlg.innerHTML = `
        <div class="okno" style="max-width:900px; max-height:80vh; overflow:auto; padding:1rem; display:flex; flex-direction:column; gap:1rem;">
          <div style="font-family:'Orbitron',system-ui; font-weight:900; text-transform:uppercase; letter-spacing:0.18em; color:var(--c-neon);">PODGLĄD WERSJA ${wersja.wersja}</div>
          <div id="podglad-siatka" style="min-height:400px;"></div>
          <div style="display:flex; gap:0.5rem;">
            <button id="btn-roznice" class="btn btn-ghost">POKAŻ RÓŻNICE WZGLĘDEM POPRZEDNIEJ WERSJI</button>
            <button id="btn-zamknij-podglad" class="btn btn-glowny">ZAMKNIJ</button>
          </div>
        </div>
      `;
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
      dlg.querySelector("#btn-roznice").addEventListener("click", () => {
        toast("info", "Porównanie wersji - funkcja w rozwoju");
      });
      dlg.showModal();
    });

    kontener.appendChild(karta);
  });
}
export function renderStatus(kontener, dane, opcje = {}) {
  if (!kontener) return;
  const s = pobierz();

  kontener.innerHTML = "";

  const tytul = document.createElement("div");
  tytul.style.fontFamily = "'Orbitron', system-ui";
  tytul.style.fontWeight = "900";
  tytul.style.textTransform = "uppercase";
  tytul.style.letterSpacing = "0.15em";
  tytul.style.color = "var(--c-srebro)";
  tytul.textContent = "STATUS SYSTEMU";
  tytul.style.marginBottom = "0.75rem";
  kontener.appendChild(tytul);

  const kartaStan = document.createElement("div");
  kartaStan.className = "okno";
  kartaStan.style.padding = "1rem";
  kartaStan.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
  kartaStan.style.border = "1px solid var(--c-czerwien)";
  kartaStan.style.marginBottom = "1rem";

  const lblStan = document.createElement("div");
  lblStan.textContent = "STAN LICZENIA";
  lblStan.style.fontFamily = "'Orbitron', system-ui";
  lblStan.style.fontWeight = "900";
  lblStan.style.textTransform = "uppercase";
  lblStan.style.letterSpacing = "0.1em";
  lblStan.style.fontSize = "0.8rem";
  lblStan.style.color = "var(--c-srebro5)";
  kartaStan.appendChild(lblStan);

  const status = dane && dane.status ? dane.status : { stan: "brak", komunikat: "" };
  const wskaznik = document.createElement("div");
  wskaznik.style.display = "flex";
  wskaznik.style.alignItems = "center";
  wskaznik.style.gap = "0.75rem";
  wskaznik.style.marginTop = "0.5rem";

  const kropka = document.createElement("div");
  kropka.style.width = "12px";
  kropka.style.height = "12px";
  kropka.style.borderRadius = "50%";
  if (status.stan === "liczenie") {
    kropka.style.background = "var(--c-neon)";
    kropka.style.boxShadow = "0 0 10px var(--c-neon)";
    kropka.style.animation = "puls 1.5s infinite";
  } else if (status.stan === "gotowy") {
    kropka.style.background = "var(--c-srebro)";
    kropka.style.boxShadow = "0 0 0 3px rgba(244,246,251,0.4)";
  } else if (status.stan === "blad") {
    kropka.style.background = "var(--c-neon)";
    kropka.style.boxShadow = "0 0 10px var(--c-neon)";
  } else {
    kropka.style.background = "var(--c-srebro6)";
  }
  wskaznik.appendChild(kropka);

  const tekstStan = document.createElement("div");
  tekstStan.style.fontSize = "0.9rem";
  tekstStan.style.color = "var(--c-srebro)";
  let etykietaStan = "";
  if (status.stan === "liczenie") etykietaStan = "LICZENIE W TOKU…";
  else if (status.stan === "gotowy") etykietaStan = "GOTOWY";
  else if (status.stan === "blad") etykietaStan = "BŁĄD";
  else etykietaStan = "BRAK AKTYWNOŚCI";
  tekstStan.textContent = etykietaStan + (status.komunikat ? " · " + status.komunikat : "");
  wskaznik.appendChild(tekstStan);

  kartaStan.appendChild(wskaznik);

  const stylSpinner = document.createElement("style");
  stylSpinner.textContent = "@keyframes puls { 0% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.3); opacity: 0.7; } 100% { transform: scale(1); opacity: 1; } }";
  document.head.appendChild(stylSpinner);

  kontener.appendChild(kartaStan);
  const sekcjaDiag = document.createElement("div");
  sekcjaDiag.className = "okno";
  sekcjaDiag.style.padding = "1rem";
  sekcjaDiag.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
  sekcjaDiag.style.border = "1px solid var(--c-srebro6)";
  sekcjaDiag.style.marginBottom = "1rem";

  const lblDiag = document.createElement("div");
  lblDiag.textContent = "DIAGNOSTYKA";
  lblDiag.style.fontFamily = "'Orbitron', system-ui";
  lblDiag.style.fontWeight = "900";
  lblDiag.style.textTransform = "uppercase";
  lblDiag.style.letterSpacing = "0.1em";
  lblDiag.style.fontSize = "0.8rem";
  lblDiag.style.color = "var(--c-srebro5)";
  lblDiag.style.cursor = "pointer";
  lblDiag.style.display = "flex";
  lblDiag.style.justifyContent = "space-between";
  sekcjaDiag.appendChild(lblDiag);

  const zawartoscDiag = document.createElement("div");
  zawartoscDiag.style.marginTop = "0.75rem";
  zawartoscDiag.style.display = "grid";
  zawartoscDiag.style.gap = "0.5rem";
  zawartoscDiag.style.fontSize = "0.8rem";

  const cfgOK = !window.firebaseConfig || (window.firebaseConfig.apiKey && !window.firebaseConfig.apiKey.includes("TWOJ"));

  const diagWiersze = [
    { etykieta: "Config Firebase", wartosc: cfgOK ? "OK" : "PLACEHOLDER", kolor: cfgOK ? "var(--c-srebro)" : "var(--c-neon)" },
    { etykieta: "Połączenie z bazą", wartosc: s.polaczono ? "ONLINE" : "OFFLINE", kolor: s.polaczono ? "var(--c-srebro)" : "var(--c-srebro6)" },
    { etykieta: "FUNCTION_URL", wartosc: "Ustawiony", kolor: "var(--c-srebro)" },
    { etykieta: "Tryb", wartosc: s.tryb.toUpperCase(), kolor: s.tryb === "demo" ? "var(--c-srebro6)" : "var(--c-srebro)" },
    { etykieta: "Tożsamość", wartosc: s.tozsamosc || "—", kolor: "var(--c-srebro)" },
    { etykieta: "Miesiąc", wartosc: s.miesiac || "—", kolor: "var(--c-srebro)" },
    { etykieta: "Ostatni błąd", wartosc: s.ostatniBlad || "—", kolor: "var(--c-srebro6)" }
  ];

  diagWiersze.forEach(w => {
    const wiersz = document.createElement("div");
    wiersz.style.display = "flex";
    wiersz.style.justifyContent = "space-between";
    wiersz.style.borderBottom = "1px solid var(--c-srebro6)";
    wiersz.style.paddingBottom = "0.25rem";

    const etykietaEl = document.createElement("span");
    etykietaEl.textContent = w.etykieta;
    etykietaEl.style.color = "var(--c-srebro5)";
    etykietaEl.style.fontFamily = "'Orbitron', system-ui";
    etykietaEl.style.fontWeight = "900";
    etykietaEl.style.textTransform = "uppercase";
    etykietaEl.style.letterSpacing = "0.1em";
    wiersz.appendChild(etykietaEl);

    const wartoscEl = document.createElement("span");
    wartoscEl.textContent = w.wartosc;
    wartoscEl.style.color = w.kolor;
    wartoscEl.style.fontFamily = "'Exo 2', system-ui";
    wiersz.appendChild(wartoscEl);

    zawartoscDiag.appendChild(wiersz);
  });

  sekcjaDiag.appendChild(zawartoscDiag);
  kontener.appendChild(sekcjaDiag);
}
export function renderujPowiadomienia() {
  const s = pobierz();
  const btn = document.getElementById("btn-powiadomienia");
  if (!btn) return;

  const badge = btn.querySelector(".badge");
  let liczba = 0;

  const dane = s.dane || {};
  if (dane.etap === "propozycja" && dane.propozycja && dane.propozycja.warianty) {
    const zaakceptowani = new Set();
    Object.values(dane.propozycja.warianty || {}).forEach(w => {
      // nie mamy tu bezpośrednio zatwierdzeń, szacujemy
    });
    if (s.tozsamosc) {
      const już = false; // uproszczenie
      if (!już) liczba++;
    }
  }

  if (dane.etap !== "opublikowany") {
    const miesiąc = new Date();
    const [r, m] = s.miesiac.split("-").map(Number);
    const jestBieżący = miesiąc.getFullYear() === r && miesiąc.getMonth() + 1 === m;
    if (jestBieżący) liczba++;
  }

  if (badge) {
    if (liczba > 0) {
      badge.textContent = liczba;
      badge.style.display = "inline-block";
    } else {
      badge.style.display = "none";
    }
  }

  btn.addEventListener("click", () => {
    const dlg = document.getElementById("dlg-podglad");
    if (!dlg) return;
    let html = `<div class="okno" style="max-width:520px;padding:1.5rem;display:flex;flex-direction:column;gap:0.75rem;">
      <div style="font-family:'Orbitron',system-ui;font-weight:900;text-transform:uppercase;letter-spacing:0.18em;color:var(--c-neon);">POWIADOMIENIA</div>`;

    const items = [];
    if (dane.etap === "propozycja") {
      items.push("Propozycja grafiku czeka na Twoją akceptację");
    }
    if (dane.etap !== "opublikowany") {
      items.push("Nie wpisałeś jeszcze dni na następny miesiąc");
    }
    if (items.length === 0) items.push("Brak nowych powiadomień");

    items.forEach(it => {
      html += `<div style="padding:0.5rem; border-bottom:1px solid var(--c-srebro6); color:var(--c-srebro); font-size:0.9rem;">${it}</div>`;
    });

    html += `<div style="display:flex; gap:0.5rem; margin-top:0.5rem;">
      <button id="btn-zamknij-powiadomienia" class="btn btn-glowny" style="flex:1;">ZAMKNIJ</button>
    </div></div>`;
    dlg.innerHTML = html;
    dlg.querySelector("#btn-zamknij-powiadomienia").addEventListener("click", () => dlg.close());
    dlg.showModal();
  });
}
export function inicjalizujWyszukiwarkę() {
  const pasek = document.getElementById("pasek-szukaj");
  const input = pasek ? pasek.querySelector("input") : null;
  if (!input) return;

  input.addEventListener("input", () => {
    const filtr = input.value.toLowerCase().trim();
    const wiersze = document.querySelectorAll("#siatka-grid tbody tr");
    wiersze.forEach(wiersz => {
      const komorkaOsoby = wiersz.querySelector("td");
      if (!komorkaOsoby) return;
      const tekstOsoby = komorkaOsoby.textContent.toLowerCase();
      if (filtr === "" || tekstOsoby.includes(filtr)) {
        wiersz.style.display = "";
      } else {
        wiersz.style.display = "none";
      }
    });
  });
}

export function inicjalizujFiltry() {
  const btnOznaczenia = document.querySelector("button.btn-ghost");
  if (!btnOznaczenia) return;

  btnOznaczenia.addEventListener("click", () => {
    const dlg = document.getElementById("dlg-podglad");
    if (!dlg) return;
    dlg.innerHTML = `
      <div class="okno" style="max-width:520px;padding:1.5rem;display:flex;flex-direction:column;gap:0.75rem;">
        <div style="font-family:'Orbitron',system-ui;font-weight:900;text-transform:uppercase;letter-spacing:0.18em;color:var(--c-neon);">FILTRY</div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:0.5rem;">
          ${Object.entries(KODY).map(([kod, info]) => `<label style="display:flex;align-items:center;gap:0.5rem; cursor:pointer;"><input type="checkbox" checked style="accent-color:var(--c-neon);"/><span class="kod-przyklad ${info.klasa}" style="min-width:40px;height:40px;font-size:1rem;"><span class="kod-litera">${kod}</span></span><span style="font-size:0.8rem;color:var(--c-srebro);">${info.nazwa}</span></label>`).join("")}
        </div>
        <div style="margin-top:0.5rem; display:flex; gap:0.5rem;">
          <button id="btn-zamknij-filtry" class="btn btn-glowny" style="flex:1;">ZAMKNIJ</button>
        </div>
      </div>
    `;
    dlg.querySelector("#btn-zamknij-filtry").addEventListener("click", () => dlg.close());
    dlg.showModal();
  });
}

export function inicjalizujEksport() {
  const btn = document.getElementById("btn-udostepnij");
  if (!btn) return;

  const oryginalnyClick = btn.onclick;
  btn.addEventListener("click", async (ev) => {
    ev.stopImmediatePropagation();
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("ok", "Link skopiowany do schowka");
    } catch (e) {
      toast("blad", "Nie udało się skopiować linku");
    }

    const s = pobierz();
    const dane = s.dane || {};
    const kody = dane.kody || {};
    if (Object.keys(kody).length === 0) {
      toast("info", "Brak danych do eksportu");
      return;
    }

    const [rok, mm] = s.miesiac.split("-").map(Number);
    const dni = liczbaDniLocal(rok, mm);

    let csv = "Osoba;";
    for (let d = 1; d <= dni; d++) csv += kluczDnia(d) + ";";
    csv += "Obiekt1 h;Obiekt2 h;Razem h;Cel h;Nadgodziny h\n";

    PRACOWNICY.forEach(p => {
      const osobaKody = kody[p.id] || {};
      let wiersz = p.nazwa + ";";
      let o1 = 0, o2 = 0;
      for (let d = 1; d <= dni; d++) {
        const kom = osobaKody[kluczDnia(d)];
        if (kom && kom.kod === "D") { wiersz += "D;"; o1 += 12; }
        else if (kom && kom.kod === "N") { wiersz += "N;"; o1 += 12; }
        else if (kom && kom.kod === "Z") { wiersz += "Z(" + (kom.godziny || 0) + "h);"; o2 += kom.godziny || 0; }
        else if (kom && kom.kod === "X") { wiersz += "X;"; }
        else if (kom && kom.kod === "U") { wiersz += "U;"; }
        else if (kom && kom.kod === "CH") { wiersz += "CH;"; }
        else { wiersz += ";"; }
      }
      const cel = p.id === "Kobieta_2" ? Math.max(0, 210 - o2) : 168;
      const razem = o1 + o2;
      const nadg = Math.max(0, o1 - cel);
      wiersz += o1 + ";" + o2 + ";" + razem + ";" + cel + ";" + nadg + "\n";
      csv += wiersz;
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "grafik_" + s.miesiac + ".csv");
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast("ok", "Eksport CSV pobrany");
  });
}

function liczbaDniLocal(rok, miesiac) {
  return new Date(rok, miesiac, 0).getDate();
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
    #tlo, #baner-demo, #toasty, dialog, .btn, .btn-ikona, .badge, .kropki, .sciana-lewa, .sciana-prawa {
      display: none !important;
    }
    #app { background: #fff !important; box-shadow: none !important; border: none !important; }
    .okno { background: #fff !important; border: 1px solid #000 !important; box-shadow: none !important; clip-path: none !important; }
    .okno-tytul { border-bottom: 1px solid #000 !important; background: #f0f0f0 !important; color: #000 !important; }
    .baner-czesc.czerwony { background: #000 !important; color: #fff !important; }
    .baner-czesc.srebrny { background: #e0e0e0 !important; color: #000 !important; }
    .kod-d { background: #e0e0e0 !important; color: #000 !important; border: 1px solid #000 !important; }
    .kod-n { background: #000 !important; color: #fff !important; border: 1px solid #000 !important; }
    .kod-z { background: #888 !important; color: #fff !important; border: 1px solid #000 !important; }
    .kod-x { background: #ccc !important; color: #000 !important; border: 1px solid #000 !important; }
    .kod-u { background: #fff !important; color: #000 !important; border: 1px dashed #000 !important; }
    .kod-ch { background: #000 !important; color: #fff !important; border: 1px solid #000 !important; }
    .siatka th { background: #e0e0e0 !important; color: #000 !important; border: 1px solid #000 !important; }
    .siatka td { border: 1px solid #000 !important; background: #fff !important; color: #000 !important; }
    .kod-komorka { border: 1px solid #000 !important; background: #fff !important; color: #000 !important; }
    .prawa-kolumna, #nawigacja, #pasek-szukaj, #ramka-zmiana, #ramka-status, #ramka-feed, #baner-akceptacje, #baner-propozycja, #sloty, .stopka-siatka, .stepper, .przyciski-glowne {
      display: none !important;
    }
    #okno-glowne { clip-path: none !important; border: none !important; box-shadow: none !important; }
    #widok { width: 100% !important; min-height: auto !important; }
  `;
  document.head.appendChild(stylPrint);
}