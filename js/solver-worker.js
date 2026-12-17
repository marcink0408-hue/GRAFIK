// ============================================================
// GRAFIK – Web Worker: silnik układania grafików (beam search)
// ============================================================

import { 
  PRACOWNICY, KODY, ETAT_OBJEKT1_H, ETAT_DZW_LACZNY_H,
  GODZINY_D, GODZINY_N, GODZINY_U, GODZINY_CH,
  mozeD, mozeN, dozwoloneKodyDlaOsoby, jestSwieto, jestSobota, jestNiedziela,
  jestWeekend, dniWMiesiacu, formatDateYMD
} from "./config.js";

const PRACOWNICY_IDS = PRACOWNICY.map(p => p.id);
const BEAM_WIDTH_START = 4000;
const BEAM_WIDTH_MAX = 20000;
const VARIANTY = ["1/1", "2/2", "hybryda"];
const POZIOMY = ["P0", "P1", "P2", "P3"];

function dniMiesiaca(rok, miesiac) {
  const n = dniWMiesiacu(rok, miesiac);
  const dni = [];
  for (let d = 1; d <= n; d++) dni.push(new Date(rok, miesiac, d));
  return dni;
}

function dzienTygodnia(date) { return date.getDay(); }

function kodGodziny(kod) { const k = KODY[kod]; return k ? k.godziny : 0; }

function jestObiekt1(kod) { return kod === "D" || kod === "N"; }

function jestPraca(kod) {
  return kod === "D" || kod === "N" || kod === "Z12" || kod === "Z9";
}

function nowyStanOsoby() {
  return {
    consecWork: 0,
    lastShift: null,
    lastWorkDay: -99,
    obj1H: 0,
    obj2H: 0,
    nCount: 0,
    whCount: 0,
    obj1Days: 0,
    obj2Days: 0
  };
}

function cloneStanOsoby(s) {
  return {
    consecWork: s.consecWork, lastShift: s.lastShift, lastWorkDay: s.lastWorkDay,
    obj1H: s.obj1H, obj2H: s.obj2H, nCount: s.nCount, whCount: s.whCount,
    obj1Days: s.obj1Days, obj2Days: s.obj2Days
  };
}
function stanPoczatkowy(prevData, dni) {
  const stan = {};
  PRACOWNICY_IDS.forEach(id => { stan[id] = nowyStanOsoby(); });
  if (prevData && prevData.ostatnieDni) {
    prevData.ostatnieDni.forEach(w => {
      const s = stan[w.osobaId];
      if (!s) return;
      const kod = w.kod;
      if (jestPraca(kod)) {
        s.consecWork = (s.consecWork || 0) + 1;
        s.lastShift = kod;
        s.lastWorkDay = w.dzienIndeksRelatywny >= 0 ? w.dzienIndeksRelatywny : -1;
        if (kod === "D" || kod === "N") { s.obj1H += 12; s.obj1Days += 1; }
        if (kod === "Z12") { s.obj2H += 12; s.obj2Days += 1; }
        if (kod === "Z9") { s.obj2H += 9; s.obj2Days += 1; }
        if (kod === "N") s.nCount += 1;
        if (w.jestWeekend || w.jestSwieto) s.whCount += 1;
      } else {
        s.consecWork = 0;
        s.lastShift = kod;
      }
    });
  }
  return stan;
}

function kodDozwolony(pobId, kod, dzienIdx, dni, manual, object2, stan, poziom) {
  const p = PRACOWNICY.find(x => x.id === pobId);
  if (!p) return false;
  const date = dni[dzienIdx];
  const dt = dzienTygodnia(date);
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

  if (dzienIdx > 0) {
    const prevKod = s.lastShift;
    if (prevKod === "N") {
      if ((pobId === "M2" || pobId === "M3") && kod === "D") return false;
      if (pobId === "M1" && kod === "D") return false;
    }
  }

  if (poziom === "P0") {
    if (jestPraca(kod) && s.consecWork >= 2) return false;
  }

  if (pobId === "K1") {
    if (jestPraca(kod) && s.consecWork >= 2) return false;
  }
  if (pobId === "K2") {
    if (jestPraca(kod) && s.consecWork >= 4) return false;
  }
  if (pobId === "M1" || pobId === "M2" || pobId === "M3") {
    if (jestPraca(kod) && s.consecWork >= 3) return false;
  }

  return true;
}
function ocenaStanu(stan, dni, dzienIdx, variant, poziom) {
  let score = 0;
  PRACOWNICY_IDS.forEach(id => {
    const s = stan[id];
    const date = dni[dzienIdx];
    const swieto = jestSwieto(date);

    if (id !== "K2") {
      const cel1 = Math.max(0, ETAT_OBJEKT1_H);
      const roznica = Math.abs(s.obj1H - cel1);
      score -= roznica * 2;
    } else {
      const razem = s.obj1H + s.obj2H;
      const roznica = Math.abs(razem - ETAT_DZW_LACZNY_H);
      score -= roznica * 2;
    }

    if (variant === "1/1") {
      if (s.consecWork >= 2) score -= 15;
    } else if (variant === "2/2") {
      if (s.consecWork >= 3) score -= 25;
      if (s.consecWork === 1) score -= 10;
    }

    if (id === "M1" || id === "M2" || id === "M3") {
      score -= s.nCount * 0.5;
    }
    if (id === "K1" || id === "M1" || id === "M2" || id === "M3") {
      score -= s.whCount * 1;
    }
  });
  return score;
}

