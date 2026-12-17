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
const POZIOMY = ["P0", "P1", "P2", "P3"];

const IDS_D_N = PRACOWNICY_IDS.filter(id => id !== "K2");
const IDS_M = ["M1", "M2", "M3"];
const IDS_CYR = ["K1"];
const IDS_K2 = ["K2"];

function dniMiesiaca(rok, miesiac) {
  const n = dniWMiesiacu(rok, miesiac);
  const dni = [];
  for (let d = 1; d <= n; d++) dni.push(new Date(rok, miesiac, d));
  return dni;
}

function nowyStanOsoby() {
  return {
    obj1H: 0, hist: [], nCount: 0, whCount: 0, consecWork: 0,
    lastKod: null, lastNDzien: -99, dCount: 0, nCountTotal: 0, whCountTotal: 0
  };
}

function cloneStanOsoby(s) {
  return {
    obj1H: s.obj1H, hist: s.hist.slice(), nCount: s.nCount, whCount: s.whCount,
    consecWork: s.consecWork, lastKod: s.lastKod, lastNDzien: s.lastNDzien,
    dCount: s.dCount, nCountTotal: s.nCountTotal, whCountTotal: s.whCountTotal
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
        if (kod === "N") { ss.nCount += 1; ss.lastNDzien = w.dzienRelatywny || -1; ss.nCountTotal += 1; }
        ss.dCount += kod === "D" ? 1 : 0;
        if (w.jestWeekend || w.jestSwieto) ss.whCount += 1;
        ss.whCountTotal += (w.jestWeekend || w.jestSwieto) ? 1 : 0;
        ss.consecWork += 1;
        ss.lastKod = kod;
      } else if (kod === "X" || kod === "U" || kod === "CH") {
        ss.consecWork = 0;
        ss.lastKod = kod;
        ss.hist.push(kod);
        if (ss.hist.length > 4) ss.hist.shift();
      } else if (kod === "Z12" || kod === "Z9") {
        ss.consecWork += 1;
        ss.lastKod = kod;
        ss.hist.push(kod);
        if (ss.hist.length > 4) ss.hist.shift();
      }
    });
  }
  return s;
}

function kodWpisanyDla(pobId, dzienIdx, manual, object2) {
  const mE = (manual && manual[pobId] && manual[pobId][dzienIdx]) || null;
  const o2 = (object2 && object2[pobId] && object2[pobId][dzienIdx]) || null;
  return o2 || mE || null;
}

function kodDozwolony(pobId, kod, dzienIdx, dni, manual, object2, stan) {
  const p = PRACOWNICY.find(x => x.id === pobId);
  if (!p) return false;
  const date = dni[dzienIdx];
  const dt = date.getDay();
  const swieto = jestSwieto(date);

  const wpisany = kodWpisanyDla(pobId, dzienIdx, manual, object2);
  if (wpisany) return kod === wpisany;

  const dozwolone = dozwoloneKodyDlaOsoby(pobId, dt, swieto);
  if (!dozwolone.includes(kod)) return false;
  if (kod === "N" && !mozeN(pobId)) return false;
  if (kod === "D" && !mozeD(pobId, dt, swieto)) return false;

  const s = stan[pobId];

  // Odpoczynek po N: KOW nie ma D w d+1 ani d+2; KOZ/GRĘ nie mają D w d+1.
  if (kod === "D") {
    if (pobId === "M1") {
      if (s.lastNDzien >= dzienIdx - 2 && s.lastNDzien < dzienIdx) return false;
    } else if (pobId === "M2" || pobId === "M3") {
      if (s.lastNDzien === dzienIdx - 1) return false;
    }
  }

  // Nie dawaj N przed przypiętym D w oknie zakazu (obie strony).
  if (kod === "N") {
    const checkDni = [dzienIdx + 1, dzienIdx + 2];
    if (pobId === "M1") {
      for (const dd of checkDni) {
        if (dd < dni.length) {
          const wD = kodWpisanyDla(pobId, dd, manual, object2);
          if (wD === "D") return false;
        }
      }
    } else if (pobId === "M2" || pobId === "M3") {
      const wD = kodWpisanyDla(pobId, dzienIdx + 1, manual, object2);
      if (wD === "D") return false;
    }
  }

  return true;
}

