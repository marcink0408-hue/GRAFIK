// Przepływ: przeliczenie, akceptacje, publikacja, zmiana w trakcie miesiąca (pkt 7, 8 SPEC)
import { PRACOWNICY } from "./config.js";
import { liczbaDni, kluczDnia, dzienZKlucza, formatDaty, czasWzgledny } from "./util.js";
import { pobierz, ustaw } from "./store.js";
import { toast, potwierdz } from "./modals.js";
import * as dbMod from "./db.js";
import * as demoMod from "./demo.js";

let _przeliczWTokuc = false;
let _akceptacje = {}; // wariant -> { idOsoby: true }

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

  const pot = await potwierdz("PRZELICZ GRAFIK", "To utworzy nową propozycję grafiku z dwoma wariantami i zeruje dotychczasowe zatwierdzenia. Czy chcesz kontynuować?");
  if (!pot) return;

  const btn = document.getElementById("btn-przelicz");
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
    renderujBanerPropozycja();
    renderujPasekAkceptacji();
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
  const propozycja = {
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
  dane.propozycja = propozycja;
  dane.ktoWygenerowal = kto;

  if (_aktywnyModul() === demoMod) {
    const daneZap = { ...dane };
    const { zapiszKody: demoZapiszKody } = demoMod;
    await demoZapiszKody(miesiac, "propozycja", propozycja);
  } else {
    const dbMod2 = await import("./db.js");
    const { ref, set } = dbMod2;
    await set(ref(null, "miesiace/" + miesiac + "/propozycja"), propozycja);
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

    renderujPasekAkceptacji();
    renderujBanerAkceptacje();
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
      const { ref, set } = dbMod2;
      await set(ref(null, "miesiace/" + s.miesiac + "/zatwierdzenia/" + s.tozsamosc), null);
    }

    toast("info", "Cofnięto akceptację wariantu " + wariant);
    renderujPasekAkceptacji();
    renderujBanerAkceptacje();
    return true;
  } catch (err) {
    toast("blad", "Błąd cofnięcia: " + (err && err.message ? err.message : err));
    return false;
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
  if (propozycja.typ === "generuj") {
    opis = "PUBLIKACJA WARIANTU " + wariant.toUpperCase() + " (WERSJA " + wersja + ")";
  } else if (propozycja.typ === "zmiana" && propozycja.zamiana) {
    const z = propozycja.zamiana;
    const pracownik = PRACOWNICY.find(p => p.id === z.pracownik);
    const nazwa = pracownik ? pracownik.nazwa : z.pracownik;
    let czescZmiana = "ZMIANA: " + nazwa + ", WOLNE DNIA " + z.dzienZ;
    if (z.dzienNa) czescZmiana += ", PRACA DNIA " + z.dzienNa;
    czescZmiana += " – WARIANT " + wariant.toUpperCase() + " (WERSJA " + wersja + ")";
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
        zatwierdzenia: {}, propozycja: null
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
    renderujEtap();
    renderujSloty();
    renderujRamki();
    renderujBanerPropozycja();
    renderujPasekAkceptacji();
    renderujWstegaZatwierdzenia();
  } catch (err) {
    toast("blad", "Błąd publikacji: " + (err && err.message ? err.message : err));
  }
}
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
    renderujBanerPropozycja();
    renderujPasekAkceptacji();
  } catch (err) {
    toast("blad", "Błąd przeliczenia zmiany: " + (err && err.message ? err.message : err));
  } finally {
    await _zapiszStatus("gotowy", "Przeliczanie zmiany zakończone");
  }
}
export function renderujBanerPropozycja() {
  const el = document.getElementById("baner-propozycja");
  if (!el) return;
  const s = pobierz();
  const proposta = s.dane && s.dane.propozycja ? s.dane.propozycja : null;
  const zaw = el.querySelector(".okno-zawartosc");

  if (!proposta) {
    if (zaw) zaw.textContent = "Brak aktywnej propozycji";
    return;
  }

  const kto = proposta.wygenerowano ? PRACOWNICY.find(p => p.id === s.ktoWygenerowal) : null;
  const nazwaKto = kto ? kto.nazwa : "—";
  const kiedy = proposta.wygenerowano ? formatDaty(proposta.wygenerowano) : "—";

  if (zaw) {
    zaw.innerHTML = `<div style="font-size:0.8rem;"><strong>Wersja ${proposta.wersja}</strong> · ${nazwaKto} · ${kiedy}<br>${proposta.komunikat || ""}</div>`;
  }
}

