// ============================================================
// KONFIGURACJA I STAŁE
// ============================================================

import { firebaseConfig, FUNCTION_URL } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, onValue, set, push, update, remove, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

export const PRACOWNICY = ["Kobieta_1", "Kobieta_2", "Mezczyzna_1", "Mezczyzna_2", "Mezczyzna_3"];
export const LACZENI = ["Kobieta_2", "Mezczyzna_1"];
export const KOBIETY = ["Kobieta_1", "Kobieta_2"];

export const KODY = {
  D:  { kod: "D",  nazwa: "Dzień obj. 1", kolor: "#4f46e5", txtColor: "#1e3a8a", zmiana: "D1",  dostepny: p => true },
  N:  { kod: "N",  nazwa: "Noc obj. 1",    kolor: "#c7d2fe", txtColor: "#1e3a8a", zmiana: "N1",  dostepny: p => !KOBIETY.includes(p) },
  X:  { kod: "X",  nazwa: "Wolne",         kolor: "#e5e7eb", txtColor: "#374151", zmiana: null,  dostepny: p => true },
  U:  { kod: "U",  nazwa: "Urlop",         kolor: "#fef3c7", txtColor: "#92400e", zmiana: null,  dostepny: p => true },
  Z:  { kod: "Z",  nazwa: "Obiekt 2",      kolor: "#d1fae5", txtColor: "#065f46", zmiana: "D2",  dostepny: p => LACZENI.includes(p) },
  CH: { kod: "CH", nazwa: "Chorobowe",     kolor: "#fee2e2", txtColor: "#991b1b", zmiana: null,  dostepny: p => true },
};

export const KODY_LISTA = Object.values(KODY);
export const DNI_TYGODNIA_PL = ["Pn", "Wt", "Śr", "Czw", "Pt", "Sob", "Nd"];
export const MIESIACE_PL = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];

export const AWATAR_COLORS = {
  "Kobieta_1": "#ef4444",
  "Kobieta_2": "#ec4899",
  "Mezczyzna_1": "#3b82f6",
  "Mezczyzna_2": "#10b981",
  "Mezczyzna_3": "#f59e0b",
};

// Stan aplikacji
let appInst, dbRef, osoba = null, miesiac = null, etapa = "zbieranie";
let refMiesiacUnsub = null;
let connectedRef = null;
let connectedUnsub = null;
let jestPolaczony = false;
let configBlad = null;
let ostatniBlad = null;

// Stan lokalny (edycja robocza): {pracownik: {dXX: {kod, godziny?}}}
let lokalneKody = {};
let pędzelKod = null;

function terazTs() { return Date.now(); }
function plDate(ts) { return new Date(ts).toLocaleString("pl-PL"); }
function kluczDnia(d) { return `d${String(d).padStart(2, "0")}`; }
function liczbaDnia(klucz) { return Number(klucz.replace("d", "")); }
function miesiacDni(rok, m) { return new Date(rok, m, 0).getDate(); }
function nazwaMiesiacaPL(m) { return MIESIACE_PL[m - 1]; }
function nazwaDniaTygodnia(rok, m, d) {
  const dt = new Date(rok, m - 1, d);
  return DNI_TYGODNIA_PL[dt.getDay()];
}
function jestWeekend(rok, m, d) {
  const dt = new Date(rok, m - 1, d);
  const w = dt.getDay();
  return w === 6 || w === 0;
}
function jestDzisiaj(rok, m, d) {
  const teraz = new Date();
  return teraz.getFullYear() === rok && teraz.getMonth() + 1 === m && teraz.getDate() === d;
}
function formatMiesiacInput(rok, m) {
  return `${rok}-${String(m).padStart(2, "0")}`;
}
function parseMiesiac(miesiacStr) {
  const [r, mm] = miesiacStr.split("-").map(Number);
  return { rok: r, m: mm };
}
function nastepnyMiesiac() {
  const teraz = new Date();
  return new Date(teraz.getFullYear(), teraz.getMonth() + 1, 1);
}

// ============================================================
// NARZĘDZIA UI
// ============================================================

function el(id) { return document.getElementById(id); }

function toast(tekst, typ = "błąd", czas = 5000) {
  const kontener = el("toastContainer");
  if (!kontener) return;
  const toastEl = document.createElement("div");
  toastEl.className = `toast ${typ}`;
  let ikonaSvg = "";
  if (typ === "sukces") ikonaSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  else if (typ === "błąd") ikonaSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>';
  else ikonaSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 16h-1v-4h-1v1h-5v-4h1v4h-1v2h5v-2h2z" fill="#fff"/></svg>';
  toastEl.innerHTML = ikonaSvg + `<span>${tekst}</span>`;
  kontener.appendChild(toastEl);
  setTimeout(() => {
    toastEl.style.opacity = "0";
    setTimeout(() => toastEl.remove(), 300);
  }, czas);
  console.error(`[${typ.toUpperCase()}] ${tekst}`);
  ostatniBlad = { tekst, typ, czas: terazTs() };
  zaktualizujDiagnostykę();
}

function pokazBanerConfig() {
  const baner = el("banerConfig");
  const szczegoly = el("banerConfigSzczegoly");
  let brakujace = [];
  if (!firebaseConfig) brakujace.push("firebaseConfig");
  else {
    if (!firebaseConfig.apiKey || firebaseConfig.apiKey.includes("TWOJ") || firebaseConfig.apiKey.includes("YOUR")) brakujace.push("apiKey");
    if (!firebaseConfig.databaseURL || firebaseConfig.databaseURL.includes("TWOJ") || firebaseConfig.databaseURL.includes("YOUR")) brakujace.push("databaseURL");
  }
  if (!FUNCTION_URL || FUNCTION_URL.includes("TWOJ") || FUNCTION_URL.includes("YOUR") || FUNCTION_URL === "") brakujace.push("FUNCTION_URL");
  if (brakujace.length > 0) {
    configBlad = brakujace;
    baner.classList.remove("ukryty");
    szczegoly.textContent = "Brakujące pola: " + brakujace.join(", ");
    return false;
  }
  configBlad = null;
  baner.classList.add("ukryty");
  return true;
}

function konfiguracjaPoprawna() {
  if (!firebaseConfig) return false;
  const wymagane = ["apiKey", "authDomain", "databaseURL", "projectId", "appId"];
  for (const k of wymagane) {
    const v = firebaseConfig[k];
    if (!v || v.includes("TWOJ") || v.includes("YOUR") || v === "") return false;
  }
  if (!FUNCTION_URL || FUNCTION_URL.includes("TWOJ") || FUNCTION_URL.includes("YOUR") || FUNCTION_URL === "") return false;
  return true;
}

