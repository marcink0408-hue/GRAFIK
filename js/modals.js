// js/modals.js — Modal tożsamości, paleta kodów i modal archiwum (otwierane wyłącznie przez .showModal()).

import { store } from "./store.js";
import { PRACOWNICY, PRACOWNICY_ETYKIETA, KOBIETY, LACZENI, KODY } from "./config.js";
import { jestWeekendLubSwietem, escapeHtml, awatarInicjaly } from "./util.js";

const el = (id) => document.getElementById(id);
let aktywnyModal = null;

// ---------- Modal tożsamości ----------
export function renderModalTozsamosc() {
  const kontener = el("kartyTozsamosci");
  if (!kontener) return;
  kontener.innerHTML = PRACOWNICY.map((p) => {
    const e = PRACOWNICY_ETYKIETA[p];
    return `<button class="karta-tozsamosc" data-osoba="${escapeHtml(p)}" role="radio" aria-label="${e.imie}, ${e.rola}">
      <span class="awatar" style="background:${e.kolor}">${awatarInicjaly(e.imie)}</span>
      <div class="karta-info">
        <div class="karta-imie">${escapeHtml(e.imie)}</div>
        <div class="karta-rola">${escapeHtml(e.rola)}</div>
      </div>
    </button>`;
  }).join("");
  kontener.querySelectorAll(".karta-tozsamosc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = btn.dataset.osoba;
      const e = PRACOWNICY_ETYKIETA[p];
      const tozsamosc = { id: p, imie: e.imie, rola: e.rola, awatar: awatarInicjaly(e.imie), kolor: e.kolor };
      store.ustawTozsamosc(tozsamosc);
      zamknijModal("dlg-tozsamosc");
    });
  });
}

export function otworzModalTozsamosc() {
  renderModalTozsamosc();
  const dlg = el("dlg-tozsamosc");
  if (dlg) dlg.showModal();
  aktywnyModal = "dlg-tozsamosc";
}

export function zamknijModal(id) {
  const dlg = el(id);
  if (dlg) dlg.close();
  aktywnyModal = null;
}

// ---------- Paleta kodów ----------
export function renderPaleta(pracownik, dzien, rok, miesiac, swieta, dozwolonaEdycja) {
  const siatka = el("paletaSiatka");
  const stopka = el("paletaStopka");
  const tytul = el("paletaTytul");
  if (!siatka || !stopka || !tytul) return;
  tytul.textContent = `${PRACOWNICY_ETYKIETA[pracownik].imie} — dzień ${dzien}`;
  const etykieta = PRACOWNICY_ETYKIETA[pracownik];
  const dzis = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Warsaw" }));
  const jestDzis = dzis.getFullYear()===rok && dzis.getMonth()+1===miesiac && dzis.getDate()===dzien;
  const weekend = jestWeekendLubSwietem(rok, miesiac, dzien, swieta);

  let btnHTML = "";
  for (const [klucz, K] of Object.entries(KODY)) {
    let nieaktywny = false;
    let powód = "";
    if (!dozwolonaEdycja) { nieaktywny = true; powód = "Grafik opublikowany — edycja zablokowana"; }
    else if (klucz === "N" && KOBIETY.includes(pracownik)) { nieaktywny = true; powód = "Kobieta nie może mieć nocy (N)."; }
    else if (klucz === "D" && pracownik === "Kobieta_2" && !weekend) { nieaktywny = true; powód = "Kobieta_2 może mieć D tylko w weekendy/święta."; }
    else if (klucz === "Z" && !LACZENI.includes(pracownik)) { nieaktywny = true; powód = "Tylko Kobieta_2 i Mężczyzna 1 mogą pracować na obiekcie 2 (Z)."; }
    btnHTML += `<button class="paleta-btn ${nieaktywny?"nieaktywny":""}" data-kod="${klucz}"${nieaktywny ? ` title="${escapeHtml(powód)}" aria-disabled="true"` : ""}><span>${escapeHtml(K.label)}</span>${K.godziny?`<span class="paleta-godziny">${K.godziny}</span>`:""}</button>`;
  }
  // Z z poliem godzin
  const zGodziny = LACZENI.includes(pracownik) && dozwolonaEdycja ? `<div class="paleta-godziny-box"><label>Godziny Z:</label><input type="number" id="paletaZGodziny" min="1" max="24" value="${jestDzis && dzis.getDay()===1 ? 12 : 8}" /></div>` : "";
  siatka.innerHTML = btnHTML + zGodziny;
  siatka.querySelectorAll(".paleta-btn:not([aria-disabled])").forEach((btn) => {
    btn.addEventListener("click", () => {
      const kod = btn.dataset.kod;
      let godziny = null;
      if (kod === "Z") {
        const g = el("paletaZGodziny");
        godziny = g ? parseInt(g.value, 10) || 8 : 8;
      }
      if (window.__zapiszKodKomorki) window.__zapiszKodKomorki(pracownik, dzien, kod, godziny);
      zamknijModal("dlg-paleta");
    });
  });
  stopka.innerHTML = `<button class="btn-pomocniczy" id="paletaWyczyść">Wyczyść</button>`;
  el("paletaWyczyść")?.addEventListener("click", () => {
    if (window.__zapiszKodKomorki) window.__zapiszKodKomorki(pracownik, dzien, null, null);
    zamknijModal("dlg-paleta");
  });
}

export function otworzPaleta(pracownik, dzien, rok, miesiac, swieta, dozwolonaEdycja) {
  renderPaleta(pracownik, dzien, rok, miesiac, swieta, dozwolonaEdycja);
  const dlg = el("dlg-paleta");
  if (dlg) dlg.showModal();
  aktywnyModal = "dlg-paleta";
}

// ---------- Modal archiwum ----------
export function otworzArchiwum(wersja) {
  const kontener = el("zawartoscArchiwum");
  const dlg = el("dlg-archiwum");
  const tytul = el("tytulArchiwum");
  if (!kontener || !dlg || !tytul) return;
  tytul.textContent = `Wersja ${wersja.wersja || "?"}`;
  const kiedy = wersja.kiedy ? new Date(wersja.kiedy*1000).toLocaleString("pl-PL") : "—";
  kontener.innerHTML = `
    <div class="archiwum-szczegoly">
      <div><strong>Wariant:</strong> ${escapeHtml(wersja.wariant||"—")}</div>
      <div><strong>Wersja:</strong> ${wersja.wersja||"—"}</div>
      <div><strong>Wygenerował:</strong> ${escapeHtml(wersja.ktoWywołał||wersja.wygenerowal||"—")}</div>
      <div><strong>Opublikował:</strong> ${escapeHtml(wersja.ktoOpublikował||"—")}</div>
      <div><strong>Data:</strong> ${kiedy}</div>
      <div><strong>Opis:</strong> ${escapeHtml(wersja.opis||"—")}</div>
      <div><strong>Zatwierdzili:</strong> ${Array.isArray(wersja.zatwierdzili)?wersja.zatwierdzili.join(", "):"—"}</div>
    </div>
    <div class="archiwum-podglad" id="archiwumPodglad">
      <div class="pusty-panek"><p>Podgląd siatki wersji — w trybie demo dostępny po przeliczeniu.</p></div>
    </div>`;
  dlg.showModal();
  aktywnyModal = "dlg-archiwum";
}
