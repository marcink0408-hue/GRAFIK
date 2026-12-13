// Edycja własnych dni: paleta kodów, pędzel, zapis atomowy, walidacja client-side
import { PRACOWNICY, KODY } from "./config.js";
import { liczbaDni, dzienTygodnia, czyWeekend, czySwieto, kluczDnia, dzienZKlucza } from "./util.js";
import { zapiszKody, zapiszUstawienia, wpiszDziennik } from "./db.js";
import { zapiszKody as demoZapiszKody, zapiszUstawienia as demoZapiszUstawienia, wpiszDziennik as demoWpiszDziennik } from "./demo.js";
import { pobierz, ustaw } from "./store.js";
import { toast, potwierdz } from "./modals.js";

let _niezapisane = {};
let _pędzelKod = null;

function _normalizujSwieta(x) {
  if (x == null) return [];
  if (Array.isArray(x)) return x.filter(v => v != null).sort((a, b) => a - b);
  if (typeof x === "object") return Object.keys(x).map(Number).sort((a, b) => a - b);
  return [];
}

function _kodDozwolony(idOsoby, kod, d, rok, mm, swieta) {
  const osoba = PRACOWNICY.find(p => p.id === idOsoby);
  if (!osoba) return { ok: false, przyczyna: "Nieznana osoba" };
  if (kod === "N" && osoba.plec === "K") return { ok: false, przyczyna: "Kobieta nie może mieć zmiany N" };
  if (kod === "D" && idOsoby === "Kobieta_2") {
    if (!czyWeekend(rok, mm, d) && !czySwieto(d, swieta)) return { ok: false, przyczyna: "Kobieta_2 na D tylko w weekendy i święta" };
  }
  if (kod === "Z" && idOsoby !== "Kobieta_2" && idOsoby !== "Mezczyzna_1") {
    return { ok: false, przyczyna: "Tylko Kobieta_2 i Mezczyzna_1 mogą mieć Z" };
  }
  return { ok: true };
}

