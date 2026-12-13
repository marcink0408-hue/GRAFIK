import assert from "node:assert";
import {
  kluczDnia, dzienZKlucza, liczbaDni, dzienTygodnia, skrotDnia, czyWeekend,
  czySwieto, nazwaMiesiaca, nastepnyMiesiac, przesunMiesiac, normalizujListe,
  normalizujD2, denormalizujD2, swieta_pl, inicjaly
} from "../js/util.js";
import { PRACOWNICY, KODY, WARIANTY, WYMIAR_H, WYMIAR_LACZONY_H, CEL_H } from "../js/config.js";
import {
  kodyZGrafiku, sumyGodzin, walidujGrafik
} from "../js/walidacja.js";

let passed = 0;
let failed = 0;

function test(nazwa, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${nazwa}`);
  } catch (err) {
    failed++;
    console.log(`  ✗ ${nazwa}: ${err.message}`);
  }
}

function eq(actual, expected, msg) {
  assert.deepStrictEqual(actual, expected, msg || `${actual} !== ${expected}`);
}

console.log("=== UTIL.JS ===\n");

test("kluczDnia: dzień 3 → d03", () => eq(kluczDnia(3), "d03"));
test("kluczDnia: dzień 12 → d12", () => eq(kluczDnia(12), "d12"));
test("dzienZKlucza: d07 → 7", () => eq(dzienZKlucza("d07"), 7));
test("liczbaDni: luty 2027 (28 dni)", () => eq(liczbaDni(2027, 2), 28));
test("liczbaDni: luty 2024 (29 dni, przestępny)", () => eq(liczbaDni(2024, 2), 29));
test("liczbaDni: kwiecień 2027 (30 dni)", () => eq(liczbaDni(2027, 4), 30));
test("liczbaDni: styczeń 2027 (31 dni)", () => eq(liczbaDni(2027, 1), 31));
test("dzienTygodnia: 1 sty 2027 = pt (4)", () => eq(dzienTygodnia(2027, 1, 1), 4));
test("czyWeekend: sobota 2027-01-02", () => eq(czyWeekend(2027, 1, 2), true));
test("czyWeekend: niedziela 2027-01-03", () => eq(czyWeekend(2027, 1, 3), true));
test("czyWeekend: poniedziałek 2027-01-04", () => eq(czyWeekend(2027, 1, 4), false));
test("przesunMiesiac: 2027-01 +1 → 2027-02", () => eq(przesunMiesiac("2027-01", 1), "2027-02"));
test("przesunMiesiac: 2027-12 +1 → 2028-01", () => eq(przesunMiesiac("2027-12", 1), "2028-01"));
test("przesunMiesiac: 2027-01 -1 → 2026-12", () => eq(przesunMiesiac("2027-01", -1), "2026-12"));
test("normalizujListe: null → []", () => eq(normalizujListe(null), []));
test("normalizujListe: [3,1,2] → [1,2,3]", () => eq(normalizujListe([3,1,2]), [1,2,3]));
test("normalizujListe: {3:1,1:2} → [1,3]", () => eq(normalizujListe({ 3: 1, 1: 2 }), [1, 3]));
test("normalizujD2: {id:{d03:8}} → {id:{3:8}}", () => eq(normalizujD2({ id: { d03: 8 } }), { id: { 3: 8 } }));
test("denormalizujD2: {id:{3:8}} → {id:{d03:8}}", () => eq(denormalizujD2({ id: { 3: 8 } }), { id: { d03: 8 } }));
test("inicjaly: KOWALEWSKI MARCIN → KM", () => eq(inicjaly("KOWALEWSKI MARCIN"), "KM"));
test("inicjaly: GRĘDA MIROSŁAW → GM", () => eq(inicjaly("GRĘDA MIROSŁAW"), "GM"));

console.log("\nŚWIĘTA PL:\n");

test("swieta_pl: styczeń 2027 zawiera 1 i 6", () => {
  const s = swieta_pl(2027, 1);
  eq(s.includes(1), true);
  eq(s.includes(6), true);
});
test("swieta_pl: listopad 2027 zawiera 1 i 11", () => {
  const s = swieta_pl(2027, 11);
  eq(s.includes(1), true);
  eq(s.includes(11), true);
});
test("swieta_pl: grudzień 2027 zawiera 25 i 26", () => {
  const s = swieta_pl(2027, 12);
  eq(s.includes(25), true);
  eq(s.includes(26), true);
});
test("swieta_pl: grudzień 2024 NIE zawiera 24 (od 2025)", () => {
  const s = swieta_pl(2024, 12);
  eq(s.includes(24), false);
});
test("swieta_pl: grudzień 2025 zawiera 24", () => {
  const s = swieta_pl(2025, 12);
  eq(s.includes(24), true);
});

console.log("\nKONFIGURACJA:\n");

test("PRACOWNICY: 5 osób", () => eq(PRACOWNICY.length, 5));
test("Kobieta_2: plec K, obiekty [1,2]", () => {
  const p = PRACOWNICY.find(x => x.id === "Kobieta_2");
  eq(p.plec, "K");
  eq(JSON.stringify(p.obiekty), JSON.stringify([1, 2]));
});
test("Kobiety: Kobieta_1 i Kobieta_2 (plec K)", () => {
  const kobiety = PRACOWNICY.filter(p => p.plec === "K");
  eq(kobiety.length, 2);
  eq(kobiety.map(p => p.id).sort().join(","), "Kobieta_1,Kobieta_2");
});

console.log("\nWALIDACJA.JS — kodyZGrafiku:\n");

const danePropozycja = {
  _miesiac: "2027-01",
  etap: "propozycja",
  propozycja: {
    warianty: {
      "1na1": {
        grafik: {
          "Kobieta_1": { d01: "D1", d02: "OFF", d03: "N1" },
          "Kobieta_2": { d01: "D1", d02: "OFF", d03: "OFF" },
          "Mezczyzna_1": { d01: "OFF", d02: "D1", d03: "OFF" },
          "Mezczyzna_2": { d01: "OFF", d02: "OFF", d03: "D1" },
          "Mezczyzna_3": { d01: "OFF", d02: "OFF", d03: "OFF" }
        }
      },
      "2na2": {
        grafik: {
          "Kobieta_1": { d01: "D1", d02: "D1", d03: "OFF" },
          "Kobieta_2": { d01: "OFF", d02: "OFF", d03: "OFF" },
          "Mezczyzna_1": { d01: "OFF", d02: "OFF", d03: "N1" },
          "Mezczyzna_2": { d01: "OFF", d02: "OFF", d03: "OFF" },
          "Mezczyzna_3": { d01: "OFF", d02: "OFF", d03: "OFF" }
        }
      },
      "hybryda": {
        grafik: {
          "Kobieta_1": { d01: "D1", d02: "OFF", d03: "N1" },
          "Kobieta_2": { d01: "OFF", d02: "OFF", d03: "OFF" },
          "Mezczyzna_1": { d01: "OFF", d02: "OFF", d03: "OFF" },
          "Mezczyzna_2": { d01: "OFF", d02: "OFF", d03: "OFF" },
          "Mezczyzna_3": { d01: "OFF", d02: "OFF", d03: "OFF" }
        }
      }
    }
  }
};

test("kodyZGrafiku: propozycja 1na1 konwertuje D1→D, N1→N, OFF→X", () => {
  const kody = kodyZGrafiku(danePropozycja, "1na1");
  eq(kody["Kobieta_1"]["d01"].kod, "D");
  eq(kody["Kobieta_1"]["d02"].kod, "X");
  eq(kody["Kobieta_1"]["d03"].kod, "N");
});

test("kodyZGrafiku: propozycja 2na2 konwertuje D2→Z", () => {
  const dane = JSON.parse(JSON.stringify(danePropozycja));
  dane.propozycja.warianty["2na2"].grafik["Mezczyzna_2"]["d03"] = "D2";
  const kody = kodyZGrafiku(dane, "2na2");
  eq(kody["Mezczyzna_2"]["d03"].kod, "Z");
});

test("kodyZGrafiku: etap opublikowany używa dane.grafik", () => {
  const dane = {
    _miesiac: "2027-01",
    etap: "opublikowany",
    grafik: {
      "Kobieta_1": { d01: "D1", d02: "N1" },
      "Kobieta_2": { d01: "OFF", d02: "OFF" },
      "Mezczyzna_1": { d01: "OFF", d02: "OFF" },
      "Mezczyzna_2": { d01: "OFF", d02: "OFF" },
      "Mezczyzna_3": { d01: "OFF", d02: "OFF" }
    }
  };
  const kody = kodyZGrafiku(dane, null);
  eq(kody["Kobieta_1"]["d01"].kod, "D");
  eq(kody["Kobieta_1"]["d02"].kod, "N");
  eq(kody["Kobieta_2"]["d01"].kod, "X");
});

test("kodyZGrafiku: dane null → {}", () => {
  eq(Object.keys(kodyZGrafiku(null, null)).length, 0);
});

console.log("\nWALIDACJA.JS — sumyGodzin:\n");

const daneMiesiac = { _miesiac: "2027-01", ustawienia: { wymiarH: 168, wymiarLaczonyH: 210 } };
const kodyTestowe = {
  "Kobieta_1": { d01: { kod: "D", godziny: null }, d02: { kod: "N", godziny: null } },
  "Kobieta_2": { d01: { kod: "D", godziny: null }, d02: { kod: "Z", godziny: 8 }, d03: { kod: "U", godziny: null } },
  "Mezczyzna_1": { d01: { kod: "D", godziny: null } },
  "Mezczyzna_2": { d01: { kod: "CH", godziny: null } },
  "Mezczyzna_3": { d01: { kod: "X", godziny: null } }
};

test("sumyGodzin: Kobieta_1 obiekt1=24 (D+N)", () => {
  const s = sumyGodzin("Kobieta_1", kodyTestowe, daneMiesiac);
  eq(s.obiekt1, 24);
});
test("sumyGodzin: Kobieta_2 obiekt2=8 (Z)", () => {
  const s = sumyGodzin("Kobieta_2", kodyTestowe, daneMiesiac);
  eq(s.obiekt2, 8);
});
test("sumyGodzin: Kobieta_2 urlop=8 (U)", () => {
  const s = sumyGodzin("Kobieta_2", kodyTestowe, daneMiesiac);
  eq(s.urlop, 8);
});
test("sumyGodzin: Mezczyzna_2 chDni=1", () => {
  const s = sumyGodzin("Mezczyzna_2", kodyTestowe, daneMiesiac);
  eq(s.chDni, 1);
});
test("sumyGodzin: razem = obiekt1+obiekt2+urlop", () => {
  const s = sumyGodzin("Kobieta_1", kodyTestowe, daneMiesiac);
  eq(s.razem, s.obiekt1 + s.obiekt2 + s.urlop);
});
test("sumyGodzin: cel1 dla Kobieta_2 = laczony - obiekt2 - urlop", () => {
  const s = sumyGodzin("Kobieta_2", kodyTestowe, daneMiesiac);
  eq(s.cel1, 210 - 8 - 8);
});
test("sumyGodzin: nadgodziny = max(0, obiekt1 - cel1)", () => {
  const s = sumyGodzin("Kobieta_1", kodyTestowe, daneMiesiac);
  eq(s.nadgodziny, Math.max(0, s.obiekt1 - s.cel1));
});

console.log("\nWALIDACJA.JS — walidujGrafik:\n");

const kodyWalidacja = {
  "Kobieta_1": { d01: { kod: "D" }, d02: { kod: "N" } },
  "Kobieta_2": { d01: { kod: "D" } },
  "Mezczyzna_1": { d01: { kod: "OFF" } },
  "Mezczyzna_2": { d01: { kod: "N" } },
  "Mezczyzna_3": { d01: { kod: "D" } }
};
const daneWalidacja = { _miesiac: "2027-01", ustawienia: { swieta: [1] } };

test("walidujGrafik: kobieta na N → ostrzeżenie", () => {
  const kody = { ...kodyWalidacja, "Kobieta_1": { d01: { kod: "N" } } };
  const ostr = walidujGrafik(kody, daneWalidacja);
  const maN = ostr.some(o => o.osoba === "Kobieta_1" && o.tekst.includes("nie może mieć zmiany N"));
  eq(maN, true);
});

test("walidujGrafik: Kobieta_2 na D w sobotę → brak ostrzeżenia o niedozwolonym D", () => {
  // Pełna obsada każdego dnia: D i N przypisane, żeby uniknąć ostrzeżeń "Dzień bez D/N"
  const dni = liczbaDni(2027, 1);
  const kody = {};
  PRACOWNICY.forEach(p => {
    kody[p.id] = {};
    for (let d = 1; d <= dni; d++) {
      const klucz = kluczDnia(d);
      // Dla każdego dnia przydziel D i N różnym osobom
      if (d % 5 === 0) kody[p.id][klucz] = { kod: p.id === "Mezczyzna_1" ? "D" : "N" };
      else kody[p.id][klucz] = { kod: "OFF" };
    }
  });
  // Kobieta_2 ma D w sobotę (2 stycznia 2027) — dozwolone
  kody["Kobieta_2"][kluczDnia(2)] = { kod: "D" };
  const ostr = walidujGrafik(kody, daneWalidacja);
  const maZleD = ostr.some(o => o.osoba === "Kobieta_2" && o.tekst.includes("Kobieta_2 na D tylko"));
  eq(maZleD, false);
});

test("walidujGrafik: Kobieta_2 na D w dzień roboczy → ostrzeżenie", () => {
  const dni = liczbaDni(2027, 1);
  const kody = {};
  PRACOWNICY.forEach(p => {
    kody[p.id] = {};
    for (let d = 1; d <= dni; d++) {
      const klucz = kluczDnia(d);
      kody[p.id][klucz] = { kod: "OFF" };
    }
  });
  // Kobieta_2 ma D w poniedziałek 4 stycznia 2027 (dzień roboczy, nie święto)
  kody["Kobieta_2"][kluczDnia(4)] = { kod: "D" };
  const ostr = walidujGrafik(kody, daneWalidacja);
  const maZleD = ostr.some(o => o.osoba === "Kobieta_2" && o.tekst.includes("Kobieta_2 na D tylko"));
  eq(maZleD, true);
});

test("walidujGrafik: dzień bez D → ostrzeżenie", () => {
  const dni = liczbaDni(2027, 1);
  const kody = {};
  PRACOWNICY.forEach(p => {
    kody[p.id] = {};
    for (let d = 1; d <= dni; d++) {
      kody[p.id][kluczDnia(d)] = { kod: "OFF" };
    }
  });
  const ostr = walidujGrafik(kody, daneWalidacja);
  const maBrakD = ostr.some(o => o.tekst === "Dzień bez zmiany D");
  eq(maBrakD, true);
});

console.log(`\n=== WYNIK: ${passed} przekazano, ${failed} nieudane ===\n`);
process.exit(failed > 0 ? 1 : 0);