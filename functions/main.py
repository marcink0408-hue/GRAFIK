# Cloud Function: przelicz_grafik - solver OR-Tools dla GRAFIK ZMIAN
import os
import json
import calendar
from datetime import datetime
from zoneinfo import ZoneInfo

import firebase_admin
from firebase_admin import credentials, db as rtdb

from functions_framework import http
from ortools.sat.python import cp_model

# ---------------------------------------------------------------
# Inicjalizacja Firebase Admin (jednorazowo)
# ---------------------------------------------------------------
try:
    firebase_admin.get_app()
except ValueError:
    _db_url = os.environ.get("DATABASE_URL")
    if not _db_url:
        _project = os.environ.get("GCLOUD_PROJECT", "")
        _db_url = f"https://{_project}-default-rtdb.europe-west1.firebasedatabase.app"
    cred = credentials.ApplicationDefault()
    firebase_admin.initialize_app(cred, {"databaseURL": _db_url})

# ---------------------------------------------------------------
# Stałe
# ---------------------------------------------------------------
PRACOWNICY = ["Kobieta_1", "Kobieta_2", "Mezczyzna_1", "Mezczyzna_2", "Mezczyzna_3"]
KOBIETY = ["Kobieta_1", "Kobieta_2"]
LACZENI = ["Kobieta_2", "Mezczyzna_1"]
ZMIANY = ["OFF", "D1", "N1", "D2"]

# Tolerancja kosztu dla wyboru wariantu przy zmianie w trakcie miesiąca (auto_publikuj)
TOLERANCJA_KOSZTU = 60

# Kolejność preferencji przy remisie kosztów (najpierw zatwierdzony, potem hybryda, 2na2, 1na1)
WARIANT_PREFERENCJA = ["hybryda", "2na2", "1na1"]

# ---------------------------------------------------------------
# Funkcje pomocnicze - normalizacja danych z bazy
# ---------------------------------------------------------------
def klucz_dnia(d):
    return f"d{d:02d}"

def normalizuj_liste(x):
    """None/lista z dziurami/dict -> posortowana lista intów"""
    if x is None:
        return []
    if isinstance(x, list):
        return sorted([int(v) for v in x if v is not None])
    if isinstance(x, dict):
        return sorted([int(k) for k in x.keys()])
    return []

def normalizuj_d2(x):
    """{id:{"d03":8}} -> {id:{3:8}}"""
    if x is None:
        return {}
    out = {}
    for pid, mapa in x.items():
        if not isinstance(mapa, dict):
            continue
        out[pid] = {}
        for k, v in mapa.items():
            try:
                d = int(str(k).replace("d", ""))
                out[pid][d] = int(v)
            except (ValueError, TypeError):
                continue
    return out

def normalizuj_przypiete(x):
    """{id:{"d05":"D1"}} -> {id:{5:"D1"}}"""
    if x is None:
        return {}
    out = {}
    for pid, mapa in x.items():
        if not isinstance(mapa, dict):
            continue
        out[pid] = {}
        for k, v in mapa.items():
            try:
                d = int(str(k).replace("d", ""))
                out[pid][d] = str(v)
            except (ValueError, TypeError):
                continue
    return out

def _kod_w(v):
    if isinstance(v, dict):
        return str(v.get("kod", ""))
    return str(v)

def licz_uc(kodyEfektywne):
    """Zwraca (nU, nCH): liczba dni U i CH per pracownik z kodyEfektywne."""
    nU = {p: 0 for p in PRACOWNICY}
    nCH = {p: 0 for p in PRACOWNICY}
    for pid, mapa in (kodyEfektywne or {}).items():
        if not isinstance(mapa, dict):
            continue
        for k, v in mapa.items():
            kod = _kod_w(v)
            if kod == "U":
                nU[pid] = nU.get(pid, 0) + 1
            elif kod == "CH":
                nCH[pid] = nCH.get(pid, 0) + 1
    return nU, nCH

def _rtdb_ref(sciezka):
    return rtdb.reference(sciezka)

def _rtdb_get(sciezka):
    try:
        snap = _rtdb_ref(sciezka).get()
        return snap
    except Exception:
        return None

def _rtdb_set(sciezka, wartosc):
    try:
        _rtdb_ref(sciezka).set(wartosc)
        return True
    except Exception as e:
        print(f"Błąd zapisu {sciezka}: {e}")
        return False

