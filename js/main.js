// GŁÓWNY MODUŁ APLIKACJI GRAFIK ZMIAN — nowy układ (pkt 1, 2, 6, 7, 10, 11, 13)

import { uruchomTlo } from "./tlo.js";
import { PRACOWNICY } from "./config.js";
import { pobierz, ustaw, subskrybuj, zapiszTozsamosc, wczytajTozsamosc } from "./store.js";
import { toast, potwierdz, wybierzTozsamosc, zrobPrzyciskLadowanie } from "./modals.js";
import * as dbMod from "./db.js";
import * as demoMod from "./demo.js";
import { nazwaMiesiaca, przesunMiesiac, formatDaty, swieta_pl } from "./util.js";
import { renderWidok } from "./views.js";
import { kodyZGrafiku, sumyGodzin } from "./walidacja.js";
import { nazwaWariantu, WARIANTY, WYMIAR_H, WYMIAR_LACZONY_H } from "./config.js";
import { inicjujKalendarz, renderuj as renderujKalendarz } from "./calendar.js";
import * as edycjaMod from "./edycja.js";
import * as przeplywMod from "./przeplyw.js";
import * as widokiDodatkoweMod from "./widoki-dodatkowe.js";
import * as gieldaMod from "./gielda.js";

// ============================================================================
// DIAGNOSTYKA BŁĘDÓW URUCHAMIANIA (czerwony pasek u góry + sekcja DIAGNOSTYKA)
// ============================================================================
let _diagnostykaLista = [];

function _diagnostykaWpis(krok, msg) {
  const wpis = { krok, czas: new Date().toISOString(), msg: String(msg) };
  _diagnostykaLista.push(wpis);
  const sekcja = document.getElementById("sekcja-diagnostyka");
  if (sekcja) {
    const w = document.createElement("div");
    w.style.padding = "0.4rem 0.6rem";
    w.style.fontSize = "0.75rem";
    w.style.fontFamily = "'Orbitron', system-ui";
    w.style.borderBottom = "1px solid var(--c-srebro6)";
    w.textContent = "[" + wpis.czas.slice(11, 19) + "] " + krok + ": " + wpis.msg;
    sekcja.appendChild(w);
    sekcja.hidden = false;
  }
}

function pokazBarebBladu(msg, plik, linia) {
  const pasek = document.getElementById("pasek-bledu");
  if (!pasek) return;
  const tresc = pasek.querySelector("#tresc-bledu") || pasek;
  tresc.textContent = (plik ? plik + ":" : "") + (linia ? linia + " — " : "") + msg;
  pasek.hidden = false;
  const ukryj = pasek.querySelector("#ukryj-blad") || document.createElement("button");
  if (!pasek.querySelector("#ukryj-blad")) {
    ukryj.id = "ukryj-blad";
    ukryj.className = "btn btn-ghost";
    ukryj.textContent = "UKRYJ";
    ukryj.addEventListener("click", () => { pasek.hidden = true; });
    pasek.appendChild(ukryj);
  }
  _diagnostykaWpis("BŁĄD URUCHAMIANIA", (plik ? plik + ":" : "") + (linia ? linia + " — " : "") + msg);
}

window.addEventListener("error", (ev) => {
  pokazBarebBladu(ev.message || "Błąd skryptu", ev.filename, ev.lineno);
});

window.addEventListener("unhandledrejection", (ev) => {
  pokazBarebBladu(ev.reason && ev.reason.message ? ev.reason.message : String(ev.reason), "", "");
});

