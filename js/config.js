export const PRACOWNICY = [
  { id: "Kobieta_1", nazwa: "CYROŃ HALINA", skrot: "CYR", plec: "K", obiekty: [1] },
  { id: "Kobieta_2", nazwa: "DZWIŃCZYK ANNA", skrot: "DZW", plec: "K", obiekty: [1, 2] },
  { id: "Mezczyzna_1", nazwa: "KOWALEWSKI MARCIN", skrot: "KOW", plec: "M", obiekty: [1] },
  { id: "Mezczyzna_2", nazwa: "KOZIOŁ MARCIN", skrot: "KOZ", plec: "M", obiekty: [1, 2] },
  { id: "Mezczyzna_3", nazwa: "GRĘDA MIROSŁAW", skrot: "GRĘ", plec: "M", obiekty: [1] }
];

export const KODY = {
  D: { nazwa: "Dzień", opis: "Zmiana D 6:00–18:00 (12 h)", godzinyTekst: "6–18", klasa: "kod-d" },
  N: { nazwa: "Noc", opis: "Zmiana N 18:00–6:00 (12 h)", godzinyTekst: "18–6", klasa: "kod-n" },
  X: { nazwa: "Wolne", opis: "Wolne", godzinyTekst: null, klasa: "kod-x" },
  U: { nazwa: "Urlop (8H)", opis: "Urlop wypoczynkowy (8 h)", godzinyTekst: "8H", klasa: "kod-u" },
  Z: { nazwa: "Obiekt 2", opis: "Praca na obiekcie 2 (kod Z, 8/9/inne h)", godzinyTekst: "godziny", klasa: "kod-z" },
  CH: { nazwa: "Chorobowe (0H)", opis: "Zwolnienie lekarskie (0 h)", godzinyTekst: "0H", klasa: "kod-ch" }
};

export const ETAPY = {
  zbieranie: { etykieta: "ZBIERANIE" },
  propozycja: { etykieta: "PROPOZYCJA" },
  opublikowany: { etykieta: "OPUBLIKOWANY" }
};

export const WARIANTY = {
  "1na1": "1 DZIEŃ PRACY / 1 WOLNY",
  "2na2": "2 DNI PRACY / 2 WOLNE",
  "hybryda": "HYBRYDA — 1/1 LUB 2/2"
};

export const CEL_H = { obiekt1: 168, max: 210 };

export const DOMYSLNE_GODZINY_Z = { poniedzialek: 12, inne: 8 };