function _godzinyZ(d, rok, mm) {
  const w = dzienTygodnia(rok, mm, d);
  return w === 0 ? 12 : 8;
}
export function walidujEdycje(idOsoby, noweKody, dane, wszystkieKody) {
  const bledy = [];
  const [rok, mm] = (dane._miesiac ? dane._miesiac.split("-") : [new Date().getFullYear(), new Date().getMonth() + 1]).map(Number);
  const swieta = _normalizujSwieta(dane.ustawienia && dane.ustawienia.swieta);
  const dni = liczbaDni(rok, mm);
  const osoba = PRACOWNICY.find(p => p.id === idOsoby);

  for (let d = 1; d <= dni; d++) {
    const klucz = kluczDnia(d);
    const nowy = noweKody[klucz];
    if (!nowy) continue;
    const dozwolony = _kodDozwolony(idOsoby, nowy.kod, d, rok, mm, swieta);
    if (!dozwolony.ok) { bledy.push({ typ: "blad", dzien: d, tekst: dozwolony.przyczyna }); continue; }
    const istniejace = dane.kody && dane.kody[idOsoby] && dane.kody[idOsoby][klucz];
    if (istniejace && (istniejace.kod === "X" || istniejace.kod === "U" || istniejace.kod === "CH")) {
      if (nowy.kod !== istniejace.kod) bledy.push({ typ: "blad", dzien: d, tekst: "Dzień już ma przypisane " + istniejace.kod });
    }
    if (nowy.kod === "N" && d < dni) {
      const nastepnyKlucz = kluczDnia(d + 1);
      const nastepny = noweKody[nastepnyKlucz] || (dane.kody && dane.kody[idOsoby] && dane.kody[idOsoby][nastepnyKlucz]);
      if (nastepny && (nastepny.kod === "D" || nastepny.kod === "Z")) bledy.push({ typ: "ostrzeżenie", dzien: d + 1, tekst: "Po N następnego dnia nie powinno być D/Z" });
    }
    if (nowy.kod === "D" || nowy.kod === "N") {
      for (const otherId of Object.keys(wszystkieKody || {})) {
        if (otherId === idOsoby) continue;
        const otherKod = wszystkieKody[otherId] && wszystkieKody[otherId][klucz];
        if (otherKod && otherKod.kod === nowy.kod) {
          const otherOsoba = PRACOWNICY.find(p => p.id === otherId);
          bledy.push({ typ: "blad", dzien: d, tekst: nowy.kod + " dnia " + d + " zajęte przez " + (otherOsoba ? otherOsoba.nazwa : otherId) });
        }
      }
    }
  }
  return bledy;
}
export async function zapiszWlasneDni(idOsoby, miesiac, noweKody, danePelne) {
  const s = pobierz();
  const tryb = s.tryb;
  const zapKody = tryb === "demo" ? demoZapiszKody : zapiszKody;
  const zapUstaw = tryb === "demo" ? demoZapiszUstawienia : zapiszUstawienia;
  const zapDziennik = tryb === "demo" ? demoWpiszDziennik : wpiszDziennik;

  const finalneKody = {};
  const wolne = [];
  const d2Map = {};
  const przypieteMap = {};

  const dni = liczbaDni(rok, mm);
  for (let d = 1; d <= dni; d++) {
    const klucz = kluczDnia(d);
    const kom = noweKody[klucz];
    if (!kom) continue;
    finalneKody[klucz] = { kod: kom.kod, godziny: kom.godziny };
    if (kom.kod === "X" || kom.kod === "U" || kom.kod === "CH") wolne.push(d);
    if (kom.kod === "Z") { if (!d2Map[idOsoby]) d2Map[idOsoby] = {}; d2Map[idOsoby][d] = kom.godziny != null ? kom.godziny : 8; }
    if (kom.kod === "D") { if (!przypieteMap[idOsoby]) przypieteMap[idOsoby] = {}; przypieteMap[idOsoby][klucz] = "D1"; }
    if (kom.kod === "N") { if (!przypieteMap[idOsoby]) przypieteMap[idOsoby] = {}; przypieteMap[idOsoby][klucz] = "N1"; }
  }

  try {
    await zapKody(miesiac, idOsoby, finalneKody);
    if (tryb === "demo") {
      const dane = JSON.parse(localStorage.getItem("grafik_demo_" + miesiac) || "{}");
      dane.wolne = dane.wolne || {}; dane.wolne[idOsoby] = wolne;
      dane.d2 = dane.d2 || {}; dane.d2[idOsoby] = d2Map[idOsoby] || {};
      dane.przypiete = dane.przypiete || {}; dane.przypiete[idOsoby] = przypieteMap[idOsoby] || {};
      localStorage.setItem("grafik_demo_" + miesiac, JSON.stringify(dane));
    }
    if (danePelne && danePelne.swieta != null) await zapUstaw(miesiac, { swieta: danePelne.swieta });
    await zapDziennik(miesiac, { kto: idOsoby, akcja: "edycja_wlasne_dni", opis: "Edycja własnych dni: " + Object.keys(finalneKody).length + " dni" });
    if (_niezapisane[miesiac]) { delete _niezapisane[miesiac][idOsoby]; if (Object.keys(_niezapisane[miesiac]).length === 0) delete _niezapisane[miesiac]; }
    toast("ok", "ZAPISANO - zmiany dla " + idOsoby);
    return { ok: true };
  } catch (err) {
    toast("blad", "Błąd zapisu: " + (err && err.message ? err.message : err));
    throw err;
  }
}

function _miesiacKey() { return pobierz().miesiac; }

export function getNiezapisane(miesiac, idOsoby) { return (_niezapisane[miesiac] && _niezapisane[miesiac][idOsoby]) || {}; }
export function setTrybEdycji(wlacz) { ustaw({ trybEdycji: wlacz }); }
let _paletaEl = null;

