import { firebaseConfig, FUNCTION_URL } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, onValue, set, push, update, remove, runTransaction, query, limitToLast, orderByKey } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

const PRACOWNICY = ["Kobieta_1", "Kobieta_2", "Mezczyzna_1", "Mezczyzna_2", "Mezczyzna_3"];
const LACZENI = ["Kobieta_2", "Mezczyzna_1"];
const ZMIANY = ["OFF", "D1", "N1", "D2"];
const DNI_TYGODNIA = ["Nd", "Pn", "Wt", "Śr", "Czw", "Pt", "Sob"];

let app, db, osoba, miesiac, refMiesiac;

function normalizujListe(v) {
  if (v == null) return [];
  if (Array.isArray(v)) return v.filter(x => x != null).map(Number).sort((a, b) => a - b);
  if (typeof v === "object") return Object.keys(v).map(Number).sort((a, b) => a - b);
  return [];
}

function normalizujD2(d2Raw) {
  const out = {};
  PRACOWNICY.forEach(p => { out[p] = {}; });
  if (!d2Raw || typeof d2Raw !== "object") return out;
  Object.keys(d2Raw).forEach(p => {
    if (!LACZENI.includes(p)) return;
    const dni = d2Raw[p];
    if (!dni || typeof dni !== "object") return;
    Object.keys(dni).forEach(k => {
      const d = Number(k.replace("d", ""));
      if (!isNaN(d)) out[p][d] = Number(dni[k]);
    });
  });
  return out;
}

function denormalizujD2(d2Map) {
  const out = {};
  PRACOWNICY.forEach(p => { out[p] = {}; });
  LACZENI.forEach(p => {
    Object.keys(d2Map[p] || {}).forEach(d => {
      out[p][`d${String(d).padStart(2, "0")}`] = d2Map[p][d];
    });
  });
  return out;
}

function terazISO() { return new Date().toISOString(); }
function terazTs() { return Date.now(); }
function plDate(ts) { return new Date(ts).toLocaleString("pl-PL"); }

function kluczDnia(d) { return `d${String(d).padStart(2, "0")}`; }

function miesiacDni(rok, m) { return new Date(rok, m, 0).getDate(); }

function pokaz(komunikatEl, tekst, typ = "blad") {
  if (!komunikatEl) return;
  komunikatEl.textContent = tekst;
  komunikatEl.className = `komunikat ${typ}`;
  komunikatEl.style.display = tekst ? "block" : "none";
}

function el(id) { return document.getElementById(id); }

async function init() {
  app = initializeApp(firebaseConfig);
  db = getDatabase(app);

  const sel = el("selOsoba");
  PRACOWNICY.forEach(p => {
    const o = document.createElement("option"); o.value = p; o.textContent = p; sel.appendChild(o);
  });
  const zapamieta = localStorage.getItem("osoba");
  if (zapamieta && PRACOWNICY.includes(zapamieta)) sel.value = zapamieta;
  osoba = sel.value;
  sel.addEventListener("change", () => { osoba = sel.value; localStorage.setItem("osoba", osoba); render(); });
  el("btnZapiszOsobę").addEventListener("click", () => { localStorage.setItem("osoba", osoba); });

  const dziś = new Date();
  const nastepny = new Date(dziś.getFullYear(), dziś.getMonth() + 1, 1);
  const inputM = el("selMiesiac");
  inputM.value = nastepny.toISOString().slice(0, 7);
  inputM.addEventListener("change", () => { miesiac = inputM.value; render(); });
  miesiac = inputM.value;

  refMiesiac = ref(db, `miesiace/${miesiac}`);
  onValue(refMiesiac, snap => {
    const dane = snap.val() || {};
    document.getElementById("etikietkaEtapu").textContent = `Etap: ${dane.etap || "—"}`;
    const ostatnia = dane.ostatniaZmiana || {};
    const baner = el("banerOstatniaZmiana");
    if (ostatnia.kto) baner.textContent = `Ostatnia zmiana: ${ostatnia.kto}, ${plDate(ostatnia.kiedy)} – ${ostatnia.opis || ""}`;
    else baner.textContent = "Ostatnia zmiana: —";

    const status = dane.status || {};
    const wsk = el("wskaznikStatusu");
    wsk.textContent = `Status: ${status.stan || "brak"}`;
    wsk.className = status.stan || "brak";
    el("komunikatStatus").textContent = status.komunikat || "";
    el("btnPrzelicz").disabled = status.stan === "liczenie";

    render(dane);
  }, err => { console.error(err); });

  el("btnZapiszDni").addEventListener("click", zapiszMojeDni);
  el("btnZapiszSwieta").addEventListener("click", zapiszUstawienia);
  el("btnPrzelicz").addEventListener("click", przeliczGrafik);

  el("btnD2Zapisz").addEventListener("click", zapiszD2Dnia);

  el("btnPrzeliczZmianę").addEventListener("click", przeliczZmiane);

  renderZmianaPracownicy();
  renderArchiwumMiesiace();
}

