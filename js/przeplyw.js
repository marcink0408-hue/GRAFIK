// Przepływ: przeliczenie, akceptacje, publikacja, zmiana w trakcie miesiąca (pkt 7, 8 SPEC)

import { PRACOWNICY, nazwaWariantu, WARIANTY } from "./config.js";
import { kodyZGrafiku, walidujGrafik } from "./walidacja.js";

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
  if (s.dane) {
    s.dane.etap = etap;
  }
  if (_aktywnyModul() !== demoMod) {
    const dbMod2 = await import("./db.js");
    const { ref, update } = dbMod2;
    await update(ref(null, "miesiace/" + miesiac), { etap });
  }
}

export async function oddajGłos(wariant) {
  const s = pobierz();
  if (s.dane && s.dane.wejscieZmienione && s.dane.propozycja && s.dane.wejscieZmienione > (s.dane.propozycja.kiedy || 0)) {
    toast("blad", "WPISY ZMIENIONE PO PRZELICZENIU – PRZELICZ PONOWNIE");
    return false;
  }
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
      const { ref, set } = dbMod2;
      await set(ref(null, "miesiace/" + s.miesiac + "/zatwierdzenia/" + s.tozsamosc), null);
    }

    toast("info", "Cofnięto akceptację wariantu " + wariant);
    return true;
  } catch (err) {
    toast("blad", "Błąd cofnięcia: " + (err && err.message ? err.message : err));
    return false;
  }
}

export async function _publikuj(miesiac, wariant, wersja) {
  const s = pobierz();
  const dane = s.dane || {};
  if (dane.wejscieZmienione && dane.propozycja && dane.wejscieZmienione > (dane.propozycja.kiedy || 0)) {
    toast("blad", "WPISY ZMIENIONE PO PRZELICZENIU – PRZELICZ PONOWNIE");
    return;
  }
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
  } catch (err) {
    toast("blad", "Błąd przeliczenia zmiany: " + (err && err.message ? err.message : err));
  } finally {
    await _zapiszStatus("gotowy", "Przeliczanie zmiany zakończone");
  }
}

export function renderujPasekAkceptacji(kontener) {
  const s = pobierz();
  if (!kontener) return;
  kontener.innerHTML = "";
  const proposta = s.dane && s.dane.propozycja;
  if (!proposta || !proposta.warianty) return;
  const warianty = proposta.warianty;
  const zatwierdzenia = s.dane && s.dane.zatwierdzenia || {};
  const tozsamosc = s.tozsamosc;

  const pasek = document.createElement("div");
  pasek.style.display = "flex";
  pasek.style.gap = "0.5rem";
  pasek.style.flexWrap = "wrap";
  pasek.style.alignItems = "center";

  const etykieta = document.createElement("div");
  etykieta.textContent = "GŁOSOWANIE NA WARIANT (wymagane 5/5)";
  etykieta.style.fontFamily = "'Orbitron',system-ui";
  etykieta.style.fontWeight = "900";
  etykieta.style.textTransform = "uppercase";
  etykieta.style.fontSize = "0.75rem";
  etykieta.style.color = "var(--c-srebro5)";
  etykieta.style.marginRight = "0.5rem";
  pasek.appendChild(etykieta);

  ["1na1", "2na2", "hybryda"].forEach(w => {
    const wd = warianty[w] || {};
    const ok = wd.ok !== false;
    const glosuje = zatwierdzenia[tozsamosc] && zatwierdzenia[tozsamosc].wariant === w;
    const ile = Object.values(zatwierdzenia).filter(v => v.wariant === w).length;
    const btn = document.createElement("button");
    btn.className = "btn btn-ghost zakladka-wariant";
    btn.dataset.wariant = w;
    let nazwa = nazwaWariantu(w).split("·")[0].trim();
    btn.textContent = nazwa + " " + ile + "/5";
    if (glosuje) btn.textContent += " ✓";
    if (!ok) {
      btn.style.opacity = "0.5";
      btn.style.filter = "grayscale(1)";
      btn.title = "Wariant niewykonalny (brak rozwiązania)";
    }
    if (wd.optymalny === false) {
      const lab = document.createElement("span");
      lab.textContent = "  [WYNIK PRZYBLIŻONY]";
      lab.style.color = "var(--c-neon)";
      lab.style.fontSize = "0.7rem";
      lab.style.fontWeight = "900";
      btn.appendChild(lab);
    }
    btn.addEventListener("click", () => { oddajGłos(w); });
    pasek.appendChild(btn);
  });

  const hyb = warianty["hybryda"];
  if (hyb && hyb.segmenty && hyb.segmenty.length) {
    const seg = document.createElement("div");
    seg.style.marginLeft = "0.75rem";
    seg.style.fontSize = "0.75rem";
    seg.style.color = "var(--c-srebro)";
    seg.textContent = "HYBRYDA SEGMENTY: " + hyb.segmenty.map(s => `DNI ${s.od}–${s.do}: ${s.rytm}`).join(" · ");
    pasek.appendChild(seg);
  }

  const diagnostyka = document.createElement("div");
  diagnostyka.id = "diagnostyka-warianty";
  diagnostyka.style.marginTop = "0.5rem";
  diagnostyka.style.fontSize = "0.7rem";
  diagnostyka.style.color = "var(--c-neon)";
  diagnostyka.style.fontFamily = "'Orbitron', system-ui";
  diagnostyka.style.textTransform = "uppercase";
  diagnostyka.style.letterSpacing = "0.1em";
  let mialDiagnostyka = false;
  ["1na1","2na2","hybryda"].forEach(w => {
    const wd = proposta && proposta.warianty && proposta.warianty[w];
    if (wd && wd.ok === false) {
      const kody = kodyZGrafiku(s.dane, w);
      const ostr = walidujGrafik(kody, s.dane);
      if (ostr && ostr.length) {
        mialDiagnostyka = true;
        const t = document.createElement("div");
        t.textContent = nazwaWariantu(w).toUpperCase() + ": " + ostr.map(o => o.tekst).join(" · ");
        diagnostyka.appendChild(t);
      }
    }
  });
  if (mialDiagnostyka) pasek.appendChild(diagnostyka);

  kontener.appendChild(pasek);
}
