// KALENDARZ GŁÓWNY (SPEC pkt 3)
// 7 kolumn Pn–Nd, wysokie komórki, 5 wierszy na komórkę: skrót 3 litery + pigułka kodu
// Kolory tylko paleta Red Plasma. Dotyczy kalendarza, siatki i druku.

import {
  liczbaDni, dzienTygodnia, czyWeekend, czySwieto, kluczDnia,
  skrotDnia, nazwaMiesiaca, przesunMiesiac
} from "./util.js";
import { PRACOWNICY } from "./config.js";
import { kodyZGrafiku } from "./walidacja.js";
import { pobierz, ustaw } from "./store.js";
import { toast } from "./modals.js";
import * as dbMod from "./db.js";
import { pobierzProśbyDlaMiesiąca } from "./gielda.js";

let miesiacBiezacy = null;
let daneBiezace = null;
let tozsamoscBiezaca = null;
let kodyMapa = {}; // pid -> { dXX: {kod, godziny} }

const KODY = ["D", "N", "Z8", "Z9", "X", "U", "CH"];

export function inicjujKalendarz() {
  const s = pobierz();
  miesiacBiezacy = s.miesiac;
  daneBiezace = s.dane;
  tozsamoscBiezaca = s.tozsamosc;
  przelicznikKodów();

  const grid = document.getElementById("kalendarz-grid");
  const tytul = document.getElementById("kalendarz-tytul");
  if (!grid || !tytul) return;

  const [rok, mm] = miesiacBiezacy.split("-").map(Number);
  tytul.textContent = nazwaMiesiaca(rok, mm);

  document.getElementById("btn-miesiac-prev").onclick = () => {
    miesiacBiezacy = przesunMiesiac(miesiacBiezacy, -1);
    ustaw({ miesiac: miesiacBiezacy });
    renderuj();
  };
  document.getElementById("btn-miesiac-next").onclick = () => {
    miesiacBiezacy = przesunMiesiac(miesiacBiezacy, 1);
    ustaw({ miesiac: miesiacBiezacy });
    renderuj();
  };

  renderuj();
}

export function renderuj() {
  if (!miesiacBiezacy) return;
  const grid = document.getElementById("kalendarz-grid");
  if (!grid) return;
  grid.innerHTML = "";

  const s = pobierz();
  if (s.miesiac !== miesiacBiezacy) {
    miesiacBiezacy = s.miesiac;
    daneBiezace = s.dane;
    tozsamoscBiezaca = s.tozsamosc;
    przelicznikKodów();
  }
  const [rok, mm] = miesiacBiezacy.split("-").map(Number);
  const dni = liczbaDni(rok, mm);
  const dziś = new Date();
  const dzisiajD = (dziś.getFullYear() === rok && dziś.getMonth() + 1 === mm) ? dziś.getDate() : 0;
  const swieta = normalizujSwieta();

  document.getElementById("kalendarz-tytul").textContent = nazwaMiesiaca(rok, mm);

  // Nagłówek kolumn (PN..ND) z kolorami
  for (let i = 0; i < 7; i++) {
    const nag = document.createElement("div");
    nag.className = "dzien-etykieta";
    nag.textContent = skrotDnia(i);
    const w = i; // 0=Pn ... 5=Sob 6=Nd
    if (w === 5) { nag.classList.add("sobota"); }
    if (w === 6) { nag.classList.add("niedziela"); }
    grid.appendChild(nag);
  }

  // Puste komórki przed 1 dniem
  const firstWday = dzienTygodnia(rok, mm, 1);
  for (let i = 0; i < firstWday; i++) {
    const pusta = document.createElement("div");
    pusta.className = "komorka-dnia empty";
    grid.appendChild(pusta);
  }

  // Dni miesiąca
  for (let d = 1; d <= dni; d++) {
    const komorka = document.createElement("div");
    komorka.className = "komorka-dnia";
    const w = dzienTygodnia(rok, mm, d);
    const sobota = w === 5;
    const niedziela = w === 6;
    const swieto = czySwieto(d, swieta);
    const jestDzisiaj = d === dzisiajD;

    if (niedziela || swieto) komorka.classList.add(swieto ? "dzien-swieto" : "dzien-niedziela");
    else if (sobota) komorka.classList.add("dzien-sobota");
    else komorka.classList.add("dzien-zwykly");
    if (jestDzisiaj) komorka.classList.add("dzisiaj");

    const numer = document.createElement("div");
    numer.className = "numer-dnia";
    if (niedziela || swieto) numer.classList.add(niedziela ? "niedziela" : "swieto");
    else if (sobota) numer.classList.add("sobota");
    if (jestDzisiaj) numer.classList.add("dzisiaj");
    numer.textContent = String(d);
    komorka.appendChild(numer);

    // 5 wierszy: skrót + pigułka
    const osobyDnia = osobyWDniu(d);
    for (let r = 0; r < 5; r++) {
      const wiersz = document.createElement("div");
      wiersz.style.display = "flex";
      wiersz.style.flexDirection = "row";
      wiersz.style.gap = "0.06rem";

      const sk = document.createElement("div");
      sk.className = "skrot-osoby";
      sk.style.flex = "0 0 26px";
      sk.textContent = r < osobyDnia.length ? osobyDnia[r].skrot : "";

      const pil = document.createElement("div");
      pil.className = "pilulka-kod";
      if (r < osobyDnia.length && osobyDnia[r].wlasny) {
        pil.classList.add("wlasny");
        komorka.classList.add("wlasny-dzien");
      }
      const kodOsoby = osobyDnia[r].kod || "";
      pil.textContent = r < osobyDnia.length ? (kodOsoby.startsWith("Z") && kodOsoby.length > 1 ? kodOsoby + "H" : kodOsoby) : "";
      pil.title = r < osobyDnia.length ? (osobyDnia[r].nazwa || "") + " — " + kodOsoby : "";

      wiersz.appendChild(sk);
      wiersz.appendChild(pil);
      komorka.appendChild(wiersz);
    }

    if (!(niedziela || swieto)) {
      const maD = osobyDnia.some(o => o.kod === "D");
      const maN = osobyDnia.some(o => o.kod === "N");
      if (!maD || !maN) {
        const brak = document.createElement("div");
        brak.style.fontSize = "0.6rem";
        brak.style.fontWeight = "900";
        brak.style.color = "var(--c-neon)";
        brak.style.textTransform = "uppercase";
        brak.style.marginTop = "0.2rem";
        brak.textContent = (!maD ? "BRAK D " : "") + (!maN ? "BRAK N" : "");
        komorka.appendChild(brak);
      }
    }
    komorka.onclick = () => otworzOknoDnia(d);
    grid.appendChild(komorka);
  }
}