function generujKandydatow(dzienIdx, dni, manual, object2, stan) {
  const zajęci = {};
  const manualD = [];
  const manualN = [];

  PRACOWNICY_IDS.forEach(id => {
    const kod = kodWpisanyDla(id, dzienIdx, manual, object2);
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
    const kod = kodWpisanyDla(id, dzienIdx, manual, object2) || "X";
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
    if (kod === "N") { s.nCount += 1; s.lastNDzien = dzienIdx; s.nCountTotal += 1; }
    s.dCount += kod === "D" ? 1 : 0;
    if (weekend || swieto) s.whCount += 1;
    s.whCountTotal += (weekend || swieto) ? 1 : 0;
    s.consecWork += 1;
    s.lastKod = kod;
  } else if (kod === "X" || kod === "U" || kod === "CH") {
    s.consecWork = 0;
    s.lastKod = kod;
    s.hist.push(kod);
    if (s.hist.length > 4) s.hist.shift();
  } else if (kod === "Z12" || kod === "Z9") {
    s.consecWork += 1;
    s.lastKod = kod;
    s.hist.push(kod);
    if (s.hist.length > 4) s.hist.shift();
  }
}

function poziomDozwala(poziom, consecWork, kod, id) {
  if (kod !== "D" && kod !== "N") return true;
  if (poziom === "P0") return consecWork < 2;
  if (poziom === "P1") {
    if (IDS_M.includes(id)) return consecWork < 3;
    return consecWork < 2;
  }
  if (poziom === "P2") {
    if (IDS_M.includes(id)) return consecWork < 3;
    return consecWork < 2;
  }
  if (poziom === "P3") return consecWork < 4;
  return true;
}

function celZmianOsoby(pobId, manual, object2, nDni) {
  const p = PRACOWNICY.find(x => x.id === pobId);
  if (!p) return 0;
  let u = 0, ch = 0;
  for (let d = 0; d < nDni; d++) {
    const kod = kodWpisanyDla(pobId, d, manual, object2);
    if (kod === "U") u++;
    if (kod === "CH") ch++;
  }
  return Math.ceil((ETAT_OBJEKT1_H - 8 * (u + ch)) / 12);
}

function ocenaStanu(stan, dni, dzienIdx, variant, poziom, manual, object2, nDni) {
  let score = 0;
  PRACOWNICY_IDS.forEach(id => {
    const s = stan[id];
    const date = dni[dzienIdx];
    const dostepneDniDotychczas = dzienIdx + 1;
    const dostepneDniMiesiaca = nDni;

    if (id === "K2") {
      score -= 100000;
      return;
    }

    const celZmian = celZmianOsoby(id, manual, object2, nDni);
    const celAktualny = celZmian * (dostepneDniDotychczas / dostepneDniMiesiaca);

    const odchZmian = s.obj1H / 12 - celAktualny;
    score -= odchZmian * odchZmian * 100;

    const celD = Math.floor(celZmian / 2);
    const celAktualnyD = celD * (dostepneDniDotychczas / dostepneDniMiesiaca);
    const odchD = s.dCount - celAktualnyD;
    score -= odchD * odchD * 50;

    const celN = Math.ceil(celZmian / 2);
    const celAktualnyN = celN * (dostepneDniDotychczas / dostepneDniMiesiaca);
    const odchN = (s.nCountTotal || s.nCount) - celAktualnyN;
    score -= odchN * odchN * 50;

    const dostWeekend = dni.slice(0, dzienIdx + 1).filter(d => jestWeekend(d) || jestSwieto(d)).length;
    const calWeekend = dni.filter(d => jestWeekend(d) || jestSwieto(d)).length;
    const celWh = Math.floor(celZmian * (calWeekend / nDni));
    const celAktualnyWh = celWh * (dostWeekend / Math.max(1, calWeekend));
    const odchWh = s.whCountTotal - celAktualnyWh;
    score -= odchWh * odchWh * 30;

    if (variant === "1/1") {
      if (s.consecWork >= 2) score -= 15;
    } else if (variant === "2/2") {
      if (s.consecWork >= 3) score -= 25;
      if (s.consecWork === 1) score -= 10;
    } else if (variant === "hybryda") {
      if (s.consecWork >= 2) score -= 15;
    }

    score -= s.whCountTotal * 0.5;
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

          const score = node.score + ocenaStanu(nowyStan, dni, dzienIdx, variant, poziom, manual, object2, nDni);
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

// ---------- Walidacja całego miesiąca ----------
function walidujMiesiac(dni, manual, object2, wynik) {
  const naruszenia = [];
  const nDni = dni.length;
  const przyp = wynik && wynik.assignments ? wynik.assignments : [];

  function kodW(d, id) {
    const w = kodWpisanyDla(id, d, manual, object2);
    if (w) return w;
    const a = przyp[d];
    if (a) {
      if (a.D === id) return "D";
      if (a.N === id) return "N";
    }
    return "X";
  }

  for (let d = 0; d < nDni; d++) {
    let ileD = 0, ileN = 0;
    PRACOWNICY_IDS.forEach(id => {
      const k = kodW(d, id);
      if (k === "D") ileD++;
      if (k === "N") ileN++;
    });
    if (ileD !== 1) naruszenia.push(`Dzień ${dni[d].getDate()}: nieprawidłowa liczba D (${ileD})`);
    if (ileN !== 1) naruszenia.push(`Dzień ${dni[d].getDate()}: nieprawidłowa liczba N (${ileN})`);
  }

  PRACOWNICY_IDS.forEach(id => {
    const p = PRACOWNICY.find(x => x.id === id);
    for (let d = 0; d < nDni; d++) {
      if (kodW(d, id) !== "N") continue;
      const zakazDni = id === "M1" ? [d + 1, d + 2] : [d + 1];
      for (const dd of zakazDni) {
        if (dd < nDni && kodW(dd, id) === "D") {
          naruszenia.push(`${id} (${p.nazwa}): D w dniu ${dni[dd].getDate()}` + (id === "M1" ? ` (po N z dnia ${dni[d].getDate()}, okno d+1/d+2)` : ` (po N z dnia ${dni[d].getDate()})`));
        }
      }
    }
  });

  PRACOWNICY_IDS.forEach(id => {
    const p = PRACOWNICY.find(x => x.id === id);
    let ciag = 0;
    for (let d = 0; d < nDni; d++) {
      const k = kodW(d, id);
      if (k === "D" || k === "N" || k === "Z12" || k === "Z9") {
        ciag++;
        const limit = id === "K1" ? 2 : (id === "K2" ? 4 : 3);
        if (ciag > limit) {
          naruszenia.push(`${id} (${p.nazwa}): ${ciag} dni pracy pod rz\u0119dem (limit ${limit}) wok\u00f3\u0142 dnia ${dni[d].getDate()}`);
        }
      } else {
        ciag = 0;
      }
    }
  });

  return naruszenia;
}

// ---------- Poprawianie lokalne ----------
function poprawLokalnie(dni, manual, object2, wynik) {
  if (!wynik || !wynik.assignments) return wynik;
  const nDni = dni.length;
  const przyp = { ...wynik.assignments };
  let zmieniono = true;
  const maxIter = 20;
  let iter = 0;

  function kodW2(d, id) {
    const w = kodWpisanyDla(id, d, manual, object2);
    if (w) return w;
    const a = przyp[d];
    if (a) {
      if (a.D === id) return "D";
      if (a.N === id) return "N";
    }
    return "X";
  }

  function naruszeniaTwardych(d, id) {
    let n = 0;
    if (kodW2(d, id) === "D") {
      const checkDni = id === "M1" ? [d - 1, d - 2] : [d - 1];
      for (const dd of checkDni) {
        if (dd >= 0 && kodW2(dd, id) === "N") n++;
      }
    }
    if (kodW2(d, id) === "D" || kodW2(d, id) === "N") {
      let ciag = 0;
      for (let dd = d; dd >= 0; dd--) {
        const k = kodW2(dd, id);
        if (k === "D" || k === "N" || k === "Z12" || k === "Z9") ciag++; else break;
      }
      const limit = id === "K1" ? 2 : (id === "K2" ? 4 : 3);
      if (ciag > limit) n++;
    }
    return n;
  }

  while (zmieniono && iter < maxIter) {
    zmieniono = false;
    iter++;
    for (let d = 0; d < nDni; d++) {
      const a = przyp[d];
      if (!a || a.fixed) continue;
      const dId = a.D, nId = a.N;
      if (dId === nId) continue;
      const stary = naruszeniaTwardych(d, dId) + naruszeniaTwardych(d, nId);
      const nowy = naruszeniaTwardych(d, nId) + naruszeniaTwardych(d, dId);
      if (nowy <= stary && nowy === 0) {
        przyp[d] = { D: nId, N: dId, fixed: false };
        zmieniono = true;
      }
    }
  }

  wynik.assignments = przyp;
  return wynik;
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
  PRACOWNICY_IDS.forEach(id => { godziny[id] = { ob1: 0, ob2: 0, N: 0, weekend: 0, dCount: 0, nCount: 0, whCount: 0 }; });

  for (let d = 0; d < nDni; d++) {
    const date = dni[d];
    const weekend = jestWeekend(date);
    PRACOWNICY_IDS.forEach(id => {
      const wpisany = kodWpisanyDla(id, d, manual, object2);
      let kod = wpisany;
      if (!kod) {
        const a = wynik.assignments[d];
        if (a && a.D === id) kod = "D";
        else if (a && a.N === id) kod = "N";
      }
      if (kod === "D" || kod === "N") {
        godziny[id].ob1 += 12;
        if (kod === "N") godziny[id].N += 1;
        if (weekend) godziny[id].weekend += 1;
        godziny[id].dCount += kod === "D" ? 1 : 0;
        godziny[id].nCount += kod === "N" ? 1 : 0;
        godziny[id].whCount += (weekend || jestSwieto(date)) ? 1 : 0;
      } else if (kod === "Z12") godziny[id].ob2 += 12;
      else if (kod === "Z9") godziny[id].ob2 += 9;
    });
  }

  const naruszenia = walidujMiesiac(dni, manual, object2, wynik);
  const ostrzezenia = [...(wynik.warnings || [])];
  if (naruszenia.length) {
    ostrzezenia.push(...naruszenia);
  } else {
    ostrzezenia.push("Brak naruszeń reguł twarde.");
  }
  ostrzezenia.push(`Poziom użyty: ${wynik.poziomUzyty || "P?"}`);

  return {
    przypisania,
    godziny,
    ostrzezenia: ostrzezenia,
    poziom: wynik.poziomUzyty || "P?",
    variant,
    score: wynik.score,
    segmenty: [],
    assignments: wynik.assignments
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
    const wynikPoprawiony = wynik ? poprawLokalnie(dni, manual, object2, wynik) : null;
    const wynikVar = wynikDlaVarianta(dni, wynikPoprawiony, variant, manual, object2);

    self.postMessage({ typ: "WYNIK", wyniki: { [variant]: wynikVar } });
  } catch (err) {
    self.postMessage({ typ: "BLAD", message: err.message || String(err) });
  }
};