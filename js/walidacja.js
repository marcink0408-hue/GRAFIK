// Walidacja grafiku i konwersja kodów solvera (pkt 3, 4, 7 SPEC)
import { PRACOWNICY } from "./config.js";
import { dzienTygodnia, czyWeekend, czySwieto, kluczDnia, liczbaDni, normalizujD2 } from "./util.js";

export function normalizujListe(x) {
  if (x == null) return [];
  if (Array.isArray(x)) return x.filter(v => v != null).sort((a, b) => a - b);
  if (typeof x === "object") return Object.keys(x).map(Number).sort((a, b) => a - b);
  return [];
}

export function kodyZGrafiku(dane, wersja = null) {
  if (!dane) return {};

  const swieta = normalizujListe((dane.ustawienia && dane.ustawienia.swieta) || []);
  const d2 = normalizujD2(dane.d2 || {});
  const kodyWejsciowe = dane.kody || {};

  let grafiki = {};
  const etap = dane.etap || "opublikowany";

  if (etap === "propozycja" && dane.propozycja && dane.propozycja.warianty) {
    const klucze = Object.keys(dane.propozycja.warianty);
    const kluczWariant = wersja && dane.propozycja.warianty[wersja] ? wersja : klucze[0];
    const wariant = dane.propozycja.warianty[kluczWariant];
    grafiki = wariant && wariant.grafik ? wariant.grafik : {};
  } else if (etap === "opublikowany" && dane.grafik) {
    grafiki = dane.grafik;
  }

  const wynik = {};
  const [rok, mm] = (dane && dane._miesiac ? dane._miesiac.split("-") : [new Date().getFullYear(), new Date().getMonth() + 1]).map(Number);

  for (const p of PRACOWNICY) {
    const pid = p.id;
    const osobaGrafik = grafiki[pid] || {};
    const osobaKody = kodyWejsciowe[pid] || {};
    wynik[pid] = {};

    const dni = liczbaDni(rok, mm);
    for (let d = 1; d <= dni; d++) {
      const klucz = kluczDnia(d);
      const solverKod = osobaGrafik[klucz];
      const recznaKod = osobaKody[klucz];
      let kod = null;
      let godziny = null;
      if (recznaKod && recznaKod.kod) {
        kod = recznaKod.kod;
        godziny = recznaKod.godziny != null ? recznaKod.godziny : null;
      } else if (solverKod) {
        if (solverKod === "D1") kod = "D";
        else if (solverKod === "N1") kod = "N";
        else if (solverKod === "D2") kod = "Z";
        else if (solverKod === "OFF") kod = "X";
        else kod = solverKod;
      }
      wynik[pid][klucz] = { kod, godziny };
    }
  }

  return wynik;
}

