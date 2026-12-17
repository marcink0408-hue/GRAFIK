// ============================================================
// GRAFIK – ui.js (renderowanie i interakcja)
// ============================================================

import { PRACOWNICY, KODY, jestSwieto, nazwaSwieta, jestSobota, jestNiedziela,
  dniWMiesiacu, formatDateYMD, getKod, dozwoloneKodyDlaOsoby } from "./config.js";
import { firebaseConfigIsReady } from "./firebase-config.js";
import {
  getMiesiac, getDaneMiesiaca, getKlucz, getArchive
} from "./store.js";

const el = {
  kalendarz: document.getElementById("kalendarz"),
  tbody: document.getElementById("tbody-godziny"),
  listaOstrzezen: document.getElementById("lista-ostrzezen"),
  selMiesiac: document.getElementById("sel-miesiac"),
  selOsoba: document.getElementById("sel-osoba"),
  txtMiesiac: document.getElementById("txt-miesiac"),
  txtStatus: document.getElementById("txt-status-miesiac"),
  txtData: document.getElementById("txt-data"),
  txtKlucz: document.getElementById("txt-klucz"),
  btnKopiuj: document.getElementById("btn-kopiuj-link"),
  txtBaza: document.getElementById("txt-baza"),
  btnUstaw: document.getElementById("btn-ustaw-obowiazujacy"),
  btnDrukuj: document.getElementById("btn-drukuj"),
  statusBaza: document.getElementById("status-baza")
};

let aktualnyMiesiac = null;
let aktualnyWariant = "1/1";
let ostatnieWyniki = null;

function aktualizujDataZegara() {
  const teraz = new Date();
  el.txtData.textContent = teraz.toLocaleString("pl-PL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function init() {
  aktualizujDataZegara();
  setInterval(aktualizujDataZegara, 1000);

  const sel = el.selMiesiac;
  const teraz = new Date();
  for (let i = -12; i <= 6; i++) {
    const d = new Date(teraz.getFullYear(), teraz.getMonth() + i, 1);
    const key = formatDateYMD(d).substring(0, 7);
    const nazwa = d.toLocaleDateString("pl-PL", { month: "long", year: "numeric" });
    const o = document.createElement("option");
    o.value = key;
    o.textContent = nazwa.charAt(0).toUpperCase() + nazwa.slice(1);
    sel.appendChild(o);
  }
  sel.value = formatDateYMD(teraz).substring(0, 7);
  sel.addEventListener("change", (e) => {
    aktualnyMiesiac = e.target.value;
    window.app.ustawMiesiac(aktualnyMiesiac);
  });

  const selOs = el.selOsoba;
  PRACOWNICY.forEach(p => {
    const o = document.createElement("option");
    o.value = p.id;
    o.textContent = `${p.nazwa} (${p.skrot})`;
    selOs.appendChild(o);
  });

  el.btnKopiuj.addEventListener("click", () => {
    const klucz = getKlucz();
    const url = location.origin + location.pathname + "#" + klucz;
    navigator.clipboard.writeText(url).then(() => {
      el.btnKopiuj.textContent = "SKOPIOWANO!";
      setTimeout(() => { el.btnKopiuj.textContent = "KOPIUJ MÓJ LINK"; }, 1500);
    });
  });

  document.querySelectorAll(".zakladka-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      document.querySelectorAll(".zakladka-btn").forEach(b => b.classList.remove("active"));
      e.target.classList.add("active");
      aktualnyWariant = e.target.dataset.wariant;
      renderGodzinyIalerty(ostatnieWyniki);
    });
  });

  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
      e.target.classList.add("active");
      const sekcja = e.target.dataset.sekcja;
      const grafikiEl = document.querySelector(".kalendarz-wrapper");
      const godzinyEl = document.querySelector(".godziny-wrapper");
      const ostrzezeniaEl = document.querySelector(".ostrzezenia-wrapper");
      const akcjaEl = document.querySelector(".akcja-wrapper");
      const drukujEl = document.querySelector(".drukuj-wrapper");
      const archiwumEl = document.getElementById("sekcja-archiwum");
      if (sekcja === "archiwum") {
        [grafikiEl, godzinyEl, ostrzezeniaEl, akcjaEl, drukujEl].forEach(el => { if (el) el.style.display = "none"; });
        archiwumEl.style.display = "block";
        renderArchiwum();
      } else {
        [grafikiEl, godzinyEl, ostrzezeniaEl, akcjaEl, drukujEl].forEach(el => { if (el) el.style.display = ""; });
        archiwumEl.style.display = "none";
        render();
      }
    });
  });

  el.btnUstaw.addEventListener("click", () => {
    if (!ostatnieWyniki || !ostatnieWyniki[aktualnyWariant]) {
      window.app.pokazStatus("Brak wyniku dla wybranego wariantu", "warn");
      return;
    }
    pokażModalUstaw(aktualnyWariant);
  });

  el.btnDrukuj.addEventListener("click", () => { window.print(); });

  const klucz = getKlucz();
  el.txtKlucz.textContent = klucz;

  render();
}