function render(dane) {
  const [rok, m] = miesiac.split("-").map(Number);
  const n = miesiacDni(rok, m);
  const kal = el("kalendarz");
  kal.innerHTML = "";
  const swieta = normalizujListe(dane && dane.ustawienia && dane.ustawienia.swieta);
  const wolne = dane && dane.wolne ? dane.wolne : {};
  const d2 = normalizujD2(dane && dane.d2 ? dane.d2 : {});
  const wolneJa = normalizujListe(wolne[osoba]);

  for (let d = 1; d <= n; d++) {
    const dt = new Date(rok, m - 1, d);
    const dzienTyg = dt.getDay();
    const weekend = dzienTyg === 0 || dzienTyg === 6;
    const swieto = swieta.includes(d);
    const div = document.createElement("div");
    div.className = "kalDzien";
    div.textContent = d;
    div.dataset.dzien = d;
    if (weekend) div.classList.add("weekend");
    if (swieto) div.classList.add("swieto");
    if (wolneJa.includes(d)) div.classList.add("wybrany");
    if (d2[osoba] && d2[osoba][d]) div.classList.add("d2");
    div.title = `${DNI_TYGODNIA[dzienTyg]}, ${d}.${String(m).padStart(2,"0")}.${rok}`;
    div.onclick = () => kliknijDzien(d);
    kal.appendChild(div);
  }
  renderD2Pole(dane);
  renderEtap(dane);
}

function renderEtap(dane) {
  const etap = (dane && dane.etap) || "zbieranie";
  ["panelZbieranie", "panelPropozycja", "panelOpublikowany"].forEach(id => el(id).classList.add("ukryty"));
  el("przyciskiGlowny").style.display = (etap === "zbieranie" || etap === "propozycja") ? "flex" : "none";

  if (etap === "zbieranie") el("panelZbieranie").classList.remove("ukryty");
  else if (etap === "propozycja") {
    el("panelPropozycja").classList.remove("ukryty");
    renderPropozycja(dane);
  } else if (etap === "opublikowany") {
    el("panelOpublikowany").classList.remove("ukryty");
    renderTabela(dane, el("tabelaOpublikowany"));
  }
  renderDziennik(dane);
  renderArchiwumLista(dane);
}
function renderD2Pole(dane) {
  const pole = el("d2Pole");
  if (!LACZENI.includes(osoba)) { pole.style.display = "none"; return; }
  const d2 = normalizujD2(dane && dane.d2 ? dane.d2 : {});
  window.__d2Cache = d2;
  if (window.__d2Aktywny) {
    pole.style.display = "flex";
    el("d2Osoba").textContent = osoba;
    el("d2Dzien").textContent = window.__d2Aktywny;
    el("d2Godziny").value = (d2[osoba] && d2[osoba][window.__d2Aktywny]) || 12;
  }
}

