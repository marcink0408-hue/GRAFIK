// js/config.js — Stałe i słownik aplikacji GRAFIK (grafik zmian).
// Wszystkie komentarze po polsku. Łatwy do edycji — soprattutto KODY i PRACOWNICY.

export const APP_TITLE = "Grafik zmian";
export const APP_VERSION = "3.0.0";

export const PRACOWNICY = [
  "Kobieta_1",
  "Kobieta_2",
  "Mezczyzna_1",
  "Mezczyzna_2",
  "Mezczyzna_3",
];
export const PRACOWNICY_ETYKIETA = {
  Kobieta_1: { imie: "Kobieta 1", rola: "obiekt 1", kolor: "#2f6df6" },
  Kobieta_2: { imie: "Kobieta 2", rola: "obiekt 1 + 2", kolor: "#7c3aed" },
  Mezczyzna_1: { imie: "Mężczyzna 1", rola: "obiekt 1 + 2", kolor: "#0ea5e9" },
  Mezczyzna_2: { imie: "Mężczyzna 2", rola: "obiekt 1", kolor: "#16a34a" },
  Mezczyzna_3: { imie: "Mężczyzna 3", rola: "obiekt 1", kolor: "#eab308" },
};
export const KOBIETY = ["Kobieta_1", "Kobieta_2"];
export const LACZENI = ["Kobieta_2", "Mezczyzna_1"]; // pracownicy obiektu 2 (Z / D2)
export const ETAPY = ["zbieranie", "propozycja", "opublikowany"];
export const ETAP_LABEL = {
  zbieranie: "Zbieranie dni",
  propozycja: "Propozycja",
  opublikowany: "Opublikowany",
};
export const ETAP_KOLOR = {
  zbieranie: "#3b82f6",
  propozycja: "#ca8a04",
  opublikowany: "#16a34a",
};
export const MIESIACE_PL = [
  "Styczeń","Luty","Marzec","Kwiecień","Maj","Czerwiec",
  "Lipiec","Sierpień","Wrzesień","Październik","Listopad","Grudzień",
];
export const DNIE_TYGIEDNIA = ["PON","WTO","ŚRO","CZW","PIĄ","SOB","NIE"];
export const DNIE_TYGIEDNIA_PELNE = [
  "Poniedziałek","Wtorek","Środa","Czwartek","Piątek","Sobota","Niedziela",
];

// Słownik kodów. Łatwy do edycji — każdy kod ma etykietę, kolor i tło.
export const KODY = {
  D: { klucz:"D", zmiana:"D1", tytul:"Dzień — obiekt 1", godziny:"6–18",
       klasa:"kod-D", tekst:"#1d4ed8", tlo:"#c9ecfb", obiekt:1, praca:true },
  N: { klucz:"N", zmiana:"N1", tytul:"Noc — obiekt 1", godziny:"18–6",
       klasa:"kod-N", tekst:"#5b21b6", tlo:"#d6cff3", obiekt:1, praca:true, noc:true },
  Z: { klucz:"Z", zmiana:"D2", tytul:"Praca — obiekt 2", godziny:null,
       klasa:"kod-Z", tekst:"#166534", tlo:"#dcfce7", obiekt:2, d2:true, praca:true },
  X: { klucz:"X", zmiana:"OFF", tytul:"Wolne", godziny:null,
       klasa:"kod-X", tekst:"#6b7280", tlo:null, obiekt:0, wolne:true },
  U: { klucz:"U", zmiana:"OFF", tytul:"Urlop", godziny:null,
       klasa:"kod-U", tekst:"#ca8a04", tlo:"#fef3c7", obiekt:0, wolne:true },
  CH:{ klucz:"CH",zmiana:"OFF", tytul:"Chorobowe", godziny:null,
       klasa:"kod-CH", tekst:"#b91c1c", tlo:"#fee2e2", obiekt:0, wolne:true },
};
export const KOD_DO_ZMIANY = { D:"D1", N:"N1", Z:"D2", X:"OFF", U:"OFF", CH:"OFF" };
export const ZMIANY = ["OFF","D1","N1","D2"];
export const KODA_WOLNE = ["X","U","CH"]; // twarde OFF dla solvera

export const CEL_OBJEKT1_DOMYSLNY = 168; // godziny obiektu 1 na miesiąc
export const GODZINA_D1 = 12;
export const GODZINA_D2_PONIEDZIAŁEK = 12;
export const GODZINA_D2_INNY = 8;

export const LIMITE_PRZELICZ = { maksProby: 3, odstępMs: 10000 };
export const DZIENNIK_LIMIT = 50;

export function miesiacLabel(rok, miesiac) {
  return `${MIESIACE_PL[miesiac - 1]} ${rok}`;
}
export function kluczDnia(d) {
  return `d${String(d).padStart(2,"0")}`;
}
export function numerDnia(klucz) {
  return parseInt(String(klucz).replace("d",""),10) || 0;
}
export function awatarInicjaly(imie) {
  return imie.split(" ").map(s=>s[0]).join("").toUpperCase().slice(0,2) || "?";
}