def _rtdb_update(sciezka, dane):
    try:
        _rtdb_ref(sciezka).update(dane)
        return True
    except Exception as e:
        print(f"Błąd update {sciezka}: {e}")
        return False

# ---------------------------------------------------------------
# Wybór wariantu do publikacji przy zmianie w trakcie miesiąca (auto_publikuj)
# ---------------------------------------------------------------
def wybierz_wariant(wyniki, zatwierdzony, tolerancja=TOLERANCJA_KOSZTU):
    """
    Wybiera wariant do publikacji spośród wyników solvera.

    Zasady:
    - spośród wariantów z ok:true weź ten o najniższym koszcie;
    - jeśli dotychczas zatwierdzony wariant ma ok:true i jego koszt <= najlepszy_koszt + tolerancja,
      pozostaje bez zmian;
    - w przeciwnym razie wygrywa wariant o najniższym koszcie, a przy remisie kolejność preferencji:
      zatwierdzony, hybryda, 2na2, 1na1;
    - jeśli żaden wariant nie ma ok:true, zwraca None.
    """
    ok_warianti = {k: v for k, v in (wyniki or {}).items() if v.get("ok")}
    if not ok_warianti:
        return None

    min_koszt = min(v.get("koszt", 0) for v in ok_warianti.values())

    # Zatwierdzony zostaje, jeśli mieści się w tolerancji kosztu
    if zatwierdzony and zatwierdzony in ok_warianti:
        if ok_warianti[zatwierdzony].get("koszt", 0) <= min_koszt + tolerancja:
            return zatwierdzony

    # Najniższy koszt, przy remisie kolejność preferencji
    preferencja = []
    if zatwierdzony and zatwierdzony in ok_warianti:
        preferencja.append(zatwierdzony)
    preferencja += [w for w in WARIANT_PREFERENCJA if w in ok_warianti]

    kandydaci = [k for k, v in ok_warianti.items() if v.get("koszt", 0) == min_koszt]
    for w in preferencja:
        if w in kandydaci:
            return w
    return kandydaci[0] if kandydaci else None