function kliknijDzien(d) {
  if (LACZENI.includes(osoba)) {
    window.__d2Aktywny = d;
    renderD2Pole({ d2: window.__d2Cache || {} });
    return;
  }
  toggleWolne(osoba, d);
}

async function toggleWolne(p, d) {
  const snap = await new Promise(res => {
    onValue(ref(db, `miesiace/${miesiac}/wolne/${p}`), s => { res(s.val() || []); }, () => res([]), { single: true });
  });
  const lista = normalizujListe(snap);
  const idx = lista.indexOf(d);
  if (idx >= 0) lista.splice(idx, 1); else lista.push(d);
  await set(ref(db, `miesiace/${miesiac}/wolne/${osoba}`), lista.sort((a, b) => a - b));
  await zapiszDziennik(osoba, "dni_wolne", `${osoba}: ${lista.length ? lista.join(", ") : "brak"}`);
}

async function zapiszD2Dnia() {
  const d = window.__d2Aktywny;
  const g = Number(el("d2Godziny").value);
  if (!d || !g) return;
  await set(ref(db, `miesiace/${miesiac}/d2/${osoba}/${kluczDnia(d)}`), g);
  el("d2Pole").style.display = "none";
  await zapiszDziennik(osoba, "d2", `${osoba} obiekt2 d${d}=${g}h`);
}

async function zapiszMojeDni() {
  if (!confirm("Zapisać moje dni wolne i obiekt 2?")) return;
  await zapiszDziennik(osoba, "zapisz_dni", `${osoba} zapisał ustawienia miesiąca ${miesiac}`);
}

async function zapiszUstawienia() {
  const swieta = [];
  el("kalendarz").querySelectorAll(".kalDzien.swieto").forEach(div => swieta.push(Number(div.dataset.dzien)));
  await set(ref(db, `miesiace/${miesiac}/ustawienia`), { swieta });
  await zapiszDziennik(osoba, "ustawienia", `${osoba} zapisał święta: ${swieta.join(", ") || "brak"}`);
}

