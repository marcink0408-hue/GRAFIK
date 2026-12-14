# -*- coding: utf-8 -*-
"""Audyt jakości i sprawiedliwości grafików (solver OR-Tools, dane sztuczne)."""
import sys, os, calendar, json, math
from datetime import date, timedelta

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "functions"))

from main import (
    PRACOWNICY, KOBIETY, LACZENI, ZMIANY,
    zbuduj_i_rozwiaz, swieta_pl, klucz_dnia, normalizuj_liste,
)

DNI_TYGODNIA = ["PON", "WTO", "ŚRO", "CZW", "PIĄ", "SOB", "NIE"]

def dni_swieta(rok, miesiac):
    return swieta_pl(rok, miesiac)

def czy_weekend(rok, miesiac, d):
    return date(rok, miesiac, d).weekday() >= 5

def dzien_tygodnia(rok, miesiac, d):
    return date(rok, miesiac, d).weekday()

def kod_ui(kod_solvera):
    return {"OFF": "X", "D1": "D", "N1": "N", "D2": "Z"}.get(kod_solvera, kod_solvera)

rok_miesiac = (2027, 1)

def metryki_pracownika(pid, grafik, dni, swieta, wymiar_h=168, wymiar_laczony_h=210):
    kod_dnia = {}
    o1 = o2 = n_d1 = n_n1 = n_d2 = 0
    dni_pracy = dni_wolne = weekend_praca = swieta_praca = 0
    serie_pracy, serie_wolne = [], []
    seria_biezaca = seria_wolna_biezaca = 0
    przejscia = 0
    kod_poprzedni = None

    for d in dni:
        klucz = klucz_dnia(d)
        kod_s = grafik.get(pid, {}).get(klucz, "OFF")
        kod = kod_ui(kod_s)
        kod_dnia[d] = kod

        if kod in ("D", "N", "Z"):
            dni_pracy += 1; seria_biezaca += 1; seria_wolna_biezaca = 0
            if kod == "D": n_d1 += 1; o1 += 12
            elif kod == "N": n_n1 += 1; o1 += 12
            elif kod == "Z": n_d2 += 1; o2 += 8
            if czy_weekend(rok_miesiac[0], rok_miesiac[1], d): weekend_praca += 1
            if d in swieta: swieta_praca += 1
        else:
            dni_wolne += 1
            if seria_biezaca > 0: serie_pracy.append(seria_biezaca); seria_biezaca = 0
            seria_wolna_biezaca += 1

        if kod in ("D", "N", "Z") and kod_poprzedni in ("D", "N", "Z") and kod != kod_poprzedni:
            przejscia += 1
        if kod in ("D", "N", "Z"):
            kod_poprzedni = kod

    if seria_biezaca > 0: serie_pracy.append(seria_biezaca)
    if seria_wolna_biezaca > 0: serie_wolne.append(seria_wolna_biezaca)

    soboty = [d for d in dni if dzien_tygodnia(rok_miesiac[0], rok_miesiac[1], d) == 5]
    niedziele = [d for d in dni if dzien_tygodnia(rok_miesiac[0], rok_miesiac[1], d) == 6]
    pelne_weekendy_wolne = 0
    for sob in soboty:
        nd = sob + 1
        if nd in niedziele and kod_dnia.get(sob) in ("X","U","CH") and kod_dnia.get(nd) in ("X","U","CH"):
            pelne_weekendy_wolne += 1

    pojedyncze_wolne = pojedyncze_praca = 0
    for d in dni:
        if kod_dnia.get(d) in ("X","U","CH"):
            przed = kod_dnia.get(d - 1); po = kod_dnia.get(d + 1)
            if przed in ("D","N","Z") and po in ("D","N","Z"): pojedyncze_wolne += 1
        if kod_dnia.get(d) in ("D","N","Z"):
            przed = kod_dnia.get(d - 1); po = kod_dnia.get(d + 1)
            if przed in ("X","U","CH",None) and po in ("X","U","CH",None): pojedyncze_praca += 1

    cel1 = max(0, wymiar_laczony_h - o2) if pid == "Kobieta_2" else wymiar_h
    return {
        "pid": pid, "dni_pracy": dni_pracy, "dni_wolne": dni_wolne,
        "godziny_o1": o1, "godziny_o2": o2, "godziny_razem": o1 + o2,
        "D1": n_d1, "N1": n_n1, "D2": n_d2,
        "weekend_praca": weekend_praca, "swieta_praca": swieta_praca,
        "pelne_weekendy_wolne": pelne_weekendy_wolne,
        "pojedyncze_wolne": pojedyncze_wolne, "pojedyncze_praca": pojedyncze_praca,
        "serie_pracy": serie_pracy, "liczba_serie_pracy": len(serie_pracy),
        "najdluzsza_praca": max(serie_pracy) if serie_pracy else 0,
        "najdluzsza_wolna": max(serie_wolne) if serie_wolne else 0,
        "przejscia": przejscia, "cel1": cel1,
        "nadgodziny": max(0, o1 - cel1), "niedobor": max(0, cel1 - o1),
    }

