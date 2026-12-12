// js/util.js — Pomocnicze funkcje czyste: daty, formatowanie, walidacja, DOM.

export function terazTs() {
  return Math.floor(Date.now() / 1000);
}
export function terazWarsaw() {
  return new Date().toLocaleString("pl-PL", { timeZone: "Europe/Warsaw" });
}
export function warsawDzis() {
  const teraz = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Warsaw" }));
  return { rok: teraz.getFullYear(), miesiac: teraz.getMonth() + 1, dzien: teraz.getDate() };
}
export function dniWMiesiacu(rok, miesiac) {
  return new Date(rok, miesiac, 0).getDate();
}
export function jestWeekendLubSwietem(rok, miesiac, dzien, swieta = []) {
  const wt = new Date(rok, miesiac - 1, dzien).getDay(); // 0=Niedziela .. 6=Sobota
  return wt === 0 || wt === 6 || swieta.includes(dzien);
}
export function formatDzien(rok, miesiac, dzien) {
  return new Date(rok, miesiac - 1, dzien).toLocaleDateString("pl-PL", {
    day: "numeric", month: "long", year: "numeric",
  });
}
export function escapeHtml(str) {
  if (str == null) return "";
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}
export function debounce(fn, ms) {
  let t;
  return function (...a) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, a), ms);
  };
}
export function clamp(n, min, max) {
  return Math.min(Math.max(n, min), max);
}
export function kodStyl(kod, ciemny = false) {
  const K = window.__KODY__ && window.__KODY__[kod];
  if (!K) return { tekst: "#6b7280", tlo: null, granica: "#e5e7eb" };
  const tlo = ciemny ? K.tlo : K.tlo;
  return {
    tekst: K.tekst,
    tlo: ciemny ? (K.tlo ? K.tlo : null) : K.tlo,
    granica: ciemny ? "#374151" : "#e5e7eb",
  };
}
export function miesiacKlucz(rok, miesiac) {
  return `${rok}-${String(miesiac).padStart(2,"0")}`;
}
export function parseMiesiacKlucz(klucz) {
  const m = /^(\d{4})-(\d{2})$/.exec(klucz || "");
  return m ? { rok: parseInt(m[1],10), miesiac: parseInt(m[2],10) } : null;
}