# ---------------------------------------------------------------
# Solver OR-Tools (dokładnie taka logika jak w SPEC pkt 10)
# ---------------------------------------------------------------
def zbuduj_i_rozwiaz(rok, miesiac, tryb, swieta, wolne, d2, przypiete=None,
                     bazowy=None, zamrozone_do=0, chce_pracowac=None, kor_h=None,
                     urlop_map=None, chdni_map=None, limit_s=20):
    """
    d2: {id: {dzien(int): godziny(int)}}
    przypiete: {id: {dzien(int): "D1"|"N1"}}
    bazowy: {id: {"d01":"OFF"|"D1"|"N1"|"D2", ...}}
    kor_h: {id: int} godziny do odjęcia od celu (8*(nU+nCH))
    urlop_map: {id: int} urlop = 8*nU
    chdni_map: {id: int} liczba dni CH
    """
    chce_pracowac = chce_pracowac or {}
    _, n = calendar.monthrange(rok, miesiac)
    dni = list(range(1, n + 1))
    model = cp_model.CpModel()
    g = {}
    for p in PRACOWNICY:
        for d in dni:
            for z in ZMIANY:
                g[(p, d, z)] = model.NewBoolVar(f"{p}_{d}_{z}")
    for p in PRACOWNICY:
        for d in dni:
            model.Add(sum(g[(p, d, z)] for z in ZMIANY) == 1)
    for d in dni:
        model.Add(sum(g[(p, d, "D1")] for p in PRACOWNICY) == 1)
        model.Add(sum(g[(p, d, "N1")] for p in PRACOWNICY) == 1)
    for k in KOBIETY:
        for d in dni:
            model.Add(g[(k, d, "N1")] == 0)
    for d in dni:
        dt = calendar.weekday(rok, miesiac, d)
        if not ((dt in [5, 6]) or (d in swieta)):
            model.Add(g[("Kobieta_2", d, "D1")] == 0)
    # Obiekt 2: D2 dokładnie w dniach wpisanych ręcznie
    for p in PRACOWNICY:
        dni_d2 = d2.get(p, {}) if p in LACZENI else {}
        for d in dni:
            model.Add(g[(p, d, "D2")] == (1 if d in dni_d2 else 0))
    for p, lista in wolne.items():
        for d in lista:
            if 1 <= d <= n:
                model.Add(g[(p, d, "OFF")] == 1)
    for p, mapa in (przypiete or {}).items():
        for d, zmiana in mapa.items():
            if 1 <= d <= n and zmiana in ("D1", "N1"):
                model.Add(g[(p, d, zmiana)] == 1)
    for p in PRACOWNICY:
        for d in range(1, n):
            model.Add(g[(p, d, "N1")] + g[(p, d + 1, "D1")] + g[(p, d + 1, "D2")] <= 1)
    if bazowy and zamrozone_do > 0:
        for p in PRACOWNICY:
            for d in range(1, min(zamrozone_do, n + 1)):
                model.Add(g[(p, d, bazowy[p][klucz_dnia(d)])] == 1)
    kary = []
    cele1 = {}
    for p in PRACOWNICY:
        h_d2 = sum(d2.get(p, {}).values()) if p in LACZENI else 0
        cel1 = max(0, 210 - h_d2) if p == "Kobieta_2" else 168
        cel1 = max(0, cel1 - (kor_h or {}).get(p, 0))
        cele1[p] = cel1
        h1 = sum((g[(p, d, "D1")] + g[(p, d, "N1")]) * 12 for d in dni)
        plus = model.NewIntVar(0, 400, f"plus_{p}")
        minus = model.NewIntVar(0, 400, f"minus_{p}")
        model.Add(h1 - cel1 == plus - minus)
        kary.append(plus * 100)
        kary.append(minus * 100)
        pg = {}
        for d in dni:
            pg[d] = model.NewBoolVar(f"pg_{p}_{d}")
            model.Add(pg[d] == g[(p, d, "D1")] + g[(p, d, "N1")])
        if tryb == "1na1":
            for d in range(1, n):
                v = model.NewBoolVar(f"dwa_{p}_{d}")
                model.AddBoolAnd([pg[d], pg[d + 1]]).OnlyEnforceIf(v)
                model.AddBoolOr([pg[d].Not(), pg[d + 1].Not()]).OnlyEnforceIf(v.Not())
                kary.append(v * 15)
        elif tryb == "2na2":
            for d in range(1, n - 1):
                v = model.NewBoolVar(f"trzy_{p}_{d}")
                model.AddBoolAnd([pg[d], pg[d + 1], pg[d + 2]]).OnlyEnforceIf(v)
                model.AddBoolOr([pg[d].Not(), pg[d + 1].Not(), pg[d + 2].Not()]).OnlyEnforceIf(v.Not())
                kary.append(v * 25)
            for d in range(2, n):
                v = model.NewBoolVar(f"poj_{p}_{d}")
                model.AddBoolAnd([pg[d - 1].Not(), pg[d], pg[d + 1].Not()]).OnlyEnforceIf(v)
                model.AddBoolOr([pg[d - 1], pg[d].Not(), pg[d + 1]]).OnlyEnforceIf(v.Not())
                kary.append(v * 10)
        else:  # "hybryda"
            # Kara 25 za trzy lub więcej dni pracy pod rząd
            for d in range(1, n - 1):
                v = model.NewBoolVar(f"h_trzy_{p}_{d}")
                model.AddBoolAnd([pg[d], pg[d + 1], pg[d + 2]]).OnlyEnforceIf(v)
                model.AddBoolOr([pg[d].Not(), pg[d + 1].Not(), pg[d + 2].Not()]).OnlyEnforceIf(v.Not())
                kary.append(v * 25)
            # Kara 8 za trzy lub więcej dni wolnych pod rząd na obiekcie 1
            # wolne na obiekcie 1 = nie ma D1 ani N1 (czyli OFF lub D2)
            wol1 = {}
            for d in dni:
                wol1[d] = model.NewBoolVar(f"h_wol1_{p}_{d}")
                model.Add(wol1[d] == 1 - pg[d])
            for d in range(1, n - 1):
                v = model.NewBoolVar(f"h_wol_trzy_{p}_{d}")
                model.AddBoolAnd([wol1[d], wol1[d + 1], wol1[d + 2]]).OnlyEnforceIf(v)
                model.AddBoolOr([wol1[d].Not(), wol1[d + 1].Not(), wol1[d + 2].Not()]).OnlyEnforceIf(v.Not())
                kary.append(v * 8)
        if bazowy:
            for d in dni:
                kary.append(40 * (1 - g[(p, d, bazowy[p][klucz_dnia(d)])]))
        for d in chce_pracowac.get(p, []):
            if 1 <= d <= n:
                kary.append(60 * (1 - pg[d]))
    model.Minimize(sum(kary))
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = limit_s
    solver.parameters.num_workers = 8
    status = solver.Solve(model)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return None
    grafik, sumy = {}, {}
    for p in PRACOWNICY:
        grafik[p] = {}
        o1 = 0
        for d in dni:
            wybrane = "OFF"
            for z in ZMIANY:
                if solver.Value(g[(p, d, z)]) == 1:
                    wybrane = z
            grafik[p][klucz_dnia(d)] = wybrane
            if wybrane in ("D1", "N1"):
                o1 += 12
        o2 = sum(d2.get(p, {}).values()) if p in LACZENI else 0
        urlop = int((urlop_map or {}).get(p, 0))
        chdni = int((chdni_map or {}).get(p, 0))
        razem = o1 + o2 + urlop
        sumy[p] = {
            "obiekt1": o1,
            "obiekt2": o2,
            "urlop": urlop,
            "chDni": chdni,
            "razem": razem,
            "cel1": cele1[p],
            "celRazem": cele1[p] + o2 + urlop,
            "nadgodziny": max(0, o1 - cele1[p])
        }
    return {"grafik": grafik, "sumyGodzin": sumy, "koszt": int(solver.ObjectiveValue())}

