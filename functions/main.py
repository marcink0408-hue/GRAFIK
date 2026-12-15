# Cloud Function: przelicz_grafik - solver OR-Tools dla GRAFIK ZMIAN
import os
import json
import calendar
import math
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from ortools.sat.python import cp_model

# Firebase Admin i functions_framework są opcjonalne przy lokalnym imporcie modułu
# (np. do testów solvera bez wdrażania Cloud Function).
try:
    import firebase_admin
    from firebase_admin import credentials, db as rtdb
    _FIREBASE_DOSTEPNE = True
except Exception:
    firebase_admin = None
    credentials = None
    rtdb = None
    _FIREBASE_DOSTEPNE = False

try:
    from functions_framework import http
    _FUNCTIONS_FRAMEWORK_DOSTEPNE = True
except Exception:
    def _http_noop(*args, **kwargs):
        def decorator(f):
            return f
        return decorator
    http = _http_noop
    _FUNCTIONS_FRAMEWORK_DOSTEPNE = False

# ---------------------------------------------------------------
# Inicjalizacja Firebase Admin (jednorazowo) — tylko gdy dostępne
# ---------------------------------------------------------------
if _FIREBASE_DOSTEPNE:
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
LACZENI = ["Kobieta_2", "Mezczyzna_2"]
ZMIANY = ["OFF", "D1", "N1", "D2"]

# Tolerancja kosztu dla wyboru wariantu przy zmianie w trakcie miesiąca (auto_publikuj)
TOLERANCJA_KOSZTU = 60

# Próg akceptowalnych naruszeń rytmu dla zatwierdzonego wariantu (tylko dni po zamrożeniu)
PROG_NARUSZEN_RYTMU = 4

# Kolejność preferencji przy remisie kosztów (najpierw zatwierdzony, potem hybryda, 2na2, 1na1)
WARIANT_PREFERENCJA = ["hybryda", "2na2", "1na1"]

# Stała kolejność wariantów przy przeliczaniu endpoincie
WARIANTY = ["1na1", "2na2", "hybryda"]

# ---------------------------------------------------------------
# Identyfikatory pracowników (mapowanie na rzeczywiste osoby)
# ---------------------------------------------------------------
PRACOWNIK_CYRON = "Kobieta_1"      # CYROŃ HALINA
PRACOWNIK_ANNA = "Kobieta_2"       # DZWIŃCZYK ANNA
PRACOWNIK_KOWALEWSKI = "Mezczyzna_1"  # KOWALEWSKI MARCIN
PRACOWNIK_KOZIOL = "Mezczyzna_2"      # KOZIOŁ MARCIN
PRACOWNIK_GREDA = "Mezczyzna_3"       # GRĘDA MIROSŁAW

# Grupy pracowników według przypisania do obiektów
# Obiekt 1: wymiar 168 h, dopuszczalne nadgodziny (Cyron, Kowalewski, Greda, Koziol)
PRACOWNICY_OBJ1 = ["Kobieta_1", "Mezczyzna_1", "Mezczyzna_2", "Mezczyzna_3"]
# Obiekt 1: TYLKO Obiekt 1, całkowity zakaz pracy na Obiekcie 2 (Cyron, Kowalewski, Greda)
PRACOWNICY_OBJ1_TYLKO = ["Kobieta_1", "Mezczyzna_1", "Mezczyzna_3"]
# Obiekt 2: mogą pracować na Obiekcie 2 (Anna, Koziol)
PRACOWNICY_OBJ2 = ["Kobieta_2", "Mezczyzna_2"]

# Wymiar godzinowy etatu na Obiekcie 1 (Cyron, Greda, Kowalewski, Koziol)
WYMIAR_OBJ1 = 168
# Łączny wymiar etatu podstawowego 210 h dotyczy tylko Anny i Koziola.
# Dla Anny (Kobieta_2) to TWARDY limit łączny h1 + h2 <= 210 (SPEC pkt 3.5 e).
# Dla Koziola (Mezczyzna_2) to wymiar podstawowy, NIE limit twardy — dopuszczalne
# nadgodziny na Obiekcie 1 mogą zwiększyć łączny czas pracy powyżej 210 h, a solver
# ich nie blokuje (minimalizuje je tylko miękko w funkcji celu).
WYMIAR_LACZONY = 210

# Waga miękkiej kary za nadgodziny na Obiekcie 1 (wysoka, by nadgodziny były ostatecznością)
WAGA_NADGODZIN = 1000