function ustawEtab(etap) {
  etapa = etap;
  document.querySelectorAll("#stepper .krok").forEach(k => {
    k.classList.remove("active", "completed");
    const krok = k.dataset.krok;
    if (krok === etap) k.classList.add("active");
  });
  const pasekPędzla = el("pasekPędzla");
  if (pasekPędzla) {
    if (etap === "zbieranie") pasekPędzla.classList.remove("ukryty");
    else pasekPędzla.classList.add("ukryty");
  }
  const etykieta = el("etykietaTrybEdycji");
  if (etykieta) {
    if (etap === "opublikowany") {
      etykieta.textContent = "Tryb tylko do odczytu – grafik opublikowany";
      etykieta.className = "etykieta-tryb tryb-zablokowany";
    } else if (etap === "propozycja") {
      etykieta.textContent = "Etap propozycji";
      etykieta.className = "etykieta-tryb tryb-propozycja";
    } else {
      etykieta.textContent = "Zbieranie dni na następny miesiąc";
      etykieta.className = "etykieta-tryb";
    }
  }
}

function zaktualizujDiagnostykę() {
  const diagConfig = el("diagConfig");
  const diagBaza = el("diagBaza");
  const diagFunctionUrl = el("diagFunctionUrl");
  const diagTozsamosc = el("diagTozsamosc");
  const diagMiesiac = el("diagMiesiac");
  const diagOstatniBlad = el("diagOstatniBlad");
  if (diagConfig) {
    diagConfig.textContent = configBlad ? "BŁĄD: " + configBlad.join(", ") : "OK";
    diagConfig.className = configBlad ? "błąd" : "sukces";
  }
  if (diagBaza) {
    diagBaza.textContent = jestPolaczony ? "Połączono" : "Rozłączono";
    diagBaza.className = jestPolaczony ? "sukces" : "błąd";
  }
  if (diagFunctionUrl) {
    diagFunctionUrl.textContent = konfiguracjaPoprawna() ? "Ustawiony" : "NIEUSTAWIONY";
    diagFunctionUrl.className = konfiguracjaPoprawna() ? "sukces" : "błąd";
  }
  if (diagTozsamosc) diagTozsamosc.textContent = osoba || "— nie wybrano —";
  if (diagMiesiac) diagMiesiac.textContent = miesiac || "—";
  if (diagOstatniBlad) diagOstatniBlad.textContent = ostatniBlad ? `${ostatniBlad.tekst}` : "—";
}

// ============================================================
// FIREBASE
// ============================================================

async function initFirebase() {
  if (!konfiguracjaPoprawna()) {
    pokazBanerConfig();
    return false;
  }
  try {
    appInst = initializeApp(firebaseConfig);
    dbRef = getDatabase(appInst);

    connectedRef = ref(dbRef, ".info/connected");
    connectedUnsub = onValue(connectedRef, snap => {
      jestPolaczony = snap.val() === true;
      const kropka = el("kropkaPolaczenia");
      const etykieta = el("etykietaPolaczenie");
      if (kropka) kropka.className = "kropka " + (jestPolaczony ? "online" : "offline");
      if (etykieta) etykieta.textContent = jestPolaczony ? "Połączono" : "Rozłączono";
      zaktualizujDiagnostykę();
    });

    if (miesiac) podpiąćNasłuchMiesiąc(miesiac);

    zaktualizujDiagnostykę();
    return true;
  } catch (e) {
    console.error("Błąd inicjalizacji Firebase:", e);
    toast("Błąd inicjalizacji Firebase: " + e.message, "błąd");
    return false;
  }
}

function podpiąćNasłuchMiesiąc(miesiacStr) {
  if (refMiesiacUnsub) { refMiesiacUnsub(); refMiesiacUnsub = null; }
  try {
    const r = ref(dbRef, `miesiace/${miesiacStr}`);
    refMiesiacUnsub = onValue(r, snap => {
      const dane = snap.val() || {};
      obsługaDanychMiesiąca(dane);
    }, err => {
      console.error("Błąd nasłuchu miesiąca:", err);
      toast("Błąd połączenia z bazą: " + err.message, "błąd");
    });
  } catch (e) {
    console.error("Błąd podpinania nasłuchu:", e);
  }
}

function obsługaDanychMiesiąca(dane) {
  const etap = dane.etap || "zbieranie";
  ustawEtab(etap);

  const ostatnia = dane.ostatniaZmiana || {};
  const baner = el("banerOstatniaZmiana");
  const tekstBaner = el("tekstOstatniaZmiana");
  if (baner && tekstBaner) {
    if (ostatnia.kto) {
      baner.classList.remove("ukryty");
      tekstBaner.textContent = `Ostatnia zmiana: ${ostatnia.kto}, ${plDate(ostatnia.kiedy)} – ${ostatnia.opis || ""}`;
    } else {
      baner.classList.add("ukryty");
    }
  }

  const status = dane.status || {};
  const wskStatus = el("statusStan");
  const komunikatStatus = el("statusKomunikat");
  if (wskStatus) {
    wskStatus.textContent = status.stan || "—";
    wskStatus.className = "status-wartosc " + (status.stan || "brak");
  }
  if (komunikatStatus) komunikatStatus.textContent = status.komunikat || "";

  const aktywnyTab = document.querySelector("#tabs .tab.aktywny");
  const tabId = aktywnyTab ? aktywnyTab.dataset.tab : "grafik";

  if (tabId === "mojedni" && osoba) renderujKalendarzMojeDni(dane);
  else if (tabId === "grafik") renderujGrafik(dane);
  else if (tabId === "dziennik") renderujDziennik(dane);
  else if (tabId === "archiwum") renderujArchiwumLista(dane);

  zaktualizujDiagnostykę();
}

function zapiszDziennik(akcja, opis) {
  if (!dbRef || !miesiac || !osoba) return Promise.resolve();
  return push(ref(dbRef, `miesiace/${miesiac}/dziennik`), {
    kto: osoba, kiedy: terazTs(), akcja, opis,
  });
}

// ============================================================
// RENDER KALENDARZA
// ============================================================

function avatarDlaOsoby(p) {
  const kolor = AWATAR_COLORS[p] || "#64748b";
  const inicjały = p.split("_").map(w => w[0]).join("").toUpperCase();
  return `<span class="awatar-wiersz" style="background:${kolor}">${inicjały}</span>`;
}

function pigułkaHTML(kod, godziny) {
  const k = KODY[kod];
  if (!k) return `<span class="pigułka pusta">—</span>`;
  const godz = godziny ? `<span class="godziny">${godziny}h</span>` : "";
  return `<span class="pigułka" style="background:${k.kolor};color:${k.txtColor}" title="${k.nazwa}">${kod}${godz}</span>`;
}