# ---------------------------------------------------------------
# Główna funkcja HTTP: przelicz_grafik
# ---------------------------------------------------------------
@http(
    region="europe-west1",
    timeout_sec=180,
    memory=512,
    max_instances=1,
    cors=cors.CorsOptions(cors_origins="*", cors_methods=["POST", "OPTIONS"])
)
def przelicz_grafik(request):
    """Przelicza grafik zmianowy za pomocą solvera OR-Tools."""
    # Obsługa preflight OPTIONS (CORS)
    if request.method == "OPTIONS":
        return ("", 204, {"Access-Control-Allow-Origin": "*",
                          "Access-Control-Allow-Methods": "POST, OPTIONS",
                          "Access-Control-Allow-Headers": "Content-Type"})

    if request.method != "POST":
        return ({"error": "Metoda nie dozwolona. Użyj POST."}, 405,
                {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})

    try:
        payload = request.get_json(silent=True) or {}
    except Exception:
        return ({"error": "Nieprawidłowy format JSON."}, 400,
                {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})

    miesiac = payload.get("miesiac")
    kto = payload.get("kto", "nieznany")
    typ = payload.get("typ", "generuj")
    zamiana = payload.get("zamiana") or None
    zamiany = payload.get("zamiany") or []
    auto_publikuj = bool(payload.get("auto_publikuj"))
    przyjal = payload.get("przyjal")

    if not miesiac or not isinstance(miesiac, str):
        return ({"error": "Brak lub nieprawidłowy parametr 'miesiac' (RRRR-MM)."},
                400, {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})

    try:
        rok_r, mm_r = miesiac.split("-")
        rok = int(rok_r)
        mm = int(mm_r)
    except Exception:
        return ({"error": "Nieprawidłowy format miesiąca. Oczekiwano RRRR-MM."},
                400, {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})

    # -----------------------------------------------------------
    # Blokada: jeśli trwa liczenie i minęło mniej niż 120 s -> 409
    # -----------------------------------------------------------
    status_ref = _rtdb_ref("status")
    try:
        status_dane = status_ref.get() or {}
    except Exception:
        status_dane = {}

    teraz_ts = datetime.now().timestamp()
    if status_dane.get("stan") == "liczenie":
        start_ts = status_dane.get("start", 0)
        if teraz_ts - start_ts < 120:
            return ({"error": "TRWA LICZENIE, SPRÓBUJ ZA CHWILĘ"}, 409,
                    {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})

    # Ustaw status liczenie
    try:
        status_ref.set({
            "stan": "liczenie",
            "komunikat": "Przeliczanie w toku…",
            "start": teraz_ts,
            "aktualizacja": teraz_ts
        })
    except Exception as e:
        print(f"Błąd ustawiania statusu liczenie: {e}")

    try:
        return _wykonaj_przeliczanie(rok, mm, miesiac, kto, typ, zamiana)
    except Exception as e:
        print(f"Błąd krytyczny przeliczania: {e}")
        try:
            status_ref.set({
                "stan": "blad",
                "komunikat": str(e),
                "start": teraz_ts,
                "aktualizacja": teraz_ts
            })
        except Exception:
            pass
        return ({"error": str(e)}, 500,
                {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})

