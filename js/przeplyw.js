// Przepływ: przeliczenie, akceptacje, publikacja, zmiana w trakcie miesiąca (pkt 7, 8 SPEC)

import { PRACOWNICY, nazwaWariantu, WARIANTY } from "./config.js";

const WARIANTY_MAPA = WARIANTY;
import { liczbaDni, kluczDnia, formatDaty, czasWzgledny } from "./util.js";
import { pobierz, ustaw } from "./store.js";
import { toast, potwierdz } from "./modals.js";
import * as dbMod from "./db.js";
import * as demoMod from "./demo.js";

let _przeliczWTokuc = false;
let _akceptacje = {};

function _aktywnyModul() {
  const s = pobierz();
  return s.tryb === "demo" ? demoMod : dbMod;
}

export async function przeliczGrafik() {
  const s = pobierz();
  if (!s.tozsamosc) {
    const { wybierzTozsamosc } = await import("./modals.js");
    wybierzTozsamosc();
    return;
  }

  const etap = s.dane && s.dane.etap ? s.dane.etap : "zbieranie";
  const statusStan = s.dane && s.dane.status ? s.dane.status.stan : "brak";

  if (statusStan === "liczenie") {
    toast("blad", "TRWA LICZENIE, SPRÓBUJ ZA CHWILĘ");
    return;
  }

  const pot = await potwierdz("PRZELICZ GRAFIK", "To utworzy nową propozycję grafiku z trzema wariantami (1na1, 2na2, hybryda) i zeruje dotychczasowe zatwierdzenia. Czy chcesz kontynuować?");
  if (!pot) return;

  try {
    await _zapiszStatus("liczenie", "Przeliczanie w toku…");

    const wynik = await _aktywnyModul().wolajFunkcje({
      miesiac: s.miesiac,
      kto: s.tozsamosc,
      typ: "generuj",
      zamiana: null
    });

    await _zapiszPropozycja(s.miesiac, wynik, s.tozsamosc);
    await _wyczyśćZatwierdzenia(s.miesiac);
    await _ustawEtap(s.miesiac, "propozycja");

    toast("ok", wynik.komunikat || "Przeliczanie zakończone - proposta gotowa do akceptacji");
    ustaw({ dane: { ...s.dane, etap: "propozycja", proposta: wynik } });
  } catch (err) {
    if (err.message && err.message.includes("409")) {
      toast("blad", "TRWA LICZENIE, SPRÓBUJ ZA CHWILĘ");
    } else {
      toast("blad", "Błąd przeliczenia: " + (err && err.message ? err.message : err));
    }
    throw err;
  } finally {
    await _zapiszStatus("gotowy", "Przeliczanie zakończone");
  }
}

async function _zapiszPropozycja(miesiac, wynik, kto) {
  const s = pobierz();
  const dane = s.dane || {};
  const proposta = {
    wersja: wynik.wersja || 1,
    typ: wynik.typ || "generuj",
    wygenerowano: wynik.kiedy || Date.now(),
    komunikat: wynik.komunikat,
    zamiana: null,
    wolneEfektywne: wynik.wolneEfektywne || {},
    d2Efektywne: wynik.d2Efektywne || {},
    kodyEfektywne: wynik.kodyEfektywne || {},
    przypieteEfektywne: wynik.przypieteEfektywne || {},
    warianty: wynik.warianty || {}
  };
  dane.propozycja = proposta;
  dane.ktoWygenerowal = kto;

  if (_aktywnyModul() === demoMod) {
    const daneZap = { ...dane };
    const { zapiszKody: demoZapiszKody } = demoMod;
    await demoZapiszKody(miesiac, "propozycja", proposta);
  } else {
    const dbMod2 = await import("./db.js");
    const { ref, set } = dbMod2;
    await set(ref(null, "miesiace/" + miesiac + "/propozycja"), proposta);
  }
}

async function _wyczyśćZatwierdzenia(miesiac) {
  const s = pobierz();
  if (s.dane) {
    if (_aktywnyModul() !== demoMod) {
      const dbMod2 = await import("./db.js");
      const { ref, set } = dbMod2;
      await set(ref(null, "miesiace/" + miesiac + "/zatwierdzenia"), {});
    }
  }
  _akceptacje = {};
}

