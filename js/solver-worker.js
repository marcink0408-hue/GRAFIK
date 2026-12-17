// ============================================================
// GRAFIK – Web Worker: silnik układania grafików (beam search)
// ============================================================

import {
  PRACOWNICY, KODY, ETAT_OBJEKT1_H, ETAT_DZW_LACZNY_H,
  GODZINY_D, GODZINY_N, GODZINY_U,
  mozeD, mozeN, dozwoloneKodyDlaOsoby, jestSwieto, jestSobota, jestNiedziela,
  jestWeekend, dniWMiesiacu, formatDateYMD
} from "./config.js";

const PRACOWNICY_IDS = PRACOWNICY.map(p => p.id);
const BEAM_WIDTH = 3000;
const VARIANTY = ["1/1", "2/2", "hybryda"];
const POZIOMY = ["P0", "P1", "P2", "P3", "P4"];

const IDS_D_N = PRACOWNICY_IDS.filter(id => id !== "K2");

function dniMiesiaca(rok, miesiac) {
  const n = dniWMiesiacu(rok, miesiac);
  const dni = [];
  for (let d = 1; d <= n; d++) dni.push(new Date(rok, miesiac, d));
  return dni;
}

function nowyStanOsoby() {
  return { obj1H: 0, hist: [], nCount: 0, whCount: 0, consecWork: 0, lastKod: null };
}

function cloneStanOsoby(s) {
  return {
    obj1H: s.obj1H, hist: s.hist.slice(), nCount: s.nCount,
    whCount: s.whCount, consecWork: s.consecWork, lastKod: s.lastKod
  };
}

function nowyStan() {
  const s = {};
  PRACOWNICY_IDS.forEach(id => { s[id] = nowyStanOsoby(); });
  return s;
}

function cloneStan(map) {
  const out = {};
  for (const k of Object.keys(map)) out[k] = cloneStanOsoby(map[k]);
  return out;
}

function stanPoczatkowy(prevData, dni) {
  const s = nowyStan();
  if (prevData && prevData.ostatnieDni) {
    prevData.ostatnieDni.forEach(w => {
      const ss = s[w.osobaId];
      if (!ss) return;
      const kod = w.kod;
      if (kod === "D" || kod === "N") {
        ss.obj1H += 12;
        ss.hist.push(kod);
        if (ss.hist.length > 4) ss.hist.shift();
        if (kod === "N") ss.nCount += 1;
        if (w.jestWeekend || w.jestSwieto) ss.whCount += 1;
        ss.consecWork += 1;
        ss.lastKod = kod;
      } else if (kod === "X" || kod === "U" || kod === "CH") {
        ss.consecWork = 0;
        ss.lastKod = kod;
        ss.hist.push(kod);
        if (ss.hist.length > 4) ss.hist.shift();
      } else if (kod === "Z12" || kod === "Z9") {
        ss.hist.push(kod);
        if (ss.hist.length > 4) ss.hist.shift();
        ss.lastKod = kod;
      }
    });
  }
  return s;
}

function kodDozwolony(pobId, kod, dzienIdx, dni, manual, object2, stan) {
  const p = PRACOWNICY.find(x => x.id === pobId);
  if (!p) return false;
  const date = dni[dzienIdx];
  const dt = date.getDay();
  const swieto = jestSwieto(date);

  const mE = (manual && manual[pobId] && manual[pobId][dzienIdx]) || null;
  const o2 = (object2 && object2[pobId] && object2[pobId][dzienIdx]) || null;
  const kodWpisany = o2 || mE;
  if (kodWpisany) return kod === kodWpisany;

  const dozwolone = dozwoloneKodyDlaOsoby(pobId, dt, swieto);
  if (!dozwolone.includes(kod)) return false;
  if (kod === "N" && !mozeN(pobId)) return false;
  if (kod === "D" && !mozeD(pobId, dt, swieto)) return false;

  const s = stan[pobId];
  const prevKod = s.lastKod;

  if (prevKod === "N") {
    if (pobId === "M1") {
      const hist = s.hist;
      const ostatnieN = hist.lastIndexOf("N");
      if (ostatnieN >= hist.length - 2 && kod === "D") return false;
    } else if ((pobId === "M2" || pobId === "M3") && kod === "D") {
      return false;
    }
  }

  return true;
}

