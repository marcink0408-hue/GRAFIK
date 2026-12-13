// ============================================================================
// GIEŁDA ZAMIAN — sekcja „POTRZEBNA ZAMIANA” (pkt 12)
// ============================================================================
import { PRACOWNICY, nazwaWariantu } from "./config.js";
import { kluczDnia, nazwaMiesiaca, formatDaty, liczbaDni, czyWeekend, czySwieto } from "./util.js";
import { pobierz } from "./store.js";
import { toast, potwierdz } from "./modals.js";
import * as dbMod from "./db.js";

const KODY_PALETA = ["D", "N", "Z8H", "Z9H", "X", "U", "CH"];

async function _aktywnyModul() {
  const s = pobierz();
  return s.tryb === "demo" ? (await import("./demo.js")) : dbMod;
}

function _miesiacAktualny() {
  const s = pobierz();
  return s.miesiac;
}

function _miesiacPrzyszly() {
  const [r, m] = _miesiacAktualny().split("-").map(Number);
  let total = r * 12 + (m - 1) + 1;
  const nr = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return nr + "-" + String(nm).padStart(2, "0");
}

function _dzienZKlucza(klucz) { return parseInt(String(klucz).replace(/^d/, ""), 10); }

function _nazwaOsoby(id) {
  const p = PRACOWNICY.find(x => x.id === id);
  return p ? p.nazwa : (id || "—");
}

// -------------------- Operacje na bazie --------------------

export async function odczytajGielda(miesiac) {
  try {
    const mod = await _aktywnyModul();
    if (mod.odczytajGielda) return await mod.odczytajGielda(miesiac);
    const dane = _demoOdczytajGielda(miesiac);
    return dane || [];
  } catch (err) {
    throw new Error("Odczyt giełdy nie powiódł się: " + (err && err.message ? err.message : err));
  }
}

