// Siatka grafiku osoby × dni (pkt 3, 4, 5, 6, 7 SPEC)
import { PRACOWNICY, KODY } from "./config.js";
import { liczbaDni, czyWeekend, czySwieto, kluczDnia } from "./util.js";
import { sumyGodzin, walidujGrafik } from "./walidacja.js";

export function renderSiatka(kontener, opcje = {}) {
  if (!kontener) return;
  const { kody = {}, dane = {}, wersja = null } = opcje;

  const [rok, mm] = (dane && dane._miesiac ? dane._miesiac.split("-") : [new Date().getFullYear(), new Date().getMonth() + 1]).map(Number);
  const dni = liczbaDni(rok, mm);
  const swieta = (dane && dane.ustawienia && dane.ustawienia.swieta) ? dane.ustawienia.swieta : [];
  const dzisiaj = new Date();
  const dzisiajD = dzisiaj.getFullYear() === rok && dzisiaj.getMonth() + 1 === mm ? dzisiaj.getDate() : null;

  const ostrzezenia = walidujGrafik(kody, { ...dane, _miesiac: dane._miesiac || (rok + "-" + String(mm).padStart(2, "0")) });
  const ostrzezOsobaDzien = {};
  ostrzezenia.forEach(o => { if (o.osoba) ostrzezOsobaDzien[o.osoba + "|" + o.dzien] = o.tekst; });

  const sumy = {};
  PRACOWNICY.forEach(p => { sumy[p.id] = sumyGodzin(p.id, kody, dane); });

  kontener.innerHTML = "";
  kontener.className = "siatka-container";

  const tabela = document.createElement("table");
  tabela.className = "siatka";
  tabela.setAttribute("role", "grid");
  tabela.setAttribute("aria-label", "Siatka graficzna zmian - osoby w wierszach, dni miesiąca w kolumnach");
  kontener.appendChild(tabela);

  const thead = document.createElement("thead");
  const trH = document.createElement("tr");
  const thPusty = document.createElement("th");
  thPusty.textContent = "Osoba";
  thPusty.style.minWidth = "160px";
  thPusty.style.position = "sticky";
  thPusty.style.left = "0";
  thPusty.style.zIndex = "10";
  thPusty.style.background = "var(--c-tlo2)";
  trH.appendChild(thPusty);

  for (let d = 1; d <= dni; d++) {
    const th = document.createElement("th");
    th.textContent = d;
    if (dzisiajD === d) th.classList.add("dzisiaj");
    if (czyWeekend(rok, mm, d)) th.classList.add("weekend");
    if (czySwieto(d, swieta)) th.classList.add("swieto");
    trH.appendChild(th);
  }
  thead.appendChild(trH);
  tabela.appendChild(thead);
  const tbody = document.createElement("tbody");
  PRACOWNICY.forEach(p => {
    const tr = document.createElement("tr");
    const tdOsoba = document.createElement("td");
    tdOsoba.style.minWidth = "160px";
    tdOsoba.style.position = "sticky";
    tdOsoba.style.left = "0";
    tdOsoba.style.zIndex = "10";
    tdOsoba.style.background = "var(--c-tlo2)";
    tdOsoba.style.padding = "6px 4px";
    tdOsoba.style.display = "flex";
    tdOsoba.style.flexDirection = "column";
    tdOsoba.style.alignItems = "center";

    const avatar = document.createElement("div");
    avatar.style.width = "32px"; avatar.style.height = "32px";
    avatar.style.background = "var(--c-panele)";
    avatar.style.border = "1px solid var(--c-czerwien)";
    avatar.style.color = "var(--c-neon)";
    avatar.style.display = "flex";
    avatar.style.alignItems = "center";
    avatar.style.justifyContent = "center";
    avatar.style.fontFamily = "'Orbitron', system-ui";
    avatar.style.fontWeight = "900";
    avatar.style.fontSize = "1rem";
    avatar.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
    avatar.textContent = p.skrot;

    const nazwa = document.createElement("div");
    nazwa.textContent = p.nazwa;
    nazwa.style.fontFamily = "'Orbitron', system-ui";
    nazwa.style.fontWeight = "700";
    nazwa.style.fontSize = "0.75rem";
    nazwa.style.color = "var(--c-srebro)";
    nazwa.style.textAlign = "center";
    nazwa.style.marginTop = "4px";

    tdOsoba.appendChild(avatar);
    tdOsoba.appendChild(nazwa);
    tr.appendChild(tdOsoba);

    for (let d = 1; d <= dni; d++) {
      const td = document.createElement("td");
      td.setAttribute("role", "gridcell");

      const klucz = kluczDnia(d);
      const komorka = kody[p.id] && kody[p.id][klucz];
      const kod = komorka ? komorka.kod : null;
      const godziny = komorka && komorka.godziny != null ? komorka.godziny : null;

      td.setAttribute("aria-label", p.nazwa + ", dzień " + d + ", kod " + (kod || "brak"));
      if (dzisiajD === d) td.classList.add("dzisiaj");
      if (czyWeekend(rok, mm, d)) td.classList.add("weekend");
      if (czySwieto(d, swieta)) td.classList.add("swieto");
      const kodInfo = KODY[kod] || { nazwa: "", klasa: "kod-x", godzinyTekst: null };

      const komorkaEl = document.createElement("div");
      komorkaEl.className = "kod-komorka " + kodInfo.klasa;
      if (ostrzezezOsobaDzien[p.id + "|" + d]) komorkaEl.classList.add("ostrzezenie");

      komorkaEl.textContent = kod || "";
      if (godziny != null) {
        const podpisG = document.createElement("div");
        podpisG.textContent = godziny + "h";
        podpisG.style.fontSize = "0.6rem";
        podpisG.style.fontFamily = "'Exo 2', system-ui";
        komorkaEl.appendChild(podpisG);
      } else if (kodInfo.godzinyTekst) {
        const podpisG = document.createElement("div");
        podpisG.textContent = kodInfo.godzinyTekst;
        podpisG.style.fontSize = "0.6rem";
        podpisG.style.fontFamily = "'Exo 2', system-ui";
        komorkaEl.appendChild(podpisG);
      }

      td.appendChild(komorkaEl);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  });
  tabela.appendChild(tbody);
  const stopka = document.createElement("div");
  stopka.className = "stopka-siatka";
  stopka.style.marginTop = "0.5rem";
  stopka.style.display = "flex";
  stopka.style.gap = "0.5rem";
  stopka.style.fontSize = "0.75rem";
  stopka.style.fontFamily = "'Orbitron', system-ui";
  stopka.style.textTransform = "uppercase";
  stopka.style.letterSpacing = "0.1em";

  PRACOWNICY.forEach(p => {
    const s = sumy[p.id];
    const wiersz = document.createElement("div");
    wiersz.style.flex = "1";
    wiersz.style.padding = "0.4rem 0.6rem";
    wiersz.style.border = "1px solid var(--c-srebro6)";
    wiersz.style.clipPath = "polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px)";
    wiersz.style.textAlign = "center";
    let klasaKolor = "var(--c-srebro6)";
    if (s.nadgodziny > 0) klasaKolor = "var(--c-neon)";
    else if (s.obiekt1 >= s.cel1) klasaKolor = "var(--c-srebro)";
    wiersz.style.color = klasaKolor;
    wiersz.style.borderColor = klasaKolor;
    wiersz.textContent = p.skrot + ": " + s.razem + "h / cel " + s.celRazem + "h";
    if (s.nadgodziny > 0) wiersz.textContent += " (+ " + s.nadgodziny + "h)";
    stopka.appendChild(wiersz);
  });
  kontener.appendChild(stopka);

  const scianaL = document.createElement("div");
  scianaL.className = "sciana-lewa";
  scianaL.style.position = "absolute";
  scianaL.style.top = "0";
  scianaL.style.bottom = "0";
  scianaL.style.left = "0";
  scianaL.style.width = "40px";
  scianaL.style.background = "linear-gradient(to right, var(--c-tlo), transparent)";
  scianaL.style.pointerEvents = "none";
  scianaL.style.zIndex = "2";
  kontener.appendChild(scianaL);

  const scianaP = document.createElement("div");
  scianaP.className = "sciana-prawa";
  scianaP.style.position = "absolute";
  scianaP.style.top = "0";
  scianaP.style.bottom = "0";
  scianaP.style.right = "0";
  scianaP.style.width = "40px";
  scianaP.style.background = "linear-gradient(to left, var(--c-tlo), transparent)";
  scianaP.style.pointerEvents = "none";
  scianaP.style.zIndex = "2";
  kontener.appendChild(scianaP);
}