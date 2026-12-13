// GŁÓWNY MODUŁ APPLIKACJI GRAFIK ZMIAN (etap 3/9)

import { uruchomTlo } from "./tlo.js";
import { PRACOWNICY } from "./config.js";
import { pobierz, ustaw, subskrybuj, zapiszTozsamosc, wczytajTozsamosc } from "./store.js";
import { toast, potwierdz, wybierzTozsamosc, zrobPrzyciskLadowanie } from "./modals.js";
import * as dbMod from "./db.js";
import * as demoMod from "./demo.js";
import { nazwaMiesiaca, przesunMiesiac, kluczDnia, formatDaty } from "./util.js";
import { renderWidok } from "./views.js";
import { kodyZGrafiku } from "./walidacja.js";
import * as edycjaMod from "./edycja.js";
import * as przeplywMod from "./przeplyw.js";
import * as widokiDodatkoweMod from "./widoki-dodatkowe.js";

const el = {
  banerDemo: document.getElementById("baner-demo"),
  miesNazwa: document.getElementById("mies-nazwa"),
  miesWstecz: document.getElementById("mies-wstecz"),
  miesDalej: document.getElementById("mies-dalej"),
  btnTozsamosc: document.getElementById("btn-tozsamosc"),
  btnPowiadomienia: document.getElementById("btn-powiadomienia"),
  btnUdostepnij: document.getElementById("btn-udostepnij"),
  btnPrzelicz: document.getElementById("btn-przelicz"),
  btnEdytuj: document.getElementById("btn-edytuj"),
  btnDrukuj: document.getElementById("btn-drukuj"),
  btnPelny: document.getElementById("btn-pelny"),
  etapBadge: document.getElementById("etap-badge"),
  stepper: document.getElementById("stepper"),
  ramkaZmiana: document.getElementById("ramka-zmiana"),
  ramkaStatus: document.getElementById("ramka-status"),
  widok: document.getElementById("widok"),
  nawigacja: document.getElementById("nawigacja"),
  dlgTozsamosc: document.getElementById("dlg-tozsamosc"),
  dlgPotwierdz: document.getElementById("dlg-potwierdz"),
  dlgPodglad: document.getElementById("dlg-podglad")
};

let aktywnyUnsubMiesiac = null;
let biezacyMiesiac = "";

function _aktywnyModul() {
  const s = pobierz();
  return s.tryb === "demo" ? demoMod : dbMod;
}

function renderujBanerMiesiaca() {
  if (!el.miesNazwa) return;
  const s = pobierz();
  const [r, m] = s.miesiac.split("-").map(Number);
  el.miesNazwa.textContent = nazwaMiesiaca(r, m);
}

function renderujEtap() {
  const s = pobierz();
  if (!el.etapBadge || !el.stepper) return;

  const etykiety = {
    zbieranie: "ZBIERANIE",
    proposta: "PROPOZYCJA",
    opublikowany: "OPUBLIKOWANY"
  };
  const etap = (s.dane && s.dane.etap) ? s.dane.etap : "zbieranie";

  el.etapBadge.textContent = "ETAP: " + (etykiety[etap] || "ZBIERANIE");
  el.etapBadge.className = "badge";

  const segs = ["zbieranie", "propozycja", "opublikowany"];
  let html = "";
  segs.forEach((e, i) => {
    const aktywny = e === etap ? " seg aktywny" : "";
    const zakonczone = (segs.indexOf(etap) > i) ? " seg zakonczone" : "";
    html += `<div class="seg${aktywny}${zakonczone}">${etykiety[e]}</div>`;
    if (i < segs.length - 1) html += `<span class="szewkon">››</span>`;
  });
  el.stepper.innerHTML = html;

  const s2 = pobierz();
  if (s2.dane && s2.dane.etap === "propozycja") {
    renderujBanerPropozycja();
    renderujPasekAkceptacji();
  }
  if (s2.dane && s2.dane.etap === "opublikowany") {
    renderujWstegaZatwierdzenia();
  }
}