function renderTabela(dane, rootEl) {
  const [rok, m] = miesiac.split("-").map(Number);
  const n = miesiacDni(rok, m);
  const swieta = normalizujListe(dane && dane.ustawienia && dane.ustawienia.swieta);
  const wolne = dane && dane.wolne ? dane.wolne : {};
  const d2 = normalizujD2(dane && dane.d2 ? dane.d2 : {});
  const graf = dane && dane.opublikowany && dane.opublikowany.grafik ? dane.opublikowany.grafik : {};

  const tab = document.createElement("table");
  tab.className = "tabelaGrafik";
  const thead = document.createElement("thead");
  const trh = document.createElement("tr");
  const thNazwa = document.createElement("th"); thNazwa.textContent = "Pracownik"; trh.appendChild(thNazwa);
  for (let d = 1; d <= n; d++) {
    const th = document.createElement("th");
    const dt = new Date(rok, m - 1, d);
    th.textContent = `${d}\n${DNI_TYGODNIA[dt.getDay()]}`;
    if (dt.getDay() === 0 || dt.getDay() === 6) th.classList.add("weekend");
    if (swieta.includes(d)) th.classList.add("swieto");
    trh.appendChild(th);
  }
  ["Obiekt 1 h", "Obiekt 2 h", "Razem", "Cel obj.1", "Nadgodziny"].forEach(t => { const th = document.createElement("th"); th.textContent = t; trh.appendChild(th); });
  thead.appendChild(trh);
  tab.appendChild(thead);

  const tbody = document.createElement("tbody");
  PRACOWNICY.forEach(p => {
    const tr = document.createElement("tr");
    const tdNazwa = document.createElement("td"); tdNazwa.className = "nazwa"; tdNazwa.textContent = p; tr.appendChild(tdNazwa);
    let o1 = 0, o2 = 0;
    for (let d = 1; d <= n; d++) {
      const td = document.createElement("td");
      const klucz = kluczDnia(d);
      const zmiana = graf[p] && graf[p][klucz] ? graf[p][klucz] : "OFF";
      td.textContent = zmiana === "D2" ? (d2[p] && d2[p][d] ? d2[p][d] : "") : zmiana;
      td.className = zmiana === "OFF" ? "off" : (zmiana === "D1" ? "d1" : (zmiana === "N1" ? "n1" : "d2"));
      if (wolne[p] && normalizujListe(wolne[p]).includes(d)) td.classList.add("wolneZyc");
      tr.appendChild(td);
      if (zmiana === "D1" || zmiana === "N1") o1 += 12;
      if (zmiana === "D2") o2 += (d2[p] && d2[p][d]) || 0;
    }
    const cel1 = p === "Kobieta_2" ? Math.max(0, 210 - o2) : 168;
    const razem = o1 + o2;
    const nad = Math.max(0, o1 - cel1);
    const dodaj = (klasa, wartosc) => { const td = document.createElement("td"); td.textContent = wartosc; td.className = klasa + " suma"; tr.appendChild(td); };
    dodaj("suma", o1);
    dodaj("suma", o2);
    dodaj("suma", razem);
    const tdCel = document.createElement("td"); tdCel.textContent = cel1; tdCel.className = "suma " + (o1 === cel1 ? "celOk" : (o1 < cel1 ? "celNiedobor" : "celNadgodziny")); tr.appendChild(tdCel);
    const tdNad = document.createElement("td"); tdNad.textContent = nad; tdNad.className = "suma " + (nad > 0 ? "celNadgodziny" : "celOk"); tr.appendChild(tdNad);
    tbody.appendChild(tr);
  });
  tab.appendChild(tbody);

  if (rootEl) {
    rootEl.innerHTML = "";
    const wrap = document.createElement("div"); wrap.className = "tabelaWrap"; wrap.appendChild(tab);
    rootEl.appendChild(wrap);
  }
  return tab;
}
function renderPropozycja(dane) {
  const prop = dane && dane.propozycja ? dane.propozycja : {};
  const zatw = dane && dane.zatwierdzenia ? dane.zatwierdzenia : {};
  const kont1 = el("zawartosc1na1");
  const kont2 = el("zawartosc2na2");
  kont1.innerHTML = ""; kont2.innerHTML = "";
  const [rok, m] = miesiac.split("-").map(Number);
  const n = miesiacDni(rok, m);
  const swieta = normalizujListe(dane && dane.ustawienia && dane.ustawienia.swieta);
  const wolne = dane && dane.wolne ? dane.wolne : {};
  const d2 = normalizujD2(dane && dane.d2 ? dane.d2 : {});

  ["1na1", "2na2"].forEach(wariant => {
    const v = prop.warianty && prop.warianty[wariant] ? prop.warianty[wariant] : { ok: false, komunikat: "brak danych", grafik: {}, sumyGodzin: {}, koszt: 0 };
    const kont = wariant === "1na1" ? kont1 : kont2;
    const opis = wariant === "1na1" ? "1 dzień pracy / 1 wolny" : "2 dni pracy / 2 wolne";

    const nag = document.createElement("div");
    nag.style.display = "flex"; nag.style.justifyContent = "space-between"; nag.style.alignItems = "center"; nag.style.marginBottom = "6px";
    const t = document.createElement("strong"); t.textContent = `${opis} — ${v.ok ? "wykonalny" : "NIEWYKONALNY"}`;
    nag.appendChild(t);
    if (v.komunikat) { const c = document.createElement("span"); c.textContent = v.komunikat; c.style.color = "#dc2626"; c.style.marginLeft = "8px"; nag.appendChild(c); }
    const koszt = document.createElement("span"); koszt.textContent = `Koszt (funkcja celu): ${v.koszt}`; koszt.style.fontWeight = "600"; nag.appendChild(koszt);
    kont.appendChild(nag);

    renderTabela({ ...dane, opublikowany: { grafik: v.grafik }, wolne, d2 }, kont);
    const sumyBox = document.createElement("div");
    sumyBox.style.margin = "8px 0";
    PRACOWNICY.forEach(p => {
      const s = v.sumyGodzin && v.sumyGodzin[p] ? v.sumyGodzin[p] : {};
      const line = document.createElement("div");
      line.textContent = `${p}: obj1=${s.obiekt1||0}h obj2=${s.obiekt2||0}h razem=${s.razem||0}h cel1=${s.cel1||0}h nad=${s.nadgodziny||0}h`;
      sumyBox.appendChild(line);
    });
    kont.appendChild(sumyBox);

    const btn = document.createElement("button");
    btn.textContent = `Akceptuję ten wariant (${wariant})`;
    btn.disabled = !v.ok;
    btn.onclick = () => zaglosuj(wariant, prop.wersja || 0);
    const moje = zatw[osoba];
    if (moje && moje.wariant === wariant && moje.wersja === (prop.wersja || 0)) btn.textContent += " (Twój głos)";
    kont.appendChild(btn);
  });

  const glosBox = el("glosowanie");
  glosBox.innerHTML = "";
  const h3 = document.createElement("h3"); h3.textContent = "Głosy"; glosBox.appendChild(h3);
  let tous = 0;
  PRACOWNICY.forEach(p => {
    const moje = zatw[p];
    const w = document.createElement("div"); w.className = "wiersz";
    const info = document.createElement("span"); info.textContent = p + ": ";
    const stan = document.createElement("span");
    if (moje) { stan.textContent = `za ${moje.wariant} (v${moje.wersja})`; stan.style.color = "#059669"; tous++; }
    else stan.textContent = "brak głosu";
    w.appendChild(info); w.appendChild(stan); glosBox.appendChild(w);
  });
  const brakuje = el("komunikatPropozycja");
  const wszyscy = tous === PRACOWNICY.length;
  const tenSam = wszyscy ? new Set(Object.values(zatw).filter(z => z && z.wersja === (prop.wersja || 0)).map(z => z.wariant)).size === 1 : false;
  if (!wszyscy) {
    const b = PRACOWNICY.filter(p => !zatw[p]);
    brakuje.textContent = "Brakuje akceptacji od: " + b.join(", ");
    brakuje.className = "komunikat";
  } else if (tenSam) {
    const wariant = Object.values(zatw)[0].wariant;
    brakuje.textContent = "Wszystkie 5 osób zaakceptowały wariant " + wariant + ". Kliknij „Przelicz grafik" + "″ — ostatni głos publikuje.";
    brakuje.className = "komunikat ok";
  } else {
    brakuje.textContent = "Wszyscy głosowali, ale nie na ten sam wariant.";
    brakuje.className = "komunikat";
  }
}

