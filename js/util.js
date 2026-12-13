// Klucz dnia w formacie d01…d31 (Firebase wymaga leading zero dla liczb)
export function kluczDnia(d) {
  return "d" + String(d).padStart(2, "0");
}

// Numer dnia z klucza "d03" → 3
export function dzienZKlucza(k) {
  return parseInt(String(k).replace(/^d/, ""), 10);
}

// Liczba dni w miesiącu (miesiąc 1-12)
export function liczbaDni(rok, miesiac) {
  return new Date(rok, miesiac, 0).getDate();
}

// Dzień tygodnia: 0=Pn … 6=Nd
export function dzienTygodnia(rok, miesiac, d) {
  return (new Date(rok, miesiac - 1, d).getDay() + 6) % 7;
}

// Skrót dnia tygodnia
export function skrotDnia(i) {
  return ["PON", "WTO", "ŚRO", "CZW", "PIĄ", "SOB", "NIE"][i];
}

// Czy sobota/niedziela
export function czyWeekend(rok, miesiac, d) {
  const w = dzienTygodnia(rok, miesiac, d);
  return w === 5 || w === 6;
}

// Czy święto (lista intów dni)
export function czySwieto(d, swieta) {
  return Array.isArray(swieta) && swieta.includes(d);
}

// Nazwa miesiąca po polsku, np. "STYCZEŃ 2027"
export function nazwaMiesiaca(rok, miesiac) {
  const nazwy = ["STYCZEŃ", "LUTY", "MARZEC", "KWIECIEŃ", "MAJ", "CZERWIEC", "LIPIEC", "SIERPIEŃ", "WRZESIEŃ", "PAŹDZIERNIK", "LISTOPAD", "GRUDZIEŃ"];
  return nazwy[miesiac - 1] + " " + rok;
}

// Następny miesiąc w formacie RRRR-MM
export function nastepnyMiesiac() {
  const teraz = new Date();
  const m = teraz.getMonth() + 1; // 1-12
  let r = teraz.getFullYear();
  let nextM = m + 1;
  if (nextM > 12) { nextM = 1; r += 1; }
  return r + "-" + String(nextM).padStart(2, "0");
}

// Przesuń RRRR-MM o delta miesięcy
export function przesunMiesiac(rrrrMm, delta) {
  const [r, m] = rrrrMm.split("-").map(Number);
  let total = r * 12 + (m - 1) + delta;
  const nr = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return nr + "-" + String(nm).padStart(2, "0");
}

// Normalizuj listę dni: null/undefined → [], dziury/obiekt → posortowane inty
export function normalizujListe(x) {
  if (x == null) return [];
  if (Array.isArray(x)) return x.filter(v => v != null).sort((a, b) => a - b);
  if (typeof x === "object") return Object.keys(x).map(Number).sort((a, b) => a - b);
  return [];
}

// normalizujD2: {id:{"d03":8}} → {id:{3:8}}
export function normalizujD2(x) {
  if (x == null) return {};
  const out = {};
  for (const id of Object.keys(x)) {
    const v = x[id];
    if (v && typeof v === "object") {
      out[id] = {};
      for (const k of Object.keys(v)) out[id][dzienZKlucza(k)] = v[k];
    }
  }
  return out;
}

// denormalizujD2: {id:{3:8}} → {id:{"d03":8}}
export function denormalizujD2(x) {
  if (x == null) return {};
  const out = {};
  for (const id of Object.keys(x)) {
    const v = x[id];
    if (v && typeof v === "object") {
      out[id] = {};
      for (const d of Object.keys(v)) out[id][kluczDnia(Number(d))] = v[d];
    }
  }
  return out;
}

// Formatuj timestamp pl-PL
export function formatDaty(ts) {
  if (ts == null) return "—";
  const d = new Date(typeof ts === "number" ? ts * 1000 : ts);
  return d.toLocaleDateString("pl-PL", { day: "2-digit", month: "2-digit", year: "numeric" }) + " " + d.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
}

// Czas względny, np. "5 min temu"
export function czasWzgledny(ts) {
  if (ts == null) return "—";
  const t = typeof ts === "number" ? ts * 1000 : new Date(ts).getTime();
  const diff = (Date.now() - t) / 1000;
  if (diff < 60) return "teraz";
  if (diff < 3600) return Math.floor(diff / 60) + " min temu";
  if (diff < 86400) return Math.floor(diff / 3600) + " h temu";
  return Math.floor(diff / 86400) + " dni temu";
}

// Inicjały z nazwy (do awatara fallback)
export function inicjaly(nazwa) {
  return nazwa.split(/\s+/).map(p => p[0]).join("").toUpperCase().slice(0, 3);
}

// Wielkanoc (algorytm Meeusa/Gaussa) jako Date
function _wielkanoc(rok) {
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

// Święta polskie: stałe (24.12 od 2025) + ruchome od Wielkanocy
export function swieta_pl(rok, miesiac) {
  const dni = new Set();
  const stale = [[1, 1], [1, 6], [5, 1], [5, 3], [8, 15], [11, 1], [11, 11], [12, 24], [12, 25], [12, 26]];
  for (const [m, d] of stale) {
    if (m === 12 && d === 24 && rok < 2025) continue;
    if (m === miesiac) dni.add(d);
  }
  const wielkanoc = _wielkanoc(rok);
  const ruchome = [
    wielkanoc,
    new Date(wielkanoc.getTime() + 86400000),
    new Date(wielkanoc.getTime() + 49 * 86400000),
    new Date(wielkanoc.getTime() + 60 * 86400000)
  ];
  for (const dt of ruchome) {
    if (dt.getFullYear() === rok && dt.getMonth() + 1 === miesiac) dni.add(dt.getDate());
  }
  return [...dni].sort((a, b) => a - b);
}