export function render(wyniki) {
  const mc = getMiesiac();
  if (!mc) return;
  aktualnyMiesiac = mc;
  el.selMiesiac.value = mc;

  const [rok, mcNum] = mc.split("-").map(Number);
  const nazwa = new Date(rok, mcNum - 1, 1).toLocaleDateString("pl-PL", { month: "long", year: "numeric" });
  el.txtMiesiac.textContent = nazwa.charAt(0).toUpperCase() + nazwa.slice(1);

  const dane = getDaneMiesiaca(mc);
  const w = wyniki || ostatnieWyniki;
  const wynik = w && w[aktualnyWariant] ? w[aktualnyWariant] : null;
  renderKalendarz(mc, dane.manual, dane.object2, wynik);
  renderGodzinyIalerty(w);

  const klucz = getKlucz();
  el.txtKlucz.textContent = klucz;
  try {
    const gotowe = typeof firebaseConfigIsReady !== "undefined" && firebaseConfigIsReady();
    const tekstBaza = "Baza: " + (gotowe ? "Firebase" : "lokalnie");
    el.txtBaza.textContent = tekstBaza;
    if (el.statusBaza) el.statusBaza.textContent = tekstBaza;
  } catch (e) {
    const tekstBaza = "Baza: lokalnie";
    el.txtBaza.textContent = tekstBaza;
    if (el.statusBaza) el.statusBaza.textContent = tekstBaza;
  }
}