async function zaglosuj(wariant, wersja) {
  await runTransaction(ref(db, `miesiace/${miesiac}/zatwierdzenia/${osoba}`), cur => ({
    wariant, wersja, kiedy: terazTs()
  }));
  await zapiszDziennik(osoba, "glos", `${osoba} akzeptował wariant ${wariant} (wersja ${wersja})`);
}
async function przeliczGrafik() {
  const btn = el("btnPrzelicz");
  if (btn.disabled) { pokaz(el("komunikatStatus"), "Trwa liczenie, spróbuj za chwilę", "blad"); return; }
  if (!confirm("Przeliczyć grafik na miesiąc " + miesiac + "? Utworzone zostaną dwie propozycje (1na1, 2na2) i zerwane dotychczasowe głosy.")) return;

  const body = { miesiac, kto: osoba, typ: "generuj", zamiana: null };
  let proba = 0;
  while (proba < 3) {
    try {
      const resp = await fetch(FUNCTION_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (resp.status === 409) {
        pokaz(el("komunikatStatus"), "Trwa liczenie, spróbuj za chwilę", "blad");
        proba++; await new Promise(r => setTimeout(r, 10000)); continue;
      }
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.komunikat || "Błąd " + resp.status);
      el("komunikatStatus").textContent = "";
      return;
    } catch (e) {
      pokaz(el("komunikatStatus"), "Błąd przeliczenia: " + e.message, "blad");
      return;
    }
  }
}

