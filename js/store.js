// Magazyn stanu aplikacji z subskrypcją (pkt 9 SPEC: małe moduły ES)
import { nastepnyMiesiac } from "./util.js";

const stan = {
  tozsamosc: null,        // id osoby z localStorage
  miesiac: nastepnyMiesiac(), // RRRR-MM, domyślnie następny miesiąc
  dane: null,             // węzeł /miesiace/{miesiac} znormalizowany
  widok: "siatka",        // siatka|moje-dni|zmiana|archiwum|dziennik|status
  tryb: "demo",           // firebase|demo
  polaczono: false,
  ostatniBlad: null,
  trybEdycji: false
};

const subskrybenci = [];

export function pobierz() {
  return stan;
}

export function ustaw(czesc) {
  Object.assign(stan, czesc);
  subskrybenci.forEach(fn => fn(stan));
}

export function subskrybuj(fn) {
  subskrybenci.push(fn);
  return () => {
    const i = subskrybenci.indexOf(fn);
    if (i >= 0) subskrybenci.splice(i, 1);
  };
}

export function zapiszTozsamosc(id) {
  try { localStorage.setItem("grafik_tozsamosc", id); } catch (e) { /* localStorage niedostępny */ }
  return id;
}

export function wczytajTozsamosc() {
  try { return localStorage.getItem("grafik_tozsamosc"); } catch (e) { return null; }
}