def metryki_miesiaca(rok, miesiac, wyniki_wariantow):
    global rok_miesiac
    rok_miesiac = (rok, miesiac)
    dni = list(range(1, calendar.monthrange(rok, miesiac)[1] + 1))
    swieta = dni_swieta(rok, miesiac)

    wyjscie = {}
    for nazwa, wynik in wyniki_wariantow.items():
        if not wynik.get("ok"):
            wyjscie[nazwa] = {"ok": False, "komunikat": wynik.get("komunikat", "")}
            continue
        grafik = wynik["grafik"]; suma = wynik["sumyGodzin"]
        per_pracownik = {}
        for pid in PRACOWNICY:
            m = metryki_pracownika(pid, grafik, dni, swieta)
            s = suma.get(pid, {})
            m["nadgodziny"] = s.get("nadgodziny", m["nadgodziny"])
            m["niedobor"] = max(0, m["cel1"] - s.get("obiekt1", 0))
            per_pracownik[pid] = m

        godziny = [m["godziny_razem"] for m in per_pracownik.values()]
        o1g = [m["godziny_o1"] for m in per_pracownik.values()]
        dp = [m["dni_pracy"] for m in per_pracownik.values()]
        we = [m["weekend_praca"] for m in per_pracownik.values()]
        n1 = [m["N1"] for m in per_pracownik.values()]
        def rs(vals): return max(vals) - min(vals) if vals else 0

        wyjscie[nazwa] = {
            "ok": True,
            "status_solvera": "OPTIMAL" if wynik.get("optymalny") else "FEASIBLE",
            "koszt_calkowity": wynik.get("koszt_calkowity", 0),
            "koszt_rytmu": wynik.get("koszt_rytmu", 0),
            "koszt_wspolny": wynik.get("koszt_wspolny", 0),
            "naruszenia_rytmu": wynik.get("naruszenia_rytmu", 0),
            "per_pracownik": per_pracownik,
            "rozstep_godziny": rs(godziny), "rozstep_o1": rs(o1g),
            "rozstep_dni_pracy": rs(dp), "rozstep_weekendy": rs(we), "rozstep_n1": rs(n1),
            "srednie_godziny": sum(godziny) / len(godziny) if godziny else 0,
            "suma_nadgodzin": sum(m["nadgodziny"] for m in per_pracownik.values()),
            "suma_niedoborow": sum(m["niedobor"] for m in per_pracownik.values()),
        }
    return wyjscie

