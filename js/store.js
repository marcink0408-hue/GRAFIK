// Magazyn stanu aplikacji z subskrypcją (pkt 9 SPEC: małe moduły ES)
import { nastepnyMiesiac, przesunMiesiac } from "./util.js";

const stan = {
  tozsamosc: null,        // id osoby z localStorage
  miesiac: null,          // RRRR-MM, wczytywane z localStorage lub bieżący miesiąc
  dane: null,             // węzeł /miesiace/{miesiac} znormalizowany
  widok: "siatka",        // siatka|moje-dni|zmiana|archiwum|dziennik|status
  tryb: "demo",           // firebase|demo
  polaczono: false,
  ostatniBlad: null,
  trybEdycji: false
};

function _miesiacBieżący() {
  const teraz = new Date();
  return teraz.getFullYear() + "-" + String(teraz.getMonth() + 1).padStart(2, "0");
}

export function wczytajMiesiac() {
  try { return localStorage.getItem("grafik_miesiac"); } catch (e) { return null; }
}

export function zapiszMiesiac(miesiac) {
  try { localStorage.setItem("grafik_miesiac", miesiac); } catch (e) { /* localStorage niedostępny */ }
}

// Wczytuje spójny stan początkowy z localStorage (miesiąc i tożsamość).
// Przy pustym localStorage ustawia bezpieczne domyślne wartości.
export function inicjalizujStan() {
  const zapisanyMiesiac = wczytajMiesiac();
  if (zapisanyMiesiac) {
    stan.miesiac = zapisanyMiesiac;
  } else {
    stan.miesiac = _miesiacBieżący();
    zapiszMiesiac(stan.miesiac);
  }
  const zapisaneTozsamosc = wczytajTozsamosc();
  if (zapisaneTozsamosc) {
    stan.tozsamosc = zapisaneTozsamosc;
  }
}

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