# ---------------------------------------------------------------
# Stałe ograniczenia odpoczynku po zmianie N1 (twarde, bezwzględnie egzekwowane)
# ID pracowników zgodnie z docs/SPEC.md pkt 2:
#   Mezczyzna_1 = KOWALEWSKI MARCIN, Mezczyzna_2 = KOZIOŁ MARCIN, Mezczyzna_3 = GRĘDA MIROSŁAW
# Reguły obowiązują niezależnie od wariantu grafiku (1na1/2na2/hybryda) i nie są
# karą w funkcji celu — są twardymi constraintami CP-SAT, niepodlegającymi wyłączeniu.
# ---------------------------------------------------------------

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

# ---------------------------------------------------------------
# Święta polskie (stałe + ruchome od Wielkanocy, algorytm Meeusa)
# ---------------------------------------------------------------
def _wielkanoc(rok):
    a = rok % 19
    b = rok // 100
    c = rok % 100
    d = b // 4
    e = b % 4
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i = c // 4
    k = c % 4
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    miesiac = (h + l - 7 * m + 114) // 31
    dzien = ((h + l - 7 * m + 114) % 31) + 1
    return datetime(rok, miesiac, dzien).date()

def swieta_pl(rok, miesiac):
    """Zwraca listę dni świąt w danym miesiącu (stałe od 2025 + ruchome)."""
    dni = set()
    # Stałe (24.12 od roku 2025)
    stale = [(1, 1), (1, 6), (5, 1), (5, 3), (8, 15), (11, 1), (11, 11), (12, 24), (12, 25), (12, 26)]
    for (m, d) in stale:
        if m == 12 and d == 24 and rok < 2025:
            continue
        if m == miesiac:
            dni.add(d)
    # Ruchome od Wielkanocy
    wielkanoc = _wielkanoc(rok)
    ruchome = [
        wielkanoc,                                   # Niedziela Wielkanocna
        wielkanoc + timedelta(days=1),               # Poniedziałek Wielkanocny
        wielkanoc + timedelta(days=49),              # Zielone Świątki
        wielkanoc + timedelta(days=60),              # Boże Ciało
    ]
    for dt in ruchome:
        if dt.month == miesiac and dt.year == rok:
            dni.add(dt.day)
    return sorted(dni)

def koniunkcja(model, a, b, nazwa):
    c = model.NewBoolVar(nazwa)
    model.AddBoolAnd([a, b]).OnlyEnforceIf(c)
    model.AddBoolOr([a.Not(), b.Not()]).OnlyEnforceIf(c.Not())
    return c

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
# Diagnostyka niewykonalności (SPEC pkt 7)
# ---------------------------------------------------------------
def diagnostyka_niewykonalnosci(rok, mm, swieta, wolne, d2, przypiete, n):
    """Dla każdego dnia wylicza kandydatów na N1 i D1; zwraca komunikaty po polsku dla dni z zerem kandydatów."""
    dni = list(range(1, n + 1))
    mezczyzni = [p for p in PRACOWNICY if p not in KOBIETY]
    komunikaty = []
    for d in dni:
        kand_n = []
        for p in mezczyzni:
            if d in wolne.get(p, []):
                continue
            if d in d2.get(p, {}):
                continue
            if przypiete.get(p, {}).get(d) == "D1":
                continue
            # odpoczynek po N poprzedniego dnia
            if d > 1 and przypiete.get(p, {}).get(d - 1) == "N1":
                continue
            kand_n.append(p)
        kand_d = []
        for p in PRACOWNICY:
            if d in wolne.get(p, []):
                continue
            if p == "Kobieta_2":
                dt = calendar.weekday(rok, mm, d)
                if not ((dt in [5, 6]) or (d in swieta)):
                    continue
            kand_d.append(p)
        if not kand_n:
            komunikaty.append(f"DZIEŃ {d}: BRAK OSOBY NA N: WSZYSCY MĘŻCZYŹNI WOLNI LUB ZAJĘCI")
        if not kand_d:
            komunikaty.append(f"DZIEŃ {d}: BRAK OSOBY NA D: WSZYSTKIE OSOBY WOLNE LUB ZAJĘTE")
    return komunikaty