def wykryj_problemy(rok, miesiac, wyniki_wariantow, metryki):
    global rok_miesiac
    rok_miesiac = (rok, miesiac)
    dni = list(range(1, calendar.monthrange(rok, miesiac)[1] + 1))
    swieta = dni_swieta(rok, miesiac)
    problemy = []

    for nazwa, wynik in wyniki_wariantow.items():
        if not wynik.get("ok"):
            continue
        grafik = wynik["grafik"]
        m = metryki[nazwa]["per_pracownik"]

        for pid in PRACOWNICY:
            mp = m[pid]
            if mp["najdluzsza_praca"] > 6:
                problemy.append({"typ": "ZBYT_DLUGA_SERIA_PRACY", "miesiac": f"{rok}-{miesiac:02d}",
                    "wariant": nazwa, "pracownik": pid,
                    "opis": f"Najdłuższa seria pracy: {mp['najdluzsza_praca']} dni.", "twierdze_tarde": False})
            if mp["pojedyncze_praca"] > 0:
                problemy.append({"typ": "POJEDYNCZY_DZIEN_PRACY", "miesiac": f"{rok}-{miesiac:02d}",
                    "wariant": nazwa, "pracownik": pid,
                    "opis": f"{mp['pojedyncze_praca']} pojedynczy(ych) dzień(ni) pracy między wolnymi.", "twierdze_tarde": False})
            if mp["pojedyncze_wolne"] > 0:
                problemy.append({"typ": "POJEDYNCZY_DZIEN_WOLNY", "miesiac": f"{rok}-{miesiac:02d}",
                    "wariant": nazwa, "pracownik": pid,
                    "opis": f"{mp['pojedyncze_wolne']} pojedynczy(ych) dzień(ni) wolny(ych) między zmianami.", "twierdze_tarde": False})
            if mp["weekend_praca"] > 4:
                problemy.append({"typ": "ZA_WIELE_WEEKENDOW", "miesiac": f"{rok}-{miesiac:02d}",
                    "wariant": nazwa, "pracownik": pid,
                    "opis": f"{mp['weekend_praca']} weekendów przepracowanych.", "twierdze_tarde": False})
            if mp["nadgodziny"] > 0:
                problemy.append({"typ": "NADGODZINY", "miesiac": f"{rok}-{miesiac:02d}",
                    "wariant": nazwa, "pracownik": pid,
                    "opis": f"{mp['nadgodziny']} h nadgodzin (cel {mp['cel1']}h, przepracowano {mp['godziny_o1']}h).", "twierdze_tarde": False})
            if mp["niedobor"] > 0:
                problemy.append({"typ": "NIEDOBOR_GODZIN", "miesiac": f"{rok}-{miesiac:02d}",
                    "wariant": nazwa, "pracownik": pid,
                    "opis": f"{mp['niedobor']} h niedoboru (cel {mp['cel1']}h, przepracowano {mp['godziny_o1']}h).", "twierdze_tarde": False})
            if mp["przejscia"] > 6:
                problemy.append({"typ": "CZESTE_PRZEJSCIA", "miesiac": f"{rok}-{miesiac:02d}",
                    "wariant": nazwa, "pracownik": pid,
                    "opis": f"{mp['przejscia']} przejść między typami zmian (D/N/Z).", "twierdze_tarde": False})
            if pid == "Kobieta_2":
                for d in dni:
                    kod = kod_ui(grafik.get(pid, {}).get(klucz_dnia(d), "OFF"))
                    if kod == "D" and not czy_weekend(rok, miesiac, d) and d not in swieta:
                        problemy.append({"typ": "NARUSZENIE_TARDE_KOBIETA_2_D", "miesiac": f"{rok}-{miesiac:02d}",
                            "dzien": d, "wariant": nazwa, "pracownik": pid,
                            "opis": "Kobieta_2 na D w dzień roboczy (naruszenie twarde).", "twierdze_tarde": True})
            if pid in KOBIETY:
                for d in dni:
                    kod = kod_ui(grafik.get(pid, {}).get(klucz_dnia(d), "OFF"))
                    if kod == "N":
                        problemy.append({"typ": "NARUSZENIE_TARDE_KOBIETA_N", "miesiac": f"{rok}-{miesiac:02d}",
                            "dzien": d, "wariant": nazwa, "pracownik": pid,
                            "opis": "Kobieta na zmianie N (naruszenie twarde).", "twierdze_tarde": True})
            for d in range(1, dni[-1]):
                kod = kod_ui(grafik.get(pid, {}).get(klucz_dnia(d), "OFF"))
                kod2 = kod_ui(grafik.get(pid, {}).get(klucz_dnia(d + 1), "OFF"))
                if kod == "N" and kod2 in ("D", "Z"):
                    problemy.append({"typ": "BRAK_ODPOCZYNKU_PO_N", "miesiac": f"{rok}-{miesiac:02d}",
                        "dzien": d + 1, "wariant": nazwa, "pracownik": pid,
                        "opis": f"Zmiana {kod2} następnego dnia po N1 (brak odpoczynku).", "twierdze_tarde": True})

        for d in dni:
            ileD = ileN = 0
            for pid in PRACOWNICY:
                kod = kod_ui(grafik.get(pid, {}).get(klucz_dnia(d), "OFF"))
                if kod == "D": ileD += 1
                if kod == "N": ileN += 1
            if ileD == 0:
                problemy.append({"typ": "BRAK_OBSADY_D", "miesiac": f"{rok}-{miesiac:02d}", "dzien": d,
                    "wariant": nazwa, "pracownik": None,
                    "opis": f"Dzień {d} bez obsady D1.", "twierdze_tarde": True})
            if ileN == 0:
                problemy.append({"typ": "BRAK_OBSADY_N", "miesiac": f"{rok}-{miesiac:02d}", "dzien": d,
                    "wariant": nazwa, "pracownik": None,
                    "opis": f"Dzień {d} bez obsady N1.", "twierdze_tarde": True})

    return problemy