async function _ustawEtap(miesiac, etap) {
  const s = pobierz();
export async function oddajGłos(wariant) {
  const s = pobierz();
  if (!s.tozsamosc) {
    const { wybierzTozsamosc } = await import("./modals.js");
    wybierzTozsamosc();
    return false;
  }

  const etap = s.dane && s.dane.etap ? s.dane.etap : "";
  if (etap !== "propozycja") {
    toast("info", "Brak aktywnej propozycji do zaakceptowania");
    return false;
  }

  const wersja = s.dane && s.dane.propozycja ? s.dane.propozycja.wersja : 1;

  try {
    await _aktywnyModul().glosuj(s.miesiac, s.tozsamosc, wariant, wersja);

    _akceptacje[wariant] = _akceptacje[wariant] || {};
    _akceptacje[wariant][s.tozsamosc] = true;

    const wszystkieZaakceptowały = _sprawdźWszystkieZaakceptowały(wariant);

    if (wszystkieZaakceptowały) {
      await _publikuj(s.miesiac, wariant, wersja);
    } else {
      toast("ok", "Głos oddany na wariant " + wariant + " (" + _liczZaakceptujących(wariant) + "/5)");
    }

    return true;
  } catch (err) {
    toast("blad", "Błąd oddawania głosu: " + (err && err.message ? err.message : err));
    return false;
  }
}

export async function cofnijGłos(wariant) {
  const s = pobierz();
  if (!s.tozsamosc) return false;

  try {
    if (_akceptacje[wariant]) {
      delete _akceptacje[wariant][s.tozsamosc];
    }

    if (_aktywnyModul() !== demoMod) {
      const dbMod2 = await import("./db.js");
async function _publikuj(miesiac, wariant, wersja) {
  const s = pobierz();
  const dane = s.dane || {};
  const propozycja = dane.propozycja;
  if (!propozycja || !propozycja.warianty || !propozycja.warianty[wariant]) {
    toast("blad", "Brak danych wariantu do publikacji");
    return;
  }

  const wariantDane = propozycja.warianty[wariant];
  const ktoOpublikowal = s.tozsamosc;

  const zatwierdzili = {};
  if (_akceptacje[wariant]) {
    Object.keys(_akceptacje[wariant]).forEach(id => {
      zatwierdzili[id] = Date.now();
    });
  }

  const danePelne = {
    grafik: wariantDane.grafik,
    sumyGodzin: wariantDane.sumyGodzin,
    wolne: propozycja.wolneEfektywne || {},
    d2: propozycja.d2Efektywne || {},
    kody: propozycja.kodyEfektywne || {},
    przypiete: propozycja.przypieteEfektywne || {},
    ustawienia: dane.ustawienia || {}
  };

  let opis = "";
  const nazwaWariantuEtykieta = nazwaWariantu(wariant);
  if (propozycja.typ === "generuj") {
    opis = "PUBLIKACJA WARIANTU " + nazwaWariantuEtykieta + " (WERSJA " + wersja + ")";
  } else if (propozycja.typ === "zmiana" && propozycja.zamiana) {
    const z = propozycja.zamiana;
    const pracownik = PRACOWNICY.find(p => p.id === z.pracownik);
    const nazwa = pracownik ? pracownik.nazwa : z.pracownik;
    let czescZmiana = "ZMIANA: " + nazwa + ", WOLNE DNIA " + z.dzienZ;
    if (z.dzienNa) czescZmiana += ", PRACA DNIA " + z.dzienNa;
    czescZmiana += " – WARIANT " + nazwaWariantuEtykieta + " (WERSJA " + wersja + ")";
    opis = czescZmiana;
  }

  try {
    if (_aktywnyModul() === demoMod) {
      await demoMod.publikuj(s.miesiac, wariant, wersja, danePelne);
    } else {
      await dbMod.publikuj(s.miesiac, wariant, wersja, danePelne);

      const dbMod2 = await import("./db.js");
      const { ref, push, set } = dbMod2;
      const archRef = ref(null, "archiwum/" + miesiac);
      const nowy = push(archRef);
      await set(nowy, {
        zapisano: Date.now(),
        kto: ktoOpublikowal,
        opublikowal: ktoOpublikowal,
        zatwierdzili: zatwierdzili,
        wariant, wersja,
        grafik: danePelne.grafik,
        sumyGodzin: danePelne.sumyGodzin,
        wolne: danePelne.wolne,
        d2: danePelne.d2,
        kody: danePelne.kody,
        ustawienia: danePelne.ustawienia,
        opis: opis
      });

      await dbMod2.update(ref(null, "miesiace/" + miesiac), {
        etap: "opublikowany", wariant, wersja,
        grafik: danePelne.grafik, sumyGodzin: danePelne.sumyGodzin, zatwierdzono: Date.now(),
        wolne: danePelne.wolne, d2: danePelne.d2, kody: danePelne.kody,
        przypiete: danePelne.przypiete, ustawienia: danePelne.ustawienia,
        zatwierdzenia: {}, proposta: null
      });

      await set(ref(null, "miesiace/" + miesiac + "/ostatniaZmiana"), {
        kto: ktoOpublikowal, kiedy: Date.now(), opis: opis
      });

      await push(ref(null, "miesiace/" + miesiac + "/dziennik"), {
        kto: ktoOpublikowal, kiedy: Date.now(), akcja: "publikacja", opis: opis
      });
    }

    toast("ok", "GRAFIK ZATWIERDZONY - wariant " + wariant.toUpperCase() + " opublikowany");
    _akceptacje = {};
    ustaw({ dane: { ...dane, etap: "opublikowany", wariant, wersja } });
  } catch (err) {
    toast("blad", "Błąd publikacji: " + (err && err.message ? err.message : err));
export async function przeliczZmianę(dzienZ, dzienNa, opis, pracownikId) {
  const s = pobierz();
  if (!s.tozsamosc) {
    const { wybierzTozsamosc } = await import("./modals.js");
    wybierzTozsamosc();
    return;
  }

  const etap = s.dane && s.dane.etap ? s.dane.etap : "";
  if (etap !== "opublikowany") {
    toast("info", "Zmiana możliwa tylko w etapie opublikowany");
    return;
  }

  const dziś = new Date();
  const [rok, mm] = s.miesiac.split("-").map(Number);
  const miesiącBieżący = dziś.getFullYear() === rok && dziś.getMonth() + 1 === mm;
  const dzisiajD = miesiącBieżący ? dziś.getDate() : 0;

  if (dzienZ && dzienZ < dzisiajD) {
    toast("blad", "Dzień " + dzienZ + " leży w zamrożonej przeszłości");
    return;
  }
  if (dzienNa && dzienNa < dzisiajD) {
    toast("blad", "Dzień " + dzienNa + " leży w zamrożonej przeszłości");
    return;
  }

  const zamiana = {
    pracownik: pracownikId || s.tozsamosc,
    dzienZ: dzienZ || null,
    dzienNa: dzienNa || null,
    opis: opis || ""
  };

  try {
    await _zapiszStatus("liczenie", "Przeliczanie zmiany…");

    const wynik = await _aktywnyModul().wolajFunkcje({
      miesiac: s.miesiac,
      kto: s.tozsamosc,
      typ: "zmiana",
      zamiana: zamiana
    });

    await _zapiszPropozycja(s.miesiac, wynik, s.tozsamosc);
    await _wyczyśćZatwierdzenia(s.miesiac);
    await _ustawEtap(s.miesiac, "propozycja");

    toast("ok", "Przeliczono zmianę - nowa propozycja wymaga akceptacji WSZYSTKICH 5 osób");
    ustaw({ dane: { ...s.dane, etap: "propozycja", proposta: wynik } });
  } catch (err) {
    toast("blad", "Błąd przeliczenia zmiany: " + (err && err.message ? err.message : err));
  } finally {
    await _zapiszStatus("gotowy", "Przeliczanie zmiany zakończone");
  }
}
  }
}
      const { ref, set } = dbMod2;
      await set(ref(null, "miesiace/" + s.miesiac + "/zatwierdzenia/" + s.tozsamosc), null);
    }

    toast("info", "Cofnięto akceptację wariantu " + wariant);
    return true;
  } catch (err) {
    toast("blad", "Błąd cofnięcia: " + (err && err.message ? err.message : err));
    return false;
export function renderujPasekAkceptacji(kontener = null) {
  const kont = kontener || document.getElementById("pasek-akceptacji");
  if (!kont) return;

  const s = pobierz();
  const proposta = s.dane && s.dane.propozycja ? s.dane.propozycja : null;
  if (!proposta || !proposta.warianty) {
    kont.innerHTML = "";
    return;
  }

  const wariantyKlucze = Object.keys(proposta.warianty).filter(w => {
    const wd = proposta.warianty[w];
    return wd === undefined || wd.ok !== false;
  });

  if (wariantyKlucze.length === 0) {
    kont.innerHTML = "";
    return;
  }

  const aktualnyWariant = s.dane && s.dane._wersja && wariantyKlucze.includes(s.dane._wersja) ? s.dane._wersja : wariantyKlucze[0];

  kont.innerHTML = "";

  const nagłówek = document.createElement("div");
  nagłówek.style.fontFamily = "'Orbitron', system-ui";
  nagłówek.style.fontWeight = "900";
  nagłówek.style.textTransform = "uppercase";
  nagłówek.style.letterSpacing = "0.15em";
  nagłówek.style.color = "var(--c-srebro)";
  nagłówek.style.marginBottom = "0.5rem";
  nagłówek.textContent = "AKCEPTACJA PROPOZYCJI";
  kont.appendChild(nagłówek);

  const pasekWyboru = document.createElement("div");
  pasekWyboru.style.display = "flex";
  pasekWyboru.style.gap = "0.5rem";
  pasekWyboru.style.marginBottom = "0.75rem";
  pasekWyboru.style.flexWrap = "wrap";

  wariantyKlucze.forEach(w => {
    const btn = document.createElement("button");
    btn.className = "btn btn-glowny";
    btn.style.fontSize = "0.8rem";
    btn.style.padding = "0.5rem 1rem";
    const wInfo = WARIANTY_MAPA[w];
    const nazwa = wInfo ? wInfo.nazwa : w.toUpperCase();
    btn.textContent = nazwa;
    const wybrany = w === aktualnyWariant;
    if (wybrany) {
      btn.style.background = "var(--c-czerwien)";
      btn.style.color = "var(--c-srebro)";
    }
    btn.title = wInfo ? wInfo.opis : "";
    btn.addEventListener("click", () => {
      ustaw({ dane: { ...s.dane, _wersja: w } });
      renderujPasekAkceptacji(kont);
    });
    pasekWyboru.appendChild(btn);
  });
  kont.appendChild(pasekWyboru);

  const porownaj = document.createElement("div");
  porownaj.style.fontFamily = "'Orbitron', system-ui";
  porownaj.style.fontSize = "0.7rem";
  porownaj.style.color = "var(--c-srebro5)";
  porownaj.style.textTransform = "uppercase";
  porownaj.style.letterSpacing = "0.1em";
  porownaj.style.marginBottom = "0.5rem";
  porownaj.innerHTML = "<strong>PORÓWNAJ Z:</strong> " + wariantyKlucze.map(w => {
    const wInfo = WARIANTY_MAPA[w];
    const nazwa = wInfo ? wInfo.nazwa : w.toUpperCase();
    return "<span style='margin:0 0.25rem;cursor:pointer;color:var(--c-neon);'>" + nazwa + "</span>";
  }).join(" | ") + " | AKTUALNY";
  kont.appendChild(porownaj);

  // Sekcja wybranego wariantu: awatary 5/5 + przycisk AKCEPTUJĘ/COFNIJ
  const sekcja = document.createElement("div");
  sekcja.style.display = "flex";
  sekcja.style.flexDirection = "column";
  sekcja.style.gap = "0.5rem";
  sekcja.style.padding = "0.75rem";
  sekcja.style.background = "var(--c-panele)";
  sekcja.style.border = "1px solid var(--c-czerwien)";
  sekcja.style.clipPath = "polygon(4px 0%,100% 0%,100% calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,0% 4px)";

  const wariantDane = proposta.warianty[aktualnyWariant];
  const wInfo = WARIANTY_MAPA[aktualnyWariant];
  const nazwaW = wInfo ? wInfo.nazwa : aktualnyWariant.toUpperCase();

  const wariantTytul = document.createElement("div");
  wariantTytul.style.fontFamily = "'Orbitron', system-ui";
  wariantTytul.style.fontWeight = "900";
  wariantTytul.style.textTransform = "uppercase";
  wariantTytul.style.fontSize = "0.9rem";
  wariantTytul.style.color = "var(--c-neon)";
  wariantTytul.textContent = nazwaW + (wariantDane && wariantDane.ok === false ? " · NIEDOSTĘPNY" : " · koszt: " + (wariantDane.koszt || 0));
  if (wariantDane && wariantDane.ok === false) {
    wariantTytul.title = wariantDane.komunikat || "Solver nie znalazł rozwiązania";
  }
  sekcja.appendChild(wariantTytul);

  const awatary = document.createElement("div");
  awatary.style.display = "flex";
  awatary.style.gap = "0.5rem";
  awatary.style.flexWrap = "wrap";
  awatary.style.marginBottom = "0.5rem";

  PRACOWNICY.forEach(p => {
    const zaakceptował = _akceptacje[aktualnyWariant] && _akceptacje[aktualnyWariant][p.id];
    const karta = document.createElement("div");
    karta.style.display = "flex";
    karta.style.flexDirection = "column";
    karta.style.alignItems = "center";
    karta.style.gap = "0.25rem";

    const avatar = document.createElement("div");
    avatar.style.width = "32px";
    avatar.style.height = "32px";
    avatar.style.background = zaakceptował ? "var(--c-srebro)" : "var(--c-panele)";
    avatar.style.border = "1px solid " + (zaakceptował ? "var(--c-srebro)" : "var(--c-czerwien)");
    avatar.style.color = zaakceptował ? "var(--c-tlo)" : "var(--c-neon)";
    avatar.style.display = "flex";
    avatar.style.alignItems = "center";
    avatar.style.justifyContent = "center";
    avatar.style.fontFamily = "'Orbitron', system-ui";
    avatar.style.fontWeight = "900";
    avatar.style.fontSize = "1rem";
    avatar.style.clipPath = "polygon(4px 0%,100% 0%,100% calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,0% 4px)";
    avatar.textContent = p.skrot;

    const znak = document.createElement("div");
    znak.style.fontSize = "0.7rem";
    znak.style.color = zaakceptował ? "var(--c-srebro)" : "var(--c-srebro6)";
    znak.style.fontFamily = "'Orbitron', system-ui";
    znak.style.fontWeight = "900";
    znak.textContent = zaakceptował ? "✓" : "○";

    karta.appendChild(avatar);
    karta.appendChild(znak);
    awatary.appendChild(karta);
  });
  sekcja.appendChild(awatary);

  const zaakceptowani = _liczZaakceptujących(aktualnyWariant);
  const brak = document.createElement("div");
  brak.style.fontSize = "0.7rem";
  brak.style.color = "var(--c-srebro6)";
  brak.style.fontFamily = "'Orbitron', system-ui";
  brak.textContent = zaakceptowani >= PRACOWNICY.length ? "WSZYSTKIE AKCEPTACJE ✓" : "Brakuje akceptacji od: " + PRACOWNICY.filter(p => !(_akceptacje[aktualnyWariant] && _akceptacje[aktualnyWariant][p.id])).map(p => p.skrot).join(", ");
  sekcja.appendChild(brak);

  const btn = document.createElement("button");
  btn.className = "btn btn-glowny";
  btn.style.fontSize = "0.75rem";
  btn.style.padding = "0.4rem 0.8rem";
  const jużZaakceptował = _akceptacje[aktualnyWariant] && _akceptacje[aktualnyWariant][s.tozsamosc];
  const wszystkie = zaakceptowani >= PRACOWNICY.length;
  btn.textContent = jużZaakceptował ? ("COFNIJ " + nazwaW) : ("AKCEPTUJĘ " + nazwaW);
  btn.disabled = (wariantDane && wariantDane.ok === false) || (wszystkie && !jużZaakceptował);
  btn.addEventListener("click", () => {
    if (jużZaakceptował) cofnijGłos(aktualnyWariant);
    else oddajGłos(aktualnyWariant);
  });
  sekcja.appendChild(btn);

  kont.appendChild(sekcja);

  // Tabelka GŁOSY: wiersz na wariant z listą osób
  const glosyNagłówek = document.createElement("div");
  glosyNagłówek.style.fontFamily = "'Orbitron', system-ui";
  glosyNagłówek.style.fontWeight = "900";
  glosyNagłówek.style.textTransform = "uppercase";
  glosyNagłówek.style.letterSpacing = "0.1em";
  glosyNagłówek.style.fontSize = "0.75rem";
  glosyNagłówek.style.color = "var(--c-srebro)";
  glosyNagłówek.style.marginTop = "0.75rem";
  glosyNagłówek.style.marginBottom = "0.25rem";
  glosyNagłówek.textContent = "GŁOSY";
  kont.appendChild(glosyNagłówek);

  const tabelaGlosy = document.createElement("div");
  tabelaGlosy.style.display = "flex";
  tabelaGlosy.style.flexDirection = "column";
  tabelaGlosy.style.gap = "0.25rem";

  wariantyKlucze.forEach(w => {
    const wInfo2 = WARIANTY_MAPA[w];
    const nazwa2 = wInfo2 ? wInfo2.nazwa : w.toUpperCase();
    const zaakceptowaniOsoby = PRACOWNICY.filter(p => _akceptacje[w] && _akceptacje[w][p.id]);
    const liczba = zaakceptowaniOsoby.length;

    const wiersz = document.createElement("div");
    wiersz.style.display = "flex";
    wiersz.style.gap = "0.5rem";
    wiersz.style.alignItems = "center";
    wiersz.style.fontSize = "0.75rem";
    wiersz.style.fontFamily = "'Orbitron', system-ui";
    wiersz.style.color = "var(--c-srebro)";
    wiersz.style.padding = "0.3rem 0.5rem";
    wiersz.style.background = "var(--c-tlo2)";
    wiersz.style.border = "1px solid var(--c-srebro6)";
    wiersz.style.clipPath = "polygon(4px 0%,100% 0%,100% calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,0% 4px)";

    const kol = document.createElement("div");
    kol.style.minWidth = "150px";
    kol.style.fontWeight = "900";
    kol.style.color = w === aktualnyWariant ? "var(--c-neon)" : "var(--c-srebro)";
    kol.textContent = nazwa2 + "  " + liczba + "/5";
    wiersz.appendChild(kol);

    const osoby = document.createElement("div");
    osoby.style.flex = "1";
    osoby.style.fontSize = "0.7rem";
    osoby.style.color = "var(--c-srebro6)";
    osoby.textContent = zaakceptowaniOsoby.map(p => p.skrot + (liczba === PRACOWNICY.length ? " ✓" : "")).join(", ") || "—";
    wiersz.appendChild(osoby);

    tabelaGlosy.appendChild(wiersz);
  });
  kont.appendChild(tabelaGlosy);

  // Komunikat braku zgodności
  const glosujace = wariantyKlucze.filter(w => _liczZaakceptujących(w) > 0);
  if (glosujace.length > 1) {
    const kom = document.createElement("div");
    kom.style.fontSize = "0.7rem";
    kom.style.color = "var(--c-neon)";
    kom.style.fontFamily = "'Orbitron', system-ui";
    kom.style.fontWeight = "900";
    kom.style.textTransform = "uppercase";
    kom.style.letterSpacing = "0.1em";
    kom.style.marginTop = "0.5rem";
    kom.textContent = "BRAK ZGODNOŚCI: WSZYSCY MUSZĄ WYBRAĆ TEN SAM WARIANT";
    kont.appendChild(kom);
  }
  }
}

function _sprawdźWszystkieZaakceptowały(wariant) {
  const liczbaOsób = PRACOWNICY.length;
  const zaakceptowali = _akceptacje[wariant] ? Object.keys(_akceptacje[wariant]).length : 0;
  return zaakceptowali >= liczbaOsób;
}

function _liczZaakceptujących(wariant) {
  return _akceptacje[wariant] ? Object.keys(_akceptacje[wariant]).length : 0;
}
  if (s.dane) {
    s.dane.etap = etap;
  }
  if (_aktywnyModul() !== demoMod) {
    const dbMod2 = await import("./db.js");
    const { ref, update } = dbMod2;
    await update(ref(null, "miesiace/" + miesiac), { etap });
  }
}

async function _zapiszStatus(stan, komunikat) {
  const s = pobierz();
  if (_aktywnyModul() === demoMod) return;
  const dbMod2 = await import("./db.js");
  const { ref, set } = dbMod2;
  try {
    await set(ref(null, "miesiace/" + s.miesiac + "/status"), {
      stan, komunikat, start: Date.now(), aktualizacja: Date.now()
    });
  } catch (e) {}
}