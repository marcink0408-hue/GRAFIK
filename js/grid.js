// js/grid.js — Siatka grafiku (osoby × dni), komórki, stopka, sumy i paleta kodów.
// Komentarze po polsku. Renderowanie czyste w DOM; interakcje łączone w main.js.

import { store } from "./store.js";
import { PRACOWNICY, PRACOWNICY_ETYKIETA, KODY } from "./config.js";
import { dniWMiesiacu, jestWeekendLubSwietem, formatDzien, escapeHtml, kluczDnia, awatarInicjaly } from "./util.js";
import { walidujGrafik } from "./views.js";

const el = (id) => document.getElementById(id);
const qs = (sel, root=document) => root.querySelector(sel);
const qsAll = (sel, root=document) => Array.from(root.querySelectorAll(sel));

let obecneDane = null; // snapshot miesiąca
let edycjaAktywna = false;

export function initGrid() {
  // podpięte przez main.js po zakodowaniu store/db
}

export function renderGrid(dane, { edycja = false, porownaj = false, wersjaAktywna = null } = {}) {
  obecneDane = dane;
  edycjaAktywna = edycja;
  const kontener = el("app-content");
  if (!kontener) return;
  if (!dane || !dane.kody) {
    kontener.innerHTML = renderPustyGrafik();
    return;
  }
  const rok = dane.rok || 2027;
  const miesiac = dane.miesiac || 1;
  const n = dniWMiesiacu(rok, miesiac);
  const swieta = dane.swieta || [];
  const kody = dane.kody || {};
  const przypiete = dane.przypiete || {};
  const wersja = dane.propozycja && dane.propozycja.wersja;

  kontener.innerHTML = `
    <div class="grid-wrap" role="grid" aria-label="Grafik osoby × dni">
      <div class="grid-scroll">
        <table class="siatka" cellspacing="0">
          <thead>${naglowekDniHTML(rok, miesiac, n, swieta)}</thead>
          <tbody>${wierszeOsobHTML(kody, przypiete, n, rok, miesiac, swieta, edycja)}</tbody>
          <tfoot>${stopkaHTML(kody, n)}${obiekt1HTML(kody, n)}</tfoot>
        </table>
        <div class="sumy-sloupec">${sumyHTML(kody, n, rok, miesiac, swieta)}</div>
      </div>
    </div>
    ${renderSelektorWersji(dane)}
    ${renderPasekAkceptacji(dane)}
    ${renderWalidacja(dane)}
  `;
  powiazZdarzeniaSiatki();
}

function warsawDzis() {
  const teraz = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Warsaw" }));
  return { rok: teraz.getFullYear(), miesiac: teraz.getMonth()+1, dzien: teraz.getDate() };
}

function naglowekDniHTML(rok, miesiac, n, swieta) {
  const dzis = warsawDzis();
  const dnes = (dzis.rok === rok && dzis.miesiac === miesiac) ? dzis.dzien : null;
  let out = `<tr><th class="th-osoba" rowspan="2" scope="col">Osoba</th>`;
  for (let d = 1; d <= n; d++) {
    const weekend = jestWeekendLubSwietem(rok, miesiac, d, swieta);
    const klasa = ["th-dzien", weekend ? "th-weekend" : "", d === dnes ? "th-dzis" : ""].filter(Boolean).join(" ");
    out += `<th class="${klasa}" scope="col"><span class="dzien-numer">${d}</span><span class="dzien-skrot">${skrotDnia(rok, miesiac, d)}</span></th>`;
  }
  out += `</tr><tr class="th-pion">`;
  for (let d = 1; d <= n; d++) out += `<th class="th-pion-cell" scope="col"></th>`;
  out += `</tr>`;
  return out;
}