function renderKalendarz(kontenerId, opcje) {
  const {
    dane,
    edytowalnyPracownik,
    porownajZ,
    swieta = [],
    miesiacStr,
    trybTylkoOdczytu = false,
  } = opcje;

  const kontener = el(kontenerId);
  if (!kontener) return;
  kontener.innerHTML = "";

  const { rok, m } = parseMiesiac(miesiacStr);
  const n = miesiacDni(rok, m);
  const dzisRok = new Date().getFullYear();
  const dzisMies = new Date().getMonth() + 1;
  const dzisDzień = new Date().getDate();

  const siatka = document.createElement("div");
  siatka.className = "siatka-kalendarza";

  for (let i = 0; i < 7; i++) {
    const nag = document.createElement("div");
    nag.className = "naglowek-dnia";
    nag.textContent = DNI_TYGODNIA_PL[i];
    siatka.appendChild(nag);
  }

  const pierwszy = new Date(rok, m - 1, 1);
  const startOffset = (pierwszy.getDay() + 6) % 7;

  let numerDnia = 1 - startOffset;
  const totalKomórek = 42;

  for (let i = 0; i < totalKomórek; i++) {
    const komorka = document.createElement("div");
    komorka.className = "komorka-dnia";

    if (numerDnia < 1 || numerDnia > n) {
      komorka.classList.add("poza");
      siatka.appendChild(komorka);
      numerDnia++;
      continue;
    }

    const weekend = jestWeekend(rok, m, numerDnia);
    const swieto = swieta.includes(numerDnia);
    const dzis = dzisRok === rok && dzisMies === m && dzisDzień === numerDnia;

    if (weekend) komorka.classList.add(numerDnia % 7 === 6 ? "sobota" : "niedziela");
    if (swieto) komorka.classList.add("swieto");
    if (dzis) komorka.classList.add("dzis");

    const numer = document.createElement("div");
    numer.className = "numer-dnia";
    numer.textContent = numerDnia;
    komorka.appendChild(numer);

    PRACOWNICY.forEach(p => {
      const wiersz = document.createElement("div");
      wiersz.className = "wiersz-pracownika";
      const awatar = document.createElement("span");
      awatar.className = "awatar-wiersz";
      awatar.style.background = AWATAR_COLORS[p] || "#64748b";
      awatar.textContent = p.split("_").map(w => w[0]).join("").toUpperCase();
      wiersz.appendChild(awatar);

      const klucz = kluczDnia(numerDnia);
      let wpis = null;
      if (dane && dane[p] && dane[p][klucz]) {
        wpis = dane[p][klucz];
      } else if (lokalneKody && lokalneKody[p] && lokalneKody[p][klucz]) {
        wpis = lokalneKody[p][klucz];
      }

      const pigułka = document.createElement("span");
      if (wpis) {
        pigułka.innerHTML = pigułkaHTML(wpis.kod, wpis.godziny);
      } else {
        pigułka.innerHTML = pigułkaHTML("X", null);
        pigułka.style.opacity = "0.3";
      }
      pigułka.className = wpis ? "pigułka" : "pigułka pusta";

      const moznaKliknąć = !trybTylkoOdczytu &&
        edytowalnyPracownik === p &&
        etapa !== "opublikowany";

      if (moznaKliknąć) {
        komorka.classList.add("editable");
        wiersz.style.cursor = "pointer";
        komorka.setAttribute("role", "gridcell");
        komorka.setAttribute("aria-label", `${p}, ${numerDnia} ${nazwaMiesiacaPL(m)} ${rok}, kod ${wpis ? wpis.kod : "brak"}`);
        komorka.tabIndex = 0;
        const otwórzPaletę = () => otwórzPaletęKodów(komorka, p, numerDnia, klucz);
        wiersz.addEventListener("click", (e) => { e.stopPropagation(); otwórzPaletę(); });
        komorka.addEventListener("click", otwórzPaletę);
        komorka.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); otwórzPaletę(); }
        });
      }

      if (osoba && p === osoba) komorka.classList.add("wlasciciel");

      wiersz.appendChild(pigułka);
      komorka.appendChild(wiersz);
    });

    siatka.appendChild(komorka);
    numerDnia++;
  }

  kontener.appendChild(siatka);
}

// Stare render() zastąpione nowymi rendererami (renderujKalendarzMojeDni, renderujGrafik)

// renderEtap zastąpione przez obsługęDanychMiesiąca + renderujGrafik/renderujKalendarzMojeDni
// renderD2Pole, kliknijDzien, toggleWolne, zapiszD2Dnia, zapiszMojeDni, zapiszUstawienia zastąpione nową logiką lokalnych kodów i zapisu

// renderTabela zastąpione przez renderKalendarz + tabela-grafik w CSS
// renderPropozycja zastąpione przez renderujGrafik + renderWarianty

// zaglosuj, przeliczGrafik zastąpione przez nowe wersje w renderPasekAkceptacji i eventach init

// opublikujJesliWszystkie, zapiszDziennik(stare), przeliczZmiane zastąpione nowymi wersjami z obsługą błędów i toastami

// renderDziennik, renderArchiwumMiesiace, renderArchiwumLista, renderZmianaPracownicy zastąpione nowymi wersjami (patrz poniżej)

// ============================================================
// WIDOK: DZIENNIK
// ============================================================

function renderDziennik(dane) {
  const lista = el("listaDziennik");
  if (!lista) return;
  lista.innerHTML = "";
  const dziennik = dane && dane.dziennik ? dane.dziennik : {};
  const wpisy = Object.entries(dziennik).sort((a, b) => b[1].kiedy - a[1].kiedy).slice(0, 50);
  wpisy.forEach(([id, w]) => {
    const div = document.createElement("div"); div.className = "wpis-dziennik";
    const awatar = document.createElement("div");
    awatar.className = "wpis-awatar";
    awatar.style.background = AWATAR_COLORS[w.kto] || "#64748b";
    awatar.textContent = w.kto.split("_").map(x => x[0]).join("").toUpperCase();
    const tresc = document.createElement("div"); tresc.className = "wpis-tresc";
    const kto = document.createElement("div"); kto.className = "wpis-kto"; kto.textContent = w.kto;
    const akcja = document.createElement("div"); akcja.className = "wpis-akcja"; akcja.textContent = w.akcja;
    const opis = document.createElement("div"); opis.className = "wpis-opis"; opis.textContent = w.opis;
    const kiedy = document.createElement("div"); kiedy.className = "wpis-kiedy"; kiedy.textContent = plDate(w.kiedy);
    tresc.appendChild(kto); tresc.appendChild(akcja); tresc.appendChild(opis); tresc.appendChild(kiedy);
    div.appendChild(awatar); div.appendChild(tresc);
    lista.appendChild(div);
  });
}

// ============================================================
// WIDOK: ARCHIWUM
// ============================================================

function renderArchiwumMiesiace() {
  const sel = el("archMiesiac");
  if (!sel) return;
  const teraz = new Date();
  for (let r = teraz.getFullYear() - 1; r <= teraz.getFullYear() + 1; r++) {
    for (let mm = 1; mm <= 12; mm++) {
      const m = String(mm).padStart(2, "0");
      const o = document.createElement("option"); o.value = `${r}-${m}`; o.textContent = `${nazwaMiesiacaPL(mm)} ${r}`;
      sel.appendChild(o);
    }
  }
  sel.value = miesiac;
  sel.addEventListener("change", () => { renderArchiwumLista({}); });
}

