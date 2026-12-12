// js/calendar.js — Widok „Kalendarz” (duży kalendarz miesiąca) oraz widok „Godziny”.

import { store } from "./store.js";
import { PRACOWNICY, PRACOWNICY_ETYKIETA, KODY } from "./config.js";
import { dniWMiesiacu, jestWeekendLubSwietem, formatDzien, escapeHtml, kluczDnia, awatarInicjaly } from "./util.js";

const el = (id) => document.getElementById(id);
const DNIE_SHORT = ["Pn","Wt","Śr","Czw","Pt","Sb","Nd"];

export function initCalendar() { /* podpięte przez main.js */ }

export function renderCalendar(dane, { edycja = false } = {}) {
  const kontener = el("app-content");
  if (!kontener) return;
  if (!dane || !dane.kody) {
    kontener.innerHTML = `<div class="pusty-panek"><p>Brak danych kalendarza dla wybranego miesiąca.</p></div>`;
    return;
  }
  const rok = dane.rok || 2027;
  const miesiac = dane.miesiac || 1;
  const n = dniWMiesiacu(rok, miesiac);
  const swieta = dane.swieta || [];
  const kody = dane.kody || {};
  const pierwszyDzien = new Date(rok, miesiac-1, 1).getDay(); // 0=Niedziela
  const startPoniedziałek = (pierwszyDzien + 6) % 7; // indeks 0..6 gdzie 0=Poniedziałek
  const dzis = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Warsaw" }));
  const jestDzis = (dy, dm, dd) => dzis.getFullYear()===dy && dzis.getMonth()+1===dm && dzis.getDate()===dd;

  let komorki = "";
  // komórki puste przed 1 dniem
  for (let i = 0; i < startPoniedziałek; i++) komorki += `<div class="kg-dzien pusty"></div>`;
  for (let d = 1; d <= n; d++) {
    const wt = new Date(rok, miesiac-1, d).getDay();
    const weekendSwieto = wt===0 || wt===6 || swieta.includes(d);
    const dzienDzis = jestDzis(rok, miesiac, d);
    let wiersze = "";
    for (const p of PRACOWNICY) {
      const w = (kody[p]||{})[kluczDnia(d)];
      const kod = (w && w.kod) || "";
      const K = KODY[kod];
      const klasa = ["kg-kod", K ? K.klasa : "", kod === "X"||kod==="U"||kod==="CH" ? "wolne" : ""].filter(Boolean).join(" ");
      const tytul = `${PRACOWNICY_ETYKIETA[p].imie}, ${formatDzien(rok,miesiac,d)}, kod ${kod||"—"}`;
      const godz = K && K.godziny ? `<div class="kg-godziny">${K.godziny}</div>` : "";
      wiersze += `<div class="${klasa}" title="${tytul}"><span class="kg-litera">${escapeHtml(K?K.label:(kod||"—"))}</span>${godz}</div>`;
    }
    komorki += `
      <div class="kg-dzien ${weekendSwieto?"swieto":""} ${dzienDzis?"dzis":""}">
        <div class="kg-numer">${d}</div>
        <div class="kg-osoby">${wiersze}</div>
      </div>`;
  }
  kontener.innerHTML = `
    <div class="kalendarz-wrap" role="grid" aria-label="Kalendarz miesiąca">
      <div class="kg-naglowek">${DNIE_SHORT.map((x)=>`<div class="kg-kg">${x}</div>`).join("")}</div>
      <div class="kg-dni">${komorki}</div>
    </div>
  `;
}

export function renderGodziny(dane) {
  const kontener = el("app-content");
  if (!kontener) return;
  if (!dane || !dane.kody) {
    kontener.innerHTML = `<div class="pusty-panek"><p>Brak danych godzin.</p></div>`;
    return;
  }
  const n = dniWMiesiacu(dane.rok||2027, dane.miesiac||1);
  let wiersze = "";
  for (const p of PRACOWNICY) {
    const etykieta = PRACOWNICY_ETYKIETA[p];
    const dniP = dane.kody[p] || {};
    let o1 = 0, o2 = 0;
    for (const [kl, w] of Object.entries(dniP)) {
      if (!w) continue;
      if (w.kod==="D"||w.kod==="N") o1 += 12;
      if (w.kod==="Z") o2 += (w.godziny||0);
    }
    const cel = p==="Kobieta_2" ? Math.max(0, 210-o2) : 168;
    const razem = o1+o2;
    const klasa = o1===cel&&cel>0?"godz-rowno":(o1<cel?"godz-niedobor":"godz-nadgodziny");
    wiersze += `<tr><td>${escapeHtml(etykieta.imie)}</td><td>${escapeHtml(etykieta.rola)}</td><td>${o1}</td><td>${o2}</td><td>${razem}</td><td>${cel}</td><td class="${klasa}">${Math.max(0,o1-cel)}</td></tr>`;
  }
  kontener.innerHTML = `
    <div class="godziny-wrap">
      <h3>Podsumowanie godzin · ${dane.miesiac && dane.rok ? dane.miesiac+"/"+dane.rok : ""}</h3>
      <table class="tabela-godziny" cellspacing="0">
        <thead><tr><th>Pracownik</th><th>Rola</th><th>Obiekt 1 h</th><th>Obiekt 2 h</th><th>Razem</th><th>Cel obj.1</th><th>Nadgodz.</th></tr></thead>
        <tbody>${wiersze}</tbody>
      </table>
    </div>`;
}