function cloneStanMap(map) {
  const out = {};
  for (const k of Object.keys(map)) out[k] = cloneStanOsoby(map[k]);
  return out;
}

function solveVariant(dni, manual, object2, prevData, variant) {
  const nDni = dni.length;
  const startStan = stanPoczatkowy(prevData, dni);

  let beam = [{
    stan: startStan,
    assignments: [],
    score: 0,
    poziom: "P0",
    warnings: []
  }];

  let najlepszyWynik = null;

  for (let poziomIdx = 0; poziomIdx < POZIOMY.length; poziomIdx++) {
    const poziom = POZIOMY[poziomIdx];
    let currentBeam = beam.map(b => ({ ...b, stan: cloneStanMap(b.stan), poziom }));

    for (let dzienIdx = 0; dzienIdx < nDni; dzienIdx++) {
      const newBeam = [];
      for (const node of currentBeam) {
        const kandydaci = generujKandydatow(node, dzienIdx, dni, manual, object2, poziom);
        for (const kand of kandydaci) {
          const nowyStan = cloneStanMap(node.stan);
          const nowePrzyp = { ...node.assignments };
          const warnings = [...node.warnings];

          try {
            zastosujKandydata(nowyStan, kand, dzienIdx, dni, manual, object2, prevData, warnings);
          } catch (e) { continue; }

          const score = ocenaStanu(nowyStan, dni, dzienIdx, variant, poziom);
          nowePrzyp[dzienIdx] = kand;
          newBeam.push({
            stan: nowyStan,
            assignments: nowePrzyp,
            score: node.score + score,
            poziom,
            warnings
          });
        }
      }

      newBeam.sort((a, b) => b.score - a.score);
      currentBeam = newBeam.slice(0, BEAM_WIDTH_START);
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
function generujKandydatow(node, dzienIdx, dni, manual, object2, poziom) {
  const kandydaci = [];
  const date = dni[dzienIdx];
  const dt = dzienTygodnia(date);
  const swieto = jestSwieto(date);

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

  const mozliweD = manualD.length === 1 ? manualD : PRACOWNICY_IDS.filter(id => {
    if (zajęci[id]) return false;
    return kodDozwolony(id, "D", dzienIdx, dni, manual, object2, node.stan, poziom);
  });

  const mozliweN = manualN.length === 1 ? manualN : PRACOWNICY_IDS.filter(id => {
    if (zajęci[id]) return false;
    return kodDozwolony(id, "N", dzienIdx, dni, manual, object2, node.stan, poziom);
  });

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

function zastosujKandydata(stan, kand, dzienIdx, dni, manual, object2, prevData, warnings) {
  const date = dni[dzienIdx];
  const dt = dzienTygodnia(date);
  const swieto = jestSwieto(date);
  const weekend = jestWeekend(date);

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

  if (jestPraca(kod)) {
    s.consecWork += 1;
    s.lastShift = kod;
    s.lastWorkDay = dzienIdx;
    if (kod === "D" || kod === "N") { s.obj1H += 12; s.obj1Days += 1; }
    if (kod === "Z12") { s.obj2H += 12; s.obj2Days += 1; }
    if (kod === "Z9") { s.obj2H += 9; s.obj2Days += 1; }
    if (kod === "N") s.nCount += 1;
    if (weekend || swieto) {
      if (id === "K1" || id === "M1" || id === "M2" || id === "M3") s.whCount += 1;
    }
  } else {
    s.consecWork = 0;
    s.lastShift = kod;
  }

  if (kod === "D" && (id === "M1" || id === "M2" || id === "M3")) {
self.onmessage = async (e) => {
  const { typ, dane } = e.data;
  if (typ === "ROZPOCZNIJ") {
    try {
      const { miesiac, manual, object2, prevData } = dane;
      const [rok, mc] = miesiac.split("-").map(Number);
      const dni = dniMiesiaca(rok, mc - 1);

      const wyniki = {};
      for (const variant of VARIANTY) {
        const wynik = solveVariant(dni, manual, object2, prevData, variant);
        wyniki[variant] = wynik;
      }

      self.postMessage({ typ: "WYNIK", wyniki });
    } catch (err) {
      self.postMessage({ typ: "BLAD", message: err.message });
    }
  }
};
    if (s.consecWork >= 4) throw new_error("Cztery dni pracy pod rzędem");
  }
}

function new_error(msg) { const e = new Error(msg); e.isHard = true; return e; }