function przelicznikKodów() {
  kodyMapa = {};
  if (!daneBiezace) return;
  const kody = kodyZGrafiku(daneBiezace, null);
  for (const pid of Object.keys(kody)) {
    kodyMapa[pid] = kody[pid] || {};
  }
}

function normalizujSwieta() {
  if (!daneBiezace || !daneBiezace.ustawienia) return [];
  return normalizujListe(daneBiezace.ustawienia.swieta);
}

function normalizujListe(x) {
  if (x == null) return [];
  if (Array.isArray(x)) return x.filter(v => v != null).sort((a, b) => a - b);
  return [];
}

function osobyWDniu(d) {
  const klucz = kluczDnia(d);
  const wynik = [];
  const osobyZ = ["Kobieta_2", "Mezczyzna_1"];
  for (const p of PRACOWNICY) {
    const kom = kodyMapa[p.id] && kodyMapa[p.id][klucz];
    if (kom && kom.kod) {
      // Z tylko dla Kobieta_2 i Mezczyzna_1
      if (kom.kod.startsWith("Z") && !osobyZ.includes(p.id)) continue;
      wynik.push({ id: p.id, skrot: p.skrot, nazwa: p.nazwa, kod: kom.kod, wlasny: p.id === tozsamoscBiezaca });
    }
  }
  return wynik;
}

// ==================== OKNO DNIA ====================
let oknoDzienD = null;