function renderArchiwumLista(dane) {
  const lista = el("listaArchiwum");
  const podglad = el("podgladArchiwum");
  if (!lista) return;
  lista.innerHTML = ""; podglad.innerHTML = "";
  const m = el("archMiesiac") ? el("archMiesiac").value : miesiac;
  if (!dbRef) return;
  onValue(ref(dbRef, `archiwum/${m}`), snap => {
    const arch = snap.val() || {};
    Object.entries(arch).forEach(([id, a]) => {
      const div = document.createElement("div"); div.className = "karta-archiwum";
      const h4 = document.createElement("h4"); h4.textContent = `Wersja ${a.wersja} · ${a.wariant === "1na1" ? "1na1" : "2na2"}`;
      const meta = document.createElement("div"); meta.className = "meta";
      meta.textContent = `wywołał: ${a.kto} · opublikował: ${a.opublikowal} · ${plDate(a.zapisano)}`;
      const opis = document.createElement("div"); opis.textContent = a.opis;
      const zatw = document.createElement("div");
      zatw.textContent = "Zatwierdzili: " + Object.entries(a.zatwierdzili || {}).map(([p, t]) => `${p}(${plDate(t)})`).join(", ");
      div.appendChild(h4); div.appendChild(meta); div.appendChild(opis); div.appendChild(zatw);
      div.onclick = () => {
        podglad.innerHTML = "";
        const h = document.createElement("h3"); h.textContent = `Podgląd: wersja ${a.wersja} (${a.wariant})`; podglad.appendChild(h);
        renderArchiwumWersja(podglad, a);
      };
      lista.appendChild(div);
    });
  });
}

// ============================================================
// WIDOK: ZMIANA W TRAKCIE MIESIĄCA
// ============================================================

function renderZmianaPracownicy() {
  const sel = el("zmPracownik");
  if (!sel) return;
  PRACOWNICY.forEach(p => { const o = document.createElement("option"); o.value = p; o.textContent = p; sel.appendChild(o); });
}

  const stara = document.querySelector(".paleta-kodów");
  if (stara) stara.remove();
  const paleta = document.createElement("div");
  paleta.className = "paleta-kodów";
  paleta.style.cssText = "position:absolute;zIndex:50;background:var(--bg-card);border:1px solid var(--border);borderRadius:10px;padding:12px;boxShadow:var(--shadow);minWidth:140px;";
  const tytul = document.createElement("div");
  tytul.textContent = `${pracownik} – dzień ${dzien}`;
  tytul.style.cssText = "fontWeight:600;marginBottom:8px;color:var(--text);";
  paleta.appendChild(tytul);
  const przyciski = document.createElement("div");
  przyciski.style.cssText = "display:flex;flexWrap:wrap;gap:6px;";
  KODY_LISTA.forEach(k => {
    const btn = document.createElement("button");
    btn.textContent = k.kod;
    btn.className = "pędzel-btn";
    if (!k.dostepny(pracownik)) {
      btn.className = "pędzel-btn niedostepny";
      btn.disabled = true;
      btn.title = `Niedostępny dla ${pracownik}`;
    } else {
      btn.title = k.nazwa;
      btn.addEventListener("click", () => {
        const godz = k.zmiana === "D2" ? (dzien % 7 === 1 ? 12 : 8) : null;
        ustawKodLokalnie(pracownik, klucz, k.kod, godz);
        if (opcjeCache.miesiacStr) renderKalendarz(opcjeCache.kontenerId, opcjeCache);
        paleta.remove();
      });
    }
    przyciski.appendChild(btn);
  });
  const btnWyczyść = document.createElement("button");
  btnWyczyść.textContent = "Wyczyść";
  btnWyczyść.className = "pędzel-btn btn-wyczysc";
  btnWyczyść.addEventListener("click", () => {
    ustawKodLokalnie(pracownik, klucz, null, null);
    if (opcjeCache.miesiacStr) renderKalendarz(opcjeCache.kontenerId, opcjeCache);
    paleta.remove();
  });
  przyciski.appendChild(btnWyczyść);
  paleta.appendChild(przyciski);
  const rect = komorka.getBoundingClientRect();
  paleta.style.left = rect.left + "px";
  paleta.style.top = (rect.bottom + 6) + "px";
  document.body.appendChild(paleta);
  const zamknij = (e) => { if (!paleta.contains(e.target)) { paleta.remove(); document.removeEventListener("click", zamknij); } };
  setTimeout(() => document.addEventListener("click", zamknij), 50);
}

function ustawKodLokalnie(pracownik, klucz, kod, godziny) {
  if (!lokalneKody[pracownik]) lokalneKody[pracownik] = {};
  if (kod === null) delete lokalneKody[pracownik][klucz];
  else lokalneKody[pracownik][klucz] = { kod, godziny };
}

function normalizujKodyZFirebase(dane) {
  const kody = {};
  PRACOWNICY.forEach(p => { kody[p] = {}; });
  if (dane && dane.kody) {
    Object.keys(dane.kody).forEach(p => {
      if (dane.kody[p]) Object.keys(dane.kody[p]).forEach(d => {
        kody[p][d] = dane.kody[p][d];
      });
    });
  }
  return kody;
}

function normalizujSwieta(dane) {
  if (dane && dane.ustawienia && dane.ustawienia.swieta) {
    const v = dane.ustawienia.swieta;
    if (Array.isArray(v)) return v.filter(x => x != null).map(Number);
    if (typeof v === "object") return Object.keys(v).map(Number);
  }
  return [];
}

