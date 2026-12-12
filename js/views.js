// js/views.js — Renderowanie ogólnego shella UI, paneli tekstowych, toastów, motywu i walidacji.
// Nie renderuje siatki (to grid.js) — odpowiada za otoczenie i przełączanie zakładek.
// Komentarze po polsku.

import { store } from "./store.js";
import { ETAP_LABEL, ETAP_KOLOR, MIESIACE_PL, KODY } from "./config.js";
import { formatDzien, dniWMiesiacu, jestWeekendLubSwietem, escapeHtml } from "./util.js";

const el = (id) => document.getElementById(id);
const qs = (sel, root=document) => root.querySelector(sel);
function qsAll(sel, root=document) { return Array.from(root.querySelectorAll(sel)); }

// ---------- Toasty ----------
export function pokazToast(tekst, typ = "sukces") {
  const kontener = el("toasts") || document.body;
  const toast = document.createElement("div");
  toast.className = `toast toast-${typ}`;
  toast.setAttribute("role", "alert");
  toast.setAttribute("aria-live", "polite");
  toast.innerHTML = `<span class="toast-tekst">${escapeHtml(tekst)}</span>
    <button class="toast-zamknij" aria-label="Zamknij powiadomienie">×</button>`;
  kontener.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("pokaz"));
  const usun = () => {
    toast.classList.remove("pokaz");
    setTimeout(() => toast.remove(), 300);
  };
  toast.querySelector(".toast-zamknij").addEventListener("click", usun);
  setTimeout(usun, 4000);
}

// ---------- Motyw ----------
export function applyMotyw(motyw) {
  document.documentElement.classList.remove("motyw-jasny","motyw-ciemny","motyw-system");
  if (motyw === "system") {
    motyw = window.matchMedia("(prefers-color-scheme: dark)").matches ? "ciemny" : "jasny";
  }
  document.documentElement.classList.add(`motyw-${motyw}`);
  const btnJ = qs('[data-motyw="jasny"]');
  const btnC = qs('[data-motyw="ciemny"]');
  if (btnJ) btnJ.classList.toggle("aktywny", motyw === "jasny");
  if (btnC) btnC.classList.toggle("aktywny", motyw === "ciemny");
}

// ---------- Chip tożsamości ----------
export function renderTozsamosc(tozsamosc) {
  const nazwa = el("nazwaTozsamosc");
  const avatar = el("avatarTozsamosc");
  if (!nazwa || !avatar) return;
  if (tozsamosc) {
    avatar.textContent = tozsamosc.awatar || "?";
    avatar.style.backgroundColor = tozsamosc.kolor || "#2f6df6";
    nazwa.textContent = tozsamosc.imie || tozsamosc.id;
    el("chipTozsamosc").classList.add("zalogowany");
  } else {
    avatar.textContent = "?";
    avatar.style.backgroundColor = "";
    nazwa.textContent = "— wybierz —";
    el("chipTozsamosc").classList.remove("zalogowany");
  }
}

// ---------- Nagłówek strony / miesiąc ----------
export function renderNaglowek(rok, miesiac, etap) {
  const t = el("miesiacStrony");
  const bc = el("bcMiesiac");
  const label = `${MIESIACE_PL[miesiac - 1]} ${rok}`;
  if (t) t.textContent = label;
  if (bc) bc.textContent = label;
  const kontener = el("statusBadges");
  if (!kontener) return;
  kontener.innerHTML = "";
  const badge = document.createElement("span");
  badge.className = "badge badge-etap";
  badge.textContent = `${ETAP_LABEL[etap] || etap}`;
  badge.style.backgroundColor = ETAP_KOLOR[etap] || "#64748b";
  kontener.appendChild(badge);
  if (etap === "opublikowany") {
    const zamek = document.createElement("span");
    zamek.className = "badge badge-zamek";
    zamek.title = "Grafik opublikowany — edycja zablokowana";
    zamek.textContent = "🔒 Zablokowany";
    kontener.appendChild(zamek);
  }
}

// ---------- Pasek statystyk ----------
export function renderStatbar({ obsadzenie, pracujacy, naruszenia } = {}) {
  const wO = el("statObsadzenieW");
  const wP = el("statPracujacyW");
  const wN = el("naruszeniaLiczba");
  if (wO) wO.textContent = obsadzenie != null ? obsadzenie : "—";
  if (wP) wP.textContent = pracujacy != null ? pracujacy : "—";
  if (wN) wN.textContent = naruszenia != null ? naruszenia : "0";
}