function skrotDnia(rok, miesiac, d) {
  const g = new Date(rok, miesiac-1, d).getDay();
  return ["PON","WTO","ŚRO","CZW","PIĄ","SOB","NIE"][g === 0 ? 6 : g-1];
}
function wierszeOsobHTML(kody, przypiete, n, rok, miesiac, swieta, edycja) {
  let out = "";
  const osobaZalogowana = store.getK().tozsamosc && store.getK().tozsamosc.id;
  for (const p of PRACOWNICY) {
    const etykieta = PRACOWNICY_ETYKIETA[p];
    const dniP = kody[p] || {};
    const przyp = przypiete[p] || {};
    out += `<tr class="wiersz-osoba" data-pracownik="${escapeHtml(p)}">`;
    out += `<td class="td-osoba">
      <span class="awatar-mini" style="background:${etykieta.kolor}">${awatarInicjaly(etykieta.imie)}</span>
      <span class="osoba-imie">${escapeHtml(etykieta.imie)}</span>
      <span class="osoba-rola">${escapeHtml(etykieta.rola)}</span>
    </td>`;
    for (let d = 1; d <= n; d++) {
      const kl = kluczDnia(d);
      const wpis = dniP[kl] || {};
      const kod = wpis.kod || "";
      const przypietaZmiana = przyp[d];
      const K = KODY[kod];
      const weekend = jestWeekendLubSwietem(rok, miesiac, d, swieta);
      const dzis = warsawDzis();
      const jestDzis = (dzis.rok === rok && dzis.miesiac === miesiac && dzis.dzien === d);
      const edytowalny = edycja && p === osobaZalogowana;
      const klasa = ["komorka", K ? K.klasa : "kod-pusty", weekend ? "weekend" : "", jestDzis ? "dzis" : "", przypietaZmiana ? "przypiete" : "", edytowalny ? "edytowalny" : ""].filter(Boolean).join(" ");
      const tytul = `${etykieta.imie}, ${formatDzien(rok, miesiac, d)}, kod ${kod || "�"}`;
      const godz = K && K.godziny ? `<span class="komorka-godziny">${K.godziny}</span>` : "";
      out += `<td class="td-dzien" data-dzien="${d}">
        <div class="${klasa}" role="gridcell" aria-label="${tytul}" data-pracownik="${escapeHtml(p)}" data-dzien="${d}" data-kod="${kod}"${edytowalny ? ' tabindex="0"' : ''}>
          <span class="komorka-kod">${escapeHtml(K ? K.label : (kod || "�"))}</span>${godz}
        </div>
      </td>`;
    }
    out += `</tr>`;
  }
  return out;
}
function stopkaHTML(kody, n) {
  let out = `<tr class="tfoot-row"><td class="tfoot-label">Dost�pni</td>`;
  for (let d = 1; d <= n; d++) {
    const kl = kluczDnia(d);
    let dost = 0;
    for (const p of PRACOWNICY) {
      const w = (kody[p]||{})[kl];
      if (!w || !["X","U","CH"].includes(w.kod)) dost++;
    }
    out += `<td class="tfoot-dostepni">${dost}</td>`;
  }
  out += `<td class="tfoot-label-empty"></td></tr>`;
  return out;
}
function obiekt1HTML(kody, n) {
  let out = `<tr class="tfoot-row tfoot-obiekt1"><td class="tfoot-label">Obiekt 1</td>`;
  for (let d = 1; d <= n; d++) {
    const kl = kluczDnia(d);
    let maD = false, maN = false;
    for (const p of PRACOWNICY) {
      const w = (kody[p]||{})[kl];
      if (w && w.kod === "D") maD = true;
      if (w && w.kod === "N") maN = true;
    }
    const pokrycie = (maD ? 1 : 0) + (maN ? 1 : 0);
    const klasa = pokrycie === 2 ? "pokrycie-2" : (pokrycie === 1 ? "pokrycie-1" : "pokrycie-0");
    out += `<td class="tfoot-pokrycie ${klasa}" title="${maD ? "D ?" : "brak D"} / ${maN ? "N ?" : "brak N"}">${maD ? "D" : "�"}/${maN ? "N" : "�"}</td>`;
  }
  out += `<td class="tfoot-label-empty"></td></tr>`;
  return out;
}
function sumyHTML(kody, n, rok, miesiac, swieta) {
  let out = `<div class="sumy-naglowek">Godziny</div>`;
  for (const p of PRACOWNICY) {
    const etykieta = PRACOWNICY_ETYKIETA[p];
    const dniP = kody[p] || {};
    let o1 = 0, o2 = 0;
    for (const [kl, w] of Object.entries(dniP)) {
      if (!w) continue;
      if (w.kod === "D" || w.kod === "N") o1 += 12;
      if (w.kod === "Z") o2 += (w.godziny || 0);
    }
    const cel = p === "Kobieta_2" ? Math.max(0, 210 - o2) : 168;
    const razem = o1 + o2;
    const nad = Math.max(0, o1 - cel);
    let klasaCel = o1 === cel && cel > 0 ? "cel-rowno" : (o1 < cel ? "cel-niedobor" : "cel-nadgodziny");
    out += `<div class="sumy-wiersz">
      <div class="sumy-osoba"><span class="awatar-mini" style="background:${etykieta.kolor}">${awatarInicjaly(etykieta.imie)}</span> ${escapeHtml(etykieta.imie)}</div>
      <div class="sumy-wartosc">${o1}</div><div class="sumy-wartosc">${o2}</div><div class="sumy-wartosc">${razem}</div><div class="sumy-wartosc">${cel}</div><div class="sumy-wartosc ${klasaCel}">${nad}</div>
    </div>`;
  }
  return out;
}
function renderPustyGrafik() {
  return `<div class="pusty-panek">
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="18" x="3" y="3" fill="none" stroke="#cbd5e1" stroke-width="1.75" rx="2"/><path d="M16 3v3M8 21v-3M3 16h3M21 8h-3" stroke="#cbd5e1" stroke-width="1.75" stroke-linecap="round"/></svg>
    <h3>Brak grafiku na ten miesi�c</h3>
    <p>Nie ma jeszcze wprowadzonych zmian dla wybranego miesi�ca. U�yj przycisku �Przelicz grafik�, aby wygenerowa� propozycj�.</p>
    <button class="btn-glowny" id="btnPrzeliczGrafikEmpty">Przelicz grafik</button>
  </div>`;
}
function renderSelektorWersji(dane) {
  if (!dane || !dane.propozycja) return "";
  const v = dane.propozycja.wersja || 0;
  return `<div class="selektor-wersji">
    <span class="selektor-etykieta">Wersja propozycji: ${v}</span>
    <div class="zakladki-wariantow">
      <button class="zakladka-wariant" data-wariant="1na1">1 dzie� pracy / 1 wolny</button>
      <button class="zakladka-wariant" data-wariant="2na2">2 dni pracy / 2 wolne</button>
      <button class="zakladka-wariant" data-wariant="aktualny">Aktualny</button>
      <button class="zakladka-wariant" data-wariant="poprzednia">Poprzednia wersja</button>
    </div>
    <label class="prze��cznik-porownaj"><input type="checkbox" id="chkPorownaj" /> Por�wnaj z poprzedni�</label>
  </div>`;
}
function renderPasekAkceptacji(dane) {
  if (!dane || dane.etap !== "propozycja" || !dane.propozycja) return "";
  const zatwierdzenia = dane.zatwierdzenia || {};
  const brakuje = PRACOWNICY.filter((p) => !zatwierdzenia[p]);
  const wszystkie = brakuje.length === 0;
  const awatary = PRACOWNICY.map((p) => {
    const etykieta = PRACOWNICY_ETYKIETA[p];
    const ok = !!zatwierdzenia[p];
    return `<span class="akceptacja-osoba ${ok ? "zaakceptowano" : "oczekiwanie"}" title="${etykieta.imie}">
      <span class="awatar-mini" style="background:${etykieta.kolor}">${awatarInicjaly(etykieta.imie)}</span>
      ${ok ? "<span class=\"ikona-zatwierd\" aria-hidden=\"true\">?</span>" : ""}
    </span>`;
  }).join("");
  return `<div class="pasek-akceptacji">
    <div class="akceptacja-awatary">${awatary}</div>
    <div class="akceptacja-info">${wszystkie ? "Wszystkie 5 os�b zaakceptowa�y ten wariant." : `Brakuje akceptacji od: ${brakuje.map((p)=>PRACOWNICY_ETYKIETA[p].imie).join(", ")}.`}</div>
    <div class="akceptacja-przyciski">
      <button class="btn-glowny" id="btnAkceptuje"${wszystkie ? "" : " disabled"}>${wszystkie ? "Opublikuj" : "Akceptuj� ten wariant"}</button>
      <button class="btn-pomocniczy" id="btnCofnijAkcept">Cofnij akceptacj�</button>
    </div>
  </div>`;
}
function renderWalidacja(dane) {
  const ostrzezenia = walidujGrafik(dane);
  if (!ostrzezenia.length) return "";
  const lista = ostrzezenia.map((o) => `<li>${escapeHtml(o.pracownik)} � ${escapeHtml(o.opis)}</li>`).join("");
  return `<div class="walidacja-ostrzezenia" role="alert" aria-label="Naruszenia regu�"><h4>Naruszenia: ${ostrzezenia.length}</h4><ul>${lista}</ul></div>`;
}
function powiazZdarzeniaSiatki() {
  const tabela = qs(".siatka");
  if (!tabela) return;
  tabela.addEventListener("click", (e) => {
    const komorka = e.target.closest(".komorka.edytowalny");
    if (!komorka) return;
    const p = komorka.dataset.pracownik;
    const d = parseInt(komorka.dataset.dzien, 10);
    if (window.__otworzPaleta) window.__otworzPaleta(p, d, komorka);
  });
  tabela.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const komorka = e.target.closest(".komorka.edytowalny");
    if (!komorka) return;
    e.preventDefault();
    const p = komorka.dataset.pracownik;
    const d = parseInt(komorka.dataset.dzien, 10);
    if (window.__otworzPaleta) window.__otworzPaleta(p, d, komorka);
  });
}
export function podswietlKomorke(pracownik, dzien) {
  const komorka = qs(`.komorka[data-pracownik="${escapeHtmlCSS(pracownik)}"][data-dzien="${dzien}"]`);
  if (!komorka) return;
  komorka.classList.add("migaj");
  setTimeout(() => komorka.classList.remove("migaj"), 1200);
}
function escapeHtmlCSS(str) { return String(str).replace(/([\\.";,])/g, "\\$1"); }