function renderujSloty() {
  const s = pobierz();
  const slotObs = document.getElementById("slot-obsadzenie");
  const slotPrac = document.getElementById("slot-pracujacych");
  const slotNar = document.getElementById("slot-naruszenia");
  const slotEtap = document.getElementById("slot-etap");

  if (!s.dane) return;

  let obsadzeni = 0;
  if (s.dane.kody) {
    PRACOWNICY.forEach(p => {
      if (s.dane.kody[p.id] && Object.keys(s.dane.kody[p.id]).length > 0) obsadzeni++;
    });
  }
  if (slotObs) slotObs.querySelector(".slot-wartosc").textContent = obsadzeni + "/5";
  if (slotPrac) slotPrac.querySelector(".slot-wartosc").textContent = "12";
  if (slotNar) slotNar.querySelector(".slot-wartosc").textContent = "0";
  if (slotEtap) slotEtap.querySelector(".slot-wartosc").textContent = (s.dane.etap || "zbieranie").toUpperCase();
}
function renderujRamki() {
  const s = pobierz();

  if (el.ramkaZmiana) {
    const zaw = el.ramkaZmiana.querySelector(".okno-zawartosc");
    if (zaw) {
      if (s.dane && s.dane.ostatniaZmiana) {
        const oz = s.dane.ostatniaZmiana;
        zaw.innerHTML = `<div style="font-size:0.85rem;"><strong>${oz.kto || "—"}</strong> · ${formatDaty(oz.kiedy)}<br>${oz.opis || "—"}</div>`;
      } else {
        zaw.innerHTML = `<div class="placeholder">Brak ostatniej zmiany</div>`;
      }
    }
  }

  if (el.ramkaStatus) {
    const zaw = el.ramkaStatus.querySelector(".okno-zawartosc");
    if (zaw) {
      const online = _aktywnyModul().polaczono();
      const stan = (s.dane && s.dane.status) ? s.dane.status.stan : "brak";
      const komunikat = (s.dane && s.dane.status) ? s.dane.status.komunikat : "";
      const kropka = online ? '<span style="color:var(--c-srebro);">● ONLINE</span>' : '<span style="color:var(--c-srebro6);">○ OFFLINE</span>';
      let etapHtml = "";
      if (stan === "liczenie") {
        etapHtml = `<div style="color:var(--c-neon);">Liczenie… ${komunikat || ""}</div>`;
      } else if (stan === "gotowy") {
        etapHtml = `<div style="color:var(--c-srebro);">Gotowy · ${komunikat || ""}</div>`;
      } else if (stan === "blad") {
        etapHtml = `<div style="color:var(--c-neon);">Błąd · ${komunikat || ""}</div>`;
      } else {
        etapHtml = `<div style="color:var(--c-srebro6);">Brak aktywnego liczenia</div>`;
      }
      zaw.innerHTML = `<div style="font-size:0.85rem;">${kropka}<br>${etapHtml}</div>`;
    }
  }

  widokiDodatkoweMod.renderujPowiadomienia();

  const feedEl = document.getElementById("feed");
  if (feedEl && s.dane) {
    widokiDodatkoweMod.renderFeed(feedEl, s.dane);
  }
}

function renderujWidok() {
  if (!el.widok) return;
  const s = pobierz();
  const kody = s.dane ? kodyZGrafiku(s.dane, s.dane._wersja || null) : {};
  const niezapisane = s.widok === "moje-dni" ? edycjaMod.getNiezapisane(s.miesiac, s.tozsamosc) : {};
  renderWidok(el.widok, s.widok, s.dane, s.dane._wersja || null, { kody, edytowalnyPracownik: s.trybEdycji ? s.tozsamosc : null, niezapisane });
}

function inicjalizujNawigacja() {
  if (!el.nawigacja) return;
  el.nawigacja.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-widok]");
    if (!btn) return;

    const widok = btn.dataset.widok;
    ustaw({ widok });

    el.nawigacja.querySelectorAll("button[data-widok]").forEach(b => {
      b.classList.remove("aktywny");
      if (b.dataset.widok === widok) b.classList.add("aktywny");
    });

    renderujWidok();
  });
}

function inicjalizujPelnyEkran() {
  if (!el.btnPelny) return;
  el.btnPelny.addEventListener("click", () => {
    const okno = document.getElementById("okno-glowne");
    const prawa = document.querySelector(".prawa-kolumna");
    if (!okno) return;
    okno.classList.toggle("pelny");
    if (prawa) {
      if (okno.classList.contains("pelny")) {
        prawa.classList.add("ukryta");
        document.body.classList.add("pelny-ekran");
      } else {
        prawa.classList.remove("ukryta");
        document.body.classList.remove("pelny-ekran");
      }
    }
    toast("info", okno.classList.contains("pelny") ? "Pełny ekran włączony" : "Pełny ekran wyłączony");
  });
}
function inicjalizujBaner() {
  renderujBanerMiesiaca();

  if (el.miesWstecz) el.miesWstecz.addEventListener("click", () => {
    const s = pobierz();
    const nowy = przesunMiesiac(s.miesiac, -1);
    zmienMiesiac(nowy);
  });

  if (el.miesDalej) el.miesDalej.addEventListener("click", () => {
    const s = pobierz();
    const nowy = przesunMiesiac(s.miesiac, 1);
    zmienMiesiac(nowy);
  });

  if (el.btnTozsamosc) el.btnTozsamosc.addEventListener("click", () => {
    wybierzTozsamosc();
  });

  if (el.btnPowiadomienia) el.btnPowiadomienia.addEventListener("click", () => {
    toast("info", "Powiadomienia — funkcja w następnym etapie");
  });

  if (el.btnUdostepnij) el.btnUdostepnij.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("ok", "Link skopiowany do schowka");
    } catch (e) {
      toast("blad", "Nie udało się skopiować linku");
    }
  });
}

