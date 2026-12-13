// Modalowe komponenty: toast, potwierdz, wybierzTozsamosc, zrobPrzyciskLadowanie
import { zapiszTozsamosc } from "./store.js";
import { PRACOWNICY } from "./config.js";

const TOASTY_LIMIT = 3000;

// ---------------------------------------------------------------
// toast(typ, tekst) — wsuwany z prawej, znika sam
// typ: info | ok | blad
// ---------------------------------------------------------------
export function toast(typ, tekst) {
  const kontener = document.getElementById("toasty");
  if (!kontener) return;

  const el = document.createElement("div");
  el.className = `toast ${typ}`;
  el.textContent = tekst;

  // pionowy pasek koloru (ustawiany przez CSS ::before, ale tu też klasa)
  if (typ === "ok") el.classList.add("sukces");
  if (typ === "blad") el.classList.add("blad");

  kontener.appendChild(el);

  // wymuszamy reflow by animacja zadziałała
  el.offsetHeight;
  el.style.opacity = "1";
  el.style.transform = "translateX(0)";

  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateX(120%)";
    setTimeout(() => el.remove(), 300);
  }, TOASTY_LIMIT);
}

// ---------------------------------------------------------------
// potwierdz(tytul, tekst) -> Promise<boolean>
// ---------------------------------------------------------------
export function potwierdz(tytul, tekst) {
  const dlg = document.getElementById("dlg-potwierdz");
  if (!dlg) return Promise.resolve(false);

  return new Promise((resolve) => {
    dlg.innerHTML = `
      <div class="okno" style="max-width:460px; padding:1.5rem; display:flex; flex-direction:column; gap:1rem; align-items:center; text-align:center;">
        <div style="font-family:'Orbitron',system-ui; font-weight:900; text-transform:uppercase; letter-spacing:0.18em; color:var(--c-neon);">${tytul}</div>
        <div style="color:var(--c-srebro);">${tekst}</div>
        <div style="display:flex; gap:0.75rem; width:100%; justify-content:center;">
          <button id="dlg-potwierdz-anuluj" class="btn btn-ghost" style="flex:1;">ANULUJ</button>
          <button id="dlg-potwierdz-ok" class="btn btn-glowny" style="flex:1;">POTWIERDŹ</button>
        </div>
      </div>
    `;

    const ok = dlg.querySelector("#dlg-potwierdz-ok");
    const an = dlg.querySelector("#dlg-potwierdz-anuluj");

    const czysc = () => {
      ok.removeEventListener("click", onOk);
      an.removeEventListener("click", onAn);
      dlg.close();
    };

    const onOk = () => { czysc(); resolve(true); };
    const onAn = () => { czysc(); resolve(false); };

    ok.addEventListener("click", onOk, { once: true });
    an.addEventListener("click", onAn, { once: true });

    dlg.addEventListener("close", () => resolve(false), { once: true });
    dlg.showModal();
  });
}

// ---------------------------------------------------------------
// wybierzTozsamosc() — dialog z 5 kartami osób
// ---------------------------------------------------------------
export function wybierzTozsamosc() {
  const dlg = document.getElementById("dlg-tozsamosc");
  if (!dlg) return;

  const kartyHtml = PRACOWNICY.map(p => `
    <div class="karta-tozsamosc" data-id="${p.id}">
      <div class="avatar">${p.skrot}</div>
      <div style="font-family:'Orbitron',system-ui; font-weight:900; text-transform:uppercase; letter-spacing:0.12em; font-size:0.9rem; color:var(--c-srebro);">${p.nazwa}</div>
      <div style="font-size:0.75rem; color:var(--c-srebro5);">${p.obiekty.join(",")}</div>
    </div>
  `).join("");

  dlg.innerHTML = `
    <div class="okno" style="max-width:560px; padding:1.5rem; display:flex; flex-direction:column; gap:1rem;">
      <div style="font-family:'Orbitron',system-ui; font-weight:900; text-transform:uppercase; letter-spacing:0.18em; color:var(--c-neon);">WYBIERZ TOŻSAMOŚĆ</div>
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:0.75rem;">
        ${kartyHtml}
      </div>
      <div style="font-size:0.75rem; color:var(--c-srebro6); font-style:italic;">Tożsamość jest zapamiętywana w localStorage (brak Firebase Authentication).</div>
    </div>
  `;

  dlg.querySelectorAll(".karta-tozsamosc").forEach(karta => {
    karta.addEventListener("click", () => {
      const id = karta.dataset.id;
      zapiszTozsamosc(id);
      dlg.close();
    });
  });

  dlg.showModal();
}

// ---------------------------------------------------------------
// zrobPrzyciskLadowanie(btn, asyncFn) — spinner, blokada, toast błędu
// Zapamiętuje oryginalną etykietę (data-label lub textContent),
// na czas działania pokazuje „CZEKANIE…” ze spinnerem,
// po zakończeniu przywraca oryginał.
// ---------------------------------------------------------------
export async function zrobPrzyciskLadowanie(btn, asyncFn) {
  if (btn.classList.contains("loading")) return;
  const oryginalnaEtykieta = btn.dataset.label || btn.textContent || "";
  btn.dataset.label = oryginalnaEtykieta;
  btn.classList.add("loading");
  btn.disabled = true;
  btn.textContent = "CZEKANIE…";
  const spinner = document.createElement("span");
  spinner.className = "spinner";
  spinner.style.display = "inline-block";
  spinner.style.width = "1rem";
  spinner.style.height = "1rem";
  spinner.style.border = "2px solid var(--c-srebro6)";
  spinner.style.borderTop = "2px solid var(--c-neon)";
  spinner.style.borderRadius = "50%";
  spinner.style.animation = "spin 0.8s linear infinite";
  spinner.style.marginRight = "0.4rem";
  btn.prepend(spinner);
  try {
    await asyncFn();
  } catch (err) {
    toast("blad", err && err.message ? err.message : "Błąd operacji (zobacz konsolę)");
    throw err;
  } finally {
    btn.classList.remove("loading");
    btn.disabled = false;
    btn.textContent = oryginalnaEtykieta;
    if (btn.dataset.label) delete btn.dataset.label;
  }
}