# ---------------------------------------------------------------
# Generowanie danych testowych (sztuczne, odizolowane)
# ---------------------------------------------------------------
def dane_testowe(rok, miesiac, urlopy=None, d2_map=None, przypiete_map=None):
    n = calendar.monthrange(rok, miesiac)[1]
    swieta = swieta_pl(rok, miesiac)
    wolne = {p: [] for p in PRACOWNICY}
    if urlopy:
        for pid, dni_lista in urlopy.items():
            wolne[pid] = list(dni_lista)
    d2 = {}
    if d2_map:
        for pid, mapa in d2_map.items():
            d2[pid] = {int(d): int(g) for d, g in mapa.items()}
    przypiete = {}
    if przypiete_map:
        for pid, mapa in przypiete_map.items():
            przypiete[pid] = {int(d): str(z) for d, z in mapa.items()}
    return {"swieta": swieta, "wolne": wolne, "d2": d2, "przypiete": przypiete, "n": n}

def wygeneruj_wszystkie_warianty(rok, miesiac, dane):
    wyniki = {}
    for tryb in ["1na1", "2na2", "hybryda"]:
        wynik = zbuduj_i_rozwiaz(
            rok, miesiac, tryb, dane["swieta"],
            dane["wolne"], dane["d2"],
            przypiete=dane["przypiete"],
            limit_s=25 if tryb == "hybryda" else 20,
            wymiar_h=168, wymiar_laczony_h=210,
        )
        if wynik is None:
            wyniki[tryb] = {"ok": False, "komunikat": "Solver nie znalazł rozwiązania.",
                "grafik": {}, "sumyGodzin": {}, "koszt_calkowity": 0,
                "koszt_rytmu": 0, "koszt_wspolny": 0, "optymalny": False,
                "naruszenia_rytmu": 0, "segmenty": []}
        else:
            wyniki[tryb] = {
                "ok": True,
                "komunikat": f"Wariant {tryb} wygenerowany poprawnie.",
                "grafik": wynik["grafik"],
                "sumyGodzin": wynik["sumyGodzin"],
                "koszt_calkowity": wynik["koszt_calkowity"],
                "koszt_rytmu": wynik["koszt_rytmu"],
                "koszt_wspolny": wynik["koszt_wspolny"],
                "optymalny": wynik.get("optymalny", False),
                "naruszenia_rytmu": wynik.get("naruszenia_rytmu", 0),
                "segmenty": wynik.get("segmenty", []),
            }
    return wyniki