const el = {
  pasekInfoSrodkowe: document.getElementById("pasek-info-srodkowe"),
  pasekInfoSrodkoweText: document.getElementById("pasek-info-srodkowe-text"),
  pasekInfoData: document.getElementById("pasek-info-data"),
  btnMiesiacLewo: document.getElementById("btn-miesiac-lewo"),
  btnNazwaMiesiaca: document.getElementById("btn-nazwa-miesiaca"),
  btnMiesiacPrawo: document.getElementById("btn-miesiac-prawo"),
  btnTozsamosc: document.getElementById("btn-tozsamosc"),
  avatarTozsamosc: document.getElementById("avatar-tozsamosc"),
  nazwaTozsamosc: document.getElementById("nazwa-tozsamosc"),
  btnZapiszWlasne: document.getElementById("btn-zapisz-wlasne"),
  btnPrzelicz: document.getElementById("btn-przelicz"),
  btnDrukuj: document.getElementById("btn-drukuj"),
  btnGrafiki: document.getElementById("btn-grafiki"),
  btnArchiwum: document.getElementById("btn-archiwum"),
  zakladkiWarianty: document.getElementById("zakladki-warianty"),
  btnPokazRoznice: document.getElementById("btn-pokaz-roznice"),
  pasekAkceptacji: document.getElementById("pasek-akceptacji"),
  kalendarzContainer: document.getElementById("kalendarz-container"),
  tabelaGodziny: document.getElementById("tabela-godziny"),
  blokGodziny: document.querySelector(".blok-godziny"),
  blokGodzinyZawartosc: document.getElementById("blok-godziny-zawartosc"),
  blokGodzinyStrzalka: document.getElementById("blok-godziny-strzalka"),
  ustWymiarH: document.getElementById("ust-wymiarH"),
  ustWymiarLaczonyH: document.getElementById("ust-wymiarLaczonyH"),
  ustSwietaPl: document.getElementById("ust-swieta-pl"),
  ustawieniaSwietaChipy: document.getElementById("ustawienia-swieta-chipy"),
  sekcjaZamiana: document.getElementById("sekcja-zamiana"),
  btnGielda: document.getElementById("btn-gielda"),
  stopka: document.getElementById("stopka"),
  dlgPodglad: document.getElementById("dlg-podglad"),
  dlgTozsamosc: document.getElementById("dlg-tozsamosc")
};

