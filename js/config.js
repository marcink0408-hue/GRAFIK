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
  "1na1": { nazwa: "1/1 · 1 DZIEŃ PRACY / 1 WOLNY", opis: "Rytm 1 dzień pracy / 1 wolny. Kara 15 za dwa dni pracy pod rząd." },
  "2na2": { nazwa: "2/2 · 2 DNI PRACY / 2 WOLNE", opis: "Rytm 2 dni pracy / 2 wolne. Kara 25 za trzy dni pracy pod rząd, kara 10 za pojedynczy dzień pracy." },
  "hybryda": { nazwa: "HYBRYDA · MIESZANA 1/1 I 2/2", opis: "Swobodna mieszanka obu rytmów w jednym miesiącu. Kara 25 za 3+ dni pracy pod rząd, kara 8 za 3+ dni wolnych pod rząd na obiekcie 1. Bez kar za pojedyncze dni i 2 dni pracy pod rząd." }
};

export function nazwaWariantu(klucz) {
  const w = WARIANTY[klucz];
  return w ? w.nazwa : klucz.toUpperCase();
}

export const CEL_H = { obiekt1: 168, max: 210 };
export const WYMIAR_H = 168;
export const WYMIAR_LACZONY_H = 210;

export const DOMYSLNE_GODZINY_Z = { poniedzialek: 12, inne: 8 };