function generujKandydatow(dzienIdx, dni, manual, object2, stan) {
  const zajęci = {};
  const manualD = [];
  const manualN = [];

  PRACOWNICY_IDS.forEach(id => {
    const mE = (manual && manual[id] && manual[id][dzienIdx]) || null;
    const o2 = (object2 && object2[id] && object2[id][dzienIdx]) || null;
    const kod = o2 || mE;
    if (kod) {
      zajęci[id] = kod;
      if (kod === "D") manualD.push(id);
      if (kod === "N") manualN.push(id);
    }
  });

  if (manualD.length > 1 || manualN.length > 1) return [];

  const mozliweD = manualD.length === 1 ? manualD : IDS_D_N.filter(id => {
    if (zajęci[id]) return false;
    return kodDozwolony(id, "D", dzienIdx, dni, manual, object2, stan);
  });

  const mozliweN = manualN.length === 1 ? manualN : IDS_D_N.filter(id => {
    if (zajęci[id]) return false;
    return kodDozwolony(id, "N", dzienIdx, dni, manual, object2, stan);
  });

  const kandydaci = [];
  if (manualD.length === 0 && manualN.length === 0) {
    for (const dId of mozliweD) {
      for (const nId of mozliweN) {
        if (dId === nId) continue;
        kandydaci.push({ D: dId, N: nId, fixed: false });
      }
    }
  } else if (manualD.length === 1 && manualN.length === 1) {
    kandydaci.push({ D: manualD[0], N: manualN[0], fixed: true });
  } else if (manualD.length === 1) {
    for (const nId of mozliweN) {
      if (nId === manualD[0]) continue;
      kandydaci.push({ D: manualD[0], N: nId, fixed: true });
    }
  } else if (manualN.length === 1) {
    for (const dId of mozliweD) {
      if (dId === manualN[0]) continue;
      kandydaci.push({ D: dId, N: manualN[0], fixed: true });
    }
  }
  return kandydaci;
}

function applyKandydat(stan, kand, dzienIdx, dni, manual, object2, warnings) {
  const dId = kand.D;
  const nId = kand.N;
  ustawOsobe(stan, dId, "D", dzienIdx, dni, warnings);
  ustawOsobe(stan, nId, "N", dzienIdx, dni, warnings);
  PRACOWNICY_IDS.forEach(id => {
    if (id === dId || id === nId) return;
    const mE = (manual && manual[id] && manual[id][dzienIdx]) || null;
    const o2 = (object2 && object2[id] && object2[id][dzienIdx]) || null;
    const kod = o2 || mE || "X";
    ustawOsobe(stan, id, kod, dzienIdx, dni, warnings);
  });
}

function ustawOsobe(stan, id, kod, dzienIdx, dni, warnings) {
  const s = stan[id];
  const date = dni[dzienIdx];
  const swieto = jestSwieto(date);
  const weekend = jestWeekend(date);
  if (kod === "D" || kod === "N") {
    s.obj1H += 12;
    s.hist.push(kod);
    if (s.hist.length > 4) s.hist.shift();
    if (kod === "N") s.nCount += 1;
    if (weekend || swieto) s.whCount += 1;
    s.consecWork += 1;
    s.lastKod = kod;
  } else if (kod === "X" || kod === "U" || kod === "CH") {
    s.consecWork = 0;
    s.lastKod = kod;
    s.hist.push(kod);
    if (s.hist.length > 4) s.hist.shift();
  } else if (kod === "Z12" || kod === "Z9") {
    s.hist.push(kod);
    if (s.hist.length > 4) s.hist.shift();
    s.lastKod = kod;
  }
}

function poziomDozwala(poziom, consecWork, kod, id) {
  if (kod !== "D" && kod !== "N") return true;
  if (poziom === "P0") return consecWork < 2;
  if (poziom === "P1") {
    if (id === "M1" || id === "M2" || id === "M3") return consecWork < 3;
    return consecWork < 2;
  }
  if (poziom === "P2") {
    if (id === "M1" || id === "M2" || id === "M3") return consecWork < 3;
    return consecWork < 2;
  }
  if (poziom === "P3") return consecWork < 4;
  return true;
}

function ocenaStanu(stan, dni, dzienIdx, variant, poziom) {
  let score = 0;
  PRACOWNICY_IDS.forEach(id => {
    const s = stan[id];
    const date = dni[dzienIdx];
    const swieto = jestSwieto(date);

    if (id !== "K2") {
      const cel1 = Math.max(0, ETAT_OBJEKT1_H - 8 * s.hist.filter(h => h === "U" || h === "CH").length);
      const roznica = Math.abs(s.obj1H - cel1);
      score -= roznica * 10;
    } else {
      const roznica = Math.abs(s.obj1H - ETAT_DZW_LACZNY_H);
      score -= roznica * 10;
    }

    if (variant === "1/1") {
      if (s.consecWork >= 2) score -= 15;
    } else if (variant === "2/2") {
      if (s.consecWork >= 3) score -= 25;
      if (s.consecWork === 1) score -= 10;
    }

    score -= s.nCount * 0.5;
    score -= s.whCount * 1;
  });
  return score;
}

