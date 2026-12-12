// js/demo.js — Tryb demonstracyjny: dane w pamięci + localStorage.
// Działa bez backendu. Przykładowy grafik generowany deterministycznie (rotacja, nie solver).

const PAMIEC = {};        // klucz miesiąc -> snapshot danych
const SUBS = {};          // klucz miesiąc -> lista callbacków
const DZIENNIK = {};      // klucz miesiąc -> lista wpisów
const ARCHIWUM = {};      // klucz miesiąc -> lista wersji

const PRACOWNICY = ["Kobieta_1","Kobieta_2","Mezczyzna_1","Mezczyzna_2","Mezczyzna_3"];
const KOLEJNOSC = ["D","N","X","D","N","X","Z","X"]; // rotacja kodów

function klucz(p, d) { return `d${String(d).padStart(2,"0")}`; }

function nowyPusty(rok, miesiac) {
  const n = new Date(rok, miesiac, 0).getDate();
  const kody = {};
  const wolne = {};
  const d2 = {};
  const przypiete = {};
  PRACOWNICY.forEach((p, i) => {
    kody[p] = {};
    wolne[p] = [];
    d2[p] = {};
    przypiete[p] = {};
    for (let d = 1; d <= n; d++) {
      const kod = KOLEJNOSC[(i + d) % KOLEJNOSC.length];
      kody[p][klucz(p, d)] = { kod };
      if (["X","U","CH"].includes(kod)) wolne[p].push(d);
      if (kod === "Z") d2[p][klucz(p, d)] = (d % 7 === 1 ? 12 : 8);
      if (kod === "D") przypiete[p][d] = "D1";
      if (kod === "N") przypiete[p][d] = "N1";
    }
  });
  return {
    kody, wolne, d2, przypiete,
    etap: "zbieranie",
    propozycja: null,
    opublikowany: null,
    zatwierdzenia: {},
    swieta: [],
    status: { stan: "gotowy", komunikat: "" },
    ostatniaZmiana: null,
    dziennik: [],
  };
}

function snap(klucz) {
  if (!PAMIEC[klucz]) {
    const m = /^(\d{4})-(\d{2})$/.exec(klucz);
    PAMIEC[klucz] = nowyPusty(parseInt(m[1],10), parseInt(m[2],10));
    DZIENNIK[klucz] = [];
    ARCHIWUM[klucz] = [];
    zapiszLokalnie(klucz);
  }
  return PAMIEC[klucz];
}

function zapiszLokalnie(klucz) {
  try {
    const all = JSON.parse(localStorage.getItem("grafik_demo") || "{}");
    all[klucz] = PAMIEC[klucz];
    localStorage.setItem("grafik_demo", JSON.stringify(all));
  } catch (e) { console.error("demo zapiszLokalnie:", e); }
}

function wczytajLokalnie() {
  try {
    const all = JSON.parse(localStorage.getItem("grafik_demo") || "{}");
    Object.assign(PAMIEC, all);
  } catch (e) {}
}
wczytajLokalnie();

function powiadom(klucz) {
  const s = snap(klucz);
  (SUBS[klucz] || []).forEach((cb) => { try { cb(s); } catch (e) { console.error("demo sub:", e); } });
}

export const demo = {
  inicjalizuj() { /* nic — dane już w pamięci */ },
  subskrybujMiesiac(klucz, onChange) {
    snap(klucz);
    if (!SUBS[klucz]) SUBS[klucz] = [];
    SUBS[klucz].push(onChange);
    onChange(snap(klucz));
    return () => { SUBS[klucz] = (SUBS[klucz] || []).filter((c) => c !== onChange); };
  },
  zapiszKody(klucz, kto, zapis) {
    const s = snap(klucz);
    Object.assign(s.kody, zapis.kody || {});
    s.wolne = zapis.wolne || {};
    s.d2 = zapis.d2 || {};
    s.przypiete = zapis.przypiete || {};
    s.ostatniaZmiana = zapis.ostatniaZmiana || { kto, kiedy: Date.now()/1000, opis: "" };
    (s.dziennik = s.dziennik || []).push({ kto, kiedy: Date.now()/1000, akcja: "edycja_dni", opis: zapis.ostatniaZmiana.opis });
    zapiszLokalnie(klucz);
    powiadom(klucz);
    return Promise.resolve(zapis);
  },
  glosuj(klucz, kto, wariant) {
    const s = snap(klucz);
    s.zatwierdzenia = s.zatwierdzenia || {};
    s.zatwierdzenia[kto] = wariant;
    zapiszLokalnie(klucz);
    powiadom(klucz);
    return Promise.resolve(true);
  },
  publikuj(klucz, kto, wariant, wersja) {
    const s = snap(klucz);
    s.etap = "opublikowany";
    s.opublikowany = {
      wersja, wariant, kto, ktoOpublikował: kto,
      grafik: JSON.parse(JSON.stringify(s.kody)),
      sumyGodzin: {}, wolne: s.wolne, d2: s.d2, kody: s.kody,
      opis: `Publikacja wersji ${wersja}`,
    };
    s.zatwierdzenia = {};
    s.dziennik.push({ kto, kiedy: Date.now()/1000, akcja: "publikacja", opis: s.opublikowany.opis });
    (ARCHIWUM[klucz] = ARCHIWUM[klucz] || []).push({
      id: "arch_" + Date.now(), ktoWywołał: kto, ktoOpublikował: kto, zatwierdzili: [],
      wariant, wersja, opis: s.opublikowany.opis,
    });
    zapiszLokalnie(klucz);
    powiadom(klucz);
    return Promise.resolve(true);
  },
  dziennik(klucz, onChange) {
    const s = snap(klucz);
    const lista = (s.dziennik || []).slice().sort((a,b)=>(b.kiedy||0)-(a.kiedy||0)).slice(0, 50);
    onChange(lista);
    return () => {};
  },
  archiwum(klucz, onChange) {
    const lista = (ARCHIWUM[klucz] || []).slice().sort((a,b)=>(b.wersja||0)-(a.wersja||0));
    onChange(lista);
    return () => {};
  },
  wolajFunkcje(payload) {
    // Lokalna symulacja przeliczenia: tworzy propozycję z dwoma wariantami.
    return new Promise((resolve) => {
      setTimeout(() => {
        const klucz = payload.miesiac;
        const s = snap(klucz);
        const wersja = ((s.propozycja && s.propozycja.wersja) || 0) + 1;
        s.propozycja = {
          wersja, typ: payload.typ || "generuj", wygenerowal: payload.kto || "demo",
          kiedy: Date.now()/1000, komunikat: "", zamiana: payload.zamiana || null,
          warianty: {
            "1na1": { ok: true, komunikat: "", koszt: 120 },
            "2na2": { ok: true, komunikat: "", koszt: 140 },
          },
        };
        s.etap = "propozycja";
        s.zatwierdzenia = {};
        zapiszLokalnie(klucz);
        powiadom(klucz);
        resolve({ ok: true, wersja, typ: payload.typ || "generuj", warianty: s.propozycja.warianty });
      }, 700);
    })
  },
};