export function sumyGodzin(osobaId, kody, dane) {
  const d2 = normalizujD2Local(dane && dane.d2 ? dane.d2 : {});
  const osoba = PRACOWNICY.find(p => p.id === osobaId);
  const [rok, mm] = (dane && dane._miesiac ? dane._miesiac.split("-") : [new Date().getFullYear(), new Date().getMonth() + 1]).map(Number);
  const dni = liczbaDni(rok, mm);
  const ustawienia = dane && dane.ustawienia ? dane.ustawienia : {};
  const wymiarH = ustawienia.wymiarH != null ? Number(ustawienia.wymiarH) : 168;
  const wymiarLaczonyH = ustawienia.wymiarLaczonyH != null ? Number(ustawienia.wymiarLaczonyH) : 210;

  let obiekt1 = 0;
  let obiekt2 = 0;
  let nU = 0;
  let nCH = 0;

  for (let d = 1; d <= dni; d++) {
    const klucz = kluczDnia(d);
    const komorka = kody[osobaId] && kody[osobaId][klucz];
    if (!komorka) continue;

    if (komorka.kod === "D" || komorka.kod === "N") {
      obiekt1 += 12;
    } else if (komorka.kod === "Z") {
      obiekt2 += komorka.godziny != null ? komorka.godziny : 8;
    } else if (komorka.kod === "U") {
      nU += 1;
    } else if (komorka.kod === "CH") {
      nCH += 1;
    }
  }

  const urlop = 8 * nU;
  const chDni = nCH;

  // Cel godzinowy na Obiekcie 1 po korektach (urlop/CH).
  // Kobieta_2 (DZWIŃCZYK ANNA) nie ma obowiązku godzinowego na Obiekcie 1 — cel1 = 0 (SPEC pkt 3.5 e).
  // Dla pozostałych pracowników Obiektu 1: cel1 = max(0, wymiarH − 8·(nU + nCH)).
  let cel1;
  if (osobaId === "Kobieta_2") {
    cel1 = 0;
  } else {
    cel1 = Math.max(0, wymiarH - 8 * (nU + nCH));
  }

  const razem = obiekt1 + obiekt2 + urlop;
  const celRazem = cel1 + obiekt2 + urlop;
  // Nadgodziny tylko dla pracowników Obiektu 1; dla Kobiety_2 zawsze 0 (SPEC pkt 3).
  const nadgodziny =
    osobaId === "Kobieta_2" ? 0 : Math.max(0, obiekt1 - cel1);

  return { obiekt1, obiekt2, urlop, chDni, razem, cel1, celRazem, nadgodziny };
}
export function walidujGrafik(kody, dane) {
  const ostrzezenia = [];
  const swieta = normalizujListe((dane && dane.ustawienia && dane.ustawienia.swieta) || []);
  const [rok, mm] = (dane && dane._miesiac ? dane._miesiac.split("-") : [new Date().getFullYear(), new Date().getMonth() + 1]).map(Number);
  const dni = liczbaDni(rok, mm);

  // Serie bez dnia wolnego (miękko): okno 7 kolejnych dni, pracuje we wszystkich -> ostrzeżenie
  for (const osobaId of Object.keys(kody)) {
    const osoba = PRACOWNICY.find(p => p.id === osobaId);
    if (!osoba) continue;
    for (let d = 1; d <= dni - 6; d++) {
      let pracujeWSZYSTKIE = true;
      for (let dd = d; dd <= d + 6; dd++) {
        const klucz = kluczDnia(dd);
        const komorka = kody[osobaId] && kody[osobaId][klucz];
        const kod = komorka ? komorka.kod : null;
        if (kod === "OFF" || kod === "X" || kod === "U" || kod === "CH" || kod === null) {
          pracujeWSZYSTKIE = false;
          break;
        }
      }
      if (pracujeWSZYSTKIE) {
        ostrzezenia.push({ osoba: osobaId, dzien: d, tekst: "7 DNI PRACY BEZ DNIA WOLNEGO: " + osobaId });
      }
    }
  }

  for (const osobaId of Object.keys(kody)) {
    const osoba = PRACOWNICY.find(p => p.id === osobaId);
    if (!osoba) continue;

    const kodDnia = {};
    for (let d = 1; d <= dni; d++) {
      const klucz = kluczDnia(d);
      const komorka = kody[osobaId] && kody[osobaId][klucz];
      if (komorka) kodDnia[d] = komorka.kod;
    }

    for (let d = 1; d <= dni; d++) {
      const kod = kodDnia[d];
      if (!kod) continue;

      if (osoba.plec === "K" && kod === "N") {
        ostrzezenia.push({ osoba: osobaId, dzien: d, tekst: "Kobieta nie może mieć zmiany N" });
      }

      if (osobaId === "Kobieta_2" && kod === "D") {
        if (!czyWeekend(rok, mm, d) && !czySwieto(d, swieta)) {
          ostrzezenia.push({ osoba: osobaId, dzien: d, tekst: "Kobieta_2 na D tylko w weekendy/święta" });
        }
      }

      if (kod === "N") {
        const nastepny = kodDnia[d + 1];
        if (nastepny === "D" || nastepny === "Z") {
          ostrzezenia.push({ osoba: osobaId, dzien: d + 1, tekst: "Po N następnego dnia brak D/Z" });
        }
        const nastepny2 = kodDnia[d + 2];
        if (nastepny2 === "D") {
          ostrzezenia.push({ osoba: osobaId, dzien: d + 2, tekst: "Dwa dni po N brak D" });
        }
      }
    }
  }

  for (let d = 1; d <= dni; d++) {
    let ileD = 0, ileN = 0;
    for (const osobaId of Object.keys(kody)) {
      const klucz = kluczDnia(d);
      const komorka = kody[osobaId] && kody[osobaId][klucz];
      if (komorka && komorka.kod === "D") ileD++;
      if (komorka && komorka.kod === "N") ileN++;
    }
    if (ileD === 0) ostrzezenia.push({ osoba: null, dzien: d, tekst: "Dzień bez zmiany D" });
    if (ileN === 0) ostrzezenia.push({ osoba: null, dzien: d, tekst: "Dzień bez zmiany N" });
  }

  return ostrzezenia;
}

function normalizujD2Local(x) {
  if (x == null) return {};
  const out = {};
  for (const id of Object.keys(x)) {
    const v = x[id];
    if (v && typeof v === "object") {
      out[id] = {};
      for (const k of Object.keys(v)) out[id][dzienZKluczaLocal(k)] = v[k];
    }
  }
  return out;
}

function dzienZKluczaLocal(k) { return parseInt(String(k).replace(/^d/, ""), 10); }