// ---------- Stepper etapów ----------
export function renderStepper(etap) {
  const idx = { zbieranie: 0, propozycja: 1, opublikowany: 2 };
  qsAll(".krok", el("stepper")).forEach((k) => {
    const aktywny = k.dataset.krok === etap;
    const zakonczony = idx[k.dataset.krok] < idx[etap];
    k.setAttribute("aria-selected", aktywny ? "true" : "false");
    k.classList.toggle("aktywny", aktywny);
    k.classList.toggle("zakonczony", zakonczony);
  });
}

// ---------- Banner ostatniej zmiany ----------
export function renderBanerZmiana(dane) {
  const baner = el("banerZmiana");
  if (!baner) return;
  if (!dane || !dane.ostatniaZmiana) { baner.hidden = true; return; }
  const zm = dane.ostatniaZmiana;
  baner.hidden = false;
  el("banerZmianaKto").textContent = zm.kto || "—";
  el("banerZmianaKiedy").textContent = zm.kiedy ? new Date(zm.kiedy*1000).toLocaleString("pl-PL") : "—";
  el("banerZmianaOpis").textContent = zm.opis || "—";
}

// ---------- Przełączanie zakładek (sekcje) ----------
const SEKCJE = ["grafik","mojedni","zmiana","dziennik","archiwum","status"];
export function pokazZakladke(zakladka) {
  SEKCJE.forEach((z) => {
    const sek = document.getElementById(`panel${z[0].toUpperCase()+z.slice(1)}`);
    const btn = qs(`button[data-zakladka="${z}"], button[data-tab="${z}"]`);
    const aktywny = z === zakladka;
    if (sek) { sek.classList.toggle("aktywny", aktywny); sek.hidden = !aktywny; }
    if (btn) { btn.classList.toggle("aktywny", aktywny); btn.setAttribute("aria-selected", aktywny ? "true" : "false"); }
  });
  el("app-content")?.setAttribute("aria-label", `Zawartość — ${zakladka}`);
}
// ---------- Walidacja klientowa grafiku ----------
export function walidujGrafik(dane) {
  const ostrzezenia = [];
  if (!dane) return ostrzezenia;
  const kody = dane.kody || {};
  const swieta = dane.swieta || [];
  const n = dniWMiesiacu(dane.rok || 2027, dane.miesiac || 1);
  const pracownicy = Object.keys(kody);
  for (const p of pracownicy) {
    const dniP = kody[p] || {};
    for (let d = 1; d < n; d++) {
      const klucz = `d${String(d).padStart(2,"0")}`;
      const kod = dniP[klucz] && dniP[klucz].kod;
      const nastepny = dniP[`d${String(d+1).padStart(2,"0")}`] && dniP[`d${String(d+1).padStart(2,"0")}`].kod;
      if (kod === "N" && ["D","Z"].includes(nastepny)) {
        ostrzezenia.push({ pracownik: p, dzien: d, typ: "ostrzeżenie", opis: `Noc seguida przez ${nastepny} następnego dnia (reguła odpoczynku).` });
      }
      if (["Kobieta_1","Kobieta_2"].includes(p) && kod === "N") {
        ostrzezenia.push({ pracownik: p, dzien: d, typ: "krytyczne", opis: "Kobieta nie może mieć nocy (N)." });
      }
      if (p === "Kobieta_2" && kod === "D" && !jestWeekendLubSwietem(dane.rok||2027, dane.miesiac||1, d, swieta)) {
        ostrzezenia.push({ pracownik: p, dzien: d, typ: "krytyczne", opis: "Kobieta_2 może mieć D tylko w weekendy/święta." });
      }
    }
  }
  for (let d = 1; d <= n; d++) {
    const klucz = `d${String(d).padStart(2,"0")}`;
    const maD = pracownicy.some((p) => (kody[p]&&kody[p][klucz]&&kody[p][klucz].kod)==="D");
    const maN = pracownicy.some((p) => (kody[p]&&kody[p][klucz]&&kody[p][klucz].kod)==="N");
    if (!maD || !maN) {
      ostrzezenia.push({ pracownik: "—", dzien: d, typ: "ostrzeżenie", opis: `Dzień ${d}: ${!maD ? "brak D" : ""} ${!maD && !maN ? " i " : ""} ${!maN ? "brak N" : ""} na obiekcie 1.`.replace(/\s+/g," ").trim() });
    }
  }
  for (const p of pracownicy) {
    let o1 = 0;
    let zH = 0;
    const dniP = kody[p] || {};
    for (const [kl, w] of Object.entries(dniP)) {
      if (w && (w.kod==="D"||w.kod==="N")) o1 += 12;
      if (w && w.kod==="Z") zH += (w.godziny||0);
    }
    const cel = p === "Kobieta_2" ? Math.max(0, 210 - zH) : 168;
    if (o1 > cel) {
      ostrzezenia.push({ pracownik: p, dzien: 0, typ: "ostrzeżenie", opis: `Nadgodziny obiektu 1: ${o1} h > cel ${cel} h.` });
    } else if (cel - o1 > 12) {
      ostrzezenia.push({ pracownik: p, dzien: 0, typ: "ostrzeżenie", opis: `Niedobór obiektu 1: ${cel-o1} h poniżej celu ${cel} h.` });
    }
  }
  return ostrzezenia;
}



