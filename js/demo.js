// Warstwa demo: ta sama sygnatura API co db.js, ale w pamięci + localStorage
// Generuje realistyczny przykładowy grafik zgodny z regułami SPEC pkt 3

import { PRACOWNICY } from "./config.js";
import { liczbaDni, dzienTygodnia, czyWeekend, czySwieto, kluczDnia } from "./util.js";

const STORAGE_DEMO = "grafik_demo_";
let _demoDb = {};

function _klucz(miesiac) { return STORAGE_DEMO + miesiac; }

function _zapisz(miesiac, dane) {
  try { localStorage.setItem(_klucz(miesiac), JSON.stringify(dane)); } catch (e) {}
  _demoDb[miesiac] = dane;
}

function _odczytaj(miesiac) {
  if (_demoDb[miesiac]) return _demoDb[miesiac];
  try {
    const raw = localStorage.getItem(_klucz(miesiac));
    if (raw) { _demoDb[miesiac] = JSON.parse(raw); return _demoDb[miesiac]; }
  } catch (e) {}
  return null;
}

// Generuje deterministyczny przykładowy grafik dla miesiąca
function _generujPrzyklad(miesiac) {
  const [rok, mm] = miesiac.split("-").map(Number);
  const dni = liczbaDni(rok, mm);
  const swieta = [1, 6];

  const kody = {};
  const wolne = {};
  const d2 = {};
  const przypiete = {};

  const moiN = ["Mezczyzna_1", "Mezczyzna_2", "Mezczyzna_3"];
  const moiD = ["Kobieta_1", "Kobieta_2", "Mezczyzna_1", "Mezczyzna_2", "Mezczyzna_3"];

  let nIdx = 0;
  let dIdx = 0;

  for (let d = 1; d <= dni; d++) {
    const klucz = kluczDnia(d);
    const weekend = czyWeekend(rok, mm, d);
    const swieto = czySwieto(d, swieta);

    const nOsoba = moiN[nIdx % moiN.length];
    nIdx++;
    if (!kody[nOsoba]) kody[nOsoba] = {};
    kody[nOsoba][klucz] = { kod: "N" };

    let dOsoba = moiD[dIdx % moiD.length];
    dIdx++;
    if (dOsoba === "Kobieta_2" && !weekend && !swieto) {
      dOsoba = "Mezczyzna_" + (((dIdx - 1) % 3) + 1);
    }

    if (!kody[dOsoba]) kody[dOsoba] = {};
    kody[dOsoba][klucz] = { kod: "D" };

    if (d % 5 === 0) {
      const zOsoba = d % 2 === 0 ? "Kobieta_2" : "Mezczyzna_1";
      if (!kody[zOsoba]) kody[zOsoba] = {};
      kody[zOsoba][klucz] = { kod: "Z", godziny: d === 1 ? 12 : 8 };
      if (!d2[zOsoba]) d2[zOsoba] = {};
      d2[zOsoba][d] = d === 1 ? 12 : 8;
    }
  }

  return { etap: "propozycja", kody, wolne, d2, przypiete, ustawienia: { swieta } };
}
// inicjuj() -> {tryb: "demo", polaczono: true}
export async function inicjuj() {
  return { tryb: "demo", polaczono: true };
}

// subskrybujMiesiac(miesiac, cb) -> unsubscribe
export function subskrybujMiesiac(miesiac, cb) {
  let dane = _odczytaj(miesiac);
  if (!dane) {
    dane = _generujPrzyklad(miesiac);
    _zapisz(miesiac, dane);
  }
  cb(dane);
  return () => {};
}

// zapiszKody(miesiac, idOsoby, kody, swieta?)
export async function zapiszKody(miesiac, idOsoby, kody, swieta) {
  try {
    const dane = _odczytaj(miesiac) || {};
    dane.kody = dane.kody || {};
    dane.kody[idOsoby] = kody;
    if (swieta) { dane.ustawienia = dane.ustawienia || {}; dane.ustawienia.swieta = swieta; }
    _zapisz(miesiac, dane);
    return { ok: true };
  } catch (err) {
    throw new Error("Zapis kodów nie powiódł się: " + (err && err.message ? err.message : err));
  }
}

// zapiszUstawienia(miesiac, ustawienia)
export async function zapiszUstawienia(miesiac, ustawienia) {
  try {
    const dane = _odczytaj(miesiac) || {};
    dane.ustawienia = ustawienia;
    _zapisz(miesiac, dane);
    return { ok: true };
  } catch (err) {
    throw new Error("Zapis ustawień nie powiódł się: " + (err && err.message ? err.message : err));
  }
}
// glosuj(miesiac, idOsoby, wariant, wersja)
export async function glosuj(miesiac, idOsoby, wariant, wersja) {
  try {
    const dane = _odczytaj(miesiac) || {};
    dane.zatwierdzenia = dane.zatwierdzenia || {};
    dane.zatwierdzenia[idOsoby] = { wariant, wersja, kiedy: Date.now() };
    _zapisz(miesiac, dane);
    return { ok: true };
  } catch (err) {
    throw new Error("Głos nie został oddany: " + (err && err.message ? err.message : err));
  }
}