function renderKalendarz(mc, manual, object2, wynik) {
  const [rok, mcNum] = mc.split("-").map(Number);
  const dni = [];
  const n = dniWMiesiacu(rok, mcNum - 1);
  for (let d = 1; d <= n; d++) dni.push(new Date(rok, mcNum - 1, d));

  const przyp = wynik && wynik.przypisania ? wynik.przypisania : [];

  const tabela = document.createDocumentFragment();

  const thead = document.createElement("thead");
  const trH = document.createElement("tr");
  const thPusty = document.createElement("th");
  thPusty.textContent = "Osoba \\ Dzień";
  thPusty.className = "osoba-nazwa";
  trH.appendChild(thPusty);

  dni.forEach((date, idx) => {
    const th = document.createElement("th");
    th.className = "dzien-naglowek";
    const nazwaSw = nazwaSwieta(date);
    const sobota = jestSobota(date);
    const niedziela = jestNiedziela(date);
    if (nazwaSw) th.classList.add("swieto");
    else if (sobota) th.classList.add("sobota");
    else if (niedziela) th.classList.add("niedziela");
    th.textContent = date.getDate() + "\n" + ["Nd","Pn","Wt","Śr","Czw","Pt","Sb"][date.getDay()];
    if (nazwaSw) th.title = nazwaSw;
    trH.appendChild(th);
  });
  thead.appendChild(trH);
  tabela.appendChild(thead);

  const tbody = document.createElement("tbody");
  PRACOWNICY.forEach(p => {
    const tr = document.createElement("tr");

    const tdNazwa = document.createElement("td");
    tdNazwa.className = "osoba-nazwa";
    tdNazwa.textContent = p.nazwa + " (" + p.skrot + ")";
    tr.appendChild(tdNazwa);

    dni.forEach((date, idx) => {
      const td = document.createElement("td");
      td.className = "cell";
      if (jestWeekend(date) || nazwaSwieta(date)) td.classList.add("weekend");

      const mE = (manual && manual[p.id] && manual[p.id][idx]) || null;
      const o2 = (object2 && object2[p.id] && object2[p.id][idx]) || null;
      const kodWpisany = o2 || mE;

      let kod = null;
      let zrodlo = "";
      if (kodWpisany) {
        kod = kodWpisany;
        zrodlo = mE ? "ręcznie" : "ob2";
      } else {
        const a = przyp[idx];
        if (a) {
          if (a.D === p.id) { kod = "D"; zrodlo = "gen"; }
          else if (a.N === p.id) { kod = "N"; zrodlo = "gen"; }
        }
        if (!kod) kod = "";
      }
      const kodObj = kod ? getKod(kod) : null;

      td.dataset.pob = p.id;
      td.dataset.dzien = idx;
      td.title = p.nazwa + " – dzień " + (idx + 1);

      if (kodObj) {
        td.classList.add(kodObj.klasa);
        const spanKod = document.createElement("span");
        spanKod.className = "kod";
        spanKod.textContent = kod;
        td.appendChild(spanKod);

        if (zrodlo) {
          const spanR = document.createElement("span");
          spanR.className = "kod-ręczny";
          spanR.textContent = zrodlo;
          td.appendChild(spanR);
        }
      }

      td.addEventListener("click", (e) => {
        e.stopPropagation();
        otworzMenuKodu(p.id, idx, td, date);
      });

      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
  tabela.appendChild(tbody);
  el.kalendarz.innerHTML = "";
  el.kalendarz.appendChild(tabela);
}

function jestWeekend(date) {
  const d = date.getDay();
  return d === 0 || d === 6;
}

function otworzMenuKodu(pobId, dzienIdx, komorkaEl, date) {
  const mc = getMiesiac();
  const dane = getDaneMiesiaca(mc);
  const obecny = (dane.manual[pobId] && dane.manual[pobId][dzienIdx]) ||
                 (dane.object2[pobId] && dane.object2[pobId][dzienIdx]) || "";

  const dt = date.getDay();
  const swieto = nazwaSwieta(date) !== null;

  const menu = document.createElement("div");
  menu.className = "menu-kody";
  menu.style.position = "absolute";
  menu.style.background = "#0a0a0a";
  menu.style.border = "2px solid #ff0033";
  menu.style.boxShadow = "0 0 20px rgba(255,0,51,0.8)";
  menu.style.padding = "8px";
  menu.style.zIndex = "100";
  menu.style.display = "flex";
  menu.style.flexWrap = "wrap";
  menu.style.gap = "6px";

  const kodyDoWyboru = ["D", "N", "X", "U", "CH", "Z12", "Z9", null];
  const etykiety = { D:"Dzień", N:"Noc", X:"Wolne", U:"Urlop", CH:"Chorobowe", Z12:"Ob2 12h", Z9:"Ob2 9h" };

  kodyDoWyboru.forEach(k => {
    const b = document.createElement("button");
    b.textContent = k ? (etykiety[k] || k) : "WYCZYŚĆ";
    b.style.padding = "4px 10px";
    b.style.fontSize = "12px";
    b.style.fontWeight = "700";
    b.style.textTransform = "uppercase";
    b.style.cursor = "pointer";
    b.style.border = "1px solid #c0c0c0";
    b.style.borderRadius = "4px";
    b.style.background = k === obecny ? "#e50914" : "#22222c";
    b.style.color = k === obecny ? "#fff" : "#c0c0c0";
    b.style.textShadow = k === obecny ? "0 0 8px #ff0033" : "none";

    if (k) {
      const dozwolone = dozwoloneKodyDlaOsoby(pobId, dt, swieto);
      if (!dozwolone.includes(k)) {
        b.disabled = true;
        b.style.opacity = "0.4";
      }
    }

    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      window.app.handleCellClick(pobId, dzienIdx, k, "manual");
      document.body.removeChild(menu);
    });

    menu.appendChild(b);
  });

  const zamknij = (ev) => {
    if (!menu.contains(ev.target) && ev.target !== komorkaEl) {
      document.body.removeChild(menu);
      document.removeEventListener("click", zamknij);
    }
  };
  document.addEventListener("click", zamknij);

  const rect = komorkaEl.getBoundingClientRect();
  menu.style.left = rect.left + "px";
  menu.style.top = (rect.bottom + 4) + "px";
  document.body.appendChild(menu);
}

export function pokazStatus(tekst, typ) {
  el.txtStatus.textContent = tekst;
  el.txtStatus.className = "status-miesiac";
  if (typ === "ok") { el.txtStatus.style.color = "#c0c0c0"; }
  else if (typ === "warn") { el.txtStatus.style.color = "#ffab91"; }
  else if (typ === "error") { el.txtStatus.style.color = "#ff0033"; }
  else { el.txtStatus.style.color = "#ff0033"; }
  setTimeout(() => { el.txtStatus.textContent = "AKTUALNY"; el.txtStatus.style.color = ""; }, 3000);
}
export function renderGodzinyIalerty(wyniki) {
  ostatnieWyniki = wyniki;
  const mc = getMiesiac();
  if (!mc) return;

  const wynik = wyniki && wyniki[aktualnyWariant] ? wyniki[aktualnyWariant] : null;

  const wiersze = [];
  PRACOWNICY.forEach(p => {
    const g = wynik && wynik.godziny ? wynik.godziny[p.id] : null;
    const ob1H = g ? g.ob1 : 0;
    const ob2H = g ? g.ob2 : 0;
    const nCount = g ? g.N : 0;
    const weekendCount = g ? g.weekend : 0;

    const dane = getDaneMiesiaca(mc);
    const manual = dane.manual || {};
    const object2 = dane.object2 || {};
    let urlopDni = 0;
    let chDni = 0;
    const [rok, mcNum] = mc.split("-").map(Number);
    const nDni = dniWMiesiacu(rok, mcNum - 1);
    for (let d = 0; d < nDni; d++) {
      const mE = (manual[p.id] && manual[p.id][d]) || null;
      const o2 = (object2[p.id] && object2[p.id][d]) || null;
      const kod = o2 || mE || null;
      if (kod === "U") urlopDni++;
      if (kod === "CH") chDni++;
    }
    const urlopH = urlopDni * 8;
    const razem = ob1H + ob2H + urlopH;

    let cel, nadgodz, klasa;
    if (p.id === "K2") {
      cel = 210;
      const roznica = razem - 210;
      nadgodz = roznica > 0 ? roznica : 0;
      klasa = roznica > 0 ? "nadgodz" : (roznica < 0 ? "niedobor" : "zgodny");
    } else {
      const cel1 = Math.max(0, 168 - 8 * urlopDni - 8 * chDni);
      cel = cel1 + ob2H + urlopH;
      const roznica = ob1H - cel1;
      nadgodz = roznica > 0 ? roznica : 0;
      klasa = roznica > 0 ? "nadgodz" : (roznica < 0 ? "niedobor" : "zgodny");
    }

    wiersze.push({ p, ob1H, ob2H, urlopH, chDni, razem, cel, nadgodz, klasa, nCount, weekendCount });
  });

  renderTabelaGodziny(wiersze);
  renderOstrzezenia(wynik);
}

function renderTabelaGodziny(wiersze) {
  const tbody = el.tbody;
  tbody.innerHTML = "";
  wiersze.forEach(w => {
    const tr = document.createElement("tr");
    const tdOsoba = document.createElement("td");
    tdOsoba.className = "osoba";
    tdOsoba.textContent = w.p.nazwa + " (" + w.p.skrot + ")";
    tr.appendChild(tdOsoba);

    const dodaj = (val, klasa) => {
      const td = document.createElement("td");
      td.textContent = val;
      td.className = klasa || "";
      tr.appendChild(td);
    };

    dodaj(w.ob1H);
    dodaj(w.ob2H);
    dodaj(w.urlopH);
    dodaj(w.chDni);
    dodaj(w.razem);
    dodaj(w.cel);
    dodaj(w.nadgodz, w.klasa);
    tbody.appendChild(tr);
  });
}

function renderOstrzezenia(wynik) {
  const lista = el.listaOstrzezen;
  if (!wynik) {
    lista.textContent = "Brak wyniku solvera.";
    return;
  }
  const poziom = wynik.poziomUzyty || "P?";
  const items = [];
  items.push({ tekst: "Poziom użyty: " + poziom, typ: "poziom" });
  if (wynik.warnings && wynik.warnings.length) {
    wynik.warnings.forEach(w => items.push({ tekst: w, typ: "czerwony" }));
  } else {
    items.push({ tekst: "Brak ostrzeżeń.", typ: "srebrny" });
  }

  lista.innerHTML = "";
  items.forEach(it => {
    const div = document.createElement("div");
    div.className = "ostrzeżenie-item " + it.typ;
    div.textContent = it.tekst;
    lista.appendChild(div);
  });
}

function pokażModalUstaw(wariant) {
  const modal = document.createElement("div");
  modal.className = "modal";
  modal.innerHTML = `
    <div class="modal-karta">
      <h3>Ustaw jako obowiązujący</h3>
      <p>Czy chcesz ustawić wariant <b>${wariant.toUpperCase()}</b> jako obowiązujący grafik na miesiąc <b>${getMiesiac()}</b>?</p>
      <p>Poprzednia wersja zostanie przeniesiona do ARCHIWUM.</p>
      <div class="modal-przyciski">
        <button id="modal-anuluj" class="btn-chrom">Anuluj</button>
        <button id="modal-potwierdz" class="btn-akcja">TAK, USTAW</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  modal.querySelector("#modal-anuluj").addEventListener("click", () => {
    document.body.removeChild(modal);
  });
  modal.querySelector("#modal-potwierdz").addEventListener("click", () => {
    document.body.removeChild(modal);
    window.app.ustawWariantObowiazujacy(wariant);
    window.app.pokazStatus("Wariant " + wariant + " ustawiony jako obowiązujący", "ok");
  });
}

function renderArchiwum() {
  const lista = document.getElementById("lista-archiwum");
  if (!lista) return;
  const archive = getArchive() || [];
  lista.innerHTML = "";
  if (archive.length === 0) {
    lista.textContent = "Archiwum jest puste.";
    return;
  }
  archive.forEach(w => {
    const div = document.createElement("div");
    div.className = "archiwum-item";
    div.style.padding = "8px 12px";
    div.style.borderBottom = "1px solid var(--szarość)";
    div.style.fontSize = "13px";
    div.style.color = "var(--srebro-jasne)";
    div.innerHTML = `<strong>${w.wariant}</strong> – ${w.miesiac} (${new Date(w.data).toLocaleString("pl-PL")})<br>
      <small style="color:var(--szarość-jasna)">Poziom: ${w.wyniki && w.wyniki.poziom ? w.wyniki.poziom : "?"} | Klucz: ${(w.klucz || "").substring(0, 8)}...</small>`;
    lista.appendChild(div);
  });
}

window.ui = { init, render, pokazStatus, renderGodzinyIalerty };