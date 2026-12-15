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

// zapiszKody(miesiac, idOsoby, kody, swieta?, wolne?, d2?, przypiete?)
export async function zapiszKody(miesiac, idOsoby, kody, swieta, wolne, d2, przypiete) {
  try {
    const dane = _odczytaj(miesiac) || {};
    dane.kody = dane.kody || {};
    dane.kody[idOsoby] = kody;
    dane.wejscieZmienione = Date.now();
    if (swieta) { dane.ustawienia = dane.ustawienia || {}; dane.ustawienia.swieta = swieta; }
    if (wolne != null) { dane.wolne = dane.wolne || {}; dane.wolne[idOsoby] = wolne; }
    if (d2 != null) { dane.d2 = dane.d2 || {}; dane.d2[idOsoby] = d2; }
    if (przypiete != null) { dane.przypiete = dane.przypiete || {}; dane.przypiete[idOsoby] = przypiete; }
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
    dane.wejscieZmienione = Date.now();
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
    // Jednolity model rozliczania (SPEC pkt 3.5): Kobieta_2 (Anna) ma cel1 = 0,
    // brak obowiązku godzinowego na Obiekcie 1 i nigdy nie ma nadgodzin.
    const cel1Start = p.id === "Kobieta_2" ? 0 : 168;
    sumy[p.id] = { obiekt1: 0, obiekt2: 0, urlop: 0, chDni: 0, razem: 0, cel1: cel1Start, celRazem: cel1Start, nadgodziny: 0 };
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
    sumy[p.id].urlop = 0;
    sumy[p.id].chDni = 0;
    sumy[p.id].razem = sumy[p.id].obiekt1 + sumy[p.id].obiekt2 + sumy[p.id].urlop;
    sumy[p.id].celRazem = sumy[p.id].cel1 + sumy[p.id].obiekt2 + sumy[p.id].urlop;
    // Nadgodziny tylko dla pracowników Obiektu 1; dla Kobiety_2 zawsze 0.
    sumy[p.id].nadgodziny =
      p.id === "Kobieta_2" ? 0 : Math.max(0, sumy[p.id].obiekt1 - sumy[p.id].cel1);
  });

  // Hybryda: deterministyczna mieszanka - pierwsza połowa miesiąca w stylu 1/1, druga w stylu 2/2
  const polowa = Math.ceil(dni / 2);
  const grafikHybryda = {};
  PRACOWNICY.forEach(p => { grafikHybryda[p.id] = {}; });
  for (let d = 1; d <= dni; d++) {
    const klucz = kluczDnia(d);
    PRACOWNICY.forEach(p => {
      const kod = grafik[p.id] && grafik[p.id][klucz] ? grafik[p.id][klucz] : "OFF";
      // Pierwsza połowa: zostaw jak jest (styl 1/1). Druga połowa: zamień pojedyncze D na bloki (styl 2/2)
      if (d > polowa && kod === "D") {
        // W stylu 2/2: co drugi dzień pracy zmieniamy na wolne, aby uzyskać bloki 2+2
        // Prosta reguła: parzyste dni pracy -> D, nieparzyste -> OFF
        const dParse = parseInt(klucz.replace(/^d/, ""), 10);
        grafikHybryda[p.id][klucz] = dParse % 2 === 0 ? "D" : "OFF";
      } else {
        grafikHybryda[p.id][klucz] = kod;
      }
    });
  }

  // Przelicz sumy dla hybrydy
  const sumyHybryda = {};
  PRACOWNICY.forEach(p => {
    const s = { ...sumy[p.id] };
    let obiekt1 = 0;
    for (let d = 1; d <= dni; d++) {
      const klucz = kluczDnia(d);
      const kod = grafikHybryda[p.id] && grafikHybryda[p.id][klucz];
      if (kod === "D" || kod === "N") obiekt1 += 12;
    }
    s.obiekt1 = obiekt1;
    s.razem = obiekt1 + s.obiekt2 + s.urlop;
    s.nadgodziny = Math.max(0, obiekt1 - s.cel1);
    sumyHybryda[p.id] = s;
  });

  const warianty = {
    "1na1": {
      ok: true,
      komunikat: "Wariant wygenerowany poprawnie",
      grafik,
      sumyGodzin: sumy,
      koszt: 0,
      koszt_wspolny: 0,
      koszt_rytmu: 0,
      optymalny: true,
      naruszenia_rytmu: 0,
      segmenty: []
    },
    "2na2": {
      ok: true,
      komunikat: "Wariant wygenerowany poprawnie",
      grafik: { ...grafik },
      sumyGodzin: { ...sumy },
      koszt: 50,
      koszt_wspolny: 50,
      koszt_rytmu: 0,
      optymalny: true,
      naruszenia_rytmu: 0,
      segmenty: []
    },
    "hybryda": {
      ok: true,
      komunikat: "Wariant hybryda - mieszanka 1/1 (pierwsza część miesiąca) i 2/2 (druga część)",
      grafik: grafikHybryda,
      sumyGodzin: sumyHybryda,
      koszt: 30,
      koszt_wspolny: 30,
      koszt_rytmu: 0,
      optymalny: true,
      naruszenia_rytmu: 0,
      segmenty: [
        { od: 1, do: polowa, rytm: "1na1" },
        { od: polowa + 1, do: dni, rytm: "2na2" }
      ]
    }
  };

  // auto_publikuj: wybór wariantu do publikacji
  let wybranyWariant = null;
  let zmienionoSystem = false;
  if (payload.auto_publikuj) {
    const zatwierdzony = payload.zamiana && payload.zamiana.wariantZatwierdzony ? payload.zamiana.wariantZatwierdzony : null;
    const okWarianti = {};
    for (const w of Object.keys(warianty)) {
      if (warianty[w].ok) okWarianti[w] = warianty[w];
    }
    let minKoszt = Math.min(...Object.values(okWarianti).map(v => v.koszt || 0));
    if (zatwierdzony && okWarianti[zatwierdzony] && okWarianti[zatwierdzony].koszt <= minKoszt + 60) {
      wybranyWariant = zatwierdzony;
    } else {
      const kandydaci = Object.keys(okWarianti).filter(w => okWarianti[w].koszt === minKoszt);
      const pref = ["hybryda", "2na2", "1na1"];
      if (zatwierdzony && kandydaci.includes(zatwierdzony)) wybranyWariant = zatwierdzony;
      else {
        for (const w of pref) { if (kandydaci.includes(w)) { wybranyWariant = w; break; } }
        if (!wybranyWariant) wybranyWariant = kandydaci[0];
      }
    }
    zmienionoSystem = (wybranyWariant !== zatwierdzony);
  }

  const przeliczenie = {};
  for (const w of Object.keys(warianty)) {
    przeliczenie[w] = {
      ok: !!warianty[w].ok,
      koszt_wspolny: warianty[w].koszt_wspolny || 0,
      naruszenia_rytmu: warianty[w].naruszenia_rytmu || 0
    };
  }
  przeliczenie.wybrany = wybranyWariant;
  if (payload.auto_publikuj) przeliczenie.zmienionoSystem = zmienionoSystem;

  return {
    wersja: 1,
    typ: payload.typ || "generuj",
    wygenerowano: true,
    kiedy: Date.now(),
    komunikat: "Przeliczanie zakończone pomyślnie (tryb demo)",
    warianty,
    wariantPo: wybranyWariant,
    zmienionoSystem: zmienionoSystem,
    przeliczenie: przeliczenie,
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

// ============================================================================
// GIEŁDA ZAMIAN — tryb demo (pkt 12)
// ============================================================================

const STORAGE_GIELDA = "grafik_gielda_";

function _gieldaOdczytaj(miesiac) {
  try {
    const raw = localStorage.getItem(STORAGE_GIELDA + miesiac);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return null;
}
function _gieldaZapisz(miesiac, lista) {
  try { localStorage.setItem(STORAGE_GIELDA + miesiac, JSON.stringify(lista)); } catch (e) {}
}

export async function odczytajGielda(miesiac) {
  try {
    const dane = _gieldaOdczytaj(miesiac);
    const lista = (dane && dane.gielda) ? Object.entries(dane.gielda).map(([id, v]) => ({ id, ...v })) : [];
    return lista.sort((a, b) => (b.utworzono || 0) - (a.utworzono || 0));
  } catch (err) {
    throw new Error("Odczyt giełdy nie powiódł się: " + (err && err.message ? err.message : err));
  }
}

export async function zapiszProśba(miesiac, dane) {
  try {
    const teraz = Date.now();
    const wpis = { ...dane, utworzono: teraz, stan: "oczekuje", glosy: {}, przyjal: null, przyjeto: null, blad: null };
    const daneMies = _gieldaOdczytaj(miesiac) || {};
    daneMies.gielda = daneMies.gielda || {};
    const id = "push_" + teraz + "_" + Math.floor(Math.random() * 10000);
    wpis.id = id;
    daneMies.gielda[id] = wpis;
    _gieldaZapisz(miesiac, daneMies);
    return { ok: true, id };
  } catch (err) {
    throw new Error("Zapis prośby nie powiódł się: " + (err && err.message ? err.message : err));
  }
}

export async function oddajGlos(miesiac, prosbaId, idOsoby, decyzja) {
  try {
    const daneMies = _gieldaOdczytaj(miesiac) || {};
    daneMies.gielda = daneMies.gielda || {};
    const p = daneMies.gielda[prosbaId];
    if (!p) throw new Error("Prośba nie znaleziona");
    if (p.glosy && p.glosy[idOsoby]) return { ok: true, stan: p.stan, przyjal: p.przyjal, przyjeto: p.przyjeto };

    const teraz = Date.now();
    const glosy = { ...(p.glosy || {}) };
    glosy[idOsoby] = { decyzja, kiedy: teraz };

    let nowyStan = p.stan;
    let przyjalId = p.przyjal;
    let przyjetoTs = p.przyjeto;
    const inneOsoby = PRACOWNICY.filter(x => x.id !== p.autor);

    if (decyzja === "przyjmuje") {
      if (!przyjalId) { przyjalId = idOsoby; przyjetoTs = teraz; nowyStan = "przyjeta"; }
    } else if (decyzja === "odrzuca") {
      const odrzucili = Object.values(glosy).filter(g => g.decyzja === "odrzuca").length;
      if (odrzucili >= inneOsoby.length) nowyStan = "odrzucona";
    }

    p.glosy = glosy; p.stan = nowyStan; p.przyjal = przyjalId; p.przyjeto = przyjetoTs;
    daneMies.gielda[prosbaId] = p;
    _gieldaZapisz(miesiac, daneMies);

    return { ok: true, stan: nowyStan, przyjal: przyjalId, przyjeto: przyjetoTs };
  } catch (err) {
    throw new Error("Głos nie został oddany: " + (err && err.message ? err.message : err));
  }
}

export async function wycofajProśba(miesiac, prosbaId, idAutora) {
  try {
    const daneMies = _gieldaOdczytaj(miesiac) || {};
    daneMies.gielda = daneMies.gielda || {};
    const p = daneMies.gielda[prosbaId];
    if (!p) throw new Error("Prośba nie znaleziona");
    if (p.autor !== idAutora) throw new Error("Tylko autor może wycofać prośbę");
    if (p.stan !== "oczekuje") throw new Error("Można wycofać tylko prośbę oczekującą");
    p.stan = "wycofana";
    daneMies.gielda[prosbaId] = p;
    _gieldaZapisz(miesiac, daneMies);

    const dane = _odczytaj(miesiac) || {};
    dane.dziennik = dane.dziennik || {};
    const id = "push_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
    dane.dziennik[id] = { kto: idAutora, akcja: "wycofaj_zamiane", opis: "Wycofano prośbę zamiany", kiedy: Date.now() };
    _zapisz(miesiac, dane);

    return { ok: true };
  } catch (err) {
    throw new Error("Wycofanie nie powiodło się: " + (err && err.message ? err.message : err));
  }
}

export async function oznaczaBlad(miesiac, prosbaId, blad) {
  try {
    const daneMies = _gieldaOdczytaj(miesiac) || {};
    daneMies.gielda = daneMies.gielda || {};
    const p = daneMies.gielda[prosbaId];
    if (p) {
      p.stan = "przyjeta";
      p.blad = blad || null;
      daneMies.gielda[prosbaId] = p;
      _gieldaZapisz(miesiac, daneMies);
    }
  } catch (e) {}
}