# ---------------------------------------------------------------
# Wybór wariantu do publikacji przy zmianie w trakcie miesiąca (auto_publikuj)
# ---------------------------------------------------------------
def wybierz_wariant(wyniki, zatwierdzony, tolerancja=TOLERANCJA_KOSZTU):
    """
    Wybiera wariant do publikacji spośród wyników solvera (SPEC pkt 8).

    Zasady:
    - spośród wariantów z ok:true licz ocena = koszt_wspolny + 10 * naruszenia_rytmu;
    - jeśli dotychczas zatwierdzony wariant jest ok oraz naruszenia_rytmu <= PROG_NARUSZEN_RYTMU
      oraz koszt_wspolny <= najlepszy_koszt_wspolny + tolerancja → zostaje bez zmian;
    - w przeciwnym razie wygrywa wariant z najniższą oceną, przy remisie kolejność:
      zatwierdzony, hybryda, 2na2, 1na1;
    - jeśli żaden wariant nie ma ok:true, zwraca None.
    """
    ok_warianti = {k: v for k, v in (wyniki or {}).items() if v.get("ok")}
    if not ok_warianti:
        return None

    def ocena(w):
        v = ok_warianti[w]
        return v.get("koszt_wspolny", v.get("koszt", 0)) + 10 * v.get("naruszenia_rytmu", 0)

    min_koszt_wspolny = min(v.get("koszt_wspolny", v.get("koszt", 0)) for v in ok_warianti.values())

    # Zatwierdzony zostaje, jeśli spełnia wszystkie trzy warunki
    if zatwierdzony and zatwierdzony in ok_warianti:
        zv = ok_warianti[zatwierdzony]
        if (zv.get("naruszenia_rytmu", 0) <= PROG_NARUSZEN_RYTMU
                and zv.get("koszt_wspolny", zv.get("koszt", 0)) <= min_koszt_wspolny + tolerancja):
            return zatwierdzony

    # Najniższa ocena, przy remisie kolejność preferencji
    preferencja = []
    if zatwierdzony and zatwierdzony in ok_warianti:
        preferencja.append(zatwierdzony)
    preferencja += [w for w in WARIANT_PREFERENCJA if w in ok_warianti]

    min_ocena = min(ocena(w) for w in ok_warianti)
    kandydaci = [k for k in ok_warianti if ocena(k) == min_ocena]
    for w in preferencja:
        if w in kandydaci:
            return w
    return kandydaci[0] if kandydaci else None