function solveVariant(dni, manual, object2, prevData, variant) {
  const nDni = dni.length;
  const startStan = stanPoczatkowy(prevData, dni);

  let beam = [{ stan: startStan, assignments: [], score: 0, poziom: "P0", warnings: [] }];
  let najlepszyWynik = null;

  for (let poziomIdx = 0; poziomIdx < POZIOMY.length; poziomIdx++) {
    const poziom = POZIOMY[poziomIdx];
    let currentBeam = beam.map(b => ({ ...b, stan: cloneStan(b.stan), poziom }));

    for (let dzienIdx = 0; dzienIdx < nDni; dzienIdx++) {
      const newBeam = [];
      for (const node of currentBeam) {
        const kandydaci = generujKandydatow(dzienIdx, dni, manual, object2, node.stan);
        for (const kand of kandydaci) {
          if (!poziomDozwala(poziom, node.stan[kand.D].consecWork, "D", kand.D)) continue;
          if (!poziomDozwala(poziom, node.stan[kand.N].consecWork, "N", kand.N)) continue;

          const nowyStan = cloneStan(node.stan);
          const nowePrzyp = { ...node.assignments };
          const warnings = [...node.warnings];

          applyKandydat(nowyStan, kand, dzienIdx, dni, manual, object2, warnings);

          const score = node.score + ocenaStanu(nowyStan, dni, dzienIdx, variant, poziom);
          nowePrzyp[dzienIdx] = kand;
          newBeam.push({ stan: nowyStan, assignments: nowePrzyp, score, poziom, warnings });
        }
      }

      newBeam.sort((a, b) => b.score - a.score);
      currentBeam = newBeam.slice(0, BEAM_WIDTH);
      if (currentBeam.length === 0) break;
    }

    if (currentBeam.length > 0) {
      najlepszyWynik = currentBeam[0];
      najlepszyWynik.poziomUzyty = poziom;
      break;
    }
  }

  return najlepszyWynik;
}

function wynikDlaVarianta(dni, wynik, variant, manual, object2) {
  if (!wynik) return null;
  const nDni = dni.length;
  const przypisania = [];
  for (let d = 0; d < nDni; d++) {
    const a = wynik.assignments[d];
    przypisania.push({ D: a ? a.D : null, N: a ? a.N : null });
  }

  const godziny = {};
  PRACOWNICY_IDS.forEach(id => { godziny[id] = { ob1: 0, ob2: 0, N: 0, weekend: 0 }; });

  for (let d = 0; d < nDni; d++) {
    const date = dni[d];
    const weekend = jestWeekend(date);
    PRACOWNICY_IDS.forEach(id => {
      const mE = (manual && manual[id] && manual[id][d]) || null;
      const o2 = (object2 && object2[id] && object2[id][d]) || null;
      const kodWpisany = o2 || mE;
      let kod = null;
      if (kodWpisany) kod = kodWpisany;
      else {
        const a = wynik.assignments[d];
        if (a && a.D === id) kod = "D";
        else if (a && a.N === id) kod = "N";
      }
      if (kod === "D" || kod === "N") {
        godziny[id].ob1 += 12;
        if (kod === "N") godziny[id].N += 1;
        if (weekend) godziny[id].weekend += 1;
      } else if (kod === "Z12") godziny[id].ob2 += 12;
      else if (kod === "Z9") godziny[id].ob2 += 9;
    });
  }

  const ostrzezenia = [...(wynik.warnings || [])];
  ostrzezenia.push(`Poziom użyty: ${wynik.poziomUzyty || "P?"}`);

  return {
    przypisania,
    godziny,
    ostrzezenia: ostrzezenia,
    poziom: wynik.poziomUzyty || "P?",
    variant,
    score: wynik.score,
    segmenty: []
  };
}

self.onmessage = async (e) => {
  const { typ, dane } = e.data;
  if (typ !== "ROZPOCZNIJ") return;

  try {
    const { miesiac, manual, object2, prevData, variant } = dane;
    const [rok, mc] = miesiac.split("-").map(Number);
    const dni = dniMiesiaca(rok, mc - 1);

    const wynik = solveVariant(dni, manual, object2, prevData, variant);
    const wynikVar = wynikDlaVarianta(dni, wynik, variant, manual, object2);

    self.postMessage({ typ: "WYNIK", wyniki: { [variant]: wynikVar } });
  } catch (err) {
    self.postMessage({ typ: "BLAD", message: err.message || String(err) });
  }
};