// GRAFIK – silnik: symulowane wyżarzanie, reguły twarde mają najwyższą wagę
import { jestSwieto, jestWeekend, dniWMiesiacu } from "./config.js";

const IDS = ["K1", "K2", "M1", "M2", "M3"];
const NAZWY = ["CYROŃ", "DZWIŃCZYK", "KOWALEWSKI", "KOZIOŁ", "GRĘDA"];
const MEN = [2, 3, 4], ETAT = [0, 2, 3, 4], H = 4; // H = dni historii
const jestZ = k => k === "Z12" || k === "Z9";
const jestDN = k => k === "D" || k === "N";

function losowe(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function przygotuj({ miesiac, manual = {}, object2 = {}, prevData }) {
  const [rok, mc] = miesiac.split("-").map(Number);
  const n = dniWMiesiacu(rok, mc - 1);
  const daty = Array.from({ length: n }, (_, i) => new Date(rok, mc - 1, i + 1));
  const wolne = daty.map(d => jestWeekend(d) || !!jestSwieto(d));
  const stale = IDS.map(id => daty.map((_, d) => object2[id]?.[d] || manual[id]?.[d] || null));
  IDS.forEach((_, p) => {
    const blok = k => k === "U" || k === "CH";
    const most = [];
    for (let d = 0; d < n; d++) {
      if (stale[p][d] || !wolne[d]) continue;
      let l = d, r = d;
      while (l >= 0 && wolne[l] && !stale[p][l]) l--;
      while (r < n && wolne[r] && !stale[p][r]) r++;
      if (l >= 0 && r < n && blok(stale[p][l]) && blok(stale[p][r])) most.push(d);
    }
    most.forEach(d => { stale[p][d] = "MOST"; });
  });
  const hist = IDS.map(id => {
    const h = Array(H).fill(null);
    (prevData?.ostatnieDni || []).filter(w => w.osobaId === id).forEach(w => {
      const i = H + w.dzienRelatywny;
      if (i >= 0 && i < H) h[i] = w.kod;
    });
    return h;
  });
  const uwagi = [];
  const sloty = ["D", "N"].map(typ => daty.map((_, d) => {
    const przypiete = IDS.map((_, p) => p).filter(p => stale[p][d] === typ);
    if (przypiete.length > 1) uwagi.push(`Dzień ${d + 1}: więcej niż jedna ręczna zmiana ${typ}`);
    if (przypiete.length) return [przypiete[0]];
    const kto = (typ === "D" ? [0, 1, 2, 3, 4] : MEN)
      .filter(p => !stale[p][d] && (p !== 1 || wolne[d]));
    return [-1, ...kto];
  }));
  const licz = (p, f) => stale[p].filter(f).length;
  const nieob = p => licz(p, k => k === "U" || k === "CH");
  const autoZ = {};
  { const dow = d => daty[d].getDay(), kodZ = d => (dow(d) === 1 ? "Z12" : "Z9");
    const hz = k => (k === "Z12" ? 12 : k === "Z9" ? 9 : 0);
    const nu = stale[1].filter(k => k === "U" || k === "CH").length;
    let h2 = stale[1].reduce((q, k) => q + hz(k), 0), brak = 168 - 8 * nu - h2;
    const praca = d => hz(stale[1][d]) > 0;
    const ciagPo = d => { let l = 0, r = 0;
      for (let i = d - 1; i >= 0 && praca(i); i--) l++;
      for (let i = d + 1; i < n && praca(i); i++) r++;
      return l + r + 1; };
    let maks = 3;
    while (brak > 0) {
      let naj = -1, ocenaNaj = 1e9;
      for (let d = 0; d < n; d++) {
        if (stale[1][d] || wolne[d] || jestZ(stale[3][d])) continue;
        const ciag = ciagPo(d);
        if (ciag > maks) continue;
        let blisko = 9;
        for (let i = 0; i < n; i++) if (i !== d && (praca(i) || ["U","CH"].includes(stale[1][i]))) blisko = Math.min(blisko, Math.abs(i - d));
        const sc = ciag * 10 - Math.min(blisko, 4);
        if (sc < ocenaNaj) { ocenaNaj = sc; naj = d; }
      }
      if (naj < 0 && maks < 4) { maks = 4; continue; }
      if (naj < 0) { uwagi.push("DZWIŃCZYK: brak wolnych dni na obiekt 2 do 168 h (brakuje " + brak + " h)"); break; }
      stale[1][naj] = kodZ(naj); autoZ[naj] = stale[1][naj]; brak -= hz(stale[1][naj]);
    }
  }
  const godz2 = p => stale[p].reduce((s, k) => s + (k === "Z12" ? 12 : k === "Z9" ? 9 : 0), 0);
  const etat = [168, 216, 168, 216, 168];
  const cel = IDS.map((_, p) => (p === 1 ? Math.floor : Math.ceil)(Math.max(0, etat[p] - 8 * nieob(p) - godz2(p)) / 12));
  const limit = cel[1], quota = cel[1];
  return { n, wolne, stale, hist, sloty, cel, limit, quota, uwagi, autoZ };
}

// Zwraca karę. Jeśli podano log, dopisuje do niego naruszenia i informacje.
function ocena(c, x, tryb, variant, log) {
  const { n, wolne, stale, hist, cel, limit, quota } = c;
  let kara = 0, poziom = 0;
  const zm = [0, 0, 0, 0, 0], noce = [0, 0, 0, 0, 0], we = [0, 0, 0, 0, 0];
  const zle = (p, d, opis, waga = 1e9) => { kara += waga; log?.push(`${d + 1}. dzień, ${NAZWY[p]}: ${opis}`); };
  const k = IDS.map((_, p) => [...hist[p], ...stale[p]]);
  for (let s = 0; s < 2; s++) for (let d = 0; d < n; d++) {
    const p = x[s][d];
    if (p < 0) { kara += 6e7; continue; }
    const typ = s ? "N" : "D";
    if (k[p][d + H] && stale[p][d] !== typ) zle(p, d, "ma już drugą zmianę tego dnia");
    k[p][d + H] = typ;
  }
  for (let p = 0; p < 5; p++) {
    const a = k[p], meski = p >= 2;
    let ciag = 0, po4 = -9, maD = false;
    for (let i = 0; i < n + H; i++) {
      const d = i - H, kod = a[i];
      const praca = jestDN(kod) || ((p === 1 || p === 3) && jestZ(kod));
      ciag = praca ? ciag + 1 : 0;
      maD = praca && (maD || (kod === "D" && d >= 0));
      if (d >= 0 && jestDN(kod)) { zm[p]++; if (kod === "N") noce[p]++; if (wolne[d]) we[p]++; }
      if (kod === "N") {
        if (a[i + 1] === "D" && d + 1 >= 0) zle(p, d + 1, "D dzień po nocce");
        if (meski && a[i + 2] === "D" && d + 2 >= 0) { kara += 7e6; poziom = 5; log?.push(`${d + 3}. dzień, ${NAZWY[p]}: OSTATECZNOŚĆ – dniówka 2 dni po nocce (brak innej obsady)`); }
        if (jestZ(a[i + 1]) && d + 1 >= 0) zle(p, d + 1, "Z (obiekt 2) dzień po nocce");
      }
      if (d < 0) continue;
      if (p === 0 && ciag > 2) zle(p, d, "więcej niż 2 dni pod rząd");
      if (p === 1) {
        if (ciag === 5 && maD) { kara += 4e6; poziom = 3; log?.push(`${d + 1}. dzień, ${NAZWY[p]}: WYJĄTKOWO 5. dzień pod rząd`); }
        else if (ciag > 5) zle(p, d, maD ? "więcej niż 5 dni pod rząd" : "ręczne Z: " + ciag + " dni pod rząd", maD ? 1e9 : 0);
        if (ciag === 4 || ciag === 5) po4 = i;
        if (kod === "D" && i === po4 + 2) zle(p, d, "brak 2 dni przerwy po 4 dniach");
      }
      if (meski && ciag > 6) zle(p, d, "więcej niż 6 zmian pod rząd");
      else if (meski && ciag > 3) { kara += 5e6; poziom = 3; log?.push(`${d + 1}. dzień, ${NAZWY[p]}: ${ciag}. zmiana pod rząd (brak innej obsady)`); }
      if (meski && ciag === 3) {
        const dni = [a[i - 2], a[i - 1], kod].filter(z => z === "D" || jestZ(z)).length;
        const zZ = [a[i - 2], a[i - 1], kod].some(jestZ);
        if (dni === 3 && zZ) { kara += 3e6; poziom = 3; log?.push(`${d + 1}. dzień, ${NAZWY[p]}: trzy dniówki/Z pod rząd (przez wpisane Z)`); }
        else if (dni === 3) { kara += 9e6; poziom = 5; log?.push(`${d + 1}. dzień, ${NAZWY[p]}: OSTATECZNOŚĆ – trzy dniówki pod rząd (brak innej obsady)`); }
        else { kara += dni === 2 ? 4e5 : 5e4; poziom = Math.max(poziom, dni === 2 ? 2 : 1);
          log?.push(`${d + 1}. dzień, ${NAZWY[p]}: 3 zmiany pod rząd (ostateczność)`); }
      }
      // rytm
      if (p !== 1 && jestDN(kod)) {
        const dwa = variant === "2/2" || (variant === "hybryda" && tryb[d]);
        if (!dwa && jestDN(a[i - 1])) kara += 300;
        if (dwa && !jestDN(a[i - 1]) && d < n - 1 && !jestDN(a[i + 1])) kara += 300;
      }
    }
  }
  if (variant === "hybryda") for (let d = 1; d < n; d++) if (tryb[d] !== tryb[d - 1]) kara += 200;
  for (let p = 0; p < 5; p++) if (zm[p] < cel[p]) { kara += 3e6 * (cel[p] - zm[p]); poziom = Math.max(poziom, 3); }
  if (zm[1] > limit) kara += 1e9 * (zm[1] - limit);
    const rozrzut = (ludzie, v, luz, waga) => {
    const w = ludzie.map(p => v[p]);
    const r = Math.max(0, Math.max(...w) - Math.min(...w) - luz);
    kara += waga * r * r;
  };
  const nadg = zm.map((z, p) => z - cel[p]), dniowki = zm.map((z, p) => z - noce[p]);
  rozrzut(ETAT, nadg, 1, 2e4);
  rozrzut(MEN, noce, 1, 1e5);
  rozrzut(MEN, dniowki, 1, 5e4);
  rozrzut(MEN, we, 1, 2e4);
  rozrzut(ETAT, we, 2, 2e3);
  for (const p of ETAT) kara += 2e3 * nadg[p] ** 2;
  for (const p of MEN) kara += 100 * noce[p] ** 2;
  return { kara, poziom, zm, noce, we };
}

function rozwiaz(dane) {
  const c = przygotuj(dane);
  let naj = null;
  for (let proba = 0; proba < 4; proba++) {
    const r = jedenPrzebieg(c, dane.variant, proba);
    if (!naj || r.kara < naj.kara) naj = r;
    if (r.kara < 1e6) break;
  }
  return wynik(c, naj.x, naj.tryb, dane.variant);
}

function jedenPrzebieg(c, variant, proba) {
  const { n, sloty } = c;
  const rnd = losowe((variant === "1/1" ? 11 : variant === "2/2" ? 22 : 33) + 1000 * proba);
  const los = m => Math.floor(rnd() * m);
  const x = sloty.map(s => s.map(dom => dom[0]));
  let tryb = Array(n).fill(0), a = 0, b = n, start = 0;
  let obecna = ocena(c, x, tryb, variant).kara, best = obecna, bx = x.map(r => [...r]), bt = [...tryb];
  const ILE = 700000;
  for (let i = 0; i < ILE; i++) {
    const T = 2e5 * Math.pow(5e-5, i / ILE) * 1;
    const s = los(2), d = los(n), cof = [];
    const ustaw = (s, d, v) => { cof.push([s, d, x[s][d]]); x[s][d] = v; };
    const stanT = [tryb, a, b, start];
    const r = rnd();
    if (variant === "hybryda" && r < 0.02) {
      start = los(2); a = los(n + 1); b = a + los(n + 1 - a);
      tryb = Array.from({ length: n }, (_, j) => (j >= a && j < b) ? 1 - start : start);
    } else if (r < 0.55) {
      ustaw(s, d, sloty[s][d][los(sloty[s][d].length)]);
    } else {
      const s2 = r < 0.8 ? s : 1 - s, d2 = r < 0.9 ? los(n) : d;
      const u = x[s][d], v = x[s2][d2];
      if (u === v || !sloty[s][d].includes(v) || !sloty[s2][d2].includes(u)) continue;
      ustaw(s, d, v); ustaw(s2, d2, u);
    }
    const nowa = ocena(c, x, tryb, variant).kara;
    if (nowa <= obecna || rnd() < Math.exp((obecna - nowa) / T)) {
      obecna = nowa;
      if (nowa < best) { best = nowa; bx = x.map(r => [...r]); bt = [...tryb]; }
    } else {
      for (const [s, d, v] of cof.reverse()) x[s][d] = v;
      [tryb, a, b, start] = stanT;
    }
  }
  return { kara: best, x: bx, tryb: bt };
}

function powody(c, x, d, z) {
  const s = z === "N" ? 1 : 0, out = [];
  IDS.forEach((id, p) => {
    if (!c.sloty[s][d].includes(p)) {
      const k = c.stale[p][d];
      out.push(`${NAZWY[p]}: ${k === "MOST" ? "weekend między urlopami" : k ? "wpisane " + k : z === "N" ? "nie pracuje na N" : "tylko weekendy/święta"}`);
      return;
    }
    const y = x.map(r => [...r]); y[s][d] = p;
    const l = []; ocena(c, y, Array(c.n).fill(0), "1/1", l);
    const mine = l.filter(t => t.includes(NAZWY[p]) && !t.includes("ręczne Z") && t.startsWith(`${d + 1}.`));
    out.push(`${NAZWY[p]}: ${(mine[0] || "złamałaby regułę odpoczynku lub serii").replace(/^.*?: /, "")}`);
  });
  return out.join("; ");
}

function wynik(c, x, tryb, variant) {
  const log = [...c.uwagi];
  const o = ocena(c, x, tryb, variant, log);
  const przypisania = Array.from({ length: c.n }, (_, d) => ({
    D: x[0][d] < 0 ? null : IDS[x[0][d]], N: x[1][d] < 0 ? null : IDS[x[1][d]] }));
  let poziom = o.poziom;
  przypisania.forEach((w, d) => ["D", "N"].forEach(z => {
    if (!w[z]) { poziom = 4; log.push(`${d + 1}. dzień: zmiana ${z} NIEOBSADZONA. ${powody(c, x, d, z)}`); }
  }));
  const godziny = {};
  IDS.forEach((id, p) => {
    const ob2 = c.stale[p].reduce((s, k) => s + (k === "Z12" ? 12 : k === "Z9" ? 9 : 0), 0);
    godziny[id] = { ob1: 12 * o.zm[p], ob2, N: o.noce[p], weekend: o.we[p] };
    if (o.zm[p] < c.cel[p]) log.push(`${NAZWY[p]}: brakuje ${c.cel[p] - o.zm[p]} zmian do etatu`);
  });
  const segmenty = [];
  if (variant === "hybryda") tryb.forEach((t, d) => {
    const rytm = t ? "2/2" : "1/1", s = segmenty.at(-1);
    if (s && s.rytm === rytm) s.do = d + 1; else segmenty.push({ od: d + 1, do: d + 1, rytm });
  });
  if (segmenty.length) log.push("Rytm: " + segmenty.map(s => `${s.od}–${s.do}: ${s.rytm}`).join(", "));
  const P = "P" + poziom;
  return { przypisania, assignments: przypisania, godziny, warnings: log, ostrzezenia: log,
    poziom: P, poziomUzyty: P, variant, segmenty, autoZ: { K2: c.autoZ } };
}

self.onmessage = e => {
  const { typ, dane } = e.data;
  if (typ !== "ROZPOCZNIJ") return;
  try {
    self.postMessage({ typ: "WYNIK", wyniki: { [dane.variant]: rozwiaz(dane) } });
  } catch (err) {
    self.postMessage({ typ: "BLAD", message: err.message || String(err) });
  }
};