async function zmienMiesiac(nowyMiesiac) {
  if (aktywnyUnsubMiesiac) {
    aktywnyUnsubMiesiac();
    aktywnyUnsubMiesiac = null;
  }

  ustaw({ miesiac: nowyMiesiac });
  biezacyMiesiac = nowyMiesiac;
  renderujBanerMiesiaca();
  renderujEtap();
  renderujSloty();

  try {
    aktywnyUnsubMiesiac = _aktywnyModul().subskrybujMiesiac(nowyMiesiac, (dane) => {
      if (dane) dane._miesiac = nowyMiesiac;
      ustaw({ dane });
      renderujEtap();
      renderujSloty();
      renderujRamki();
      renderujWidok();
      widokiDodatkoweMod.renderujPowiadomienia();
      const feedEl2 = document.getElementById("feed");
      if (feedEl2 && dane) {
        widokiDodatkoweMod.renderFeed(feedEl2, dane);
      }
    });
  } catch (err) {
    toast("blad", "Błąd ładowania miesiąca: " + (err && err.message ? err.message : err));
    console.error(err);
  }
}

function inicjalizujPrzyciskiGlowne() {
  if (el.btnPrzelicz) {
    el.btnPrzelicz.addEventListener("click", async () => {
      await przeplywMod.przeliczGrafik();
      renderujBanerPropozycja();
      renderujPasekAkceptacji();
      renderujSloty();
      renderujWidok();
    });
  }

  if (el.btnEdytuj) {
    el.btnEdytuj.addEventListener("click", () => {
      const s = pobierz();
      const etap = s.dane && s.dane.etap ? s.dane.etap : "zbieranie";
      if (etap === "opublikowany") {
        toast("blad", "GRAFIK ZATWIERDZONY, EDYCJA ZABLOKOWANA");
        return;
      }
      edycjaMod.setTrybEdycji(!s.trybEdycji);
      toast("info", s.trybEdycji ? "Tryb edycji wyłączony" : "Tryb edycji włączony - edytuj tylko swój wiersz");
      renderujWidok();
    });
  }

  if (el.btnDrukuj) {
    el.btnDrukuj.addEventListener("click", () => {
      window.print();
    });
  }
}

function inicjalizujTozsamosc() {
  const s = pobierz();
  const zapisane = wczytajTozsamosc();
  if (zapisane) {
    ustaw({ tozsamosc: zapisane });
  } else {
    setTimeout(() => wybierzTozsamosc(), 100);
  }
}
// ---------------------------------------------------------------
// Inicjalizacja aplikacji
// ---------------------------------------------------------------
async function init() {
  try {
    // (1) ZAWSZE lokalnie — nie czekamy na bazę
    uruchomTlo();

    const s = pobierz();
    biezacyMiesiac = s.miesiac;

    renderujBanerMiesiaca();
    renderujEtap();
    renderujSloty();
    renderujWidok();

    inicjalizujBaner();
    inicjalizujNawigacja();
    inicjalizujPelnyEkran();
    inicjalizujPrzyciskiGlowne();
    inicjalizujTozsamosc();
    widokiDodatkoweMod.inicjalizujWyszukiwarkę();
    widokiDodatkoweMod.inicjalizujFiltry();
    widokiDodatkoweMod.inicjalizujEksport();
    widokiDodatkoweMod.inicjalizujDrukowanie();

    // Pokaż baner demo jeśli tryb demo
    if (s.tryb === "demo" && el.banerDemo) {
      el.banerDemo.hidden = false;
    }

    // (2) Dopiero potem inicjalizacja bazy i subskrypcja miesiąca
    try {
      const wynik = await _aktywnyModul().inicjuj();
      ustaw({ tryb: wynik.tryb, polaczono: wynik.polaczono });
      renderujRamki();

      await zmienMiesiac(biezacyMiesiac);
    } catch (err) {
      toast("blad", "Błąd inicjalizacji danych: " + (err && err.message ? err.message : err));
      console.error(err);
      // Mimo błędu bazy UI działa lokalnie
      renderujRamki();
    }

  } catch (err) {
    console.error("Błąd krytyczny init():", err);
    toast("blad", "Błąd uruchomienia aplikacji: " + (err && err.message ? err.message : err));
  }
}

document.addEventListener("DOMContentLoaded", init);