// ---------- Panele tekstowe ----------
export function renderPanelDziennik(lista) {
  const kontener = el("listaDziennik");
  if (!kontener) return;
  kontener.innerHTML = "";
  if (!lista || lista.length === 0) {
    kontener.innerHTML = `<div class="pusty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11H6a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H6v2zm0 0L6 9l3 3" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 3H13a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h6v-6a2 2 0 0 0-2-2H9V6a2 2 0 0 0-2-2z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg><p>Brak wpisow w dzienniku.</p></div>`;
    return;
  }
  for (const w of lista) {
    const div = document.createElement("div");
    div.className = "dziennik-wpis";
    const kiedy = w.kiedy ? new Date(w.kiedy*1000).toLocaleString("pl-PL") : "—";
    div.innerHTML = `<span class="dziennik-kiedy">${escapeHtml(kiedy)}</span>
      <span class="dziennik-kto">${escapeHtml(w.kto||"—")}</span>
      <span class="dziennik-akcja">${escapeHtml(w.akcja||"")}</span>
      <span class="dziennik-opis">${escapeHtml(w.opis||"")}</span>`;
    kontener.appendChild(div);
  }
}

export function renderPanelArchiwum(lista) {
  const kontener = el("listaArchiwum");
  if (!kontener) return;
  kontener.innerHTML = "";
  if (!lista || lista.length === 0) {
    kontener.innerHTML = `<div class="pusty"><p>Brak wersji w archiwum.</p></div>`;
    return;
  }
  for (const w of lista) {
    const kartka = document.createElement("div");
    kartka.className = "archiwum-karta";
    kartka.setAttribute("role", "button");
    kartka.setAttribute("tabindex", "0");
    kartka.setAttribute("aria-label", `Wersja ${w.wersja}, ${w.opis||""}`);
    const kiedy = w.kiedy ? new Date(w.kiedy*1000).toLocaleString("pl-PL") : "—";
    kartka.innerHTML = `<div class="archiwum-wersja">Wersja ${w.wersja || "?"} — ${escapeHtml(w.wariant||"")}</div>
      <div class="archiwum-opis">${escapeHtml(w.opis||"")}</div>
      <div class="archiwum-meta">
        <span>${escapeHtml(w.ktoWywołał||"—")} • ${escapeHtml(w.ktoOpublikował||"—")}</span>
        <span>${kiedy}</span>
      </div>`;
    kartka.addEventListener("click", () => window.__otworzArchiwum && window.__otworzArchiwum(w));
    kartka.addEventListener("keydown", (e) => { if (e.key === "Enter") window.__otworzArchiwum && window.__otworzArchiwum(w); });
    kontener.appendChild(kartka);
  }
}

export function renderPanelStatus(status, diagnostyka) {
  const sStan = el("statusStan");
  const sKom = el("statusKomunikat");
  if (sStan) sStan.textContent = (status && status.stan) || "—";
  if (sKom) sKom.textContent = (status && status.komunikat) || "—";
  const diag = [
    ["diagConfig", diagnostyka && diagnostyka.config != null ? (diagnostyka.config ? "OK" : "Brak") : "—"],
    ["diagBaza", diagnostyka && diagnostyka.baza != null ? (diagnostyka.baza ? "Połączono" : "Brak") : "—"],
    ["diagFunctionUrl", diagnostyka && diagnostyka.funkcja != null ? (diagnostyka.funkcja ? "Ustawiony" : "Brak") : "—"],
    ["diagTozsamosc", diagnostyka && diagnostyka.tozsamosc != null ? diagnostyka.tozsamosc : "—"],
    ["diagMiesiac", diagnostyka && diagnostyka.miesiac != null ? diagnostyka.miesiac : "—"],
    ["diagOstatniBlad", diagnostyka && diagnostyka.blad != null ? diagnostyka.blad : "—"],
  ];
  for (const [id, wartosc] of diag) {
    const elD = el(id);
    if (elD) elD.textContent = wartosc;
  }
}