function renderujKalendarzMojeDni(dane) {
  if (!osoba) return;
  const panel = el("panelMojeDni");
  if (!panel) return;
  const kody = normalizujKodyZFirebase(dane);
  const swieta = normalizujSwieta(dane);
  const pasekPędzla = el("pasekPędzla");
  if (pasekPędzla) {
    if (etapa === "zbieranie") pasekPędzla.classList.remove("ukryty");
    else pasekPędzla.classList.add("ukryty");
  }
  const etykieta = el("etykietaTrybEdycji");
  if (etykieta) {
    if (etapa === "opublikowany") {
      etykieta.textContent = "Tryb tylko do odczytu – grafik opublikowany";
      etykieta.className = "etykieta-tryb tryb-zablokowany";
    } else {
      etykieta.textContent = "Zbieranie dni na następny miesiąc";
      etykieta.className = "etykieta-tryb";
    }
  }
  opcjeCache = {
    kontenerId: "kalendarzMojeDni",
    dane: kody,
    edytowalnyPracownik: osoba,
    swieta,
    miesiacStr: miesiac,
    trybTylkoOdczytu: etapa === "opublikowany",
  };
  renderKalendarz("kalendarzMojeDni", opcjeCache);
  const legenda = el("legendyKodow");
  if (legenda) {
    legenda.innerHTML = "";
    const title = document.createElement("div");
    title.textContent = "Legenda kodów:";
    title.style.cssText = "fontWeight:600;marginBottom:6px;color:var(--text-muted);fontSize:0.85rem;";
    legenda.appendChild(title);
    const row = document.createElement("div");
    row.style.cssText = "display:flex;flexWrap:wrap;gap:12px;fontSize:0.85rem;";
    KODY_LISTA.forEach(k => {
      const item = document.createElement("div");
      item.style.cssText = "display:flex;alignItems:center;gap:6px;";
      item.innerHTML = `<span style="width:16px;height:16px;borderRadius:4px;background:${k.kolor};color:${k.txtColor};display:inline-flex;alignItems:center;justifyCenter:center;fontSize:0.7rem;fontWeight:700">${k.kod}</span><span>${k.nazwa}</span>`;
      row.appendChild(item);
    });
    legenda.appendChild(row);
  }
  const licznik = el("licznikDni");
  if (licznik) {
    let wolneCount = 0, przypieteCount = 0, zDni = 0, zGodziny = 0;
    Object.values(kody[osoba] || {}).forEach(w => {
      if (w.kod === "X" || w.kod === "U" || w.kod === "CH") wolneCount++;
      if (w.kod === "D" || w.kod === "N") przypieteCount++;
      if (w.kod === "Z") { zDni++; zGodziny += w.godziny || 0; }
    });
    licznik.innerHTML = `
      <div class="licznik-item"><span>Wolne (X/U/CH):</span> <span class="licznik-wartosc">${wolneCount}</span></div>
      <div class="licznik-item"><span>Przycięte (D/N):</span> <span class="licznik-wartosc">${przypieteCount}</span></div>
      <div class="licznik-item"><span>Obiekt 2 (Z):</span> <span class="licznik-wartosc">${zDni} dni, ${zGodziny}h</span></div>
    `;
  }
}

function renderujGrafik(dane) {
  const kontener = el("zawartoscGrafik");
  if (!kontener) return;
  kontener.innerHTML = "";
  const prop = dane && dane.propozycja ? dane.propozycja : {};
  const etap = dane.etap || "zbieranie";
  const wersja = prop.wersja || 0;
  const selektor = el("selektorWersji");
  if (selektor) {
    selektor.innerHTML = "";
    const btnProp = document.createElement("button");
    btnProp.textContent = `Propozycja (v${wersja})`;
    btnProp.className = "aktywny";
    btnProp.onclick = () => {
      document.querySelectorAll("#selektorWersji button").forEach(b => b.classList.remove("aktywny"));
      btnProp.classList.add("aktywny");
      renderWarianty(kontener, dane, "1na1");
    };
    selektor.appendChild(btnProp);
    const btnOpub = document.createElement("button");
    btnOpub.textContent = "Aktualny (opublikowany)";
    btnOpub.onclick = () => {
      document.querySelectorAll("#selektorWersji button").forEach(b => b.classList.remove("aktywny"));
      btnOpub.classList.add("aktywny");
      renderOpublikowany(kontener, dane);
    };
    selektor.appendChild(btnOpub);
    const btnPoprz = document.createElement("button");
    btnPoprz.textContent = "Poprzednia wersja";
    btnPoprz.onclick = () => {
      document.querySelectorAll("#selektorWersji button").forEach(b => b.classList.remove("aktywny"));
      btnPoprz.classList.add("aktywny");
      renderPoprzedniaWersja(kontener, dane);
    };
    selektor.appendChild(btnPoprz);
  }
  const zakladki = el("zakladkiWariantow");
  if (zakladki) {
    const warianty = prop.warianty || {};
    if (etap === "propozycja" && Object.keys(warianty).length > 0) {
      zakladki.classList.remove("ukryty");
      zakladki.innerHTML = "";
      ["1na1", "2na2"].forEach(w => {
        const b = document.createElement("button");
        b.textContent = w === "1na1" ? "1 dzień pracy / 1 wolny" : "2 dni pracy / 2 wolne";
        b.className = "zakladka-wariant" + (w === "1na1" ? " aktywny" : "");
        b.onclick = () => {
          document.querySelectorAll(".zakladka-wariant").forEach(x => x.classList.remove("aktywny"));
          b.classList.add("aktywny");
          renderWarianty(kontener, dane, w);
        };
        zakladki.appendChild(b);
      });
    } else {
      zakladki.classList.add("ukryty");
    }
  }
  if (etap === "propozycja") renderWarianty(kontener, dane, "1na1");
  else if (etap === "opublikowany") renderOpublikowany(kontener, dane);
  else {
    kontener.innerHTML = `<div class="stan-pusty"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="#cbd5e1" stroke-width="2"/><path d="M32 18v10M22 32h10" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/></svg><h3>Brak grafiku na ten miesiąc</h3><p>Wygeneruj propozycję grafików, aby rozpocząć.</p></div>`;
  }
}

