// ============================================================
// GRAFIK – ui.js (renderowanie i interakcja)
// ============================================================

import { PRACOWNICY, KODY, jestSwieto, nazwaSwieta, jestSobota, jestNiedziela,
  dniWMiesiacu, formatDateYMD, getKod, dozwoloneKodyDlaOsoby } from "./config.js";
import { firebaseConfigIsReady } from "./firebase-config.js";
import {
  getMiesiac, getDaneMiesiaca, getKlucz, getArchive, doArchiwum, ustawWariantObowiazujacy
} from "./store.js";

const el = {
  kalendarz: document.getElementById("kalendarz"),
  tbody: document.getElementById("tbody-godziny"),
  listaOstrzezen: document.getElementById("lista-ostrzezen"),
  selMiesiac: document.getElementById("sel-miesiac"),
  txtMiesiac: document.getElementById("txt-miesiac"),
  txtStatus: document.getElementById("txt-status-miesiac"),
  txtData: document.getElementById("txt-data"),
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

  document.querySelectorAll(".zakladka-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      document.querySelectorAll(".zakladka-btn").forEach(b => b.classList.remove("active"));
      e.target.classList.add("active");
      aktualnyWariant = e.target.dataset.wariant;
      render();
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

  document.getElementById("btn-zapisz-archiwum").addEventListener("click", () => {
    if (!ostatnieWyniki || !ostatnieWyniki[aktualnyWariant]) {
      window.app.pokazStatus("Brak wyniku dla wybranego wariantu", "warn");
      return;
    }
    const mc = getMiesiac();
    const dane = getDaneMiesiaca(mc);
    doArchiwum({
      miesiac: mc,
      wariant: aktualnyWariant,
      klucz: getKlucz ? getKlucz() : null,
      dane: { manual: dane.manual, object2: dane.object2 },
      wyniki: ostatnieWyniki[aktualnyWariant]
    });
    window.app.pokazStatus("Zapisano do archiwum (" + aktualnyWariant + ")", "ok");
  });

  el.btnUstaw.addEventListener("click", () => {
    if (!ostatnieWyniki || !ostatnieWyniki[aktualnyWariant]) {
      window.app.pokazStatus("Brak wyniku dla wybranego wariantu", "warn");
      return;
    }
    pokażModalUstaw(aktualnyWariant);
  });

  el.btnDrukuj.addEventListener("click", () => { window.print(); });
  const bPrzelicz = document.getElementById("btn-przelicz");
  if (bPrzelicz) bPrzelicz.addEventListener("click", () => window.app.przelicz());

  const klucz = getKlucz();
  if (el.txtKlucz) el.txtKlucz.textContent = klucz;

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
  const ban = document.getElementById("banner-nieaktualne");
  if (ban) ban.style.display = window.__nieaktualne ? "" : "none";

  try {
    const gotowe = typeof firebaseConfigIsReady !== "undefined" && firebaseConfigIsReady();
    const tekstBaza = "Baza: " + (gotowe ? "Firebase" : "lokalnie");
    if (el.statusBaza) el.statusBaza.textContent = tekstBaza;
  } catch (e) {
    if (el.statusBaza) el.statusBaza.textContent = "Baza: lokalnie";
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
        const az = wynik && wynik.autoZ && wynik.autoZ[p.id] && wynik.autoZ[p.id][idx];
        if (!kod && az) { kod = az; zrodlo = "auto"; td.classList.add("auto-z"); }
        if (!kod) kod = "";
        if (kod && window.__nieaktualne) td.classList.add("stale");
      }
      const kodGen = (zrodlo === "gen" || zrodlo === "auto") ? kod : null;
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
        otworzMenuKodu(p.id, idx, td, date, kodGen);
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

function otworzMenuKodu(pobId, dzienIdx, komorkaEl, date, kodGen) {
  const mc = getMiesiac();
  const dane = getDaneMiesiaca(mc);
  const obecny = (dane.manual[pobId] && dane.manual[pobId][dzienIdx]) ||
                 (dane.object2[pobId] && dane.object2[pobId][dzienIdx]) || kodGen || "";
  const maManual = !!((dane.manual[pobId] && dane.manual[pobId][dzienIdx]) || (dane.object2[pobId] && dane.object2[pobId][dzienIdx]));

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
    b.textContent = k ? (etykiety[k] || k) : ((!maManual && kodGen) ? "USUŃ" : "WYCZYŚĆ");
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
      const wysylany = (k === null && !maManual && kodGen) ? "X" : k;
      window.app.handleCellClick(pobId, dzienIdx, wysylany, "manual");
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
    if (p.id === "K2" || p.id === "M2") {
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
    div.style.padding = "10px 14px";
    div.style.borderBottom = "1px solid var(--szarość)";
    div.style.fontSize = "13px";
    div.style.color = "var(--srebro-jasne)";
    div.style.display = "flex";
    div.style.flexDirection = "column";
    div.style.gap = "6px";

    const info = document.createElement("div");
    info.innerHTML = `<strong style="color:var(--czerwień-neon)">${w.wariant}</strong> – ${w.miesiac} (${new Date(w.data).toLocaleString("pl-PL")})<br>
      <small style="color:var(--szarość-jasna)">Poziom: ${w.wyniki && w.wyniki.poziom ? w.wyniki.poziom : "?"} | Klucz: ${(w.klucz || "").substring(0, 8)}...</small>`;
    div.appendChild(info);

    const btns = document.createElement("div");
    btns.style.display = "flex";
    btns.style.gap = "8px";
    btns.style.flexWrap = "wrap";

    const btnOtworz = document.createElement("button");
    btnOtworz.textContent = "OTWÓRZ";
    btnOtworz.className = "btn-akcja";
    btnOtworz.style.padding = "6px 14px";
    btnOtworz.style.fontSize = "12px";
    btnOtworz.addEventListener("click", () => otworzArchiwum(w));

    const btnPobierz = document.createElement("button");
    btnPobierz.textContent = "POBIERZ KOPIĘ";
    btnPobierz.className = "btn-chrom";
    btnPobierz.style.padding = "6px 14px";
    btnPobierz.style.fontSize = "12px";
    btnPobierz.addEventListener("click", () => pobierzKopie(w));

    btns.appendChild(btnOtworz);
    btns.appendChild(btnPobierz);
    div.appendChild(btns);

    lista.appendChild(div);
  });

  const btnWczytaj = document.createElement("button");
  btnWczytaj.textContent = "WCZYTAJ KOPIĘ (JSON)";
  btnWczytaj.className = "btn-akcja";
  btnWczytaj.style.marginTop = "10px";
  btnWczytaj.addEventListener("click", wczytajKopie);
  lista.appendChild(btnWczytaj);
}

function otworzArchiwum(w) {
  const modal = document.createElement("div");
  modal.className = "modal";
  modal.innerHTML = `<div class="modal-karta" style="min-width:700px; max-width:95vw;">
    <h3>ARCHIWUM – ${w.wariant.toUpperCase()} – ${w.miesiac}</h3>
    <div style="font-size:12px; color:var(--szarość-jasne); margin-bottom:12px;">
      Zapisano: ${new Date(w.data).toLocaleString("pl-PL")} | Poziom: ${w.wyniki && w.wyniki.poziom ? w.wyniki.poziom : "?"}
    </div>
    <div id="archiwum-podglad-kalendarz" style="overflow-x:auto; max-height:400px; overflow-y:auto; border:1px solid var(--srebro); margin-bottom:12px;"></div>
    <table class="tabela-godziny" style="width:100%; margin-bottom:12px;">
      <thead><tr><th>Osoba</th><th>Obiekt 1 (h)</th><th>Obiekt 2 (h)</th><th>RAZEM</th><th>CEL</th><th>NADGODZ.</th></tr></thead>
      <tbody id="archiwum-podglad-godziny"></tbody>
    </table>
    <div class="modal-przyciski">
      <button id="arch-drukuj" class="btn-drukuj">DRUKUJ</button>
      <button id="arch-zamknij" class="btn-chrom">POWRÓT</button>
    </div>
  </div>`;
  document.body.appendChild(modal);

  const wyn = w.wyniki;
  const mc = w.miesiac;
  const [rok, mcNum] = mc.split("-").map(Number);
  const nDni = dniWMiesiacu(rok, mcNum - 1);
  const dni = [];
  for (let d = 1; d <= nDni; d++) dni.push(new Date(rok, mcNum - 1, d));

  const przyp = wyn && wyn.przypisania ? wyn.przypisania : [];
  const kalEl = document.getElementById("archiwum-podglad-kalendarz");
  const tabela = document.createElement("table");
  tabela.className = "kalendarz";
  tabela.style.fontSize = "11px";
  const thead = document.createElement("thead");
  const trH = document.createElement("tr");
  const thPusty = document.createElement("th");
  thPusty.textContent = "Osoba \\ Dzień";
  thPusty.className = "osoba-nazwa";
  trH.appendChild(thPusty);
  dni.forEach((date, idx) => {
    const th = document.createElement("th");
    th.className = "dzien-naglowek";
    th.textContent = date.getDate() + "\n" + ["Nd","Pn","Wt","Śr","Czw","Pt","Sb"][date.getDay()];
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
      let kod = "";
      const a = przyp[idx];
      if (a) {
        if (a.D === p.id) kod = "D";
        else if (a.N === p.id) kod = "N";
      }
      const wpisany = (w.dane && w.dane.manual && w.dane.manual[p.id] && w.dane.manual[p.id][idx]) ||
                      (w.dane && w.dane.object2 && w.dane.object2[p.id] && w.dane.object2[p.id][idx]);
      if (wpisany) kod = wpisany;
      const kodObj = kod ? getKod(kod) : null;
      if (kodObj) {
        td.classList.add(kodObj.klasa);
        const span = document.createElement("span");
        span.className = "kod";
        span.textContent = kod;
        td.appendChild(span);
      }
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  tabela.appendChild(tbody);
  kalEl.innerHTML = "";
  kalEl.appendChild(tabela);

  const tbodyG = document.getElementById("archiwum-podglad-godziny");
  tbodyG.innerHTML = "";
  PRACOWNICY.forEach(p => {
    const g = wyn && wyn.godziny ? wyn.godziny[p.id] : null;
    const ob1H = g ? g.ob1 : 0;
    const ob2H = g ? g.ob2 : 0;
    const razem = ob1H + ob2H;
    const tr = document.createElement("tr");
    const tdOs = document.createElement("td");
    tdOs.className = "osoba";
    tdOs.textContent = p.nazwa + " (" + p.skrot + ")";
    tr.appendChild(tdOs);
    [ob1H, ob2H, razem, Math.max(0, 168 - ob1H), Math.max(0, ob1H - 168)].forEach(v => {
      const td = document.createElement("td");
      td.textContent = v;
      tr.appendChild(td);
    });
    tbodyG.appendChild(tr);
  });

  modal.querySelector("#arch-drukuj").addEventListener("click", () => { window.print(); });
  modal.querySelector("#arch-zamknij").addEventListener("click", () => { document.body.removeChild(modal); });
}

function pobierzKopie(w) {
  const blob = new Blob([JSON.stringify(w, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "grafik_" + w.miesiac + "_" + w.wariant + "_" + new Date(w.data).toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  window.app.pokazStatus("Pobrano kopię JSON", "ok");
}

function wczytajKopie() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json";
  input.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const dane = JSON.parse(ev.target.result);
        if (dane.wyniki && dane.wyniki.przypisania) {
          ostatnieWyniki = {};
          ostatnieWyniki[dane.wariant || "1/1"] = dane.wyniki;
          aktualnyWariant = dane.wariant || "1/1";
          document.querySelectorAll(".zakladka-btn").forEach(b => b.classList.remove("active"));
          const btn = document.querySelector("[data-wariant=\"" + aktualnyWariant + "\"]");
          if (btn) btn.classList.add("active");
          render();
          window.app.pokazStatus("Wczytano kopię z pliku JSON", "ok");
        } else {
          window.app.pokazStatus("Nieprawidłowy plik kopii", "error");
        }
      } catch (err) {
        window.app.pokazStatus("Błąd wczytywania: " + err.message, "error");
      }
    };
    reader.readAsText(file);
  });
  document.body.appendChild(input);
  input.click();
  document.body.removeChild(input);
}

window.ui = { init, render, pokazStatus, renderGodzinyIalerty };