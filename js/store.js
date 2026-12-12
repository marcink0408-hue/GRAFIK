// js/store.js — Lokalny stan aplikacji i prosty pub/sub.
// Błąd danych nigdy nie blokuje UI: store trzyma lokale wartości, db nadpisuje je gdy przyjdą.

const subskrybenci = new Set();

let stan = {
  tozsamosc: null,        // {id, imie, rola, awatar, kolor}
  miesiac: null,          // {rok, miesiac}
  etap: "zbieranie",      // zbieranie | propozycja | opublikowany
  propozycja: null,
  opublikowany: null,
  zatwierdzenia: {},      // {osoba: true}
  wolne: {},              // {pracownik: [dni]}
  d2: {},                 // {pracownik: {dzien: godziny}}
  kody: {},               // {pracownik: {dXX: {kod, godziny?}}}
  przypiete: {},          // {pracownik: {dzien: "D1"|"N1"}}
  swieta: [],
  status: { stan: "brak", komunikat: "" },
  ostatniaZmiana: null,
  dziennik: [],
  archiwum: [],
  widok: "grid",          // grid | kalendarz | godziny
  zakladka: "grafik",     // grafik | mojedni | zmiana | dziennik | archiwum | status
  wersjaAktywna: null,    // null | "aktualny" | "poprzednia" | {archiwumId}
  porownaj: false,
  edycjaWlasna: false,
  filtry: { kody: new Set(), obiekt: null },
  mojeDyżury: false,
  motyw: "system",        // system | jasny | ciemny
  demo: false,
  connected: false,
  ostatniBlad: null,
};

function clone(o){ return JSON.parse(JSON.stringify(o)); }
function emit(){
  const s = clone(stan);
  subskrybenci.forEach((fn)=>{ try{ fn(s); }catch(e){ console.error("store subscriber:", e); } });
}

export const store = {
  get(){ return clone(stan); },
  getK(){ return stan; },
  set(czesc){ Object.assign(stan, czesc); emit(); },
  patch(sekcja, czesc){ Object.assign(stan[sekcja] || {}, czesc); emit(); },
  subskrybuj(fn){
    subskrybenci.add(fn);
    fn(clone(stan));
    return ()=>{ subskrybenci.delete(fn); };
  },
  // Tożsamość
  wczytajTozsamosc(){
    try{
      const t = JSON.parse(localStorage.getItem("grafik_tozsamosc") || "null");
      if (t && t.id) stan.tozsamosc = t;
    }catch(e){ console.error("store wczytajTozsamosc:", e); }
  },
  ustawTozsamosc(t){
    stan.tozsamosc = t;
    try{ localStorage.setItem("grafik_tozsamosc", JSON.stringify(t)); }catch(e){}
    emit();
  },
  clearTozsamosc(){
    stan.tozsamosc = null;
    try{ localStorage.removeItem("grafik_tozsamosc"); }catch(e){}
    emit();
  },
  // Miesiąc
  wczytajMiesiac(){
    try{
      const m = JSON.parse(localStorage.getItem("grafik_miesiac") || "null");
      if (m && m.rok && m.miesiac) stan.miesiac = m;
    }catch(e){}
  },
  ustawMiesiac(rok, miesiac){
    stan.miesiac = { rok, miesiac };
    try{ localStorage.setItem("grafik_miesiac", JSON.stringify(stan.miesiac)); }catch(e){}
    emit();
  },
  nastepnyMiesiac(){
    const { rok, miesiac } = stan.miesiac || warsawDzisMiesiac();
    let r = rok, mm = miesiac + 1;
    if (mm > 12){ mm = 1; r += 1; }
    this.ustawMiesiac(r, mm);
  },
  poprzedniMiesiac(){
    const { rok, miesiac } = stan.miesiac || warsawDzisMiesiac();
    let r = rok, mm = miesiac - 1;
    if (mm < 1){ mm = 12; r -= 1; }
    this.ustawMiesiac(r, mm);
  },
  // Motyw
  wczytajMotyw(){
    try{ stan.motyw = localStorage.getItem("grafik_motyw") || "system"; }catch(e){}
  },
  ustawMotyw(m){ stan.motyw = m; try{ localStorage.setItem("grafik_motyw", m); }catch(e){} emit(); },
};

function warsawDzisMiesiac(){
  const d = new Date(new Date().toLocaleString("en-US",{timeZone:"Europe/Warsaw"}));
  return { rok: d.getFullYear(), miesiac: d.getMonth()+1 };
}