# ---------------------------------------------------------------
# Solver OR-Tools (dokładnie taka logika jak w SPEC pkt 10)
# ---------------------------------------------------------------
def zbuduj_i_rozwiaz(rok, miesiac, tryb, swieta, wolne, d2, przypiete=None,
                     bazowy=None, zamrozone_do=0, chce_pracowac=None, kor_h=None,
                     urlop_map=None, chdni_map=None, limit_s=20,
                     miesiac_poprzedni_grafik=None,
                     wymiar_h=168, wymiar_laczony_h=210):
    """
    d2: {id: {dzien(int): godziny(int)}}
    przypiete: {id: {dzien(int): "D1"|"N1"}}
    bazowy: {id: {"d01":"OFF"|"D1"|"N1"|"D2", ...}}
    kor_h: {id: int} godziny do odjęcia od celu (8*(nU+nCH))
    urlop_map: {id: int} urlop = 8*nU
    chdni_map: {id: int} liczba dni CH
    miesiac_poprzedni_grafik: {id: {"d01":"OFF"|...}} z /miesiace/{poprzedni}/opublikowany
    wymiar_h: cel obiektu 1 (domyślnie 168)
    wymiar_laczony_h: cel łączony dla Kobieta_2 (domyślnie 210)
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
    # -----------------------------------------------------------
    # TWARDE ograniczenia odpoczynku po zmianie N1 (docs/SPEC.md, Reguły biznesowe)
    # Egzekwowane bez względu na wariant grafiku (1na1/2na2/hybryda); nie są karą w funkcji celu.
    # -----------------------------------------------------------
    # Koziol (Mezczyzna_2): N1[d] => nie D1 (Obiekt 1) i nie D1 na Obiekcie 2 (D2) w dniu d+1
    for d in range(1, n):
        model.Add(g[(PRACOWNIK_KOZIOL, d, "N1")] + g[(PRACOWNIK_KOZIOL, d + 1, "D1")] <= 1)
        model.Add(g[(PRACOWNIK_KOZIOL, d, "N1")] + g[(PRACOWNIK_KOZIOL, d + 1, "D2")] <= 1)
    # Greda (Mezczyzna_3): N1[d] => nie D1 (Obiekt 1) w dniu d+1
    for d in range(1, n):
        model.Add(g[(PRACOWNIK_GREDA, d, "N1")] + g[(PRACOWNIK_GREDA, d + 1, "D1")] <= 1)
    # Kowalewski (Mezczyzna_1): N1[d] => nie D1 (Obiekt 1) w dniach d+1 oraz d+2 (oba zakazy jednocześnie)
    for d in range(1, n):
        model.Add(g[(PRACOWNIK_KOWALEWSKI, d, "N1")] + g[(PRACOWNIK_KOWALEWSKI, d + 1, "D1")] <= 1)
    for d in range(1, n - 1):
        model.Add(g[(PRACOWNIK_KOWALEWSKI, d, "N1")] + g[(PRACOWNIK_KOWALEWSKI, d + 2, "D1")] <= 1)
    # Granica miesięcy: osoby z N1 w ostatnim dniu poprzedniego miesiąca nie mogą mieć D1/D2 dnia 1
    if miesiac_poprzedni_grafik:
        ostatni_dzien_poprz = None
        # poprzedni miesiąc - liczbę dni obliczamy
        if mm := miesiac:
            prev_mm = mm - 1 if mm > 1 else 12
            prev_rok = rok if mm > 1 else rok - 1
            _, n_poprz = calendar.monthrange(prev_rok, prev_mm)
            ostatni_dzien_poprz = n_poprz
        if ostatni_dzien_poprz:
            for p in PRACOWNICY:
                kod_ostatni = miesiac_poprzedni_grafik.get(p, {}).get(klucz_dnia(ostatni_dzien_poprz))
                if kod_ostatni == "N1":
                    model.Add(g[(p, 1, "D1")] == 0)
                    model.Add(g[(p, 1, "D2")] == 0)
            # Rozszerzenie granicy miesięcy na indywidualne ograniczenia odpoczynku po N1.
            # Ograniczenie nie wygasa przy zmianie miesiąca: dane z poprzedniego miesiąca
            # (miesiac_poprzedni_grafik) egzekwują zakazy na pierwszych dniach bieżącego miesiąca.
            # Brak danych poprzedniego miesiąca = brak ograniczenia na granicy, nie wymyśla się przydziałów.
            if ostatni_dzien_poprz and n >= 2:
                kod_ostatni_map = {
                    p: miesiac_poprzedni_grafik.get(p, {}).get(klucz_dnia(ostatni_dzien_poprz))
                    for p in PRACOWNICY
                }
                for p in PRACOWNICY:
                    if kod_ostatni_map[p] == "N1":
                        # Koziol (Mezczyzna_2): dzień po N1 (d+1 = dzień 2) — brak D1 Obiektu 1 i brak D1 Obiektu 2 (D2)
                        if p == PRACOWNIK_KOZIOL:
                            model.Add(g[(p, 2, "D1")] == 0)
                            model.Add(g[(p, 2, "D2")] == 0)
                        # Kowalewski (Mezczyzna_1): dwa dni po N1 (d+2 = dzień 2) — brak D1 Obiektu 1
                        if p == PRACOWNIK_KOWALEWSKI:
                            model.Add(g[(p, 2, "D1")] == 0)
            # Kowalewski (Mezczyzna_1): N1 w przedostatnim dniu poprzedniego miesiąca ⇒
            # dwa dni po N1 przypadają na dzień 1 bieżącego miesiąca
            if ostatni_dzien_poprz >= 2:
                kod_przedostatni = miesiac_poprzedni_grafik.get(PRACOWNIK_KOWALEWSKI, {}).get(
                    klucz_dnia(ostatni_dzien_poprz - 1))
                if kod_przedostatni == "N1":
                    model.Add(g[(PRACOWNIK_KOWALEWSKI, 1, "D1")] == 0)
    # m[d] — tryb dnia dla hybrydy (wspólne dla wszystkich osób): 0 = 1/1, 1 = 2/2
    m = {}
    z_d = {}
    if tryb == "hybryda":
        for d in dni:
            m[d] = model.NewBoolVar(f"m_{d}")
        for d in range(1, n):
            z_d[d] = model.NewBoolVar(f"z_d_{d}")
            neq = model.NewBoolVar(f"neq_{d}")
            model.Add(m[d] != m[d + 1]).OnlyEnforceIf(neq)
            model.Add(m[d] == m[d + 1]).OnlyEnforceIf(neq.Not())
            model.Add(z_d[d] == neq)
        model.Add(sum(z_d[d] for d in range(1, n)) <= 2)
        kary_przelaczen = [z_d[d] * 20 for d in range(1, n)]
    else:
        kary_przelaczen = []

    kary_wspolne = []
    kary_rytmu = []
    cele1 = {}
    nadgodziny_vars = {}
    for p in PRACOWNICY:
        h_d2 = sum(d2.get(p, {}).values()) if p in LACZENI else 0
        h1 = sum((g[(p, d, "D1")] + g[(p, d, "N1")]) * 12 for d in dni)
        h2 = h_d2  # godziny Obiektu 2 (sztywne wejście z d2)

        # Cel godzinowy na Obiekcie 1 po korektach (urlop/CH)
        if p == PRACOWNIK_ANNA:
            cel1 = 0  # Anna: brak obowiązku godzinowego na Obiekcie 1
        else:
            cel1 = max(0, wymiar_h - (kor_h or {}).get(p, 0))
        cele1[p] = cel1

        # Zmienne plus/minus do obliczania odchyleń (używane dalej w max_dev)
        plus = model.NewIntVar(0, 400, f"plus_{p}")
        minus = model.NewIntVar(0, 400, f"minus_{p}")
        model.Add(h1 - cel1 == plus - minus)

        if p in PRACOWNICY_OBJ1_TYLKO:
            # Cyron, Kowalewski, Greda: TYLKO Obiekt 1, wymiar 168h, zakaz Obiektu 2
            model.Add(h1 >= cel1)
            nadgodziny = model.NewIntVar(0, 400, f"nadgodziny_{p}")
            model.Add(nadgodziny >= h1 - cel1)
            nadgodziny_vars[p] = nadgodziny
            kary_wspolne.append(nadgodziny * WAGA_NADGODZIN)
        elif p == PRACOWNIK_KOZIOL:
            # Koziol: Obiekt 1 (168h minimum) + Obiekt 2 (dodatkowy, każdego dnia).
            # Wymiar 210h to wymiar podstawowy, nie sztywny limit — nadgodziny na Obiekcie 1
            # mogą zwiększyć łączny czas pracy powyżej 210h.
            model.Add(h1 >= cel1)
            nadgodziny = model.NewIntVar(0, 400, f"nadgodziny_{p}")
            model.Add(nadgodziny >= h1 - cel1)
            nadgodziny_vars[p] = nadgodziny
            kary_wspolne.append(nadgodziny * WAGA_NADGODZIN)
        elif p == PRACOWNIK_ANNA:
            # Anna: Obiekt 2 (168h wymagane), Obiekt 1 tylko dodatkowo (weekendy/święta),
            # łącznie <= 210h, brak nadgodzin na Obiekcie 1
            model.Add(h2 >= WYMIAR_OBJ1)
            model.Add(h1 + h2 <= WYMIAR_LACZONY)
            nadgodziny_vars[p] = None
            # Miękka kara za pracę na Obiekcie 1 (minimalizuje, ale nie zabrania poza weekendami — to jest już twardo)
            kary_wspolne.append(plus * 100)
            kary_wspolne.append(minus * 100)
        else:
            nadgodziny_vars[p] = None

        # max_dev >= plus, max_dev >= minus, kara 30 * max_dev (wspólna)
        max_dev = model.NewIntVar(0, 400, f"max_dev_{p}")
        model.Add(max_dev >= plus)
        model.Add(max_dev >= minus)
        kary_wspolne.append(max_dev * 30)
        pg = {}
        for d in dni:
            pg[d] = model.NewBoolVar(f"pg_{p}_{d}")
            model.Add(pg[d] == g[(p, d, "D1")] + g[(p, d, "N1")])
        # kary rytmu zależne od trybu dnia
        if tryb == "1na1":
            for d in range(1, n):
                v = koniunkcja(model, pg[d], pg[d + 1], f"para_{p}_{d}")
                kary_rytmu.append(v * 15)
        elif tryb == "2na2":
            for d in range(1, n - 1):
                v = koniunkcja(model, koniunkcja(model, pg[d], pg[d + 1], f"t3a_{p}_{d}"), pg[d + 2], f"trojka_{p}_{d}")
                kary_rytmu.append(v * 25)
            for d in range(2, n):
                v = koniunkcja(model, koniunkcja(model, pg[d - 1].Not(), pg[d], f"poj_a_{p}_{d}"), pg[d + 1].Not(), f"poj_{p}_{d}")
                kary_rytmu.append(v * 10)
        elif tryb == "hybryda":
            for d in range(1, n):
                # para dni pracy karana 15 tylko gdy m[d]==0 (rytm 1/1 tego dnia)
                para = koniunkcja(model, pg[d], pg[d + 1], f"para_h_{p}_{d}")
                cond_para = model.NewBoolVar(f"cond_para_{p}_{d}")
                model.AddBoolAnd([para, m[d].Not()]).OnlyEnforceIf(cond_para)
                model.AddBoolOr([para.Not(), m[d]]).OnlyEnforceIf(cond_para.Not())
                kary_rytmu.append(cond_para * 15)
            for d in range(1, n - 1):
                # trójka dni pracy karana 25 gdy m[d+1]==1 (rytm 2/2 tego dnia)
                t3 = koniunkcja(model, koniunkcja(model, pg[d], pg[d + 1], f"t3a_h_{p}_{d}"), pg[d + 2], f"t3b_h_{p}_{d}")
                cond_t3 = model.NewBoolVar(f"cond_t3_{p}_{d}")
                model.AddBoolAnd([t3, m[d + 1]]).OnlyEnforceIf(cond_t3)
                model.AddBoolOr([t3.Not(), m[d + 1].Not()]).OnlyEnforceIf(cond_t3.Not())
                kary_rytmu.append(cond_t3 * 25)
            for d in range(2, n):
                # pojedynczy dzień pracy karany 10 gdy m[d]==1 (d od 2, bo pg[d-1])
                poj = koniunkcja(model, koniunkcja(model, pg[d - 1].Not(), pg[d], f"poja_h_{p}_{d}"), pg[d + 1].Not(), f"pojb_h_{p}_{d}")
                cond_poj = model.NewBoolVar(f"cond_poj_{p}_{d}")
                model.AddBoolAnd([poj, m[d]]).OnlyEnforceIf(cond_poj)
                model.AddBoolOr([poj.Not(), m[d].Not()]).OnlyEnforceIf(cond_poj.Not())
                kary_rytmu.append(cond_poj * 10)
        else:
            raise ValueError(f"Nieznany tryb grafiku: {tryb}")
        # Serie bez dnia wolnego (miękko): okno 7 dni, jeśli pracuje we wszystkich -> kara 150
        for d in range(1, n - 5):
            pracuje_wszystkie = model.NewBoolVar(f"seria7_{p}_{d}")
            warunki = [pg[dd] for dd in range(d, d + 7)]
            model.AddBoolAnd(warunki).OnlyEnforceIf(pracuje_wszystkie)
            model.AddBoolOr([w.Not() for w in warunki]).OnlyEnforceIf(pracuje_wszystkie.Not())
            kary_rytmu.append(pracuje_wszystkie * 150)
        if bazowy:
            for d in dni:
                baz_kod = bazowy[p].get(klucz_dnia(d))
                if baz_kod:
                    kary_wspolne.append(40 * (1 - g[(p, d, baz_kod)]))
            # Twarda reguła: dni zamrożone (<= zamrozone_do) muszą zgadzać się z bazowym
            if zamrozone_do > 0:
                for d in dni:
                    if d <= zamrozone_do:
                        baz_kod = bazowy[p].get(klucz_dnia(d))
                        if baz_kod:
                            model.Add(g[(p, d, baz_kod)] == 1)
        for d in chce_pracowac.get(p, []):
            if 1 <= d <= n:
                kary_wspolne.append(60 * (1 - pg[d]))

    kary_wspolne += kary_przelaczen
    model.Minimize(sum(kary_wspolne) + sum(kary_rytmu))
    limit_s_w = 25 if tryb == "hybryda" else limit_s
    solver = cp_model.CpSolver()
    solver.parameters.random_seed = 1
    solver.parameters.max_time_in_seconds = limit_s_w
    solver.parameters.num_workers = min(8, os.cpu_count() or 1)
    status = solver.Solve(model)
    optymalny = (status == cp_model.OPTIMAL)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return None

    pg_val = {}
    for p in PRACOWNICY:
        for d in dni:
            pg_val[(p, d)] = solver.Value(g[(p, d, "D1")]) + solver.Value(g[(p, d, "N1")])

    m_val = {}
    if tryb == "hybryda":
        for d in dni:
            m_val[d] = solver.Value(m[d])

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
        nadgodziny_p = max(0, o1 - cele1[p]) if p in PRACOWNICY_OBJ1 else 0
        sumy[p] = {
            "obiekt1": o1,
            "obiekt2": o2,
            "urlop": urlop,
            "chDni": chdni,
            "razem": razem,
            "cel1": cele1[p],
            "celRazem": cele1[p] + o2 + urlop,
            "nadgodziny": nadgodziny_p
        }

    koszt_wspolny = 0
    for p in PRACOWNICY:
        cel1 = cele1[p]
        o1 = sumy[p]["obiekt1"]
        if p in PRACOWNICY_OBJ1:
            # Nadgodziny na Obiekcie 1: miękka kara z wysoką wagą
            koszt_wspolny += sumy[p]["nadgodziny"] * WAGA_NADGODZIN
        else:
            # Anna: kara za odchylenie od cel1 (cel1 = 0 -> kara za każdą godzinę na Obiekcie 1)
            plus = max(0, o1 - cel1)
            minus = max(0, cel1 - o1)
            max_dev = max(plus, minus)
            koszt_wspolny += (plus + minus) * 100 + max_dev * 30
        if bazowy:
            for d in dni:
                baz_kod = bazowy[p].get(klucz_dnia(d))
                if baz_kod and grafik[p][klucz_dnia(d)] != baz_kod:
                    koszt_wspolny += 40
        for d in chce_pracowac.get(p, []):
            if 1 <= d <= n and pg_val[(p, d)] == 0:
                koszt_wspolny += 60
    if tryb == "hybryda":
        for d in range(1, n):
            if m_val[d] != m_val[d + 1]:
                koszt_wspolny += 20

    naruszenia_rytmu = 0
    for p in PRACOWNICY:
        if tryb == "1na1":
            for d in range(max(1, zamrozone_do), n):
                if d + 1 <= n and pg_val[(p, d)] == 1 and pg_val[(p, d + 1)] == 1:
                    naruszenia_rytmu += 1
        elif tryb == "2na2":
            for d in range(1, n - 1):
                if d > zamrozone_do and pg_val[(p, d)] == 1 and pg_val[(p, d + 1)] == 1 and pg_val[(p, d + 2)] == 1:
                    naruszenia_rytmu += 1
            for d in range(2, n):
                if d > zamrozone_do and pg_val[(p, d - 1)] == 0 and pg_val[(p, d)] == 1 and pg_val[(p, d + 1)] == 0:
                    naruszenia_rytmu += 1
        elif tryb == "hybryda":
            for d in range(1, n):
                if d > zamrozone_do and pg_val[(p, d)] == 1 and pg_val[(p, d + 1)] == 1 and m_val[d] == 0:
                    naruszenia_rytmu += 1
            for d in range(1, n - 1):
                if d + 1 > zamrozone_do and pg_val[(p, d)] == 1 and pg_val[(p, d + 1)] == 1 and pg_val[(p, d + 2)] == 1 and m_val[d + 1] == 1:
                    naruszenia_rytmu += 1
            for d in range(2, n):
                if d > zamrozone_do and pg_val[(p, d - 1)] == 0 and pg_val[(p, d)] == 1 and pg_val[(p, d + 1)] == 0 and m_val[d] == 1:
                    naruszenia_rytmu += 1

    koszt_calkowity = int(solver.ObjectiveValue())
    koszt_rytmu = koszt_calkowity - koszt_wspolny

    segmenty = []
    if tryb == "hybryda":
        d_start = 1
        rytm_biez = "1na1" if m_val[1] == 0 else "2na2"
        for d in range(2, n + 1):
            r = "1na1" if m_val[d] == 0 else "2na2"
            if r != rytm_biez:
                segmenty.append({"od": d_start, "do": d - 1, "rytm": rytm_biez})
                d_start = d
                rytm_biez = r
        segmenty.append({"od": d_start, "do": n, "rytm": rytm_biez})

    return {
        "grafik": grafik,
        "sumyGodzin": sumy,
        "koszt_calkowity": koszt_calkowity,
        "koszt_rytmu": koszt_rytmu,
        "koszt_wspolny": koszt_wspolny,
        "optymalny": optymalny,
        "naruszenia_rytmu": naruszenia_rytmu,
        "segmenty": segmenty
    }

# ---------------------------------------------------------------
# Główna funkcja HTTP: przelicz_grafik
# ---------------------------------------------------------------
@http(
    region="europe-west1",
    timeout_sec=180,
    memory=512,
    max_instances=1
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
    wymiar_h = int(ustawienia.get("wymiarH", 168)) if isinstance(ustawienia, dict) else 168
    wymiar_laczony_h = int(ustawienia.get("wymiarLaczonyH", 210)) if isinstance(ustawienia, dict) else 210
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
            bledy.append(f"Kod Z może być tylko dla Kobieta_2 i Mezczyzna_2, a nie dla {pid}.")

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
    # Granica miesięcy: wczytaj opublikowany grafik poprzedniego miesiąca
    # -----------------------------------------------------------
    poprzedni_grafik = None
    if mm > 1:
        prev_miesiac = f"{rok}-{mm - 1:02d}"
    else:
        prev_miesiac = f"{rok - 1}-12"
    poprz_opub = _rtdb_get(f"miesiace/{prev_miesiac}/opublikowany") or {}
    if isinstance(poprz_opub, dict) and poprz_opub.get("grafik"):
        poprzedni_grafik = poprz_opub["grafik"]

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
        limit_w = 25 if tryb_wariant == "hybryda" else 20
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
            limit_s=limit_w,
            miesiac_poprzedni_grafik=poprzedni_grafik,
            wymiar_h=wymiar_h,
            wymiar_laczony_h=wymiar_laczony_h
        )
        if wynik is None:
            return {
                "ok": False,
                "komunikat": f"Solver nie znalazł rozwiązania dla wariantu {tryb_wariant}.",
                "grafik": {},
                "sumyGodzin": {},
                "koszt_calkowity": 0,
                "koszt_rytmu": 0,
                "koszt_wspolny": 0,
                "optymalny": False,
                "naruszenia_rytmu": 0,
                "segmenty": []
            }
        return {
            "ok": True,
            "komunikat": f"Wariant {tryb_wariant} wygenerowany poprawnie.",
            "grafik": wynik["grafik"],
            "sumyGodzin": wynik["sumyGodzin"],
            "koszt_calkowity": wynik["koszt_calkowity"],
            "koszt_rytmu": wynik["koszt_rytmu"],
            "koszt_wspolny": wynik["koszt_wspolny"],
            "optymalny": wynik["optymalny"],
            "naruszenia_rytmu": wynik["naruszenia_rytmu"],
            "segmenty": wynik["segmenty"]
        }

    # Najpierw wariant dotychczas zatwierdzony
    tryb_aktualny = (opublikowany or {}).get("wariant") if typ == "zmiana" else None
    if tryb_aktualny:
        warianty[tryb_aktualny] = _rozwiaz(tryb_aktualny)
    # Pozostałe
    for tryb_wariant in WARIANTY:
        if tryb_wariant in warianty:
            continue
        warianty[tryb_wariant] = _rozwiaz(tryb_wariant)

    # auto_publikuj: wybór wariantu i publikacja
    zmieniono_system = False
    if auto_publikuj and opublikowany:
        zatwierdzony = opublikowany.get("wariant")
        wybrany = wybierz_wariant(warianty, zatwierdzony)

        # Podsumowanie przeliczenia (ok, koszt_wspolny, naruszenia_rytmu)
        przeliczenie = {}
        for w in WARIANTY:
            wd = warianty.get(w, {})
            przeliczenie[w] = {
                "ok": bool(wd.get("ok")),
                "koszt_wspolny": int(wd.get("koszt_wspolny", 0)),
                "naruszenia_rytmu": int(wd.get("naruszenia_rytmu", 0)),
            }
        przeliczenie["wybrany"] = wybrany

        if wybrany is None:
            # Żaden wariant nie ma ok:true → błąd z diagnostyką
            komunikaty = []
            for w in WARIANTY:
                wd = warianty.get(w, {})
                komunikaty.append(f"{w}: brak rozwiązania" if not wd.get("ok") else f"{w}: ok")
            # (a) kontrola obsady
            try:
                obsada = diagnostyka_niewykonalnosci(rok, mm, swieta, wolneEfektywne, d2Efektywne, przypieteEfektywne, n)
                if obsada:
                    komunikaty.append("KONTROLA OBSADY: " + "; ".join(obsada))
            except Exception as e:
                komunikaty.append(f"KONTROLA OBSADY: błąd {e}")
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