# ---------------------------------------------------------------
# Główna logika przeliczania
# ---------------------------------------------------------------
def _wykonaj_przeliczanie(rok, mm, miesiac, kto, typ, zamiana):
    sciezka_miesiac = f"miesiace/{miesiac}"

    # Wczytaj dane z bazy
    ustawienia = _rtdb_get(f"{sciezka_miesiac}/ustawienia") or {}
    wolne_raw = _rtdb_get(f"{sciezka_miesiac}/wolne") or {}
    d2_raw = _rtdb_get(f"{sciezka_miesiac}/d2") or {}
    przypiete_raw = _rtdb_get(f"{sciezka_miesiac}/przypiete") or {}
    kody_raw = _rtdb_get(f"{sciezka_miesiac}/kody") or {}
    opublikowany = _rtdb_get(f"{sciezka_miesiac}/opublikowany") or {}

    # Normalizuj
    swieta = normalizuj_liste(ustawienia.get("swieta"))
    wolne = {}
    for pid, lista in (wolne_raw or {}).items():
        wolne[pid] = normalizuj_liste(lista)
    d2 = normalizuj_d2(d2_raw)
    przypiete = normalizuj_przypiete(przypiete_raw)

    # kody: {id: {d03: {kod, godziny?}}}
    kodyEfektywne = {}
    for pid, mapa in (kody_raw or {}).items():
        if not isinstance(mapa, dict):
            continue
        kodyEfektywne[pid] = {}
        for k, v in mapa.items():
            kodyEfektywne[pid][k] = v if isinstance(v, dict) else {"kod": str(v)}

    wolneEfektywne = dict(wolne)
    d2Efektywne = dict(d2)
    przypieteEfektywne = dict(przypiete)
    bazowy = None
    chce_pracowac = {}
    zamrozone_do = 0
    if typ == "zmiana":
        if not opublikowany:
            return _odpowiedz_bled("Brak zatwierdzonego grafiku do zmiany.")
        bazowy = opublikowany.get("grafik") or {}
        wolneEfektywne = {}
        for pid, lista in (opublikowany.get("wolne") or {}).items():
            wolneEfektywne[pid] = normalizuj_liste(lista)
        d2Efektywne = {}
        for pid, mapa in (opublikowany.get("d2") or {}).items():
            d2Efektywne[pid] = normalizuj_d2({pid: mapa}).get(pid, {})
        przypieteEfektywne = {}
        for pid, mapa in (opublikowany.get("przypiete") or {}).items():
            przypieteEfektywne[pid] = normalizuj_przypiete({pid: mapa}).get(pid, {})

        if zamiana:
            pracownik = zamiana.get("pracownik")
            dzienZ = zamiana.get("dzienZ")
            dzienNa = zamiana.get("dzienNa")

            # Zamrożenie dni z przeszłości dla bieżącego miesiąca
            teraz = datetime.now(ZoneInfo("Europe/Warsaw"))
            if teraz.year == rok and teraz.month == mm:
                zamrozone_do = teraz.day
            else:
                zamrozone_do = 0

            # Odrzuć dni w przeszłości
            if dzienZ is not None and dzienZ < zamrozone_do:
                dzienZ = None
            if dzienNa is not None and dzienNa < zamrozone_do:
                dzienNa = None

            if pracownik and dzienZ:
                wolneEfektywne.setdefault(pracownik, [])
                if dzienZ not in wolneEfektywne[pracownik]:
                    wolneEfektywne[pracownik].append(dzienZ)
                    wolneEfektywne[pracownik].sort()
                kodyEfektywne.setdefault(pracownik, {})
                kodyEfektywne[pracownik][klucz_dnia(dzienZ)] = {"kod": "X"}
            if pracownik and dzienNa:
                chce_pracowac = {pracownik: [dzienNa]}

        # Nowa lista zamian: {pracownik, dzien, kod, godziny?}
        # zastosuj do kodyEfektywne; pochodne wolneEfektywne (X,U,CH), d2Efektywne (Z), przypieteEfektywne (D, N)
        if zamiany:
            for zm in zamiany:
                pz = zm.get("pracownik"); dz = zm.get("dzien"); kz = zm.get("kod"); gz = zm.get("godziny")
                if not pz or dz is None or not kz:
                    continue
                klucz = klucz_dnia(dz)
                kodyEfektywne.setdefault(pz, {})
                entry = {"kod": kz}
                if kz == "Z" and gz is not None:
                    try:
                        entry["godziny"] = int(gz)
                    except (ValueError, TypeError):
                        entry["godziny"] = 8
                kodyEfektywne[pz][klucz] = entry
                wolneEfektywne.setdefault(pz, [])
                if kz in ("X", "U", "CH"):
                    if dz not in wolneEfektywne[pz]:
                        wolneEfektywne[pz].append(dz)
                        wolneEfektywne[pz].sort()
                else:
                    if dz in wolneEfektywne[pz]:
                        wolneEfektywne[pz].remove(dz)
                if kz == "Z":
                    d2Efektywne.setdefault(pz, {})
                    d2Efektywne[pz][dz] = entry.get("godziny", 8)
                else:
                    d2Efektywne.get(pz, {}).pop(dz, None)
                if kz in ("D", "N"):
                    przypieteEfektywne.setdefault(pz, {})
                    przypieteEfektywne[pz][dz] = "D1" if kz == "D" else "N1"
                else:
                    przypieteEfektywne.get(pz, {}).pop(dz, None)
    # -----------------------------------------------------------
    # Walidacja po polsku przed solverem
    # -----------------------------------------------------------
    bledy = []

    # Dzień nie może być jednocześnie w wolne i przypiete ani w wolne i d2
    for pid in PRACOWNICY:
        wolne_pid = set(wolneEfektywne.get(pid, []))
        przyp_pid = set(przypieteEfektywne.get(pid, {}).keys())
        d2_pid = set(d2Efektywne.get(pid, {}).keys())
        for d in wolne_pid & przyp_pid:
            bledy.append(f"Dzień {d} dla {pid} jest jednocześnie wolny i przypięty.")
        for d in wolne_pid & d2_pid:
            bledy.append(f"Dzień {d} dla {pid} jest jednocześnie wolny i ma kod Z.")

    # D2 tylko dla Kobieta_2 i Mezczyzna_1
    for pid in d2Efektywne:
        if pid not in LACZENI:
            bledy.append(f"Kod Z może być tylko dla Kobieta_2 i Mezczyzna_1, a nie dla {pid}.")

    # N1 przypięte kobietom - niedozwolone
    for pid, mapa in przypieteEfektywne.items():
        if pid in KOBIETY:
            for d, zmiana in mapa.items():
                if zmiana == "N1":
                    bledy.append(f"Kobieta nie może być przypięta na noc N w dniu {d}.")

    # D1 Kobieta_2 poza weekendem/świętem
    for pid, mapa in przypieteEfektywne.items():
        if pid == "Kobieta_2":
            for d, zmiana in mapa.items():
                if zmiana == "D1":
                    dt = calendar.weekday(rok, mm, d)
                    if not ((dt in [5, 6]) or (d in swieta)):
                        bledy.append(f"Kobieta_2 może być na D tylko w weekendy i święta (dzień {d}).")

    # Dwie osoby z tą samą przypiętą zmianą tego samego dnia
    zmiana_na_dzien = {}
    for pid, mapa in przypieteEfektywne.items():
        for d, zmiana in mapa.items():
            klucz = (d, zmiana)
            if klucz not in zmiana_na_dzien:
                zmiana_na_dzien[klucz] = []
            zmiana_na_dzien[klucz].append(pid)
    for (d, zmiana), osoby in zmiana_na_dzien.items():
        if len(osoby) > 1:
            bledy.append(f"W dniu {d} dwie osoby mają przypiętą zmianę {zmiana}: {', '.join(osoby)}.")

    if bledy:
        return _odpowiedz_bled("; ".join(bledy))
    # -----------------------------------------------------------
    # Uruchom solver trzy razy (1na1, 2na2, hybryda), limit_s=20
    # Kolejność: najpierw dotychczas zatwierdzony, potem pozostałe
    # -----------------------------------------------------------
    nU, nCH = licz_uc(kodyEfektywne)
    kor_h = {p: 8 * (nU.get(p, 0) + nCH.get(p, 0)) for p in PRACOWNICY}
    urlop_map = {p: 8 * nU.get(p, 0) for p in PRACOWNICY}
    chdni_map = {p: nCH.get(p, 0) for p in PRACOWNICY}

    warianty = {}

    def _rozwiaz(tryb_wariant):
        wynik = zbuduj_i_rozwiaz(
            rok, mm, tryb_wariant, swieta,
            wolneEfektywne, d2Efektywne,
            przypiete=przypieteEfektywne,
            bazowy=bazowy,
            zamrozone_do=zamrozone_do,
            chce_pracowac=chce_pracowac,
            kor_h=kor_h,
            urlop_map=urlop_map,
            chdni_map=chdni_map,
            limit_s=20
        )
        if wynik is None:
            return {
                "ok": False,
                "komunikat": f"Solver nie znalazł rozwiązania dla wariantu {tryb_wariant}.",
                "grafik": {},
                "sumyGodzin": {},
                "koszt": 0
            }
        return {
            "ok": True,
            "komunikat": f"Wariant {tryb_wariant} wygenerowany poprawnie.",
            "grafik": wynik["grafik"],
            "sumyGodzin": wynik["sumyGodzin"],
            "koszt": wynik["koszt"]
        }

    # Najpierw wariant dotychczas zatwierdzony
    tryb_aktualny = (opublikowany or {}).get("wariant") if typ == "zmiana" else None
    if tryb_aktualny:
        warianty[tryb_aktualny] = _rozwiaz(tryb_aktualny)
    # Pozostałe
    for tryb_wariant in ["1na1", "2na2", "hybryda"]:
        if tryb_wariant in warianty:
            continue
        warianty[tryb_wariant] = _rozwiaz(tryb_wariant)

    # auto_publikuj: wybór wariantu i publikacja
    zmieniono_system = False
    if auto_publikuj and opublikowany:
        zatwierdzony = opublikowany.get("wariant")
        wybrany = wybierz_wariant(warianty, zatwierdzony)

        # Podsumowanie przeliczenia (tylko ok/koszt)
        przeliczenie = {}
        for w in ("1na1", "2na2", "hybryda"):
            wd = warianty.get(w, {})
            przeliczenie[w] = {"ok": bool(wd.get("ok")), "koszt": int(wd.get("koszt", 0))}
        przeliczenie["wybrany"] = wybrany

        if wybrany is None:
            # Żaden wariant nie ma ok:true → błąd, zostaw dotychczasowy grafik bez zmian
            komunikaty = []
            for w in ("1na1", "2na2", "hybryda"):
                wd = warianty.get(w, {})
                komunikaty.append(f"{w}: brak rozwiązania" if not wd.get("ok") else f"{w}: ok")
            blad_msg = "ZMIANA NIEWYKONALNA W ŻADNYM WARIANCIE: " + "; ".join(komunikaty)
            try:
                status_ref = _rtdb_ref(f"{sciezka_miesiac}/status")
                status_ref.set({"stan": "blad", "komunikat": blad_msg, "start": teraz_ts, "aktualizacja": teraz_ts})
            except Exception:
                pass
            return _odpowiedz_bled(blad_msg)

        if wybrany != zatwierdzony:
            zmieniono_system = True

        op_raw = _rtdb_get(f"{sciezka_miesiac}/opublikowany") or {}
        wersja_old = int(op_raw.get("wersja", 0)) if isinstance(op_raw, dict) else 0
        nowa_wersja_op = wersja_old + 1
        wd = warianty[wybrany]
        danePelne = {
            "grafik": wd.get("grafik", {}),
            "sumyGodzin": wd.get("sumyGodzin", {}),
            "wolne": wolneEfektywne,
            "d2": d2Efektywne,
            "kody": kodyEfektywne,
            "przypiete": przypieteEfektywne,
            "ustawienia": ustawienia or {}
        }
        lista_zmian = ", ".join(
            f"{zm.get('pracownik')} d{zm.get('dzien')}:{zm.get('kod')}" for zm in zamiany
        )
        opis = "ZAMIANA PRZYJĘTA: {autor}, {lista}, PRZYJĄŁ: {przyjal}".format(
            autor=kto, lista=lista_zmian, przyjal=przyjal or ""
        )
        if zmieniono_system:
            opis += f" SYSTEM ZMIENIONY: {zatwierdzony} → {wybrany} (RESZTA MIESIĄCA NIE MIEŚCI SIĘ W {zatwierdzony})"
        przeliczenie["zmienionoSystem"] = bool(zmieniono_system)

        _rtdb_set(f"{sciezka_miesiac}/opublikowany", {
            **danePelne, "wariant": wybrany, "wersja": nowa_wersja_op, "zatwierdzono": teraz_ts,
            "przeliczenie": przeliczenie
        })
        _rtdb_update(sciezka_miesiac, {
            "etap": "opublikowany", "wariant": wybrany, "wersja": nowa_wersja_op,
            "grafik": danePelne["grafik"], "sumyGodzin": danePelne["sumyGodzin"],
            "zatwierdzono": teraz_ts,
            "wolne": danePelne["wolne"], "d2": danePelne["d2"], "kody": danePelne["kody"],
            "przypiete": danePelne["przypiete"], "ustawienia": danePelne["ustawienia"],
            "zatwierdzenia": {}, "propozycja": None,
            "przeliczenie": przeliczenie
        })
        _rtdb_set(f"{sciezka_miesiac}/ostatniaZmiana", {
            "kto": kto, "kiedy": teraz_ts, "opis": opis
        })
        _rtdb_ref(f"{sciezka_miesiac}/dziennik").push({
            "kto": kto, "kiedy": teraz_ts, "akcja": "publikacja", "opis": opis
        })
        _rtdb_ref(f"{sciezka_miesiac}/archiwum").push({
            "zapisano": teraz_ts, "kto": kto, "opublikowal": kto,
            "zatwierdzili": {}, "wariant": wybrany, "wersja": nowa_wersja_op,
            "grafik": danePelne["grafik"], "sumyGodzin": danePelne["sumyGodzin"],
            "wolne": danePelne["wolne"], "d2": danePelne["d2"], "kody": danePelne["kody"],
            "ustawienia": danePelne["ustawienia"], "opis": opis,
            "przeliczenie": przeliczenie
        })
    # Wersja = poprzednia + 1, brak = 1
    propozycja_raw = _rtdb_get(f"{sciezka_miesiac}/propozycja") or {}
    wersja_stara = propozycja_raw.get("wersja", 0) if isinstance(propozycja_raw, dict) else 0
    nowa_wersja = int(wersja_stara) + 1

    propozycja = {
        "wersja": nowa_wersja,
        "typ": typ,
        "wygenerowano": teraz_ts,
        "komunikat": "Przeliczanie zakończone pomyślnie.",
        "zamiana": zamiana,
        "wolneEfektywne": wolneEfektywne,
        "d2Efektywne": d2Efektywne,
        "kodyEfektywne": kodyEfektywne,
        "przypieteEfektywne": przypieteEfektywne,
        "warianty": warianty
    }

    # Zapisz propozycję, wyczyść zatwierdzenia, etap="propozycja"
    _rtdb_set(f"{sciezka_miesiac}/propozycja", propozycja)
    _rtdb_set(f"{sciezka_miesiac}/zatwierdzenia", {})
    _rtdb_update(sciezka_miesiac, {"etap": "propozycja"})

    # status.stan="gotowy", status.aktualizacja
    try:
        status_ref = _rtdb_ref("status")
        status_ref.set({
            "stan": "gotowy",
            "komunikat": "Przeliczanie zakończone.",
            "start": teraz_ts,
            "aktualizacja": teraz_ts
        })
    except Exception:
        pass

    # ostatniaZmiana
    _rtdb_set(f"{sciezka_miesiac}/ostatniaZmiana", {
        "kto": kto,
        "kiedy": teraz_ts,
        "opis": f"Przelicz grafiku (typ={typ})"
    })

    # wpis do dziennik
    _rtdb_ref(f"{sciezka_miesiac}/dziennik").push({
        "kto": kto,
        "kiedy": teraz_ts,
        "akcja": "przelicz_grafik",
        "opis": f"Przeliczono grafik: typ={typ}, wersja={nowa_wersja}"
    })

    odpowiedz = {
        "ok": True,
        "dane": propozycja,
        "wariantPo": wybrany if (auto_publikuj and opublikowany) else None,
        "zmienionoSystem": bool(zmieniono_system) if (auto_publikuj and opublikowany) else False,
        "przeliczenie": przeliczenie if (auto_publikuj and opublikowany) else None
    }
    return (odpowiedz, 200, {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})

def _odpowiedz_sukces(dane):
    return ({"ok": True, "dane": dane}, 200,
            {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})

def _odpowiedz_bled(komunikat):
    return ({"ok": False, "error": komunikat}, 400,
            {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})