// Kalendarz miesiąca (pkt 3, 4, 5, 6 SPEC)
import { PRACOWNICY, KODY } from "./config.js";
import { liczbaDni, dzienTygodnia, skrotDnia, czyWeekend, czySwieto, kluczDnia } from "./util.js";

export function renderKalendarz(kontener, opcje = {}) {
  if (!kontener) return;
  const { kody = {}, dane = {}, edytowalnyPracownik = null, porownajZ = null } = opcje;

  const [rok, mm] = (dane._miesiac ? dane._miesiac.split("-") : [new Date().getFullYear(), new Date().getMonth() + 1]).map(Number);
  const dni = liczbaDni(rok, mm);
  const swieta = dane.ustawienia && dane.ustawienia.swieta ? dane.ustawienia.swieta : [];
  const dzisiaj = new Date();
  const dzisiajD = dzisiaj.getFullYear() === rok && dzisiaj.getMonth() + 1 === mm ? dzisiaj.getDate() : null;

  kontener.innerHTML = "";
  kontener.className = "kalendarz-container";

  const styl = document.createElement("style");
  styl.textContent = `
    .kalendarz-container { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
    .kal-naglowek { font-family: 'Orbitron', system-ui; font-weight: 900; text-transform: uppercase; letter-spacing: 0.15em; font-size: 0.8rem; color: var(--c-srebro4); padding: 6px 4px; text-align: center; }
    .kal-dzien { aspect-ratio: 1; min-height: 150px; position: relative; background: var(--c-panele); border: 1px solid var(--c-srebro6); clip-path: polygon(4px 0%, 100% 0%, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0% 4px); display: flex; flex-direction: column; padding: 6px; }
    .kal-dzien.dzisiaj { border-color: var(--c-neon); box-shadow: 0 0 10px var(--c-neon-cien); }
    .kal-dzien.weekend { background: rgba(255,31,61,0.06); }
    .kal-dzien.swieto { background: rgba(255,31,61,0.10); }
    .kal-numer { position: absolute; top: 4px; left: 4px; font-family: 'Orbitron', system-ui; font-weight: 900; font-size: 0.7rem; color: var(--c-srebro5); }
    .kal-wiersz { display: flex; align-items: center; justify-content: center; gap: 2px; margin-top: 2px; font-size: 0.75rem; font-family: 'Orbitron', system-ui; font-weight: 700; }
    .kal-pigułka { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 20px; clip-path: polygon(2px 0%, 100% 0%, 100% calc(100% - 2px), calc(100% - 2px) 100%, 2px 100%, 0% 2px); font-size: 0.65rem; }
  `;
  kontener.appendChild(styl);

  // Nagłówki dni tygodnia
  const naglowki = ["PON", "WTO", "ŚRO", "CZW", "PIĄ", "SOB", "NIE"];
  naglowki.forEach(n => {
    const div = document.createElement("div");
    div.className = "kal-naglowek";
    div.textContent = n;
    if (n === "SOB" || n === "NIE") div.style.color = "var(--c-neon)";
    kontener.appendChild(div);
  });

  // Komórki dni
  for (let d = 1; d <= dni; d++) {
    const komorka = document.createElement("div");
    komorka.className = "kal-dzien";
    if (dzisiajD === d) komorka.classList.add("dzisiaj");
    if (czyWeekend(rok, mm, d)) komorka.classList.add("weekend");
    if (czySwieto(d, swieta)) komorka.classList.add("swieto");

    const numer = document.createElement("div");
    numer.className = "kal-numer";
    numer.textContent = d;
    komorka.appendChild(numer);

    // 5 wierszy osób
    PRACOWNICY.forEach(p => {
      const klucz = kluczDnia(d);
      const kom = kody[p.id] && kody[p.id][klucz];
      const kod = kom ? kom.kod : null;
      const godziny = kom && kom.godziny != null ? kom.godziny : null;
      const kodInfo = KODY[kod] || { klasa: "kod-x", nazwa: "" };

      const wiersz = document.createElement("div");
      wiersz.className = "kal-wiersz";

      const skrot = document.createElement("span");
      skrot.textContent = p.skrot;
      skrot.style.fontSize = "0.6rem";
      skrot.style.color = "var(--c-srebro5)";
      skrot.style.flexShrink = "0";
      wiersz.appendChild(skrot);

      const pula = document.createElement("span");
      pula.className = "kal-pigułka " + kodInfo.klasa;
      pula.textContent = kod || "·";
      if (godziny != null) pula.textContent = kod + " " + godziny + "h";
      wiersz.appendChild(pula);

      komorka.appendChild(wiersz);
    });

    kontener.appendChild(komorka);
  }

  // Mobilny: lista dni
  if (window.innerWidth < 1100) {
    kontener.style.gridTemplateColumns = "1fr";
    kontener.querySelectorAll(".kal-dzien").forEach(c => {
      c.style.aspectRatio = "auto";
      c.style.minHeight = "auto";
      c.style.flexDirection = "row";
      c.style.justifyContent = "space-between";
      c.style.padding = "8px 12px";
    });
  }
}