function renderWarianty(kontener, dane, wariant) {
  kontener.innerHTML = "";
  const prop = dane && dane.propozycja ? dane.propozycja : {};
  const v = prop.warianty && prop.warianty[wariant] ? prop.warianty[wariant] : { ok: false, grafik: {}, sumyGodzin: {}, komunikat: "brak danych" };

  const nag = document.createElement("div");
  nag.style.cssText = "display:flex;justifyContent:space-between;alignItems:center;marginBottom:8px;";
  const tytul = document.createElement("strong");
  tytul.textContent = wariant === "1na1" ? "1 dzień pracy / 1 wolny" : "2 dni pracy / 2 wolne";
  nag.appendChild(tytul);
  const status = document.createElement("span");
  status.textContent = v.ok ? "wykonalny" : "NIEWYKONALNY";
  status.style.cssText = `color:${v.ok ? "var(--success)" : "var(--error)"};fontWeight:600;`;
  nag.appendChild(status);
  kontener.appendChild(nag);

  if (v.komunikat) {
    const kom = document.createElement("div");
    kom.textContent = v.komunikat;
    kom.style.cssText = "color:var(--error);marginBottom:8px;fontSize:0.85rem;";
    kontener.appendChild(kom);
  }

  const kodyWariant = {};
  PRACOWNICY.forEach(p => { kodyWariant[p] = {}; });
  const grafik = v.grafik || {};
  const swieta = normalizujSwieta(dane);
  Object.keys(grafik).forEach(p => {
    Object.keys(grafik[p] || {}).forEach(d => {
      const zmiana = grafik[p][d];
      let kod = "X", godziny = null;
      if (zmiana === "D1") kod = "D";
      else if (zmiana === "N1") kod = "N";
      else if (zmiana === "D2") { kod = "Z"; godziny = (dane && dane.d2 && dane.d2[p] && dane.d2[p][d]) ? dane.d2[p][d] : null; }
      else if (zmiana === "OFF") kod = "X";
      const daneOsoby = dane && dane.kody && dane.kody[p] && dane.kody[p][d];
      if (daneOsoby && (daneOsoby.kod === "U" || daneOsoby.kod === "CH")) kod = daneOsoby.kod;
      kodyWariant[p][d] = { kod, godziny };
    });
  });

  opcjeCache = {
    kontenerId: "zawartoscGrafik",
    dane: kodyWariant,
    edytowalnyPracownik: null,
    swieta,
    miesiacStr: miesiac,
    trybTylkoOdczytu: true,
  };
  renderKalendarz("zawartoscGrafik", opcjeCache);

  const podsumowanie = el("podsumowanieGodzin");
  if (podsumowanie) {
    podsumowanie.classList.remove("ukryty");
    podsumowanie.innerHTML = "";
    const tabla = document.createElement("table");
    tabla.className = "tabela-grafik";
    const thead = document.createElement("thead");
    const trh = document.createElement("tr");
    ["Pracownik", "Obj. 1 h", "Obj. 2 h", "Razem", "Cel obj. 1", "Nadgodziny"].forEach(txt => {
      const th = document.createElement("th"); th.textContent = txt; trh.appendChild(th);
    });
    thead.appendChild(trh);
    tabla.appendChild(thead);
    const tbody = document.createElement("tbody");
    PRACOWNICY.forEach(p => {
      const tr = document.createElement("tr");
      const tdNazwa = document.createElement("td"); tdNazwa.className = "nazwa"; tdNazwa.textContent = p; tr.appendChild(tdNazwa);
      const s = v.sumyGodzin && v.sumyGodzin[p] ? v.sumyGodzin[p] : {};
      const o1 = s.obiekt1 || 0;
      const o2 = s.obiekt2 || 0;
      const razem = s.razem || 0;
      const cel = s.cel1 || 0;
      const nad = s.nadgodziny || 0;
      [o1, o2, razem, cel, nad].forEach((val, idx) => {
        const td = document.createElement("td");
        td.textContent = val;
        if (idx === 3) td.className = o1 === cel ? "cel-ok" : (o1 < cel ? "cel-niedobor" : "cel-nadgodziny");
        if (idx === 4) td.className = nad > 0 ? "cel-nadgodziny" : "cel-ok";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    tabla.appendChild(tbody);
    podsumowanie.appendChild(tabla);
  }

  const pasekAkceptacji = el("pasekAkceptacji");
  if (pasekAkceptacji) {
    const etap = dane.etap || "zbieranie";
    if (etap === "propozycja") {
      pasekAkceptacji.classList.remove("ukryty");
      renderPasekAkceptacji(pasekAkceptacji, dane, wariant);
    } else {
      pasekAkceptacji.classList.add("ukryty");
    }
  }
}

function renderPasekAkceptacji(kontener, dane, wariant) {
  kontener.innerHTML = "";
  const zatw = dane && dane.zatwierdzenia ? dane.zatwierdzenia : {};
  const prop = dane && dane.propozycja ? dane.propozycja : {};
  const wersja = prop.wersja || 0;

  const h3 = document.createElement("h3");
  h3.textContent = `Akceptacja wariantu ${wariant === "1na1" ? "1na1" : "2na2"} (v${wersja})`;
  kontener.appendChild(h3);

  const wiersz = document.createElement("div");
  wiersz.className = "akceptacje-wiersz";
  PRACOWNICY.forEach(p => {
    const div = document.createElement("div");
    div.style.cssText = "display:flex;alignItems:center;gap:6px;";
    const kolor = AWATAR_COLORS[p] || "#64748b";
    const inicjały = p.split("_").map(w => w[0]).join("").toUpperCase();
    div.innerHTML = `<span class="awatar-mini" style="background:${kolor}">${inicjały}</span><span style="fontSize:0.85rem">${p}</span>`;
    const z = zatw[p];
    if (z && z.wariant === wariant && z.wersja === wersja) {
      const znak = document.createElement("span");
      znak.className = "znak-akceptacji";
      znak.textContent = "✓";
      div.appendChild(znak);
    }
    wiersz.appendChild(div);
  });
  kontener.appendChild(wiersz);

  const brakuje = document.createElement("div");
  brakuje.className = "brakuje-akceptacji";
  const glosy = Object.values(zatw).filter(z => z && z.wersja === wersja && z.wariant === wariant);
  if (glosy.length === PRACOWNICY.length) {
    brakuje.textContent = "Wszystkie 5 osób zaakceptowały ten wariant.";
    brakuje.style.color = "var(--success)";
  } else {
    const brakujace = PRACOWNICY.filter(p => !zatw[p] || !(zatw[p].wariant === wariant && zatw[p].wersja === wersja));
    brakuje.textContent = "Brakuje akceptacji od: " + brakujace.join(", ");
  }
  kontener.appendChild(brakuje);

  const btn = document.createElement("button");
  const mojeGłos = zatw[osoba];
  const jużGłosuje = mojeGłos && mojeGłos.wariant === wariant && mojeGłos.wersja === wersja;
  btn.textContent = jużGłosuje ? "Cofnij akceptację" : "Akceptuję ten wariant";
  btn.className = "btn-akceptuj";
  btn.onclick = async () => {
    if (!osoba) { toast("Najpierw wybierz tożsamość", "błąd"); return; }
    if (jużGłosuje) {
      try {
        await set(ref(dbRef, `miesiace/${miesiac}/zatwierdzenia/${osoba}`), null);
        toast("Usunięto Twój głos", "sukces");
      } catch (e) {
        toast("Błąd usuwania głosu: " + e.message, "błąd");
      }
    } else {
      try {
        await runTransaction(ref(dbRef, `miesiace/${miesiac}/zatwierdzenia/${osoba}`), cur => ({
          wariant, wersja, kiedy: terazTs()
        }));
        await zapiszDziennik("głos", `${osoba} zaakceptował wariant ${wariant} (v${wersja})`);
        toast("Głos oddany", "sukces");
      } catch (e) {
        toast("Błąd oddawania głosu: " + e.message, "błąd");
      }
    }
  };
  kontener.appendChild(btn);
}

function renderOpublikowany(kontener, dane) {
  kontener.innerHTML = "";
  const opub = dane && dane.opublikowany ? dane.opublikowany : {};
  const grafik = opub.grafik || {};
  const swieta = normalizujSwieta(dane);

  const kodyOpub = {};
  PRACOWNICY.forEach(p => { kodyOpub[p] = {}; });
  Object.keys(grafik).forEach(p => {
    Object.keys(grafik[p] || {}).forEach(d => {
      const zmiana = grafik[p][d];
      let kod = "X", godziny = null;
      if (zmiana === "D1") kod = "D";
      else if (zmiana === "N1") kod = "N";
      else if (zmiana === "D2") { kod = "Z"; godziny = (dane && dane.d2 && dane.d2[p] && dane.d2[p][d]) ? dane.d2[p][d] : null; }
      kodyOpub[p][d] = { kod, godziny };
    });
  });

  opcjeCache = {
    kontenerId: "zawartoscGrafik",
    dane: kodyOpub,
    edytowalnyPracownik: null,
    swieta,
    miesiacStr: miesiac,
    trybTylkoOdczytu: true,
  };
  renderKalendarz("zawartoscGrafik", opcjeCache);
}

function renderPoprzedniaWersja(kontener, dane) {
  kontener.innerHTML = "";
  const archiwum = dane && dane.archiwum ? dane.archiwum : {};
  const opub = dane && dane.opublikowany ? dane.opublikowany : {};
  const wersjaOpub = opub.wersja || 0;

  const poprzednie = Object.entries(archiwum)
    .filter(([_, a]) => a.wersja < wersjaOpub)
    .sort(([_, a], [__, b]) => b.wersja - a.wersja);

  if (poprzednie.length === 0) {
    kontener.innerHTML = `<div class="stan-pusty"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="#cbd5e1" stroke-width="2"/><path d="M20 32h12M32 20v12" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/></svg><h3>Brak poprzedniej wersji</h3><p>Nie znaleziono wcześniejszej wersji w archiwum.</p></div>`;
    return;
  }

  const [id, a] = poprzednie[0];
  renderArchiwumWersja(kontener, a);
}

function renderArchiwumWersja(kontener, a) {
  kontener.innerHTML = "";
  const grafik = a.grafik || {};
  const swieta = normalizujSwieta({ ustawienia: a.ustawienia });

  const kodyArchiwum = {};
  PRACOWNICY.forEach(p => { kodyArchiwum[p] = {}; });
  Object.keys(grafik).forEach(p => {
    Object.keys(grafik[p] || {}).forEach(d => {
      const zmiana = grafik[p][d];
      let kod = "X", godziny = null;
      if (zmiana === "D1") kod = "D";
      else if (zmiana === "N1") kod = "N";
      else if (zmiana === "D2") { kod = "Z"; godziny = (a.d2 && a.d2[p] && a.d2[p][d]) ? a.d2[p][d] : null; }
      kodyArchiwum[p][d] = { kod, godziny };
    });
  });

  opcjeCache = {
    kontenerId: "zawartoscGrafik",
    dane: kodyArchiwum,
    edytowalnyPracownik: null,
    swieta,
    miesiacStr: miesiac,
    trybTylkoOdczytu: true,
  };
  renderKalendarz("zawartoscGrafik", opcjeCache);
}

async function zapiszMojeDni() {
  if (!osoba) { toast("Najpierw wybierz tożsamość", "błąd"); return; }
  if (!konfiguracjaPoprawna()) { toast("Brak konfiguracji Firebase", "błąd"); return; }
  if (!dbRef) { toast("Brak połączenia z bazą", "błąd"); return; }

  const btn = el("btnZapiszMojeDni");
  const origText = btn.textContent;
  btn.textContent = "Zapisywanie...";
  btn.disabled = true;

  try {
    const kody = lokalneKody[osoba] || {};
    const wolneLista = [];
    const d2Zapis = {};
    const przypieteZapis = {};

    Object.entries(kody).forEach(([klucz, w]) => {
      const d = liczbaDnia(klucz);
      if (w.kod === "X" || w.kod === "U" || w.kod === "CH") wolneLista.push(d);
      if (w.kod === "Z") { if (!d2Zapis[osoba]) d2Zapis[osoba] = {}; d2Zapis[osoba][klucz] = w.godziny || 0; }
      if (w.kod === "D") { if (!przypieteZapis[osoba]) przypieteZapis[osoba] = {}; przypieteZapis[osoba][d] = "D1"; }
      if (w.kod === "N") { if (!przypieteZapis[osoba]) przypieteZapis[osoba] = {}; przypieteZapis[osoba][d] = "N1"; }
    });

    const update = {};
    update[`kody/${osoba}`] = kody;
    update[`wolne/${osoba}`] = wolneLista.sort((a, b) => a - b);
    if (d2Zapis[osoba]) update[`d2/${osoba}`] = d2Zapis[osoba];
    if (przypieteZapis[osoba]) update[`przypiete/${osoba}`] = przypieteZapis[osoba];
    update["ostatniaZmiana"] = { kto: osoba, kiedy: terazTs(), opis: `Zapisano moje dni dla ${miesiac}` };

    await update(ref(dbRef, `miesiace/${miesiac}`), update);
    await zapiszDziennik("zapisz_dni", `${osoba} zapisał dni dla ${miesiac}`);

    btn.textContent = "Zapisano";
    setTimeout(() => { btn.textContent = origText; btn.disabled = false; }, 1500);
    toast("Zapisano moje dni", "sukces");
  } catch (e) {
    console.error(e);
    btn.textContent = origText;
    btn.disabled = false;
    toast("Błąd zapisu: " + e.message, "błąd");
  }
}

async function zapiszUstawienia() {
  if (!osoba) { toast("Najpierw wybierz tożsamość", "błąd"); return; }
  if (!konfiguracjaPoprawna()) { toast("Brak konfiguracji Firebase", "błąd"); return; }
  if (!dbRef) { toast("Brak połączenia z bazą", "błąd"); return; }

  const btn = el("btnZapiszSwieta");
  const origText = btn.textContent;
  btn.textContent = "Zapisywanie...";
  btn.disabled = true;

  try {
    const swietaEl = el("swietaChipy");
    const swieta = [];
    if (swietaEl) {
      swietaEl.querySelectorAll(".chip-swieto").forEach(chip => {
        swieta.push(Number(chip.dataset.dzien));
      });
    }

    await set(ref(dbRef, `miesiace/${miesiac}/ustawienia`), { swieta });
    await zapiszDziennik("ustawienia", `${osoba} zapisał święta: ${swieta.join(", ") || "brak"}`);

    btn.textContent = "Zapisano";
    setTimeout(() => { btn.textContent = origText; btn.disabled = false; }, 1500);
    toast("Zapisano ustawienia (święta)", "sukces");
  } catch (e) {
    console.error(e);
    btn.textContent = origText;
    btn.disabled = false;
    toast("Błąd zapisu ustawień: " + e.message, "błąd");
  }
}

async function przeliczGrafik() {
  if (!osoba) { toast("Najpierw wybierz tożsamość", "błąd"); return; }
  if (!konfiguracjaPoprawna()) { toast("Nie ustawiono FUNCTION_URL lub konfiguracja Firebase", "błąd"); return; }

  const modal = document.createElement("div");
  modal.className = "modal modal-duzy";
  modal.innerHTML = `
    <div class="modal-kontent">
      <button class="modal-zamknij" aria-label="Zamknij">×</button>
      <h3>Przelicz grafik – ${nazwaMiesiacaPL(parseMiesiac(miesiac).m)} ${parseMiesiac(miesiac).rok}</h3>
      <p>To utworzy dwie propozycje (1na1, 2na2) i zerwie dotychczasowe głosy. Czy kontynuować?</p>
      <div class="modal-przyciski">
        <button id="btnAnulujPrzelicz" class="btn-pomocniczy">Anuluj</button>
        <button id="btnPotwierdzPrzelicz" class="btn-glowny">Przelicz</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const potwierdz = el("btnPotwierdzPrzelicz");
  const anuluj = el("btnAnulujPrzelicz");
  const zamknijBtn = modal.querySelector(".modal-zamknij");

  const zamknijModal = () => modal.remove();

  zamknijBtn.addEventListener("click", zamknijModal);
  anuluj.addEventListener("click", zamknijModal);

  potwierdz.addEventListener("click", async () => {
    zamknijModal();
    const body = { miesiac, kto: osoba, typ: "generuj", zamiana: null };
    let proba = 0;

    while (proba < 3) {
      try {
        potwierdz.textContent = "Liczenie...";
        potwierdz.disabled = true;
        const resp = await fetch(FUNCTION_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (resp.status === 409) {
          proba++;
          toast(`Błąd 409: trwa liczenie (próba ${proba}/3)`, "ostrzeżenie");
          potwierdz.textContent = `Ponawianie ${proba}/3...`;
          await new Promise(r => setTimeout(r, 10000));
          continue;
        }
        const json = await resp.json();
        if (!resp.ok) throw new Error(json.komunikat || `Błąd ${resp.status}`);
        toast("Grafik przeliczony pomyślnie", "sukces");
        return;
      } catch (e) {
        console.error(e);
        toast("Błąd przeliczenia: " + e.message, "błąd");
        break;
      }
    }
    potwierdz.textContent = "Przelicz";
    potwierdz.disabled = false;
  });
}

async function przeliczZmiane() {
  if (!osoba) { toast("Najpierw wybierz tożsamość", "błąd"); return; }
  if (!konfiguracjaPoprawna()) { toast("Nie ustawiono FUNCTION_URL", "błąd"); return; }

  const p = el("zmPracownik").value;
  const dzienZ = Number(el("zmDzienZ").value);
  const dzienNa = el("zmDzienNa").value ? Number(el("zmDzienNa").value) : null;
  const opis = el("zmOpis").value;

  if (!dzienZ) { toast("Podaj dzień wolny", "błąd"); return; }

  const btn = el("btnPrzeliczZmiane");
  const origText = btn.textContent;
  btn.textContent = "Przeliczanie...";
  btn.disabled = true;

  try {
    const body = { miesiac, kto: osoba, typ: "zmiana", zamiana: { pracownik: p, dzienZ, dzienNa, opis } };
    const resp = await fetch(FUNCTION_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (resp.status === 409) {
      toast("Trwa liczenie, spróbuj za chwilę", "ostrzeżenie");
      return;
    }
    const json = await resp.json();
    if (!resp.ok) throw new Error(json.komunikat || `Błąd ${resp.status}`);
    toast("Zmiana przeliczone. Czekaj na propozycje.", "sukces");
  } catch (e) {
    console.error(e);
    toast("Błąd przeliczenia zmiany: " + e.message, "błąd");
  } finally {
    btn.textContent = origText;
    btn.disabled = false;
  }
}

// ============================================================
// INICJALIZACJA
// ============================================================

function init() {
  try {
    // (1) Najpierw UI lokalnie, niezależnie od Firebase

    // Lista tożsamości
    const selOsoba = el("selOsoba");
    if (selOsoba) {
      PRACOWNICY.forEach(p => {
        const o = document.createElement("option"); o.value = p; o.textContent = p; selOsoba.appendChild(o);
      });
      const zapamieta = localStorage.getItem("osoba");
      if (zapamieta && PRACOWNICY.includes(zapamieta)) selOsoba.value = zapamieta;
      osoba = selOsoba.value;
      selOsoba.addEventListener("change", () => {
        osoba = selOsoba.value;
        localStorage.setItem("osoba", osoba);
        if (dbRef) podpiąćNasłuchMiesiąc(miesiac);
      });
    }

    // Miesiąc domyślnie następny
    const selMiesiac = el("selMiesiac");
    if (selMiesiac) {
      const nast = nastepnyMiesiac();
      selMiesiac.value = formatMiesiacInput(nast.getFullYear(), nast.getMonth() + 1);
      selMiesiac.addEventListener("change", () => {
        miesiac = selMiesiac.value;
        if (dbRef) podpiąćNasłuchMiesiąc(miesiac);
      });
      miesiac = selMiesiac.value;
    }

    // Pędzel - przyciski kodów
    const pędzelKontener = el("pędzelKody");
    if (pędzelKontener) {
      KODY_LISTA.forEach(k => {
        const btn = document.createElement("button");
        btn.textContent = k.kod;
        btn.className = "pędzel-btn";
        if (!k.dostepny(osoba)) {
          btn.className = "pędzel-btn niedostepny";
          btn.disabled = true;
          btn.title = `Niedostępny dla ${osoba}`;
        }
        btn.addEventListener("click", () => {
          pędzelKod = k.kod;
          document.querySelectorAll(".pędzel-btn").forEach(b => b.classList.remove("aktywny"));
          btn.classList.add("aktywny");
        });
        pędzelKontener.appendChild(btn);
      });
      const btnWyczyść = document.createElement("button");
      btnWyczyść.textContent = "Wyczyść";
      btnWyczyść.className = "pędzel-btn btn-wyczysc";
      btnWyczyść.addEventListener("click", () => { pędzelKod = null; document.querySelectorAll(".pędzel-btn").forEach(b => b.classList.remove("aktywny")); });
      pędzelKontener.appendChild(btnWyczyść);
    }

    // Przyciski główne
    el("btnZapiszMojeDni")?.addEventListener("click", zapiszMojeDni);
    el("btnZapiszSwieta")?.addEventListener("click", zapiszUstawienia);
    el("btnPrzeliczGrafik")?.addEventListener("click", przeliczGrafik);
    el("btnPrzeliczZmiane")?.addEventListener("click", przeliczZmiane);

    // Zakładki
    document.querySelectorAll("#tabs .tab").forEach(tab => {
      tab.addEventListener("click", () => {
        document.querySelectorAll("#tabs .tab").forEach(t => t.classList.remove("aktywny"));
        tab.classList.add("aktywny");
        const tabId = tab.dataset.tab;
        document.querySelectorAll(".panel-tab").forEach(p => p.classList.remove("aktywny"));
        const panel = el("panel" + tabId.charAt(0).toUpperCase() + tabId.slice(1));
        if (panel) panel.classList.add("aktywny");
        if (dbRef) obsługaDanychMiesiąca({}); // wywoła render dla aktywnej zakładki
      });
    });

    // (2) Dopiero potem Firebase
    initFirebase().then(ok => {
      if (!ok) {
        toast("Tryb podglądu bez zapisu (brak konfiguracji Firebase)", "ostrzeżenie");
      }
    });

  } catch (e) {
    console.error("Błąd inicjalizacji:", e);
    toast("Błąd inicjalizacji aplikacji: " + e.message, "błąd");
  }
}

document.addEventListener("DOMContentLoaded", init);