async function otworzOknoDnia(d) {
  oknoDzienD = d;
  await _zaladujProsby(miesiacBiezacy);
  const dlg = document.getElementById("okno-dzien");
  if (!dlg) return;

  const s = pobierz();
  const [rok, mm] = miesiacBiezacy.split("-").map(Number);
  const nazwaDnia = ["Poniedziałek","Wtorek","Środa","Czwartek","Piątek","Sobota","Niedziela"][dzienTygodnia(rok, mm, d)];
  const nazwaM = nazwaMiesiaca(rok, mm).split(" ")[0];
  document.getElementById("okno-dzien-tytul").textContent = String(d).padStart(2,"0") + " " + nazwaM + ", " + nazwaDnia;

  const lista = document.getElementById("okno-dzien-osoby");
  lista.innerHTML = "";

  const klucz = kluczDnia(d);
  const osobyDnia = osobyWDniu(d);

  osobyDnia.forEach(os => {
    const wiersz = document.createElement("div");
    wiersz.className = "lista-osoba" + (os.wlasny ? " wlasna" : " tylko-odczytu");

    const sk = document.createElement("div");
    sk.className = "skrot";
    sk.textContent = os.skrot;
    wiersz.appendChild(sk);

    const kodDiv = document.createElement("div");
    kodDiv.className = "kod";
    kodDiv.textContent = os.kod;
    wiersz.appendChild(kodDiv);

    if (os.wlasny) {
      // edytowalny — klik otwiera paletę
      wiersz.style.cursor = "pointer";
      wiersz.onclick = (ev) => {
        ev.stopPropagation();
        otworzPaletę(os.id, d);
      };
      kodDiv.onclick = (ev) => { ev.stopPropagation(); otworzPaletę(os.id, d); };
    } else {
      wiersz.classList.add("tylko-odczytu");
    }

    lista.appendChild(wiersz);
  });

  // prosby o zamianę na ten dzień
  const prosby = document.getElementById("okno-dzien-prosby");
  prosby.innerHTML = "";
  const prosbyDnia = pobierzProsby(d);
  if (prosbyDnia.length === 0) {
    prosby.innerHTML = "<div style='font-size:0.75rem;color:var(--c-srebro5);font-family:Orbitron,system-ui;text-transform:uppercase;letter-spacing:0.1em;'>Brak oczekujących prośb o zamianę</div>";
  } else {
    const nag = document.createElement("div");
    nag.className = "etykieta";
    nag.textContent = "Oczekujące prośby o zamianę";
    prosby.appendChild(nag);
    prosbyDnia.forEach(pr => {
      const el = document.createElement("div");
      el.className = "prosba-zamiana";
      const et = document.createElement("div");
      et.className = "etykieta";
      et.textContent = "ZAMIANA";
      const txt = document.createElement("div");
      txt.textContent = (pr.pracownik || "") + " → " + (pr.dzienNa || "") + " (" + (pr.opis||"") + ")";
      el.appendChild(et);
      el.appendChild(txt);
      prosby.appendChild(el);
    });
  }

  dlg.showModal();
}

document.getElementById("btn-zamknij-okno-dzien").onclick = () => {
  const dlg = document.getElementById("okno-dzien");
  if (dlg) dlg.close();
};

// ==================== PALETA KODÓW ====================
let paletaPracownikId = null;
let paletaDzien = null;

const KOD_LABELS = {
  D: { znak: "D", nazwa: "Dzień (6–18)" },
  N: { znak: "N", nazwa: "Noc (18–6)" },
  Z8: { znak: "Z8H", nazwa: "Obiekt 2 8 h" },
  Z9: { znak: "Z9H", nazwa: "Obiekt 2 9 h" },
  X: { znak: "X", nazwa: "Wolne" },
  U: { znak: "U", nazwa: "Urlop (8H)" },
  CH: { znak: "CH", nazwa: "Chorobowe (0H)" }
};