async function opublikujJesliWszystkie(dane) {
  const prop = dane.propozycja;
  const zatw = dane.zatwierdzenia || {};
  const wersja = prop.wersja;
  const glosy = Object.values(zatw).filter(z => z && z.wersja === wersja);
  if (glosy.length !== PRACOWNICY.length) return false;
  const wariant = glosy[0].wariant;
  if (!glosy.every(z => z.wariant === wariant)) return false;
  if (!prop.warianty || !prop.warianty[wariant] || !prop.warianty[wariant].ok) return false;

  await runTransaction(ref(db, `miesiace/${miesiac}`), cur => {
    if (!cur) return cur;
    if (cur.etap !== "propozycja") return cur;
    const zatw2 = cur.zatwierdzenia || {};
    const g2 = Object.values(zatw2).filter(z => z && z.wersja === cur.propozycja.wersja);
    if (g2.length !== PRACOWNICY.length) return cur;
    if (!g2.every(z => z.wariant === wariant)) return cur;
    const wv = cur.propozycja.warianty[wariant];
    cur.opublikowany = {
      wariant, wersja: cur.propozycja.wersja,
      grafik: wv.grafik, sumyGodzin: wv.sumyGodzin,
      zatwierdzono: terazTs(),
      wolne: cur.propozycja.wolneEfektywne,
      d2: cur.propozycja.d2Efektywne,
      ustawienia: cur.ustawienia
    };
    cur.etap = "opublikowany";
    cur.zatwierdzenia = {};
    cur.ostatniaZmiana = { kto: dane.kto || osoba, kiedy: terazTs(), opis: "Publikacja wariantu " + wariant + " (wersja " + wersja + ")" };
    cur.dziennik = cur.dziennik || {};
    const klucze = Object.keys(cur.dziennik);
    const pushId = klucze.length ? String(Math.max(...klucze.map(Number)) + 1) : "1";
    cur.dziennik[pushId] = { kto: cur.ostatniaZmiana.kto, kiedy: cur.ostatniaZmiana.kiedy, akcja: "publikacja", opis: cur.ostatniaZmiana.opis };
    return cur;
  });

  const opis = `Publikacja wariantu ${wariant} (wersja ${wersja})`;
  const arch = {
    zapisano: terazTs(),
    kto: dane.kto || osoba,
    opublikowal: dane.kto || osoba,
    zatwierdzili: {},
    wariant, wersja,
    grafik: prop.warianty[wariant].grafik,
    sumyGodzin: prop.warianty[wariant].sumyGodzin,
    wolne: prop.wolneEfektywne,
    d2: prop.d2Efektywne,
    ustawienia: dane.ustawienia,
    opis
  };
  PRACOWNICY.forEach(p => { const z = zatw[p]; if (z) arch.zatwierdzili[p] = z.kiedy; });
  await push(ref(db, `archiwum/${miesiac}`), arch);
  await zapiszDziennik(dane.kto || osoba, "publikacja", opis);
  return true;
}

