// ============================================================
// GRAFIK – konfiguracja stałych (osoby, kody, reguły, święta)
// ============================================================

export const OBJEKT_1 = 1;
export const OBJEKT_2 = 2;

export const ETAT_OBJEKT1_H = 168;
export const ETAT_DZW_LACZNY_H = 210;
export const GODZINY_D = 12;
export const GODZINY_N = 12;
export const GODZINY_U = 8;
export const GODZINY_CH = 0;

export const PRACOWNICY = [
  { id: "K1", nazwa: "CYROŃ HALINA", skrot: "CYR", obiekty: [1], zmiany: ["D"], uwagi: "tylko obiekt 1, tylko D" },
  { id: "K2", nazwa: "DZWIŃCZYK ANNA", skrot: "DZW", obiekty: [1, 2], zmiany: ["D"], uwagi: "obiekt 1 tylko D w soboty, niedziele i święta; obiekt 2: Z12/Z9" },
  { id: "M1", nazwa: "KOWALEWSKI MARCIN", skrot: "KOW", obiekty: [1], zmiany: ["D", "N"], uwagi: "tylko obiekt 1, D i N" },
  { id: "M2", nazwa: "KOZIOŁ MARCIN", skrot: "KOZ", obiekty: [1, 2], zmiany: ["D", "N"], uwagi: "obiekt 1 (D i N) oraz obiekt 2" },
  { id: "M3", nazwa: "GRĘDA MIROSŁAW", skrot: "GRĘ", obiekty: [1], zmiany: ["D", "N"], uwagi: "tylko obiekt 1, D i N" }
];

export function getPracownik(id) {
  return PRACOWNICY.find(p => p.id === id) || null;
}

export const KODY = {
  D: { nazwa: "Dzień", skrot: "D", godziny: GODZINY_D, obiekt: 1, klasa: "kod-d", kolor: "#e53935", twardy: false, praca: true },
  N: { nazwa: "Noc", skrot: "N", godziny: GODZINY_N, obiekt: 1, klasa: "kod-n", kolor: "#b71c1c", twardy: false, praca: true },
  X: { nazwa: "Wolne", skrot: "X", godziny: 0, obiekt: null, klasa: "kod-x", kolor: "#666666", twardy: true, praca: false },
  U: { nazwa: "Urlop", skrot: "U", godziny: GODZINY_U, obiekt: null, klasa: "kod-u", kolor: "#9e9e9e", twardy: true, praca: false },
  CH: { nazwa: "Chorobowe", skrot: "CH", godziny: GODZINY_CH, obiekt: null, klasa: "kod-ch", kolor: "#757575", twardy: true, praca: false },
  Z12: { nazwa: "Obiekt 2 12h", skrot: "Z12", godziny: 12, obiekt: 2, klasa: "kod-z12", kolor: "#ffab91", twardy: false, praca: true },
  Z9: { nazwa: "Obiekt 2 9h", skrot: "Z9", godziny: 9, obiekt: 2, klasa: "kod-z9", kolor: "#ffcc80", twardy: false, praca: true }
};

export function getKod(skrot) {
  return KODY[skrot] || null;
}
export function dozwoloneKodyDlaOsoby(pobId, dzienTygodnia, jestSwieto) {
  const p = getPracownik(pobId);
  if (!p) return [];
  const out = [];
  if (p.zmiany.includes("D")) out.push("D");
  if (p.zmiany.includes("N")) out.push("N");
  if (pobId === "K2" || pobId === "M2") {
    out.push("Z12", "Z9");
  }
  out.push("X", "U", "CH");
  return out;
}

export function mozeD(pobId, dzienTygodnia, jestSwieto) {
  const p = getPracownik(pobId);
  if (!p || !p.zmiany.includes("D")) return false;
  if (pobId === "K2") {
    return dzienTygodnia === 0 || dzienTygodnia === 6 || jestSwieto;
  }
  return true;
}

export function mozeN(pobId) {
  const p = getPracownik(pobId);
  return !!(p && p.zmiany.includes("N"));
}

export const SWIETA_STALE = [
  "01-01", "01-06", "05-01", "05-03", "08-15", "11-01", "11-11", "12-25", "12-26"
];

export function swietaStaleDlaRoku(rok) {
  const lista = [...SWIETA_STALE];
  if (rok >= 2025) lista.push("12-24");
  return lista;
}

function wielkanoc(rok) {
  const a = rok % 19;
  const b = Math.floor(rok / 100);
  const c = rok % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const miesiac = Math.floor((h + l - 7 * m + 114) / 31);
  const dzien = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(rok, miesiac - 1, dzien);
}

export function jestSwieto(date) {
  const rok = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const klucz = `${mm}-${dd}`;
  if (swietaStaleDlaRoku(rok).includes(klucz)) return true;
  const w = wielkanoc(rok);
  const dni = [
    { offset: 0, nazwa: "Wielkanoc" },
    { offset: 1, nazwa: "Poniedziałek Wielkanocny" },
    { offset: 49, nazwa: "Zielone Świątki" },
    { offset: 60, nazwa: "Boże Ciało" }
  ];
  for (const d of dni) {
    const r = new Date(w.getTime());
    r.setDate(w.getDate() + d.offset);
    if (r.getDate() === date.getDate() && r.getMonth() === date.getMonth() && r.getFullYear() === date.getFullYear()) {
      return true;
    }
  }
  return false;
}

export function nazwaSwieta(date) {
  if (!jestSwieto(date)) return null;
  const rok = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const klucz = `${mm}-${dd}`;
  const nazwyStale = {
    "01-01": "Nowy Rok",
    "06-01": "Święto Trzech Króli",
    "01-05": "Święto Pracy",
    "03-05": "Święto Konstytucji 3 Maja",
    "15-08": "Święto Wojska Polskiego / Wniebowzięcie NMP",
    "01-11": "Wszystkich Świętych",
    "11-11": "Święto Niepodległości",
    "24-12": "Wigilia",
    "25-12": "Boże Narodzenie",
    "26-12": "Drugi dzień Bożego Narodzenia"
  };
  if (nazwyStale[klucz]) return nazwyStale[klucz];
  const w = wielkanoc(rok);
  const ruchome = [
    { offset: 0, nazwa: "Wielkanoc" },
    { offset: 1, nazwa: "Poniedziałek Wielkanocny" },
    { offset: 49, nazwa: "Zielone Świątki" },
    { offset: 60, nazwa: "Boże Ciało" }
  ];
  for (const d of ruchome) {
    const r = new Date(w.getTime());
    r.setDate(w.getDate() + d.offset);
    if (r.getDate() === date.getDate() && r.getMonth() === date.getMonth() && r.getFullYear() === date.getFullYear()) {
      return d.nazwa;
    }
  }
  return "Święto";
}

export function jestWeekend(date) {
  const d = date.getDay();
  return d === 0 || d === 6;
}

export function jestSobota(date) {
  return date.getDay() === 6;
}

export function jestNiedziela(date) {
  return date.getDay() === 0;
}

export function dniWMiesiacu(rok, miesiac) {
  return new Date(rok, miesiac + 1, 0).getDate();
}

export function pierwszyDzienMiesiaca(rok, miesiac) {
  return new Date(rok, miesiac, 1);
}

export function formatDateYMD(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function parseDateYMD(s) {
  const parts = s.split("-").map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function generujKlucz() {
  const znaki = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < 40; i++) out += znaki.charAt(Math.floor(Math.random() * znaki.length));
  return out;
}