function _demoOdczytajGielda(miesiac) {
  try {
    const raw = localStorage.getItem("grafik_gielda_" + miesiac);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return null;
}

function _demoZapiszGielda(miesiac, lista) {
  try { localStorage.setItem("grafik_gielda_" + miesiac, JSON.stringify(lista)); } catch (e) {}
}

export async function zapiszProśba(miesiac, dane) {
  try {
    const mod = await _aktywnyModul();
    if (mod.zapiszProśba) return await mod.zapiszProśba(miesiac, dane);

    const teraz = Date.now();
    const wpis = { ...dane, utworzono: teraz, stan: "oczekuje", glosy: {}, przyjal: null, przyjeto: null, blad: null };
    const lista = _demoOdczytajGielda(miesiac) || [];
    const id = "push_" + teraz + "_" + Math.floor(Math.random() * 10000);
    wpis.id = id;
    lista.unshift(wpis);
    _demoZapiszGielda(miesiac, lista);
    return { ok: true, id };
  } catch (err) {
    throw new Error("Zapis prośby nie powiódł się: " + (err && err.message ? err.message : err));
  }
}

export async function oddajGlos(miesiac, prosbaId, idOsoby, decyzja) {
  try {
    const mod = await _aktywnyModul();
    if (mod.oddajGlos) return await mod.oddajGlos(miesiac, prosbaId, idOsoby, decyzja);

    const lista = _demoOdczytajGielda(miesiac) || [];
    const idx = lista.findIndex(p => p.id === prosbaId);
    if (idx < 0) throw new Error("Prośba nie znaleziona");
    const p = lista[idx];

    if (p.glosy && p.glosy[idOsoby]) {
      return { ok: true, stan: p.stan, przyjal: p.przyjal, przyjeto: p.przyjeto };
    }

    const teraz = Date.now();
    const glosy = { ...(p.glosy || {}) };
    glosy[idOsoby] = { decyzja, kiedy: teraz };

    let nowyStan = p.stan;
    let przyjalId = p.przyjal;
    let przyjetoTs = p.przyjeto;
    const inneOsoby = PRACOWNICY.filter(x => x.id !== p.autor);

    if (decyzja === "przyjmuje") {
      if (!przyjalId) {
        przyjalId = idOsoby;
        przyjetoTs = teraz;
        nowyStan = "przyjeta";
      }
    } else if (decyzja === "odrzuca") {
      const odrzucili = Object.values(glosy).filter(g => g.decyzja === "odrzuca").length;
      if (odrzucili >= inneOsoby.length) {
        nowyStan = "odrzucona";
      }
    }

    p.glosy = glosy;
    p.stan = nowyStan;
    p.przyjal = przyjalId;
    p.przyjeto = przyjetoTs;
    lista[idx] = p;
    _demoZapiszGielda(miesiac, lista);

    return { ok: true, stan: nowyStan, przyjal: przyjalId, przyjeto: przyjetoTs };
  } catch (err) {
    throw new Error("Głos nie został oddany: " + (err && err.message ? err.message : err));
  }
}

export async function wycofajProśba(miesiac, prosbaId, idAutora) {
  try {
    const mod = await _aktywnyModul();
    if (mod.wycofajProśba) return await mod.wycofajProśba(miesiac, prosbaId, idAutora);

    const lista = _demoOdczytajGielda(miesiac) || [];
    const idx = lista.findIndex(p => p.id === prosbaId);
    if (idx < 0) throw new Error("Prośba nie znaleziona");
    const p = lista[idx];
    if (p.autor !== idAutora) throw new Error("Tylko autor może wycofać prośbę");
    if (p.stan !== "oczekuje") throw new Error("Można wycofać tylko prośbę oczekującą");

    p.stan = "wycofana";
    lista[idx] = p;
    _demoZapiszGielda(miesiac, lista);

    await dbMod.wpiszDziennik(miesiac, { kto: idAutora, akcja: "wycofaj_zamiane", opis: "Wycofano prośbę zamiany" });

    return { ok: true };
  } catch (err) {
    throw new Error("Wycofanie nie powiodło się: " + (err && err.message ? err.message : err));
  }
}

// -------------------- Renderowanie sekcji giełdy --------------------

export async function renderujGielda(kontener, miesiacTyp) {
  if (!kontener) return;
  kontener.innerHTML = "";

  const s = pobierz();
  const autorId = s.tozsamosc;
  const miesiac = miesiacTyp === "aktualny" ? _miesiacAktualny() : _miesiacPrzyszly();
  const [r, m] = miesiac.split("-").map(Number);
  const nazwaMies = nazwaMiesiaca(r, m).toUpperCase() + " " + r;

  const baner = document.createElement("div");
  baner.className = "baner-zamiana";
  baner.innerHTML =
    "<div class='baner-naglowek'>" +
    "<div class='baner-tytul'>POTRZEBNA ZAMIANA</div>" +
    "<div class='baner-podpis' id='baner-zamiana-podpis'>" + nazwaMies + "</div>" +
    "</div>";
  kontener.appendChild(baner);

  const pasekPrzyciskow = document.createElement("div");
  pasekPrzyciskow.className = "przyciski-gieldy";

  const btnAktualny = document.createElement("button");
  btnAktualny.id = "btn-gielda-aktualny";
  btnAktualny.className = "btn-gielda" + (miesiacTyp === "aktualny" ? " aktywny" : "");
  btnAktualny.textContent = "POTRZEBNA ZMIANA — AKTUALNY MIESIĄC";
  btnAktualny.addEventListener("click", () => {
    btnAktualny.classList.add("aktywny");
    btnPrzyszly.classList.remove("aktywny");
    renderujGielda(kontener, "aktualny");
  });
  pasekPrzyciskow.appendChild(btnAktualny);

  const btnPrzyszly = document.createElement("button");
  btnPrzyszly.id = "btn-gielda-przyszly";
  btnPrzyszly.className = "btn-gielda" + (miesiacTyp === "przyszly" ? " aktywny" : "");
  btnPrzyszly.textContent = "POTRZEBNA ZMIANA — PRZYSZŁY MIESIĄC";
  btnPrzyszly.addEventListener("click", () => {
    btnPrzyszly.classList.add("aktywny");
    btnAktualny.classList.remove("aktywny");
    renderujGielda(kontener, "przyszly");
  });
  pasekPrzyciskow.appendChild(btnPrzyszly);
  kontener.appendChild(pasekPrzyciskow);

  const lista = document.createElement("div");
  lista.className = "listaprosb";
  lista.id = "listaprosb-gielda";
  kontener.appendChild(lista);

  // Przycisk otwierający dialog giełdy
  const btnOtworz = document.createElement("button");
  btnOtworz.className = "btn btn-glowny";
  btnOtworz.style.width = "100%";
  btnOtworz.style.marginTop = "0.75rem";
  btnOtworz.textContent = "ZŁÓŻ PROŚBĘ O ZMIANĘ (otwórz kalendarz)";
  btnOtworz.addEventListener("click", () => otworzDialogZamiana(miesiacTyp));
  kontener.appendChild(btnOtworz);

  odczytajGielda(miesiac).then(prosby => {
    renderujListeProśb(lista, prosby, autorId, miesiacTyp, miesiac, kontener);
  }).catch(err => {
    lista.innerHTML = "<div class='placeholder'>Błąd ładowania próśb: " + err.message + "</div>";
    toast("blad", err.message);
  });
}

function renderujListeProśb(kontener, prosby, autorId, miesiacTyp, miesiac, kontenerGlowny) {
  kontener.innerHTML = "";

  if (!prosby || prosby.length === 0) {
    kontener.innerHTML = "<div class='placeholder'>Brak próśb zamiany dla tego miesiąca.</div>";
    return;
  }

  prosby.forEach(p => {
    const karta = document.createElement("div");
    karta.className = "karta-prosba" + (p.stan === "oczekuje" ? " nowa" : "");

    const autorNazwa = _nazwaOsoby(p.autor);
    const zmianyHtml = Object.entries(p.zmiany || {}).map(([klucz, z]) => {
      const dzien = _dzienZKlucza(klucz);
      return "<span class='zmiana'>" + dzien + ": <span class='stara'>" + (z.bylo || "—") + "</span> → <span class='nowa'>" + z.kod + "</span></span>";
    }).join("") || "<span class='zmiana stara'>—</span>";

    const opisHtml = p.opis ? ("<div class='karta-opis'>OPIS: " + p.opis + "</div>") : "";

    const czasHtml = formatDaty(p.utworzono || 0);

    let stanClass = "oczekuje";
    let stanTekst = "OCZEKUJE";
    if (p.stan === "przyjeta") { stanClass = "przyjeta"; stanTekst = "PRZYJĘTA"; }
    else if (p.stan === "odrzucona") { stanClass = "odrzucona"; stanTekst = "ODRZUCONA"; }
    else if (p.stan === "wycofana") { stanClass = "wycofana"; stanTekst = "WYCOFANA"; }

    let stanPrzyjalHtml = "";
    if (p.stan === "przyjeta" && p.przyjal) {
      const przyjalNazwa = _nazwaOsoby(p.przyjal);
      const przyjetoTxt = p.przyjeto ? formatDaty(p.przyjeto) : "";
      stanPrzyjalHtml = "<span class='karta-przyjal'>PRZYJĄŁ: " + przyjalNazwa + ", " + przyjetoTxt + "</span>";
    }

    let systemHtml = "";
    if (p.stan === "przyjeta") {
      const zmieniono = p.zmienionoSystem === true;
      const wariantPo = p.wariantPo || "";
      const nazwaW = wariantPo ? nazwaWariantu(wariantPo) : "";
      if (zmieniono) {
        systemHtml = "<span class='karta-system-kolejny karta-system-zmieniony'>SYSTEM ZMIENIONY → " + nazwaW + "</span>";
      } else {
        systemHtml = "<span class='karta-system-kolejny karta-system-bez'>SYSTEM BEZ ZMIAN: " + nazwaW + "</span>";
      }
    }

    let bladHtml = "";
    if (p.stan === "przyjeta" && p.blad) {
      bladHtml = "<button class='btn-gielda-mały btn-przelicz-ponownie' data-id='" + p.id + "'>PRZELICZ PONOWNIE</button>";
    }

    const czyAutor = p.autor === autorId;
    const czyMozeGlosowac = p.stan === "oczekuje" && !czyAutor;
    const czyMozeWycofac = p.stan === "oczekuje" && czyAutor;

    const przyciski = document.createElement("div");
    przyciski.className = "karta-przyciski";

    if (czyMozeGlosowac) {
      const btnPrzyjmij = document.createElement("button");
      btnPrzyjmij.className = "btn-gielda-mały btn-przyjmij";
      btnPrzyjmij.textContent = "PRZYJMUJĘ";
      btnPrzyjmij.addEventListener("click", async () => {
        await obsługaGlos(miesiacTyp, p, "przyjmuje", kontenerGlowny, autorId, miesiac);
      });
      przyciski.appendChild(btnPrzyjmij);

      const btnOdrzuć = document.createElement("button");
      btnOdrzuć.className = "btn-gielda-mały btn-odrzuc";
      btnOdrzuć.textContent = "ODRZUCAM";
      btnOdrzuć.addEventListener("click", async () => {
        await obsługaGlos(miesiacTyp, p, "odrzuca", kontenerGlowny, autorId, miesiac);
      });
      przyciski.appendChild(btnOdrzuć);
    }

    if (czyMozeWycofac) {
      const btnWycofaj = document.createElement("button");
      btnWycofaj.className = "btn-gielda-mały btn-wycofaj";
      btnWycofaj.textContent = "WYCOFAJ";
      btnWycofaj.addEventListener("click", async () => {
        const potwierdzone = await potwierdz("WYCOFANIE PROŚBY", "Czy na pewno chcesz wycofać tę prośbę zamiany?");
        if (!potwierdzone) return;
        try {
          await wycofajProśba(miesiac, p.id, autorId);
          toast("sukces", "Prośba została wycofana");
          renderujGielda(kontenerGlowny, miesiacTyp);
        } catch (err) {
          toast("blad", err.message);
        }
      });
      przyciski.appendChild(btnWycofaj);
    }

    if (p.stan === "przyjeta" && p.blad) {
      const btnPrzelicz = document.createElement("button");
      btnPrzelicz.className = "btn-gielda-mały btn-przelicz-ponownie";
      btnPrzelicz.textContent = "PRZELICZ PONOWNIE";
      btnPrzelicz.dataset.id = p.id;
      btnPrzelicz.addEventListener("click", async () => {
        await obsługaPrzeliczPonownie(miesiacTyp, p, kontenerGlowny, autorId, miesiac);
      });
      przyciski.appendChild(btnPrzelicz);
    }

    karta.innerHTML =
      "<div class='karta-naglowek'>" +
      "<div class='karta-autor'>" + autorNazwa + "</div>" +
      "<div class='karta-miesiac'>" + miesiac + "</div>" +
      "<div class='karta-stan " + stanClass + "'>" + stanTekst + "</div>" +
      "</div>" +
      "<div class='karta-zmiany'>" + zmianyHtml + "</div>" +
      opisHtml +
      "<div class='karta-meta'>" +
      "<span><strong>CZAS:</strong> " + czasHtml + "</span>" +
      "<span>" + stanPrzyjalHtml + "</span>" +
      "<span>" + systemHtml + "</span>" +
      "</div>";

    karta.appendChild(przyciski);
    kontener.appendChild(karta);
  });
}

// Obsługa głosu (przyjmij / odrzuć)
async function obsługaGlos(miesiacTyp, p, decyzja, kontener, autorId, miesiac) {
  const s = pobierz();
  const idOsoby = s.tozsamosc;
  const miesiacVal = miesiacTyp === "aktualny" ? _miesiacAktualny() : _miesiacPrzyszly();

  try {
    const wynik = await oddajGlos(miesiacVal, p.id, idOsoby, decyzja);

    if (wynik.ok && wynik.stan === "przyjeta" && decyzja === "przyjmuje") {
      await obsługaPrzyjęcia(miesiacTyp, p, wynik.przyjal, kontener, autorId, miesiacVal);
    } else {
      toast("sukces", "Głos oddany: " + decyzja);
      renderujGielda(kontener, miesiacTyp);
    }
  } catch (err) {
    toast("blad", err.message);
  }
}

// Obsługa przyjęcia - wywołaj przelicz_grafik lub zapisz zmiany (przyszły)
async function obsługaPrzyjęcia(miesiacTyp, p, przyjalId, kontener, autorId, miesiac) {
  const s = pobierz();

  if (miesiacTyp === "aktualny") {
    if (s.dane && s.dane.etap !== "opublikowany") {
      toast("blad", "Wymagany jest etap opublikowany dla miesiąca aktualnego.");
      renderujGielda(kontener, miesiacTyp);
      return;
    }

    const zamiany = [];
    for (const [klucz, z] of Object.entries(p.zmiany || {})) {
      zamiany.push({
        pracownik: p.autor,
        dzien: _dzienZKlucza(klucz),
        kod: z.kod,
        godziny: z.godziny
      });
    }

    try {
      const odpowiedz = await dbMod.wolajFunkcje({
        miesiac: miesiac,
        kto: s.tozsamosc,
        typ: "zmiana",
        zamiana: { pracownik: p.autor, dzienZ: zamiany[0]?.dzien || null, dzienNa: null, opis: p.opis || "" },
        zamiany: zamiany,
        auto_publikuj: true,
        przyjal: przyjalId
      });

      if (odpowiedz.ok) {
        const wariantPo = odpowiedz.wariantPo || null;
        const zmienionoSystem = !!odpowiedz.zmienionoSystem;
        const przeliczenie = odpowiedz.przeliczenie || null;

        try {
          await dbMod.zapiszWynikZmiany(miesiac, p.id, wariantPo, zmienionoSystem);
        } catch (e) {
          // ignoruj - zapis wyniku nie blokuje UI
        }

        const nazwaW = wariantPo ? nazwaWariantu(wariantPo) : "";
        const msgZmieniono = zmienionoSystem
          ? " SYSTEM ZMIENIONY → " + nazwaW
          : " SYSTEM BEZ ZMIAN: " + nazwaW;
        toast("sukces", "Grafik przeliczony i opublikowany (" + nazwaW + ")." + msgZmieniono);

        invalidateProśbyCache(miesiac);
      } else {
        toast("blad", "Błąd przeliczenia: " + (odpowiedz.error || "nieznany"));
        await oznaczBlad(miesiac, p.id, odpowiedz.error || "Błąd przeliczenia");
      }
    } catch (err) {
      toast("blad", "Błąd wywołania funkcji: " + err.message);
      await oznaczBlad(miesiac, p.id, err.message);
    }
  } else {
    try {
      await zapiszZmianyPrzyszly(p);
      toast("sukces", "Zmiany zapisane w danych autora.");
    } catch (err) {
      toast("blad", err.message);
    }
  }

  renderujGielda(kontener, miesiacTyp);
}

async function oznaczBlad(miesiac, prosbaId, blad) {
  try {
    const mod = await _aktywnyModul();
    if (mod.oznaczBlad) { await mod.oznaczBlad(miesiac, prosbaId, blad); return; }
    const lista = _demoOdczytajGielda(miesiac) || [];
    const idx = lista.findIndex(p => p.id === prosbaId);
    if (idx >= 0) {
      lista[idx].stan = "przyjeta";
      lista[idx].blad = blad;
      _demoZapiszGielda(miesiac, lista);
    }
  } catch (e) {}
}

async function zapiszZmianyPrzyszly(p) {
  const s = pobierz();
  const miesiac = _miesiacPrzyszly();
  const autorId = p.autor;

  return new Promise((resolve, reject) => {
    const mod = _aktywnyModul();
    // _aktywnyModul jest async, więc używamy pobierz() + import dynamiczny
    (async () => {
      const m2 = await _aktywnyModul();
      const unsub = m2.subskrybujMiesiac(miesiac, (dane) => {
        unsub();
        if (!dane) { reject(new Error("Brak danych miesiąca")); return; }

        const kody = { ...(dane.kody || {}) };
        const wolne = { ...(dane.wolne || {}) };
        const d2 = { ...(dane.d2 || {}) };
        const przypiete = { ...(dane.przypiete || {}) };

        const noweKody = { ...(kody[autorId] || {}) };
        const noweWolne = [...(wolne[autorId] || [])];
        const noweD2 = { ...(d2[autorId] || {}) };

        for (const [klucz, z] of Object.entries(p.zmiany || {})) {
          const dzien = _dzienZKlucza(klucz);
          const staryKod = noweKody[klucz]?.kod || null;

          if (staryKod && ["X", "U", "CH"].includes(staryKod)) {
            const wi = noweWolne.indexOf(dzien);
            if (wi >= 0) noweWolne.splice(wi, 1);
          }
          if (staryKod === "Z") { delete noweD2[dzien]; }

          noweKody[klucz] = { kod: z.kod, godziny: z.godziny };

          if (z.kod === "X" || z.kod === "U" || z.kod === "CH") {
            if (!noweWolne.includes(dzien)) noweWolne.push(dzien);
            noweWolne.sort((a, b) => a - b);
          }
          if (z.kod === "Z") {
            noweD2[dzien] = z.godziny || 8;
          }
        }

        kody[autorId] = noweKody;
        wolne[autorId] = noweWolne;
        d2[autorId] = noweD2;
        przypiete[autorId] = przypiete[autorId] || {};

        dbMod.zapiszKody(miesiac, autorId, noweKody)
          .then(() => {
            if (dane.propozycja) {
              return dbMod.wolajFunkcje({
                miesiac: miesiac,
                kto: s.tozsamosc,
                typ: "generuj"
              }).then(() => {
                toast("sukces", "Wygenerowano nową propozycję (zerowano akceptację 5/5).");
              });
            }
            return { ok: true };
          })
          .then(() => resolve({ ok: true }))
          .catch(err => reject(err));
      });
    })().catch(err => reject(err));
  });
}

async function obsługaPrzeliczPonownie(miesiacTyp, p, kontener, autorId, miesiac) {
  const s = pobierz();
  const idOsoby = s.tozsamosc;
  const miesiacVal = miesiacTyp === "aktualny" ? _miesiacAktualny() : _miesiacPrzyszly();

  try {
    const zamiany = [];
    for (const [klucz, z] of Object.entries(p.zmiany || {})) {
      zamiany.push({
        pracownik: p.autor,
        dzien: _dzienZKlucza(klucz),
        kod: z.kod,
        godziny: z.godziny
      });
    }

    const odpowiedz = await dbMod.wolajFunkcje({
      miesiac: miesiacVal,
      kto: idOsoby,
      typ: "zmiana",
      zamiana: { pracownik: p.autor, dzienZ: zamiany[0]?.dzien || null, dzienNa: null, opis: p.opis || "" },
      zamiany: zamiany,
      auto_publikuj: true,
      przyjal: p.przyjal
    });

    if (odpowiedz.ok) {
      toast("sukces", "Przeliczono ponownie pomyślnie.");
      await oznaczBlad(miesiacVal, p.id, null);
    } else {
      toast("blad", "Błąd przeliczenia: " + (odpowiedz.error || "nieznany"));
    }
  } catch (err) {
    toast("blad", "Błąd: " + err.message);
  }

  renderujGielda(kontener, miesiacTyp);
}

// -------------------- Dialog giełdy (pełnoekranowy) --------------------

let _dialogStan = {
  miesiacTyp: "aktualny",
  miesiac: "",
  zaznaczoneDni: {},
  wybranyKod: null
};

export async function otworzDialogZamiana(miesiacTyp) {
  const s = pobierz();
  const dlg = document.getElementById("dlg-zamiana");
  if (!dlg) return;

  _dialogStan.miesiacTyp = miesiacTyp;
  _dialogStan.miesiac = miesiacTyp === "aktualny" ? _miesiacAktualny() : _miesiacPrzyszly();
  _dialogStan.zaznaczoneDni = {};
  _dialogStan.wybranyKod = null;

  const [r, m] = _dialogStan.miesiac.split("-").map(Number);
  const dzisiaj = _dzisiaj();

  if (miesiacTyp === "aktualny") {
    if (!s.dane || s.dane.etap !== "opublikowany") {
      toast("blad", "Wymagany jest etap opublikowany dla miesiąca aktualnego.");
      return;
    }
  }

  const dniWMiesiacu = liczbaDni(r, m);
  const nazwaMies = nazwaMiesiaca(r, m).toUpperCase() + " " + r;

  let html =
    "<div class='dlg-zamiana-okno'>" +
    "<div class='dlg-zamiana-baner'>" +
    "<div class='dlg-zamiana-naglowek'>" +
    "<div class='dlg-zamiana-tytul'>POTRZEBNA ZAMIANA — " + nazwaMies + "</div>" +
    "</div>" +
    "<button class='btn-zamknij-dialog' id='btn-zamknij-zamiana'>ZAMKNIJ</button>" +
    "</div>" +
    "<div class='dlg-zamiana-zawartosc'>";

  if (miesiacTyp === "aktualny") {
    html += "<div class='dlg-zamiana-info'><div class='dlg-zamiana-blokada'>DNI PRZED DZIŚSZYMĄ DATĄ SĄ ZABLOKOWANE</div></div>";
  }

  html += "<div class='kalendarz-gielda'>";
  const dniTyg = ["PN", "WT", "ŚR", "CZW", "PT", "SOB", "ND"];
  for (let i = 0; i < 7; i++) {
    html += "<div class='kal-gielda-naglowek'>" + dniTyg[i] + "</div>";
  }

  const firstDay = new Date(r, m - 1, 1);
  const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;

  for (let i = 0; i < startOffset; i++) {
    html += "<div class='kal-gielda-dzien'></div>";
  }

  const autorId = s.tozsamosc;
  let kodyAutora = {};
  try {
    const mod = await _aktywnyModul();
    const unsub = mod.subskrybujMiesiac(_dialogStan.miesiac, (dane) => {
      unsub();
      if (dane && dane.kody) kodyAutora = dane.kody[autorId] || {};
    });
  } catch (e) {}

  for (let d = 1; d <= dniWMiesiacu; d++) {
    const klucz = kluczDnia(d);
    const dt = new Date(r, m - 1, d);
    const weekend = czyWeekend(r, m, d);
    const swieto = czySwieto(d, []);
    const jestDzisiaj = dt.toDateString() === dzisiaj.toDateString();
    const jestZablokowany = miesiacTyp === "aktualny" && dt < dzisiaj;
    const klasy = ["kal-gielda-dzien"];
    if (jestZablokowany) klasy.push("zablokowany");
    if (jestDzisiaj) klasy.push("dzisiaj");
    if (weekend) klasy.push("weekend");
    if (swieto) klasy.push("swieto");

    const kodKomorka = kodyAutora[klucz];
    const kodTekst = kodKomorka ? (kodKomorka.kod || "") : "";
    const zmienionyKlasa = kodKomorka ? " zmieniony" : "";

    html += "<div class='" + klasy.join(" ") + "' data-dzien='" + d + "' data-klucz='" + klucz + "'>";
    html += "<div class='kal-gielda-numer'>" + d + "</div>";
    if (kodTekst) {
      html += "<div class='kal-gielda-kod" + zmienionyKlasa + "'>" + kodTekst + "</div>";
    }
    html += "<div class='kal-gielda-strzalki' id='strzalki-" + klucz + "'>⇄</div>";
    html += "</div>";
  }

  html += "</div>";

  html += "<div class='paleta-kody' id='paleta-kody-zamiana'>";
  KODY_PALETA.forEach(kod => {
    html += "<button class='btn-kod-paleta' data-kod='" + kod + "'>" + kod + "</button>";
  });
  html += "</div>";

  html += "</div>";

  html +=
    "<div class='dlg-zamiana-stopka'>" +
    "<div class='opis-blok'>" +
    "<div class='opis-etykieta'>OPIS (opcjonalnie)</div>" +
    "<textarea class='opis-pole' id='opis-zamiana' placeholder='Opis prośby…'></textarea>" +
    "</div>" +
    "<div class='przyciski-stopka'>" +
    "<button class='btn btn-ghost' id='btn-zapisz-zamiana'>ZAPISZ PROŚBĘ</button>" +
    "<button class='btn btn-glowny' id='btn-zamknij-zamiana-stopka'>ZAMKNIJ</button>" +
    "</div>" +
    "</div>" +
    "</div>";

  dlg.innerHTML = html;
  dlg.showModal();

  // Zamknięcie
  dlg.querySelector("#btn-zamknij-zamiana").addEventListener("click", () => dlg.close());
  dlg.querySelector("#btn-zamknij-zamiana-stopka").addEventListener("click", () => dlg.close());

  // Klik w dzień kalendarza
  dlg.querySelectorAll(".kal-gielda-dzien:not(.zablokowany)").forEach(el => {
    el.addEventListener("click", () => {
      const klucz = el.dataset.klucz;
      if (!_dialogStan.wybranyKod) {
        toast("info", "Wybierz najpierw kod z palety.");
        return;
      }

      const kodKomorka = kodyAutora[klucz];
      const bylo = kodKomorka ? kodKomorka.kod : null;

      if (_dialogStan.zaznaczoneDni[klucz]) {
        delete _dialogStan.zaznaczoneDni[klucz];
        el.classList.remove("wybrany");
      } else {
        _dialogStan.zaznaczoneDni[klucz] = { kod: _dialogStan.wybranyKod, bylo: bylo };
        el.classList.add("wybrany");
      }
    });
  });

  // Paleta kodów
  dlg.querySelectorAll(".btn-kod-paleta").forEach(el => {
    el.addEventListener("click", () => {
      const kod = el.dataset.kod;
      _dialogStan.wybranyKod = kod;
      dlg.querySelectorAll(".btn-kod-paleta").forEach(b => b.classList.remove("aktywny"));
      el.classList.add("aktywny");
    });
  });

  // Zapisz prośbę
  dlg.querySelector("#btn-zapisz-zamiana").addEventListener("click", async () => {
    if (Object.keys(_dialogStan.zaznaczoneDni).length === 0) {
      toast("info", "Zaznacz przynajmniej jeden dzień.");
      return;
    }

    const opis = dlg.querySelector("#opis-zamiana").value.trim();

    const zmiany = {};
    for (const [klucz, z] of Object.entries(_dialogStan.zaznaczoneDni)) {
      zmiany[klucz] = { kod: z.kod, bylo: z.bylo };
    }

    try {
      const wynik = await zapiszProśba(_dialogStan.miesiac, {
        autor: s.tozsamosc,
        typ: _dialogStan.miesiacTyp,
        zmiany: zmiany,
        opis: opis || null
      });

      await dbMod.wpiszDziennik(_dialogStan.miesiac, {
        kto: s.tozsamosc,
        akcja: "nowa_zamiana",
        opis: "Nowa prośba zamiany: " + Object.keys(zmiany).length + " dni"
      });

      toast("sukces", "Prośba została zapisana.");
      dlg.close();

      // Odśwież listę
      const sekcjaGlowna = document.getElementById("listaprosb-gielda");
      if (sekcjaGlowna) {
        renderujGielda(sekcjaGlowna.parentElement, _dialogStan.miesiacTyp);
      }
    } catch (err) {
      toast("blad", err.message);
    }
  });
}

// -------------------- Znaczniki prośb w kalendarzu / oknie dnia --------------------

let _prośbyCache = {}; // miesiac -> tablica prosb

export async function pobierzProśbyDlaMiesiąca(miesiac) {
  if (_prośbyCache[miesiac]) return _prośbyCache[miesiac];
  try {
    const prosby = await odczytajGielda(miesiac);
    _prośbyCache[miesiac] = prosby.filter(p => p.stan === "oczekuje");
    return _prośbyCache[miesiac];
  } catch (e) {
    _prośbyCache[miesiac] = [];
    return [];
  }
}

export function invalidateProśbyCache(miesiac) {
  delete _prośbyCache[miesiac];
}

// Dodaje znaczniki ⇄ do pigułek osób w oknie dnia
export function dodajZnacznikiDoOknaDnia(miesiac, dzien, autorId) {
  // Wywoływane z calendar.js / edycja.js po renderowaniu okna dnia
  // Znacznik pojawia się na pigułce osoby która ma prośbę w tym dniu
}

// Eksport dla main.js - inicjalizacja obsługi giełdy
export function inicjalizujObsługęGiełdy() {
  const el = {
    btnGielda: document.getElementById("btn-gielda"),
    btnGieldaAktualny: document.getElementById("btn-gielda-aktualny"),
    btnGieldaPrzyszly: document.getElementById("btn-gielda-przyszly"),
    sekcjaZamiana: document.getElementById("sekcja-zamiana"),
    sekcjaZamianaTresc: document.getElementById("listaprosb-gielda")
  };

  if (!el.btnGielda) return;

  el.btnGielda.addEventListener("click", () => {
    el.btnGielda.classList.add("aktywny");
    document.getElementById("btn-grafiki")?.classList.remove("aktywny");
    document.getElementById("btn-archiwum")?.classList.remove("aktywny");

    document.getElementById("kalendarz-container")?.classList.add("hidden");
    document.getElementById("okno-dzien")?.close();

    if (el.sekcjaZamiana) el.sekcjaZamiana.hidden = false;
    renderujGielda(el.sekcjaZamianaTresc || el.sekcjaZamiana, "aktualny");
  });

  // Przyciski w sekcji (aktualny/przyszły) obsługiwane już w renderujGielda
}