export function otworzPalete(btn) {
  if (_paletaEl) { _paletaEl.remove(); _paletaEl = null; }
  const s = pobierz();
  const idOsoby = s.tozsamosc;
  const [rok, mm] = (s.miesiac || "2027-01").split("-").map(Number);

  const dlg = document.createElement("div");
  dlg.style.position = "fixed";
  dlg.style.top = "50%";
  dlg.style.left = "50%";
  dlg.style.transform = "translate(-50%, -50%)";
  dlg.style.zIndex = "3000";
  dlg.style.background = "var(--c-panele)";
  dlg.style.border = "1px solid var(--c-czerwien)";
  dlg.style.boxShadow = "var(--cien-neon-mocny)";
  dlg.style.clipPath = "polygon(4px 0%,100% 0%,100% calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,0% 4px)";
  dlg.style.padding = "1rem";
  dlg.style.display = "flex";
  dlg.style.flexDirection = "column";
  dlg.style.gap = "0.5rem";
  dlg.style.minWidth = "260px";

  const tytul = document.createElement("div");
  tytul.style.fontFamily = "'Orbitron', system-ui";
  tytul.style.fontWeight = "900";
  tytul.style.textTransform = "uppercase";
  tytul.style.letterSpacing = "0.15em";
  tytul.style.color = "var(--c-srebro)";
  tytul.textContent = "WYBIERZ KOD";
  dlg.appendChild(tytul);

  const siatkaKodów = document.createElement("div");
  siatkaKodów.style.display = "grid";
  siatkaKodów.style.gridTemplateColumns = "repeat(3, 1fr)";
  siatkaKodów.style.gap = "0.5rem";

  ["D", "N", "X", "U", "Z", "CH"].forEach(kod => {
    const info = KODY[kod];
    const btn = document.createElement("button");
    btn.className = "btn btn-ghost";
    btn.style.flexDirection = "row";
    btn.style.justifyContent = "center";
    btn.style.padding = "0.5rem";
    btn.style.fontSize = "1.1rem";
    btn.style.fontWeight = "900";
    const dozwolony = _kodDozwolony(idOsoby, kod, 1, rok, mm, []);
    if (!dozwolony.ok) { btn.style.opacity = "0.5"; btn.style.filter = "grayscale(1)"; btn.title = dozwolony.przyczyna; }
    btn.textContent = kod;
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (!dozwolony.ok) { toast("blad", dozwolony.przyczyna); return; }
      _pędzelKod = { kod: kod, godziny: kod === "Z" ? 8 : null };
      dlg.remove(); _paletaEl = null; toast("ok", "Pędzel: " + kod);
    });
    const opis = document.createElement("div");
    opis.style.fontSize = "0.6rem";
    opis.style.color = "var(--c-srebro6)";
    opis.textContent = info.nazwa;
    const kontenerBtn = document.createElement("div");
    kontenerBtn.style.display = "flex";
    kontenerBtn.style.flexDirection = "column";
    kontenerBtn.style.alignItems = "center";
    kontenerBtn.style.gap = "0.25rem";
    kontenerBtn.appendChild(btn);
    kontenerBtn.appendChild(opis);
    siatkaKodów.appendChild(kontenerBtn);
  });
  dlg.appendChild(siatkaKodów);

  const btnWyczyść = document.createElement("button");
  btnWyczyść.className = "btn btn-ghost";
  btnWyczyść.textContent = "WYCZYŚĆ KOMÓRKĘ";
  btnWyczyść.addEventListener("click", () => { _pędzelKod = { kod: null }; dlg.remove(); _paletaEl = null; toast("info", "Pędzel: wyczyść"); });
  dlg.appendChild(btnWyczyść);

  document.body.appendChild(dlg); _paletaEl = dlg;
  setTimeout(() => {
    document.addEventListener("click", function zamknij(ev) {
      if (!dlg.contains(ev.target) && ev.target !== btn) { dlg.remove(); _paletaEl = null; document.removeEventListener("click", zamknij); }
    });
  }, 100);
}
function zapiszNiezapisane(idOsoby, miesiac, dzien, kod) {
  if (!_niezapisane[miesiac]) _niezapisane[miesiac] = {};
  if (!_niezapisane[miesiac][idOsoby]) _niezapisane[miesiac][idOsoby] = {};
  const klucz = kluczDnia(dzien);
  if (kod === null) { delete _niezapisane[miesiac][idOsoby][klucz]; if (Object.keys(_niezapisane[miesiac][idOsoby]).length === 0) delete _niezapisane[miesiac][idOsoby]; }
  else { const [r, m] = miesiac.split("-").map(Number); _niezapisane[miesiac][idOsoby][klucz] = { kod: kod, godziny: kod === "Z" ? _godzinyZ(dzien, r, m) : null }; }
}

// Eksportuj zapiszNiezapisane dla użycia w kalendarzu
export { zapiszNiezapisane };