async function zapiszDziennik(kto, akcja, opis) {
  await push(ref(db, `miesiace/${miesiac}/dziennik`), { kto, kiedy: terazTs(), akcja, opis });

async function przeliczZmiane() {
  const p = el("zmPracownik").value;
  const dzienZ = Number(el("zmDzienZ").value);
  const dzienNa = el("zmDzienNa").value ? Number(el("zmDzienNa").value) : null;
  const opis = el("zmOpis").value;
  if (!dzienZ) { pokaz(el("komunikatZmiana"), "Podaj dzień wolny", "blad"); return; }
  const body = { miesiac, kto: osoba, typ: "zmiana", zamiana: { pracownik: p, dzienZ, dzienNa, opis } };
  try {
    const resp = await fetch(FUNCTION_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (resp.status === 409) { pokaz(el("komunikatZmiana"), "Trwa liczenie, spróbuj za chwilę", "blad"); return; }
    const json = await resp.json();
    if (!resp.ok) throw new Error(json.komunikat || "Błąd " + resp.status);
    el("komunikatZmiana").textContent = "Zmiana przeliczone. Czekaj na propozycje.";
  } catch (e) {
    pokaz(el("komunikatZmiana"), "Błąd: " + e.message, "blad");
  }
}

function renderDziennik(dane) {
  const lista = el("listaDziennik");
  if (!lista) return;
  lista.innerHTML = "";
  const dziennik = dane && dane.dziennik ? dane.dziennik : {};
  const wpisy = Object.entries(dziennik).sort((a, b) => b[1].kiedy - a[1].kiedy).slice(0, 50);
  wpisy.forEach(([id, w]) => {
    const div = document.createElement("div"); div.className = "dziennikWpis";
    const kto = document.createElement("span"); kto.className = "kto"; kto.textContent = w.kto;
    const kiedy = document.createElement("span"); kiedy.className = "kiedy"; kiedy.textContent = plDate(w.kiedy);
    const akcja = document.createElement("span"); akcja.className = "akcja"; akcja.textContent = w.akcja;
    const op = document.createElement("span"); op.textContent = w.opis;
    div.appendChild(kto); div.appendChild(kiedy); div.appendChild(akcja); div.appendChild(op);
    lista.appendChild(div);
  });
}

function renderArchiwumMiesiace() {
  const sel = el("archMiesiac");
  if (!sel) return;
  const teraz = new Date();
  for (let r = teraz.getFullYear() - 1; r <= teraz.getFullYear() + 1; r++) {
    for (let mm = 1; mm <= 12; mm++) {
      const m = String(mm).padStart(2, "0");
      const o = document.createElement("option"); o.value = `${r}-${m}`; o.textContent = `${m}.${r}`;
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
  onValue(ref(db, `archiwum/${m}`), snap => {
    const arch = snap.val() || {};
    Object.entries(arch).forEach(([id, a]) => {
      const div = document.createElement("div"); div.className = "archWpis";
      const meta = document.createElement("div"); meta.className = "meta";
      meta.textContent = `Wersja ${a.wersja} · wariant ${a.wariant} · wywołał: ${a.kto} · opublikował: ${a.opublikowal} · ${plDate(a.zapisano)}`;
      const opis = document.createElement("div"); opis.textContent = a.opis;
      const zatw = document.createElement("div");
      zatw.textContent = "Zatwierdzili: " + Object.entries(a.zatwierdzili || {}).map(([p, t]) => `${p}(${plDate(t)})`).join(", ");
      div.appendChild(meta); div.appendChild(opis); div.appendChild(zatw);
      div.onclick = () => {
        podglad.innerHTML = "";
        const h = document.createElement("h3"); h.textContent = `Podgląd: wersja ${a.wersja} (${a.wariant})`; podglad.appendChild(h);
        const box = document.createElement("div"); box.id = "podgladTabela"; podglad.appendChild(box);
        renderTabela({ ...a, opublikowany: { grafik: a.grafik }, wolne: a.wolne, d2: a.d2 }, box);
      };
      lista.appendChild(div);
    });
  });
}

function renderZmianaPracownicy() {
  const sel = el("zmPracownik");
  if (!sel) return;
  PRACOWNICY.forEach(p => { const o = document.createElement("option"); o.value = p; o.textContent = p; sel.appendChild(o); });
}