function otworzPaletę(pid, d) {
  paletaPracownikId = pid;
  paletaDzien = d;
  const dlg = document.getElementById("paleta-kodow");
  if (!dlg) return;
  document.getElementById("paleta-kodow-tytul").textContent = "KOD DNIA " + String(d).padStart(2,"0");

  const grid = document.getElementById("paleta-kodow-grid");
  grid.innerHTML = "";
  const aktualny = kodyMapa[pid] && kodyMapa[pid][kluczDnia(d)];

  KODY.forEach(kod => {
    const btn = document.createElement("button");
    btn.className = "pilulka-paleta";
    if (aktualny && aktualny.kod === kod) btn.classList.add("aktywna");
    const lab = KOD_LABELS[kod];
    btn.innerHTML = '<span class="znak">' + lab.znak + '</span><span style="font-size:0.65rem;opacity:0.8;">' + lab.nazwa + '</span>';
    btn.onclick = () => zapiszKod(pid, d, kod);
    grid.appendChild(btn);
  });

  // Opcjonalna własna liczba godzin Z (1–12)
  const Zczy = KODY.filter(k => k.startsWith("Z")).length > 0;
  if (Zczy) {
    const separ = document.createElement("div");
    separ.style.gridColumn = "1 / -1";
    separ.style.height = "0.4rem";
    grid.appendChild(separ);

    const lbl = document.createElement("div");
    lbl.style.gridColumn = "1 / -1";
    lbl.style.fontFamily = "'Orbitron', system-ui";
    lbl.style.fontWeight = "900";
    lbl.style.fontSize = "0.65rem";
    lbl.style.color = "var(--c-srebro5)";
    lbl.style.textTransform = "uppercase";
    lbl.style.letterSpacing = "0.1em";
    lbl.textContent = "INNA LICZBA GODZIN Z:";
    grid.appendChild(lbl);

    const row = document.createElement("div");
    row.style.gridColumn = "1 / -1";
    row.style.display = "flex";
    row.style.gap = "0.5rem";
    row.style.alignItems = "center";

    const input = document.createElement("input");
    input.type = "number";
    input.min = "1";
    input.max = "12";
    input.value = "8";
    input.style.width = "60px";
    input.style.padding = "0.4rem";
    input.style.background = "var(--c-tlo2)";
    input.style.border = "1px solid var(--c-srebro6)";
    input.style.color = "var(--c-srebro)";
    input.style.fontFamily = "'Orbitron', system-ui";
    input.style.fontWeight = "900";
    input.style.fontSize = "0.8rem";
    input.style.textAlign = "center";

    const btnZ = document.createElement("button");
    btnZ.className = "pilulka-paleta";
    btnZ.textContent = "Z" + input.value + "H";
    btnZ.onclick = () => zapiszKod(pid, d, "Z" + input.value, Number(input.value));
    input.onchange = () => {
      const v = Math.max(1, Math.min(12, Number(input.value) || 8));
      input.value = v;
      btnZ.textContent = "Z" + v + "H";
      btnZ.onclick = () => zapiszKod(pid, d, "Z" + v, v);
    };

    row.appendChild(input);
    row.appendChild(btnZ);
    grid.appendChild(row);

    // Przycisk WYCZYŚĆ
    const btnClear = document.createElement("button");
    btnClear.className = "pilulka-paleta";
    btnClear.style.gridColumn = "1 / -1";
    btnClear.style.background = "var(--c-panele)";
    btnClear.style.border = "1px solid var(--c-srebro6)";
    btnClear.style.color = "var(--c-srebro5)";
    btnClear.textContent = "WYCZYŚĆ";
    btnClear.onclick = () => zapiszKod(pid, d, null, null);
    grid.appendChild(btnClear);
  }

  dlg.showModal();
}

document.getElementById("btn-zamknij-palete").onclick = () => {
  const dlg = document.getElementById("paleta-kodow");
  if (dlg) dlg.close();
};

async function zapiszKod(pid, d, kod, godziny) {
  const s = pobierz();
  if (!s.tozsamosc) { toast("blad", "Wybierz tożsamość"); return; }

  const etapa = s.dane && s.dane.etap ? s.dane.etap : "";
  if (etapa === "opublikowany") {
    toast("blad", "GRAFIK ZATWIERDZONY, UŻYJ: POTRZEBNA ZAMIANA");
    return;
  }

  const klucz = kluczDnia(d);
  const noweKody = { ...(kodyMapa[pid] || {}) };

  if (kod === null) {
    delete noweKody[klucz];
  } else {
    noweKody[klucz] = { kod, godziny: godziny != null ? godziny : null };
  }

  try {
    await dbMod.zapiszKody(s.miesiac, pid, noweKody);
    kodyMapa[pid] = noweKody;
    const dlg = document.getElementById("paleta-kodow");
    if (dlg) dlg.close();
    otworzOknoDnia(d);
    renderuj();
    toast("ok", kod === null ? "Kod wyczyszczony" : "Kod zapisany");
  } catch (err) {
    toast("blad", "Błąd zapisu: " + (err && err.message ? err.message : err));
  }
}

let _prosbyCacheMiesiac = null;
let _prosbyCacheDane = [];

async function _zaladujProsby(miesiac) {
  try {
    const prosby = await pobierzProśbyDlaMiesiąca(miesiac);
    _prosbyCacheMiesiac = miesiac;
    _prosbyCacheDane = prosby || [];
  } catch (e) {
    _prosbyCacheMiesiac = miesiac;
    _prosbyCacheDane = [];
  }
}

function pobierzProsby(d) {
  const s = pobierz();
  if (!_prosbyCacheMiesiac || _prosbyCacheMiesiac !== s.miesiac) {
    return [];
  }
  const klucz = kluczDnia(d);
  return _prosbyCacheDane.filter(p => {
    const zmiany = p.zmiany || {};
    return Object.keys(zmiany).some(k => k === klucz);
  });
}

export { renderuj as renderKalendarz };