def format_grafik_tekst(rok, miesiac, grafik):
    n = calendar.monthrange(rok, miesiac)[1]
    naglowek = "    " + " ".join(f"{d:>2}" for d in range(1, n + 1))
    linie = [naglowek, "    " + "-" * (n * 3 + 1)]
    for pid in PRACOWNICY:
        wiersz = f"{pid:>12} |"
        for d in range(1, n + 1):
            kod = kod_ui(grafik.get(pid, {}).get(klucz_dnia(d), "OFF"))
            wiersz += f" {kod:<2}"
        linie.append(wiersz)
    return "\n".join(linie)

def uruchom_audyt(miesiace):
    raport = []
    raport.append("=" * 70)
    raport.append("AUDYT JAKOŚCI I SPRAWIEDLIWOŚCI GRAFIKÓW (solver OR-Tools)")
    raport.append("=" * 70)
    raport.append("")

    wszystkie_problemy = []
    podsumowanie = {}

    for (rok, miesiac) in miesiace:
        dane = dane_testowe(rok, miesiac)
        wyniki = wygeneruj_wszystkie_warianty(rok, miesiac, dane)
        metryki = metryki_miesiaca(rok, miesiac, wyniki)
        problemy = wykryj_problemy(rok, miesiac, wyniki, metryki)
        wszystkie_problemy.extend(problemy)
        podsumowanie[f"{rok}-{miesiac:02d}"] = metryki

        raport.append(f"\n{'=' * 70}")
        raport.append(f"MIESIĄC: {miesiac:02d}/{rok}  ({calendar.month_name[miesiac]})  dni: {dane['n']}")
        raport.append(f"Święta: {dane['swieta']}")
        raport.append(f"{'=' * 70}")

        for wariant in ["1na1", "2na2", "hybryda"]:
            m = metryki.get(wariant, {})
            raport.append(f"\n--- Wariant: {wariant} ---")
            if not m.get("ok"):
                raport.append(f"  STATUS: BŁĄD - {m.get('komunikat', '')}")
                continue
            raport.append(f"  Status solvera: {m['status_solvera']}")
            raport.append(f"  Koszt całkowity: {m['koszt_calkowity']} (rytmu: {m['koszt_rytmu']}, wspólny: {m['koszt_wspolny']})")
            raport.append(f"  Naruszenia rytmu: {m['naruszenia_rytmu']}")
            raport.append(f"  Średnie godziny: {m['srednie_godziny']:.1f}h")
            raport.append(f"  Rozstęp godzin: {m['rozstep_godziny']}h | D1: {m['rozstep_o1']}h")
            raport.append(f"  Rozstęp dni pracy: {m['rozstep_dni_pracy']} | Weekendy: {m['rozstep_weekendy']} | N1: {m['rozstep_n1']}")
            raport.append(f"  Suma nadgodzin: {m['suma_nadgodzin']}h | Suma niedoborów: {m['suma_niedoborow']}h")
            raport.append("  Per pracownik:")
            for pid in PRACOWNICY:
                p = m["per_pracownik"][pid]
                raport.append(
                    f"    {pid:>12}: dni={p['dni_pracy']} wolne={p['dni_wolne']} "
                    f"godz={p['godziny_razem']}h D1={p['D1']} N1={p['N1']} D2={p['D2']} "
                    f"weekend={p['weekend_praca']} seriaMax={p['najdluzsza_praca']} "
                    f"nadgodz={p['nadgodziny']}h niedobor={p['niedobor']}h"
                )
        pierwszy_dzialajacy = next((w for w in ["1na1", "2na2", "hybryda"] if wyniki.get(w, {}).get("ok")), None)
        if pierwszy_dzialajacy:
            raport.append(f"\n  Przykład grafik ({pierwszy_dzialajacy}):")
            raport.append(format_grafik_tekst(rok, miesiac, wyniki[pierwszy_dzialajacy]["grafik"]))

        problemy_miesiaca = [p for p in problemy if p["miesiac"] == f"{rok}-{miesiac:02d}"]
        if problemy_miesiaca:
            raport.append(f"\n  Wykryte problemy ({len(problemy_miesiaca)}):")
            for p in problemy_miesiaca[:20]:
                raport.append(f"    [{p['typ']}] {p['opis']} (wariant: {p['wariant']}, pracownik: {p['pracownik']}, dzień: {p.get('dzien','-')})")
            if len(problemy_miesiaca) > 20:
                raport.append(f"    ... i {len(problemy_miesiaca) - 20} więcej")
        else:
            raport.append("\n  Brak wykrytych problemów.")

    # Podsumowanie końcowe
    raport.append(f"\n{'=' * 70}")
    raport.append("PODSUMOWANIE WSZYSTKICH MIESIĘCY")
    raport.append(f"{'=' * 70}")
    raport.append(f"Łącznie wykrytych problemów: {len(wszystkie_problemy)}")
    twarde = [p for p in wszystkie_problemy if p["twierdze_tarde"]]
    miękkie = [p for p in wszystkie_problemy if not p["twierdze_tarde"]]
    raport.append(f"  Naruszenia ograniczeń twardych: {len(twarde)}")
    raport.append(f"  Niekorzystne układy (miękkie): {len(miękkie)}")

    for (rok, miesiac) in miesiace:
        klucz = f"{rok}-{miesiac:02d}"
        m = podsumowanie.get(klucz, {})
        raport.append(f"\n  {klucz}:")
        for wariant in ["1na1", "2na2", "hybryda"]:
            wm = m.get(wariant, {})
            if wm.get("ok"):
                raport.append(f"    {wariant:>8}: status={wm['status_solvera']:>9} koszt={wm['koszt_calkowity']:>6} "
                              f"rozstępGodz={wm['rozstep_godziny']:>3}h nadgodz={wm['suma_nadgodzin']:>3}h "
                              f"niedobor={wm['suma_niedoborow']:>3}h")
            else:
                raport.append(f"    {wariant:>8}: BŁĄD - {wm.get('komunikat', '')}")

    # Rekomendacja
    raport.append(f"\n{'=' * 70}")
    raport.append("REKOMENDACJA Wariantu")
    raport.append(f"{'=' * 70}")
    najlepszy = None; najlepszy_wynik = None
    for (rok, miesiac) in miesiace:
        klucz = f"{rok}-{miesiac:02d}"
        m = podsumowanie.get(klucz, {})
        for wariant in ["1na1", "2na2", "hybryda"]:
            wm = m.get(wariant, {})
            if wm.get("ok"):
                punkty = wm["rozstep_godziny"] + wm["rozstep_dni_pracy"] * 2 + wm["rozstep_weekendy"] * 2 + wm["rozstep_n1"] * 3
                if najlepszy is None or punkty < najlepszy_wynik:
                    najlepszy = wariant; najlepszy_wynik = punkty
    if najlepszy:
        raport.append(f"  Najlepszy kompromis (na podstawie rozstępów obciążenia): {najlepszy}")
        raport.append("  Uzasadnienie: najmniejszy rozstęp godzin, dni pracy i weekendów między pracownikami.")

    raport.append(f"\n{'=' * 70}")
    raport.append("KONIEC AUDYTU")
    raport.append(f"{'=' * 70}")

    return "\n".join(raport), wszystkie_problemy, podsumowanie