// publikuj(miesiac, wariant, wersja, danePelne)
export async function publikuj(miesiac, wariant, wersja, danePelne) {
  try {
    const dane = _odczytaj(miesiac) || {};
    dane.etap = "opublikowany";
    dane.wariant = wariant; dane.wersja = wersja;
    dane.grafik = danePelne.grafik;
    dane.sumyGodzin = danePelne.sumyGodzin;
    dane.zatwierdzono = Date.now();
    dane.wolne = danePelne.wolne;
    dane.d2 = danePelne.d2;
    dane.kody = danePelne.kody;
    dane.przypiete = danePelne.przypiete;
    dane.ustawienia = danePelne.ustawienia;
    dane.archiwum = dane.archiwum || [];
    dane.archiwum.push({
      zapisano: Date.now(), wariant, wersja,
      grafik: danePelne.grafik, sumyGodzin: danePelne.sumyGodzin,
      wolne: danePelne.wolne, d2: danePelne.d2, kody: danePelne.kody,
      ustawienia: danePelne.ustawienia
    });
    _zapisz(miesiac, dane);
    return { ok: true };
  } catch (err) {
    throw new Error("Publikacja nie powiodła się: " + (err && err.message ? err.message : err));
  }
}

// wpiszDziennik(miesiac, wpis)
export async function wpiszDziennik(miesiac, wpis) {
  try {
    const wpisPelny = { ...wpis, kiedy: Date.now() };
    const dane = _odczytaj(miesiac) || {};
    dane.dziennik = dane.dziennik || {};
    const id = "push_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
    dane.dziennik[id] = wpisPelny;
    _zapisz(miesiac, dane);
    return { ok: true };
  } catch (err) {
    throw new Error("Zapis dziennika nie powiódł się: " + (err && err.message ? err.message : err));
  }
}
// listaArchiwum(miesiac) -> Promise<tablica>
export async function listaArchiwum(miesiac) {
  const dane = _odczytaj(miesiac);
  return (dane && dane.archiwum) ? dane.archiwum.map((v, i) => ({ id: "arch_" + i, ...v })) : [];
}

// subskrybujDziennik(miesiac, cb) -> unsubscribe
export function subskrybujDziennik(miesiac, cb) {
  const dane = _odczytaj(miesiac) || {};
  const wpisy = Object.entries(dane.dziennik || {}).map(([id, v]) => ({ id, ...v }));
  wpisy.sort((a, b) => (b.kiedy || 0) - (a.kiedy || 0));
  cb(wpisy.slice(0, 50));
  return () => {};
}

// wolajFunkcje(payload) — demo: symulacja wywołania funkcji
export async function wolajFunkcje(payload) {
  await new Promise(r => setTimeout(r, 800));

  const [rok, mm] = (payload.miesiac || "").split("-").map(Number);
  if (!rok || !mm) throw new Error("Brak miesiąca w żądaniu");

  const dni = liczbaDni(rok, mm);
  const grafik = {};
  const sumy = {};

  PRACOWNICY.forEach(p => {
    grafik[p.id] = {};
    sumy[p.id] = { obiekt1: 0, obiekt2: 0, razem: 0, cel1: 168, celRazem: 168, nadgodziny: 0 };
  });

  const moiN = ["Mezczyzna_1", "Mezczyzna_2", "Mezczyzna_3"];
  let nIdx = 0;
  for (let d = 1; d <= dni; d++) {
    const klucz = kluczDnia(d);
    const nOsoba = moiN[nIdx % moiN.length];
    nIdx++;
    grafik[nOsoba][klucz] = "N";
    sumy[nOsoba].obiekt1 += 12;
  }

  const moiD = ["Kobieta_1", "Mezczyzna_1", "Mezczyzna_2", "Mezczyzna_3"];
  let dIdx = 0;
  for (let d = 1; d <= dni; d++) {
    const klucz = kluczDnia(d);
    const weekend = czyWeekend(rok, mm, d);
    let dOsoba = moiD[dIdx % moiD.length];
    dIdx++;
    if (dOsoba === "Kobieta_2" && !weekend) {
      dOsoba = "Mezczyzna_" + (((dIdx - 1) % 3) + 1);
    }
    if (!grafik[dOsoba]) grafik[dOsoba] = {};
    grafik[dOsoba][klucz] = "D";
    sumy[dOsoba].obiekt1 += 12;
  }

  PRACOWNICY.forEach(p => {
    sumy[p.id].razem = sumy[p.id].obiekt1 + sumy[p.id].obiekt2;
    sumy[p.id].nadgodziny = Math.max(0, sumy[p.id].obiekt1 - sumy[p.id].cel1);
  });

  const warianty = {
    "1na1": {
      ok: true,
      komunikat: "Wariant wygenerowany poprawnie",
      grafik,
      sumyGodzin: sumy,
      koszt: 0
    },
    "2na2": {
      ok: true,
      komunikat: "Wariant wygenerowany poprawnie",
      grafik: { ...grafik },
      sumyGodzin: { ...sumy },
      koszt: 50
    }
  };

  return {
    wersja: 1,
    typ: payload.typ || "generuj",
    wygenerowano: true,
    kiedy: Date.now(),
    komunikat: "Przeliczanie zakończone pomyślnie (tryb demo)",
    warianty,
    wolneEfektywne: {},
    d2Efektywne: {},
    kodyEfektywne: {},
    przypieteEfektywne: {}
  };
}

// polaczono()
export function polaczono() {
  return true;
}