function renderujPasekInfo() {
  const s = pobierz();
  const osoba = PRACOWNICY.find(p => p.id === s.tozsamosc) || { nazwa: "—" };
  const [r, m] = s.miesiac.split("-").map(Number);
  const miesiacNazwa = nazwaMiesiaca(r, m).toUpperCase();

  let status = "ZBIERANIE";
  if (widokArchiwumAktywny) {
    status = "ARCHIWUM";
  } else if (s.dane) {
    if (s.dane.etap === "opublikowany") status = "AKTUALNY";
    else if (s.dane.etap === "propozycja") status = "PROPOZYCJA";
    else if (s.dane.etap === "zbieranie") status = "ZBIERANIE";
  }

  el.pasekInfoSrodkoweText.textContent = osoba.nazwa.toUpperCase() + " · " + miesiacNazwa + " " + r + " · " + status;
  const st = document.getElementById("status-tag");
  if (st) st.textContent = "● " + (s.tryb === "demo" ? "DEMO" : status);

function renderujEtap() {
  const s = pobierz();
  const etapa = s.dane && s.dane.etap ? s.dane.etap : "zbieranie";

  const pokaz = etapa === "propozycja";
  if (el.zakladkiWarianty) el.zakladkiWarianty.hidden = !pokaz;
  if (el.pasekAkceptacji) el.pasekAkceptacji.hidden = !pokaz;

  if (pokaz) {
    przeplywMod.renderujPasekAkceptacji(el.pasekAkceptacji);
  }

  if (etapa === "opublikowany" || etapa === "propozycja") {
    if (el.blokGodziny) el.blokGodziny.hidden = false;
    renderujTabelaGodzin();
  } else {
    if (el.blokGodziny) el.blokGodziny.hidden = true;
  }

  renderujPasekInfo();
  renderujUstawieniaMiesiaca();
}

function renderujTabelaGodzin() {
  const s = pobierz();
  const dane = s.dane;
  if (!dane || !el.tabelaGodziny) return;

  const kody = kodyZGrafiku(dane, dane._wersja || null);
  const tbody = el.tabelaGodziny;
  tbody.innerHTML = "";

  PRACOWNICY.forEach(p => {
    const sumy = sumyGodzin(p.id, kody, dane);
    const tr = document.createElement("tr");
    const kolor = sumy.obiekt1 > sumy.cel1 ? "var(--c-neon)" : (sumy.obiekt1 < sumy.cel1 ? "var(--c-srebro5)" : "var(--c-srebro)");
    const sStyl = "padding:0.4rem;border-bottom:1px solid var(--c-srebro6);text-align:right;";
    tr.innerHTML =
      "<td style=\"padding:0.4rem;border-bottom:1px solid var(--c-srebro6);color:var(--c-srebro);\">" + p.nazwa + "</td>" +
      "<td style=\"" + sStyl + "color:" + kolor + ";\">" + sumy.obiekt1 + "</td>" +
      "<td style=\"" + sStyl + "color:var(--c-srebro);\">" + sumy.obiekt2 + "</td>" +
      "<td style=\"" + sStyl + "color:var(--c-srebro);\">" + sumy.urlop + "</td>" +
      "<td style=\"" + sStyl + "color:var(--c-srebro);\">" + sumy.chDni + "</td>" +
      "<td style=\"" + sStyl + "color:var(--c-srebro);\">" + sumy.razem + "</td>" +
      "<td style=\"" + sStyl + "color:" + kolor + ";\">" + sumy.cel1 + "</td>" +
      "<td style=\"" + sStyl + "color:" + kolor + ";\">" + sumy.nadgodziny + "</td>";
    tbody.appendChild(tr);
  });
}

function renderujUstawieniaMiesiaca() {
  const s = pobierz();
  const dane = s.dane || {};
  const ust = dane.ustawienia || {};
  if (el.ustWymiarH) el.ustWymiarH.value = ust.wymiarH != null ? ust.wymiarH : WYMIAR_H;
  if (el.ustWymiarLaczonyH) el.ustWymiarLaczonyH.value = ust.wymiarLaczonyH != null ? ust.wymiarLaczonyH : WYMIAR_LACZONY_H;
  if (el.ustawieniaSwietaChipy) {
    el.ustawieniaSwietaChipy.innerHTML = "";
    const swieta = ust.swieta || [];
    if (swieta.length === 0) {
      const [r, mm] = s.miesiac.split("-").map(Number);
      const domyslne = swieta_pl(r, mm);
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.style.color = "var(--c-srebro5)";
      chip.textContent = "Święta PL (domyślne): " + domyslne.join(", ");
      el.ustawieniaSwietaChipy.appendChild(chip);
    } else {
      swieta.forEach(d => {
        const chip = document.createElement("span");
        chip.className = "chip";
        chip.textContent = d;
        el.ustawieniaSwietaChipy.appendChild(chip);
      });
    }
  }
}

async function zapiszUstawienieMiesiaca(klucz, wartosc) {
  const s = pobierz();
  const ust = { ...(s.dane && s.dane.ustawienia ? s.dane.ustawienia : {}), [klucz]: wartosc };

function zmienMiesiac(nowyMiesiac) {
  if (aktywnyUnsubMiesiac) {
    aktywnyUnsubMiesiac();
    aktywnyUnsubMiesiac = null;
  }

  ustaw({ miesiac: nowyMiesiac, widokArchiwum: false });
  biezacyMiesiac = nowyMiesiac;
  widokArchiwumAktywny = false;
  renderujBanerMiesiaca();
  renderujEtap();
  renderujWidok();
  renderujTabelaGodzin();
  renderujKalendarz();

  const kalEl = document.getElementById("kalendarz-container");
  if (kalEl) kalEl.style.display = "block";

  try {
    aktywnyUnsubMiesiac = _aktywnyModul().subskrybujMiesiac(nowyMiesiac, (dane) => {
      if (dane) dane._miesiac = nowyMiesiac;
      ustaw({ dane });
      renderujEtap();
      renderujWidok();
      renderujTabelaGodzin();
    });
  } catch (err) {
    toast("blad", "Błąd ładowania miesiąca: " + (err && err.message ? err.message : err));
    console.error(err);
  }
}

function otworzListeMiesiecy() {
  const s = pobierz();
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
  tytul.textContent = "WYBIERZ MIESIĄC";
  dlg.appendChild(tytul);

  const lista = document.createElement("div");
  lista.style.display = "flex";
  lista.style.flexDirection = "column";
  lista.style.gap = "0.3rem";
  lista.style.maxHeight = "400px";
  lista.style.overflowY = "auto";

  for (let i = -12; i <= 6; i++) {
    const ym = przesunMiesiac(s.miesiac, i);
    const [yr, mo] = ym.split("-").map(Number);
    const btn = document.createElement("button");
    btn.className = "btn btn-ghost";
    btn.style.textAlign = "left";
    btn.style.padding = "0.5rem";
    btn.style.fontSize = "0.85rem";
    btn.textContent = nazwaMiesiaca(yr, mo).toUpperCase() + " " + yr;
    if (ym === s.miesiac) {
      btn.style.background = "var(--c-czerwien)";
      btn.style.color = "var(--c-srebro)";
    }
    btn.addEventListener("click", () => {
      zmienMiesiac(ym);
      dlg.remove();
    });
    lista.appendChild(btn);
  }
  dlg.appendChild(lista);

  const btnZamknij = document.createElement("button");
  btnZamknij.className = "btn btn-glowny";
  btnZamknij.textContent = "ZAMKNIJ";

function otworzListeOsob() {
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
  tytul.textContent = "WYBIERZ OSOBĘ";
  dlg.appendChild(tytul);

  const lista = document.createElement("div");
  lista.style.display = "flex";
  lista.style.flexDirection = "column";
  lista.style.gap = "0.3rem";

  PRACOWNICY.forEach(p => {
    const btn = document.createElement("button");
    btn.className = "btn btn-ghost";
    btn.style.textAlign = "left";
    btn.style.padding = "0.5rem";
    btn.style.fontSize = "0.85rem";
    btn.style.display = "flex";
    btn.style.alignItems = "center";
    btn.style.gap = "0.5rem";
    const s = pobierz();
    const aktywny = s.tozsamosc === p.id;
    if (aktywny) {
      btn.style.background = "var(--c-czerwien)";
      btn.style.color = "var(--c-srebro)";
    }
    const avatar = document.createElement("div");
    avatar.style.width = "24px";
    avatar.style.height = "24px";
    avatar.style.background = "var(--c-srebro)";
    avatar.style.color = "var(--c-tlo)";
    avatar.style.border = "1px solid var(--c-czerwien)";
    avatar.style.display = "flex";
    avatar.style.alignItems = "center";
    avatar.style.justifyContent = "center";
    avatar.style.fontFamily = "'Orbitron', system-ui";
    avatar.style.fontWeight = "900";
    avatar.style.fontSize = "0.8rem";
    avatar.style.clipPath = "polygon(4px 0%,100% 0%,100% calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,0% 4px)";
    avatar.textContent = p.skrot;
    btn.appendChild(avatar);
    const nazwa = document.createElement("span");
    nazwa.textContent = p.nazwa;
    btn.appendChild(nazwa);
    btn.addEventListener("click", () => {
      ustaw({ tozsamosc: p.id });
      zapiszTozsamosc(p.id);
      renderujAvatar();
      renderujPasekInfo();
      renderujWidok();
      dlg.remove();
    });
    lista.appendChild(btn);
  });
  dlg.appendChild(lista);

  const btnZamknij = document.createElement("button");
  btnZamknij.className = "btn btn-glowny";
  btnZamknij.textContent = "ZAMKNIJ";
  btnZamknij.addEventListener("click", () => dlg.remove());
  dlg.appendChild(btnZamknij);

  document.body.appendChild(dlg);
  setTimeout(() => {
    document.addEventListener("click", function zamknij(ev) {
      if (!dlg.contains(ev.target)) { dlg.remove(); document.removeEventListener("click", zamknij); }
    }, 100);
  });
}

function inicjalizujBaner() {
  renderujBanerMiesiaca();

  el.btnMiesiacLewo.addEventListener("click", () => {
    const s = pobierz();
    const nowy = przesunMiesiac(s.miesiac, -1);
    zmienMiesiac(nowy);
  });

  el.btnMiesiacPrawo.addEventListener("click", () => {
    const s = pobierz();
    const nowy = przesunMiesiac(s.miesiac, 1);

function inicjalizujNawigacja() {
  el.btnGrafiki.addEventListener("click", () => {
    widokArchiwumAktywny = false;
    el.btnGrafiki.classList.add("aktywny");
    el.btnArchiwum.classList.remove("aktywny");

    if (el.sekcjaZamiana) el.sekcjaZamiana.hidden = true;
    if (el.blokGodziny) el.blokGodziny.hidden = false;

    renderujPasekInfo();
    renderujEtap();
    renderujWidok();
    renderujTabelaGodzin();
  });

  el.btnArchiwum.addEventListener("click", () => {
    widokArchiwumAktywny = true;
    el.btnArchiwum.classList.add("aktywny");
    el.btnGrafiki.classList.remove("aktywny");

    if (el.sekcjaZamiana) el.sekcjaZamiana.hidden = true;
    if (el.blokGodziny) el.blokGodziny.hidden = true;

    renderujPasekInfo();
    widokiDodatkoweMod.renderArchiwum(el.kalendarzContainer, pobierz().dane || {});
  });

  el.btnGielda.addEventListener("click", () => {
    widokArchiwumAktywny = false;
    el.btnGielda.classList.add("aktywny");
    el.btnGrafiki.classList.remove("aktywny");
    el.btnArchiwum.classList.remove("aktywny");


function inicjalizujPrzyciskiGlowne() {
  el.btnZapiszWlasne.addEventListener("click", async () => {
    const s = pobierz();
    const niezap = edycjaMod.getNiezapisane(s.miesiac, s.tozsamosc);
    if (!niezap || Object.keys(niezap).length === 0) {
      toast("info", "Brak niezapisanych zmian");
      return;
    }
    const potwierdzone = await potwierdz("ZAPISZ MOJE DNI", "Zapisać wszystkie niezapisane zmiany dla Twojej osoby?");
    if (!potwierdzone) return;
    await zrobPrzyciskLadowanie(el.btnZapiszWlasne, async () => {
      await edycjaMod.zapiszWlasneDni(s.tozsamosc, s.miesiac, niezap, s.dane);
      renderujWidok();
      renderujTabelaGodzin();
    });
  });

  el.btnPrzelicz.addEventListener("click", async () => {
    const s = pobierz();
    if (s.dane && s.dane.status && s.dane.status.stan === "liczenie") {
      toast("blad", "TRWA LICZENIE (3 WARIANTY), SPRÓBUJ ZA CHWILĘ");
      return;
    }
    el.stopka.textContent = "TRWA LICZENIE (3 WARIANTY)";
    el.stopka.style.color = "var(--c-neon)";
    await zrobPrzyciskLadowanie(el.btnPrzelicz, async () => {
      await przeplywMod.przeliczGrafik();
      renderujEtap();
    });
    el.stopka.textContent = "BAZA DANYCH: POŁĄCZONO · BRAK AKTYWNEGO LICZENIA";
    el.stopka.style.color = "var(--c-srebro5)";
  });

  if (el.ustWymiarH) el.ustWymiarH.addEventListener("change", () => zapiszUstawienieMiesiaca("wymiarH", Number(el.ustWymiarH.value)));
  if (el.ustWymiarLaczonyH) el.ustWymiarLaczonyH.addEventListener("change", () => zapiszUstawienieMiesiaca("wymiarLaczonyH", Number(el.ustWymiarLaczonyH.value)));
  if (el.ustSwietaPl) el.ustSwietaPl.addEventListener("click", async () => {
    const s = pobierz();
    const [r, mm] = s.miesiac.split("-").map(Number);
    await zapiszUstawienieMiesiaca("swieta", swieta_pl(r, mm));
    toast("ok", "Święta PL wstawione dla " + nazwaMiesiaca(r, mm));
  });

  el.btnDrukuj.addEventListener("click", () => {
    const s = pobierz();
    const [r, m] = s.miesiac.split("-").map(Number);
    const etap = s.dane && s.dane.etap ? s.dane.etap : "zbieranie";
    const statusMap = { zbieranie: "ZBIERANIE", propozycja: "PROPOZYCJA", opublikowany: "OPUBLIKOWANY" };
    const wariantKlucz = s.dane && s.dane.wariant ? s.dane.wariant : (s.dane && s.dane._wersja ? s.dane._wersja : null);
    const nazwaW = wariantKlucz ? nazwaWariantu(wariantKlucz) : "";

    const tytulEl = document.getElementById("wydruk-tytul");
    const dataEl = document.getElementById("wydruk-data");

    if (tytulEl) tytulEl.textContent = "GRAFIK · " + nazwaMiesiaca(r, m).toUpperCase() + " " + r + " · " + nazwaW + " · " + (statusMap[etap] || "ZBIERANIE");
    if (dataEl) {
      const teraz = new Date();
      dataEl.textContent = teraz.toLocaleDateString("pl-PL") + " " + teraz.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
    }

    toast("info", "Wydrukujesz grafik — w oknie drukowania wybierz „Zapisz jako PDF”.");
    window.print();
  });

  el.zakladkiWarianty.querySelectorAll(".zakladka-wariant").forEach(btn => {
    btn.addEventListener("click", () => {
      const wariant = btn.dataset.wariant;
      const s = pobierz();
      if (s.dane && s.dane.propozycja && s.dane.propozycja.warianty) {
        ustaw({ dane: { ...s.dane, _wersja: wariant } });
        renderujWidok();
        renderujTabelaGodzin();
        przeplywMod.renderujPasekAkceptacji(el.pasekAkceptacji);
      }
    });
  });

  el.btnPokazRoznice.addEventListener("click", () => {
    const s = pobierz();
    if (!s.dane || !s.dane.propozycja || !s.dane.propozycja.warianty) {
      toast("info", "Brak aktywnej propozycji do porównania");
      return;
    }
    const wariantyKlucze = Object.keys(s.dane.propozycja.warianty);
    const aktualny = s.dane._wersja || wariantyKlucze[0];
    const inny = wariantyKlucze.find(w => w !== aktualny) || aktualny;
    const wA = s.dane.propozycja.warianty[aktualny];
    const wB = s.dane.propozycja.warianty[inny];
    const nazwaA = nazwaWariantu(aktualny);
    const nazwaB = nazwaWariantu(inny);
    let roznice = 0;
    let total = 0;
    PRACOWNICY.forEach(p => {
      for (let d = 1; d <= 31; d++) {
        const klucz = "d" + String(d).padStart(2, "0");
        const a = (wA && wA.grafik && wA.grafik[p.id] && wA.grafik[p.id][klucz]) || null;
        const b = (wB && wB.grafik && wB.grafik[p.id] && wB.grafik[p.id][klucz]) || null;
        total++;
        if (a !== b) roznice++;
      }
    });
    toast("info", "RÓŻNICE: " + nazwaA + " vs " + nazwaB + " — " + roznice + " z " + total + " komórek różni się");

function _stopkaTryb() {
  const s = pobierz();
  const stopka = document.getElementById("stopka");
  if (!stopka) return;
  if (s.tryb === "demo") {
    stopka.textContent = "TRYB DEMO · BRAK AKTYWNEGO LICZENIA";
  } else {
    stopka.textContent = "BAZA DANYCH: POŁĄCZONO · BRAK AKTYWNEGO LICZENIA";
  }
  stopka.style.color = "var(--c-srebro5)";
}

function _aktualizujBanerZmienione() {
  const s = pobierz();
  const baner = document.getElementById("baner-zmienione");
  const tekst = document.getElementById("baner-zmienione-tekst");
  if (!baner || !tekst) return;
  const zm = s.dane && s.dane.wejscieZmienione ? s.dane.wejscieZmienione : 0;
  const kiedy = s.dane && s.dane.propozycja && s.dane.propozycja.kiedy ? s.dane.propozycja.kiedy : 0;
  if (zm > kiedy && kiedy > 0) {
    baner.hidden = false;
    tekst.textContent = "WPISY ZMIENIONE PO PRZELICZENIU – PRZELICZ PONOWNIE";
  } else {
    baner.hidden = true;
  }
}

export async function inicjalizujAplikację() {
  async function _krok(nazwa, fn) {
    try { await fn(); } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      _diagnostykaWpis(nazwa, msg);
      toast("blad", nazwa + ": " + msg);
    }
  }

  // 1. tożsamość
  await _krok("TOŻSAMOŚĆ", async () => { inicjalizujTozsamosc(); });

  // 2. tło
  await _krok("TŁO", async () => { uruchomTlo(); });

  // 3. data i baner miesiąca
  await _krok("BANER MIESIĄCA", async () => {
    aktualizujDate();
    setInterval(aktualizujDate, 60000);
    renderujBanerMiesiaca();
  });

  // 4. baza (demo / firebase)
  await _krok("BAZA", async () => {
    const wynik = await _aktywnyModul().inicjuj();
    ustaw({ tryb: wynik.tryb, polaczono: wynik.polaczono });
    _stopkaTryb();
  });

  // 5. miesiąc + nawigacja
  await _krok("MIESIĄC I NAWIGACJA", async () => {
    const s = pobierz();
    biezacyMiesiac = s.miesiac;
    renderujEtap();
    renderujWidok();
    renderujTabelaGodzin();
    inicjalizujBaner();
    inicjalizujNawigacja();
    inicjalizujPrzyciskiGlowne();
    gieldaMod.inicjalizujObsługęGiełdy();
    widokiDodatkoweMod.inicjalizujDrukowanie();
  });

function inicjalizujTozsamosc() {
  const s = pobierz();
  const zapisane = wczytajTozsamosc();
  if (zapisane) {
    ustaw({ tozsamosc: zapisane });
  } else {
    setTimeout(() => wybierzTozsamosc(), 100);
  }
  renderujAvatar();
  renderujPasekInfo();
}

function renderujAvatar() {
  const s = pobierz();
  const osoba = PRACOWNICY.find(p => p.id === s.tozsamosc);
  if (osoba) {
    el.avatarTozsamosc.textContent = osoba.skrot;
    el.nazwaTozsamosc.textContent = osoba.nazwa.toUpperCase();
  } else {
    el.avatarTozsamosc.textContent = "?";
    el.nazwaTozsamosc.textContent = "—";
  }
}

let aktywnyUnsubMiesiac = null;
let biezacyMiesiac = "";
let blokGodzinyOtwarty = false;
let widokArchiwumAktywny = false;

function _aktywnyModul() {
  const s = pobierz();
  return s.tryb === "demo" ? demoMod : dbMod;
}

document.addEventListener("DOMContentLoaded", inicjalizujAplikację);


  // 6. subskrypcja miesiąca + render kalendarza (kalendarz zawsze się rysuje)
  await _krok("SUBSKRYPCJA I KALENDARZ", async () => {
    await zmienMiesiac(biezacyMiesiac);
    inicjujKalendarz();
    renderujKalendarz();
    _aktualizujBanerZmienione();
  });
}

  });

  if (el.blokGodzinyStrzalka && el.blokGodzinyZawartosc) {
    el.blokGodzinyStrzalka.addEventListener("click", () => {
      blokGodzinyOtwarty = !blokGodzinyOtwarty;
      el.blokGodzinyZawartosc.hidden = !blokGodzinyOtwarty;
      el.blokGodzinyStrzalka.textContent = blokGodzinyOtwarty ? "▲" : "▼";
    });
  }
}

    document.getElementById("kalendarz-container")?.classList.add("hidden");
    document.getElementById("okno-dzien")?.close();

    if (el.sekcjaZamiana) el.sekcjaZamiana.hidden = false;
    if (el.blokGodziny) el.blokGodziny.hidden = true;

    renderujPasekInfo();
    gieldaMod.renderujGielda(el.sekcjaZamiana, "aktualny");
  });
}

    zmienMiesiac(nowy);
  });

  el.btnNazwaMiesiaca.addEventListener("click", () => {
    otworzListeMiesiecy();
  });

  el.btnTozsamosc.addEventListener("click", () => {
    otworzListeOsob();
  });
}

  btnZamknij.addEventListener("click", () => dlg.remove());
  dlg.appendChild(btnZamknij);

  document.body.appendChild(dlg);
  setTimeout(() => {
    document.addEventListener("click", function zamknij(ev) {
      if (!dlg.contains(ev.target)) { dlg.remove(); document.removeEventListener("click", zamknij); }
    }, 100);
  });
}

  try {
    const mod = s.tryb === "demo" ? await import("./demo.js") : await import("./db.js");
    await mod.zapiszUstawienia(s.miesiac, ust);
    ustaw({ dane: { ...s.dane, ustawienia: ust } });
    renderujUstawieniaMiesiaca();
    renderujTabelaGodzin();
  } catch (e) {
    toast("blad", "Błąd zapisu ustawień: " + (e && e.message ? e.message : e));
  }
}

}

function aktualizujDate() {
  const teraz = new Date();
  const opcje = { weekday: "long", year: "numeric", month: "long", day: "numeric" };
  el.pasekInfoData.textContent = teraz.toLocaleDateString("pl-PL", opcje).toUpperCase();
}

function renderujBanerMiesiaca() {
  const s = pobierz();
  const [r, m] = s.miesiac.split("-").map(Number);
  el.btnNazwaMiesiaca.textContent = nazwaMiesiaca(r, m).toUpperCase() + " " + r;
}