export function renderujBanerAkceptacje() {
  const el = document.getElementById("baner-akceptacje");
  if (!el) return;
  const zaw = el.querySelector(".okno-zawartosc");
  if (!zaw) return;

  const wszystkieOsoby = new Set();
  Object.values(_akceptacje).forEach(wariant => {
    Object.keys(wariant).forEach(id => wszystkieOsoby.add(id));
  });

  if (zaw) {
    zaw.textContent = "Oczekujące: " + wszystkieOsoby.size + "/5";
  }
}

export function renderujPasekAkceptacji(kontener = null) {
  const kont = kontener || document.getElementById("pasek-akceptacji");
  if (!kont) return;

  const s = pobierz();
  const proposta = s.dane && s.dane.propozycja ? s.dane.propozycja : null;
  if (!proposta || !proposta.warianty) {
    kont.innerHTML = "";
    return;
  }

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

  Object.entries(proposta.warianty).forEach(([wariant, wariantDane]) => {
    const sekcja = document.createElement("div");
    sekcja.style.display = "flex";
    sekcja.style.flexDirection = "column";
    sekcja.style.gap = "0.5rem";
    sekcja.style.padding = "0.5rem";
    sekcja.style.background = "var(--c-panele)";
    sekcja.style.border = "1px solid var(--c-czerwien)";
    sekcja.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";

    const wariantTytul = document.createElement("div");
    wariantTytul.style.fontFamily = "'Orbitron', system-ui";
    wariantTytul.style.fontWeight = "900";
    wariantTytul.style.textTransform = "uppercase";
    wariantTytul.style.fontSize = "0.85rem";
    wariantTytul.style.color = "var(--c-neon)";
    wariantTytul.textContent = wariant.toUpperCase() + " · koszt: " + (wariantDane.koszt || 0);
    sekcja.appendChild(wariantTytul);

    const awatary = document.createElement("div");
    awatary.style.display = "flex";
    awatary.style.gap = "0.5rem";
    awatary.style.flexWrap = "wrap";

    PRACOWNICY.forEach(p => {
      const zaakceptował = _akceptacje[wariant] && _akceptacje[wariant][p.id];
      const karta = document.createElement("div");
      karta.style.display = "flex";
      karta.style.flexDirection = "column";
      karta.style.alignItems = "center";
      karta.style.gap = "0.25rem";

      const avatar = document.createElement("div");
      avatar.style.width = "32px"; avatar.style.height = "32px";
      avatar.style.background = zaakceptował ? "var(--c-srebro)" : "var(--c-panele)";
      avatar.style.border = "1px solid " + (zaakceptował ? "var(--c-srebro)" : "var(--c-czerwien)");
      avatar.style.color = zaakceptował ? "var(--c-tlo)" : "var(--c-neon)";
      avatar.style.display = "flex";
      avatar.style.alignItems = "center";
      avatar.style.justifyContent = "center";
      avatar.style.fontFamily = "'Orbitron', system-ui";
      avatar.style.fontWeight = "900";
      avatar.style.fontSize = "1rem";
      avatar.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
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

    const brak = document.createElement("div");
    const zaakceptowani = _liczZaakceptujących(wariant);
    brak.style.fontSize = "0.7rem";
    brak.style.color = "var(--c-srebro6)";
    brak.style.fontFamily = "'Orbitron', system-ui";
    brak.textContent = zaakceptowani >= PRACOWNICY.length ? "WSZYSTKIE AKCEPTACJE ✓" : "Brakuje akceptacji od: " + PRACOWNICY.filter(p => !(_akceptacje[wariant] && _akceptacje[wariant][p.id])).map(p => p.skrot).join(", ");
    sekcja.appendChild(brak);

    const btn = document.createElement("button");
    btn.className = "btn btn-glowny";
    btn.style.fontSize = "0.75rem";
    btn.style.padding = "0.4rem 0.8rem";
    const jużZaakceptował = _akceptacje[wariant] && _akceptacje[wariant][s.tozsamosc];
    const wszystkie = _liczZaakceptujących(wariant) >= PRACOWNICY.length;
    btn.textContent = jużZaakceptował ? ("COFNIJ " + wariant.toUpperCase()) : ("AKCEPTUJĘ " + wariant.toUpperCase());
    btn.disabled = wszystkie && !jużZaakceptował;
    btn.addEventListener("click", () => {
      if (jużZaakceptował) cofnijGłos(wariant);
      else oddajGłos(wariant);
    });
    sekcja.appendChild(btn);

    kont.appendChild(sekcja);
  });
}
export function renderujWstegaZatwierdzenia() {
  const s = pobierz();
  if (s.dane && s.dane.etap !== "opublikowany") return;

  const istniejąca = document.getElementById("wstega-zatwierdzenia");
  if (istniejąca) istniejąca.remove();

  const wstega = document.createElement("div");
  wstega.id = "wstega-zatwierdzenia";
  wstega.style.position = "fixed";
  wstega.style.top = "0";
  wstega.style.left = "0";
  wstega.style.right = "0";
  wstega.style.background = "linear-gradient(180deg, var(--c-czerwien-gl), var(--c-czerwien))";
  wstega.style.color = "var(--c-srebro)";
  wstega.style.fontFamily = "'Orbitron', system-ui";
  wstega.style.fontWeight = "900";
  wstega.style.textTransform = "uppercase";
  wstega.style.letterSpacing = "0.15em";
  wstega.style.fontSize = "1.1rem";
  wstega.style.textAlign = "center";
  wstega.style.padding = "0.75rem";
  wstega.style.borderBottom = "2px solid var(--c-neon)";
  wstega.style.boxShadow = "var(--cien-neon-mocny)";
  wstega.style.zIndex = "1000";

  const data = s.dane && s.dane.zatwierdzono ? formatDaty(s.dane.zatwierdzono) : "—";
  wstega.textContent = "GRAFIK ZATWIERDZONY " + data + "  ·  Wariant: " + (s.dane.wariant || "—").toUpperCase() + "  ·  Wersja: " + (s.dane.wersja || "—");

  document.body.insertBefore(wstega, document.body.firstChild);
}
export function renderujWidokZmiana(kontener, dane, opcje = {}) {
  if (!kontener) return;
  const s = pobierz();

  kontener.innerHTML = "";

  if (dane && dane.etap !== "opublikowany") {
    kontener.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:400px;text-align:center;">
        <div style="font-family:'Orbitron',system-ui;font-weight:900;text-transform:uppercase;letter-spacing:0.2em;color:var(--c-srebro6);margin-bottom:1rem;">ZMIANA W TRAKCIE MIESIĄCA</div>
        <div style="color:var(--c-srebro6);font-size:0.9rem;">Zmiana możliwa tylko w etapie opublikowany</div>
      </div>
    `;
    return;
  }

  const tytul = document.createElement("div");
  tytul.style.fontFamily = "'Orbitron', system-ui";
  tytul.style.fontWeight = "900";
  tytul.style.textTransform = "uppercase";
  tytul.style.letterSpacing = "0.15em";
  tytul.style.color = "var(--c-srebro)";
  tytul.textContent = "ZMIANA W TRAKCIE MIESIĄCA";
  tytul.style.marginBottom = "0.75rem";
  kontener.appendChild(tytul);

  const formularz = document.createElement("div");
  formularz.style.display = "flex";
  formularz.style.flexDirection = "column";
  formularz.style.gap = "0.75rem";
  formularz.style.padding = "0 0.5rem";

  const lblOsoba = document.createElement("div");
  lblOsoba.textContent = "OSOBA";
  lblOsoba.style.fontFamily = "'Orbitron', system-ui";
  lblOsoba.style.fontWeight = "900";
  lblOsoba.style.textTransform = "uppercase";
  lblOsoba.style.letterSpacing = "0.1em";
  lblOsoba.style.fontSize = "0.8rem";
  lblOsoba.style.color = "var(--c-srebro5)";
  formularz.appendChild(lblOsoba);

  const selectOsoba = document.createElement("select");
  selectOsoba.style.width = "100%";
  selectOsoba.style.padding = "0.5rem";
  selectOsoba.style.background = "var(--c-tlo2)";
  selectOsoba.style.border = "1px solid var(--c-srebro6)";
  selectOsoba.style.color = "var(--c-srebro)";
  selectOsoba.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
  PRACOWNICY.forEach(p => {
    const o = document.createElement("option");
    o.value = p.id;
    o.textContent = p.nazwa + " (" + p.skrot + ")";
    selectOsoba.appendChild(o);
  });
  selectOsoba.value = s.tozsamosc;
  formularz.appendChild(selectOsoba);

  const lblDzienZ = document.createElement("div");
  lblDzienZ.textContent = "DZIEŃ WOLNY (X)";
  lblDzienZ.style.fontFamily = "'Orbitron', system-ui";
  lblDzienZ.style.fontWeight = "900";
  lblDzienZ.style.textTransform = "uppercase";
  lblDzienZ.style.letterSpacing = "0.1em";
  lblDzienZ.style.fontSize = "0.8rem";
  lblDzienZ.style.color = "var(--c-srebro5)";
  formularz.appendChild(lblDzienZ);

  const inputDzienZ = document.createElement("input");
  inputDzienZ.type = "number";
  inputDzienZ.min = "1";
  inputDzienZ.max = "31";
  inputDzienZ.placeholder = "np. 15";
  inputDzienZ.style.width = "100%";
  inputDzienZ.style.padding = "0.5rem";
  inputDzienZ.style.background = "var(--c-tlo2)";
  inputDzienZ.style.border = "1px solid var(--c-srebro6)";
  inputDzienZ.style.color = "var(--c-srebro)";
  inputDzienZ.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
  formularz.appendChild(inputDzienZ);

  const lblDzienNa = document.createElement("div");
  lblDzienNa.textContent = "DZIEŃ PRACY NA OBIEKCIE 1 (D/N, opcjonalnie)";
  lblDzienNa.style.fontFamily = "'Orbitron', system-ui";
  lblDzienNa.style.fontWeight = "900";
  lblDzienNa.style.textTransform = "uppercase";
  lblDzienNa.style.letterSpacing = "0.1em";
  lblDzienNa.style.fontSize = "0.8rem";
  lblDzienNa.style.color = "var(--c-srebro5)";
  formularz.appendChild(lblDzienNa);

  const inputDzienNa = document.createElement("input");
  inputDzienNa.type = "number";
  inputDzienNa.min = "1";
  inputDzienNa.max = "31";
  inputDzienNa.placeholder = "np. 18";
  inputDzienNa.style.width = "100%";
  inputDzienNa.style.padding = "0.5rem";
  inputDzienNa.style.background = "var(--c-tlo2)";
  inputDzienNa.style.border = "1px solid var(--c-srebro6)";
  inputDzienNa.style.color = "var(--c-srebro)";
  inputDzienNa.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
  formularz.appendChild(inputDzienNa);

  const lblOpis = document.createElement("div");
  lblOpis.textContent = "OPIS";
  lblOpis.style.fontFamily = "'Orbitron', system-ui";
  lblOpis.style.fontWeight = "900";
  lblOpis.style.textTransform = "uppercase";
  lblOpis.style.letterSpacing = "0.1em";
  lblOpis.style.fontSize = "0.8rem";
  lblOpis.style.color = "var(--c-srebro5)";
  formularz.appendChild(lblOpis);

  const inputOpis = document.createElement("textarea");
  inputOpis.rows = "3";
  inputOpis.style.width = "100%";
  inputOpis.style.padding = "0.5rem";
  inputOpis.style.background = "var(--c-tlo2)";
  inputOpis.style.border = "1px solid var(--c-srebro6)";
  inputOpis.style.color = "var(--c-srebro)";
  inputOpis.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
  formularz.appendChild(inputOpis);

  const btnPrzeliczZmianę = document.createElement("button");
  btnPrzeliczZmianę.className = "btn btn-glowny";
  btnPrzeliczZmianę.textContent = "PRZELICZ ZMIANĘ";
  btnPrzeliczZmianę.style.padding = "0.75rem";
  btnPrzeliczZmianę.style.fontSize = "0.9rem";
  btnPrzeliczZmianę.addEventListener("click", async () => {
    const dzienZ = parseInt(inputDzienZ.value, 10) || null;
    const dzienNa = parseInt(inputDzienNa.value, 10) || null;
    const opis = inputOpis.value.trim();
    await przeliczZmianę(dzienZ, dzienNa, opis, selectOsoba.value);
  });
  formularz.appendChild(btnPrzeliczZmianę);

  kontener.appendChild(formularz);
}