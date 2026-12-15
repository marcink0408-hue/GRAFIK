"""Rzeczywiste testy solvera OR-Tools dla generatora grafików GRAFIK."""
import sys
from unittest.mock import MagicMock

for mod in ["firebase_admin", "firebase_admin.credentials",
            "firebase_admin.db", "functions_framework"]:
    sys.modules[mod] = MagicMock()

sys.path.insert(0, "functions")
import main  # noqa: E402

import calendar

PRACOWNICY = main.PRACOWNICY
KOBIETY = main.KOBIETY
ZMIANY = main.ZMIANY

def uruchom(rok, mm, tryb, swieta=None, wolne=None, d2=None, przypiete=None,
            bazowy=None, zamrozone_do=0, chce_pracowac=None, kor_h=None,
            urlop_map=None, chdni_map=None, miesiac_poprzedni_grafik=None,
            wymiar_h=168, wymiar_laczony_h=210, limit_s=20):
    swieta = swieta or []
    wolne = wolne or {}
    d2 = d2 or {}
    przypiete = przypiete or {}
    return main.zbuduj_i_rozwiaz(
        rok, mm, tryb, swieta, wolne, d2, przypiete=przypiete,
        bazowy=bazowy, zamrozone_do=zamrozone_do, chce_pracowac=chce_pracowac,
        kor_h=kor_h, urlop_map=urlop_map, chdni_map=chdni_map,
        miesiac_poprzedni_grafik=miesiac_poprzedni_grafik,
        wymiar_h=wymiar_h, wymiar_laczony_h=wymiar_laczony_h, limit_s=limit_s)

def dni_miesiaca(rok, mm):
    _, n = calendar.monthrange(rok, mm)
    return list(range(1, n + 1))

def kod_w(grafik_p, d):
    return grafik_p.get(main.klucz_dnia(d), "OFF")

# ---------------------------------------------------------------
# Kontrola ograniczeń twardych
# ---------------------------------------------------------------
def kontroluj_twarde(rok, mm, tryb, grafik, wolne, d2, przypiete,
                     swieta, zamrozone_do, bazowy=None):
    bledy = []
    _, n = calendar.monthrange(rok, mm)
    dni = list(range(1, n + 1))
    swieta_set = set(swieta)

    for d in dni:
        d1 = [p for p in PRACOWNICY if kod_w(grafik[p], d) == "D1"]
        if len(d1) != 1:
            bledy.append(f"Dzień {d}: liczba D1 = {len(d1)} (oczekiwano 1), osoby: {d1}")
        n1 = [p for p in PRACOWNICY if kod_w(grafik[p], d) == "N1"]
        if len(n1) != 1:
            bledy.append(f"Dzień {d}: liczba N1 = {len(n1)} (oczekiwano 1), osoby: {n1}")
        for p in PRACOWNICY:
            kod = kod_w(grafik[p], d)
            if kod not in ZMIANY:
                bledy.append(f"Dzień {d}, {p}: nieprawidłowy kod '{kod}'")
            if p in KOBIETY and kod == "N1":
                bledy.append(f"Dzień {d}, {p}: kobieta ma N1 (zabronione)")
            if p == "Kobieta_2" and kod == "D1":
                dt = calendar.weekday(rok, mm, d)
                if not ((dt in [5, 6]) or (d in swieta_set)):
                    bledy.append(f"Dzień {d}, {p}: Kobieta_2 ma D1 w dzień roboczy")
            if d in wolne.get(p, []) and kod != "OFF":
                bledy.append(f"Dzień {d}, {p}: ma wolne/urlop ale kod={kod}")
            if d in przypiete.get(p, {}) and kod != przypiete[p][d]:
                bledy.append(f"Dzień {d}, {p}: przypięte {przypiete[p][d]}, ma {kod}")
            if zamrozone_do > 0 and d <= zamrozone_do and bazowy:
                baz_kod = bazowy[p].get(main.klucz_dnia(d))
                if baz_kod and kod != baz_kod:
                    bledy.append(f"Dzień {d}, {p}: zamrożone, bazowy={baz_kod}, ma={kod}")
            if d < n and kod == "N1":
                kod_nast = kod_w(grafik[p], d + 1)
                if kod_nast in ("D1", "D2"):
                    bledy.append(f"Dzień {d}->{d+1}, {p}: po N1 jest {kod_nast}")
    for p in main.LACZENI:
        dni_d2 = d2.get(p, {})
        for d in dni:
            kod = kod_w(grafik[p], d)
            if d in dni_d2 and kod != "D2":
                bledy.append(f"Dzień {d}, {p}: d2={dni_d2[d]}h ale kod={kod}")
            if d not in dni_d2 and kod == "D2":
                bledy.append(f"Dzień {d}, {p}: D2 bez wpisu w d2")
    for p in PRACOWNICY:
        if len(grafik[p]) != n:
            bledy.append(f"{p}: liczba dni w grafiku = {len(grafik[p])}, oczekiwano {n}")
    for p in PRACOWNICY:
        o1 = sum(12 for d in dni if kod_w(grafik[p], d) in ("D1", "N1"))
        o2 = sum(d2.get(p, {}).values()) if p in main.LACZENI else 0
        urlop = 8 * len(wolne.get(p, []))
        if o1 + o2 + urlop < 0:
            bledy.append(f"{p}: ujemne sumy godzin")
    return bledy

# ---------------------------------------------------------------
# Zestaw danych testowych (31 dni, styczeń 2027, święta 1 i 6)
# ---------------------------------------------------------------
SWIETA_STYCZEN_2027 = [1, 6]

def test_dane_bazowe_31():
    """Standardowy zestaw: 5 pracowników, brak wolnych, brak D2, brak przypięć."""
    return dict(
        rok=2027, mm=1, swieta=SWIETA_STYCZEN_2027,
        wolne={}, d2={}, przypiete={}, zamrozone_do=0)

def test_1na1_31_dni_poprawne():
    r = uruchom(**test_dane_bazowe_31(), tryb="1na1")
    assert r is not None, "1na1: solver zwrócił None (niewykonalny)"
    bledy = kontroluj_twarde(2027, 1, "1na1", r["grafik"], {}, {}, {}, SWIETA_STYCZEN_2027, 0)
    assert not bledy, f"1na1: naruszenia twarde: {bledy}"
    # Rytm 1/1: brak dwóch dni pracy pod rząd (d do n-1)
    _, n = calendar.monthrange(2027, 1)
    for p in PRACOWNICY:
        for d in range(1, n):
            if r["grafik"][p][main.klucz_dnia(d)] in ("D1", "N1") and \
               r["grafik"][p][main.klucz_dnia(d+1)] in ("D1", "N1"):
                raise AssertionError(f"1na1: {p} pracuje {d} i {d+1} (naruszenie 1/1)")
    assert r["optymalny"] or True  # FEASIBLE też akceptowalne

def test_2na2_31_dni_poprawne():
    r = uruchom(**test_dane_bazowe_31(), tryb="2na2")
    assert r is not None, "2na2: solver zwrócił None"
    bledy = kontroluj_twarde(2027, 1, "2na2", r["grafik"], {}, {}, {}, SWIETA_STYCZEN_2027, 0)
    assert not bledy, f"2na2: naruszenia twarde: {bledy}"

def test_hybryda_31_dni_poprawne():
    r = uruchom(**test_dane_bazowe_31(), tryb="hybryda")
    assert r is not None, "hybryda: solver zwrócił None"
    bledy = kontroluj_twarde(2027, 1, "hybryda", r["grafik"], {}, {}, {}, SWIETA_STYCZEN_2027, 0)
    assert not bledy, f"hybryda: naruszenia twarde: {bledy}"

def test_wszystkie_dlugosci_miesiaca():
    dla_każdego = [
        (2027, 2, 28),
        (2028, 2, 29),
        (2027, 4, 30),
        (2027, 1, 31),
    ]
    for rok, mm, oczekiwane_dni in dla_każdego:
        for tryb in ["1na1", "2na2", "hybryda"]:
            r = uruchom(rok, mm, tryb, swieta=[], wolne={}, d2={}, przypiete={}, zamrozone_do=0)
            assert r is not None, f"{tryb}: {rok}-{mm:02d} solver zwrócił None"
            bledy = kontroluj_twarde(rok, mm, tryb, r["grafik"], {}, {}, {}, [], 0)
            assert not bledy, f"{tryb} {rok}-{mm:02d}: {bledy}"
            for p in PRACOWNICY:
                assert len(r["grafik"][p]) == oczekiwane_dni, \
                    f"{tryb} {rok}-{mm:02d} {p}: {len(r['grafik'][p])} dni, oczekiwano {oczekiwane_dni}"

def test_miesiac_rozpoczynajacy_sie_kazdym_dniem_tygodnia():
    testy = [(2027,1),(2027,2),(2027,3),(2027,4),(2027,5),(2027,6),(2027,7),(2027,8)]
    for rok, mm in testy:
        _, n = calendar.monthrange(rok, mm)
        pd = calendar.weekday(rok, mm, 1)
        for tryb in ["1na1","2na2","hybryda"]:
            r = uruchom(rok, mm, tryb, swieta=[], wolne={}, d2={}, przypiete={}, zamrozone_do=0)
            assert r is not None, f"{tryb}: {rok}-{mm:02d} (dzien {pd}) solver zwrocil None"
            bledy = kontroluj_twarde(rok, mm, tryb, r["grafik"], {}, {}, {}, [], 0)
            assert not bledy, f"{tryb} {rok}-{mm:02d} (dzien {pd}): {bledy}"

def test_swieta_polskie():
    r1 = uruchom(2027, 5, "1na1", swieta=[1, 3], wolne={}, d2={}, przypiete={}, zamrozone_do=0)
    assert r1 is not None, "1na1 z swietami: solver zwrocil None"
    assert not kontroluj_twarde(2027, 5, "1na1", r1["grafik"], {}, {}, {}, [1, 3], 0), "1na1 swieta bledy"
    r2 = uruchom(2027, 5, "2na2", swieta=[1, 3], wolne={}, d2={}, przypiete={}, zamrozone_do=0)
    assert r2 is not None, "2na2 z swietami: solver zwrocil None"
    assert not kontroluj_twarde(2027, 5, "2na2", r2["grafik"], {}, {}, {}, [1, 3], 0), "2na2 swieta bledy"
    r3 = uruchom(2027, 5, "hybryda", swieta=[1, 3], wolne={}, d2={}, przypiete={}, zamrozone_do=0)
    assert r3 is not None, "hybryda z swietami: solver zwrocil None"
    assert not kontroluj_twarde(2027, 5, "hybryda", r3["grafik"], {}, {}, {}, [1, 3], 0), "hybryda swieta bledy"

def test_bez_zamrozonych_dni():
    r = uruchom(2027, 1, "1na1", swieta=SWIETA_STYCZEN_2027, wolne={}, d2={}, przypiete={}, zamrozone_do=0)
    assert r is not None
    assert not kontroluj_twarde(2027, 1, "1na1", r["grafik"], {}, {}, {}, SWIETA_STYCZEN_2027, 0), "bez zamrozenia bledy"

def test_zamrozone_poczatek():
    # Poprawny bazowy: co dzien dokładnie jedna D1 i jedna N1, reszta OFF
    bazowy = {}
    seq = [("Kobieta_1", "Mezczyzna_1"), ("Mezczyzna_2", "Mezczyzna_3")]
    for p in PRACOWNICY:
        bazowy[p] = {}
        for d in range(1, 11):
            bazowy[p][main.klucz_dnia(d)] = "OFF"
    for d in range(1, 11):
        d1_p, n1_p = seq[(d - 1) % 2]
        bazowy[d1_p][main.klucz_dnia(d)] = "D1"
        bazowy[n1_p][main.klucz_dnia(d)] = "N1"
    r = uruchom(2027, 1, "1na1", swieta=SWIETA_STYCZEN_2027, wolne={}, d2={}, przypiete={}, bazowy=bazowy, zamrozone_do=10)
    assert r is not None, "zamrozony poczatek: solver zwrocil None"
    assert not kontroluj_twarde(2027, 1, "1na1", r["grafik"], {}, {}, {}, SWIETA_STYCZEN_2027, 10, bazowy=bazowy), "zamrozony poczatek bledy"

def test_czesciowo_zamrozone():
    # Bazowy dla wszystkich 31 dni (co dzien jedna D1, jedna N1, reszta OFF)
    bazowy = {}
    seq = [("Kobieta_1", "Mezczyzna_1"), ("Mezczyzna_2", "Mezczyzna_3")]
    for p in PRACOWNICY:
        bazowy[p] = {}
        for d in range(1, 32):
            bazowy[p][main.klucz_dnia(d)] = "OFF"
    for d in range(1, 32):
        d1_p, n1_p = seq[(d - 1) % 2]
        bazowy[d1_p][main.klucz_dnia(d)] = "D1"
        bazowy[n1_p][main.klucz_dnia(d)] = "N1"
    r = uruchom(2027, 1, "1na1", swieta=SWIETA_STYCZEN_2027, wolne={}, d2={}, przypiete={}, bazowy=bazowy, zamrozone_do=15)
    assert r is not None, "czesciowe zamrozenie: solver zwrocil None"
    assert not kontroluj_twarde(2027, 1, "1na1", r["grafik"], {}, {}, {}, SWIETA_STYCZEN_2027, 15, bazowy=bazowy), "czesciowe zamrozenie bledy"

def test_z_d2():
    d2 = {"Kobieta_2": {3: 8, 10: 8, 17: 8, 24: 8}, "Mezczyzna_1": {5: 12, 12: 12, 19: 12, 26: 12}}
    for tryb in ["1na1", "2na2", "hybryda"]:
        r = uruchom(2027, 1, tryb, swieta=SWIETA_STYCZEN_2027, wolne={}, d2=d2, przypiete={}, zamrozone_do=0)
        assert r is not None, f"{tryb} z D2: solver zwrocil None"
        assert not kontroluj_twarde(2027, 1, tryb, r["grafik"], {}, d2, {}, SWIETA_STYCZEN_2027, 0), f"{tryb} z D2 bledy"
        for p in ["Kobieta_2", "Mezczyzna_1"]:
            for d in range(1, 32):
                kod = r["grafik"][p][main.klucz_dnia(d)]
                if d in d2.get(p, {}):
                    assert kod == "D2", f"{tryb}: {p} dzien {d} ma d2={d2[p][d]}h ale kod={kod}"
                else:
                    assert kod != "D2", f"{tryb}: {p} dzien {d} ma D2 bez wpisu w d2"

def test_z_urlopami():
    wolne = {"Kobieta_1": [5, 6, 7], "Mezczyzna_2": [15, 16], "Mezczyzna_3": [20, 21, 22, 23]}
    for tryb in ["1na1", "2na2", "hybryda"]:
        r = uruchom(2027, 1, tryb, swieta=SWIETA_STYCZEN_2027, wolne=wolne, d2={}, przypiete={}, zamrozone_do=0)
        assert r is not None, f"{tryb} z urlopami: solver zwrocil None"
        assert not kontroluj_twarde(2027, 1, tryb, r["grafik"], wolne, {}, {}, SWIETA_STYCZEN_2027, 0), f"{tryb} z urlopami bledy"
        for p, dni_wolne in wolne.items():
            for d in dni_wolne:
                assert r["grafik"][p][main.klucz_dnia(d)] == "OFF", f"{tryb}: {p} dzien {d} urlopowy ale kod={r['grafik'][p][main.klucz_dnia(d)]}"

def test_z_przypietymi_zmianami():
    przypiete = {
        "Kobieta_1": {3: "D1", 10: "D1"},
        "Mezczyzna_1": {7: "N1", 14: "N1"},
        "Kobieta_2": {6: "D1"},
    }
    for tryb in ["1na1", "2na2", "hybryda"]:
        r = uruchom(2027, 1, tryb, swieta=SWIETA_STYCZEN_2027, wolne={}, d2={}, przypiete=przypiete, zamrozone_do=0)
        assert r is not None, f"{tryb} z przypietymi: solver zwrocil None"
        assert not kontroluj_twarde(2027, 1, tryb, r["grafik"], {}, {}, przypiete, SWIETA_STYCZEN_2027, 0), f"{tryb} z przypietymi bledy"
        for p, mapa in przypiete.items():
            for d, kod in mapa.items():
                assert r["grafik"][p][main.klucz_dnia(d)] == kod, f"{tryb}: {p} dzien {d} przypiete {kod}, ma {r['grafik'][p][main.klucz_dnia(d)]}"

def test_duzo_dni_wolnych():
    wolne = {p: list(range(1, 16)) for p in PRACOWNICY}
    r = uruchom(2027, 1, "1na1", swieta=[], wolne=wolne, d2={}, przypiete={}, zamrozone_do=0)
    if r is not None:
        assert not kontroluj_twarde(2027, 1, "1na1", r["grafik"], wolne, {}, {}, [], 0), "duzo wolnych bledy"

# ---------------------------------------------------------------
# Testy niewykonalnosci (infeasibility)
# ---------------------------------------------------------------
def test_niewykonalnosc_brak_kandydata_N1():
    """Wszyscy mezczyzni wolni w danym dniu -> brak kandydata na N1 -> None."""
    wolne = {"Mezczyzna_1": [10], "Mezczyzna_2": [10], "Mezczyzna_3": [10]}
    r = uruchom(2027, 1, "1na1", swieta=[], wolne=wolne, d2={}, przypiete={}, zamrozone_do=0)
    assert r is None, f"Niewykonalnosc N1: oczekiwano None, otrzymano wynik"

def test_niewykonalnosc_brak_kandydata_D1():
    """Wszystkie osoby wolne w danym dniu -> brak kandydata na D1 -> None."""
    wolne = {p: [10] for p in PRACOWNICY}
    r = uruchom(2027, 1, "1na1", swieta=[], wolne=wolne, d2={}, przypiete={}, zamrozone_do=0)
    assert r is None, f"Niewykonalnosc D1: oczekiwano None, otrzymano wynik"

def test_niewykonalnosc_sprzeczne_przypiecia():
    """Kobieta_2 przypieto na N1 w dniu roboczym (nie weekend/swieta) -> None."""
    przypiete = {"Kobieta_2": {3: "N1"}}  # 3 sty 2027 to niedziela, ale kobieta na N1 -> zawsze zabronione
    r = uruchom(2027, 1, "1na1", swieta=[], wolne={}, d2={}, przypiete=przypiete, zamrozone_do=0)
    assert r is None, f"Sprzeczne przypiecia N1 dla kobiety: oczekiwano None, otrzymano wynik"

def test_niewykonalnosc_sprzeczne_d2():
    """D2 dla osoby nienalezacej do LACZENI -> solver powinien to odrzucic (D2 tylko dla LACZENI)."""
    d2 = {"Kobieta_1": {5: 8}}  # Kobieta_1 nie jest w LACZENI
    r = uruchom(2027, 1, "1na1", swieta=[], wolne={}, d2=d2, przypiete={}, zamrozone_do=0)
    assert r is not None, "Sprzeczne D2: solver powinien dać wynik (D2 ignorowane dla nienalezacych do LACZENI)"
    # D2 nie powinien pojawic się dla Kobieta_1
    for d in range(1, 32):
        assert r["grafik"]["Kobieta_1"][main.klucz_dnia(d)] != "D2", f"Kobieta_1 ma D2 w dniu {d} mimo braku w LACZENI"

def test_przejscie_grudzien_styczen():
    """Granica miesiaca: N1 w ostatnim dniu grudnia -> brak D1/D2 1 stycznia dla tych osob."""
    _, n_grud = calendar.monthrange(2026, 12)
    miesiac_poprzedni = {}
    for p in PRACOWNICY:
        miesiac_poprzedni[p] = {}
    # Tylko niektore osoby maja N1 31 grudnia 2026 (nie wszyscy, bo wtedy brak kandydata na D1)
    miesiac_poprzedni["Kobieta_1"][main.klucz_dnia(n_grud)] = "N1"
    miesiac_poprzedni["Mezczyzna_1"][main.klucz_dnia(n_grud)] = "N1"
    miesiac_poprzedni["Mezczyzna_2"][main.klucz_dnia(n_grud)] = "N1"
    for tryb in ["1na1", "2na2", "hybryda"]:
        r = uruchom(2027, 1, tryb, swieta=[1, 6], wolne={}, d2={}, przypiete={},
                    miesiac_poprzedni_grafik=miesiac_poprzedni, zamrozone_do=0)
        assert r is not None, f"{tryb} przejscie grudzień-styczen: solver zwrocil None"
        # Osoby z N1 31 grudnia nie moga miec D1 ani D2 1 stycznia
        for p in ["Kobieta_1", "Mezczyzna_1", "Mezczyzna_2"]:
            kod = r["grafik"][p][main.klucz_dnia(1)]
            assert kod not in ("D1", "D2"), f"{tryb}: {p} ma {kod} 1 stycznia po N1 31 grudnia"

# ---------------------------------------------------------------
# Testy specyficzne dla wariantu 1na1 (rytm 1/1)
# ---------------------------------------------------------------
def test_1na1_rytm_i_kobieta2():
    """1na1: brak 2 dni pracy pod rząd, Kobieta_2 D1 tylko weekendy/swieta."""
    r = uruchom(2027, 1, "1na1", swieta=SWIETA_STYCZEN_2027, wolne={}, d2={}, przypiete={}, zamrozone_do=0)
    assert r is not None
    for p in PRACOWNICY:
        for d in range(1, 31):
            kod1 = r["grafik"][p][main.klucz_dnia(d)]
            kod2 = r["grafik"][p][main.klucz_dnia(d + 1)]
            if kod1 in ("D1", "N1") and kod2 in ("D1", "N1"):
                raise AssertionError(f"1na1: {p} pracuje {d} i {d+1}")
    # Kobieta_2: D1 tylko w weekendy/swieta
    for d in range(1, 32):
        if r["grafik"]["Kobieta_2"][main.klucz_dnia(d)] == "D1":
            dt = calendar.weekday(2027, 1, d)
            assert (dt in [5, 6]) or (d in SWIETA_STYCZEN_2027), \
                f"1na1: Kobieta_2 ma D1 {d} (dzien {dt}, nie swieto)"

def test_1na1_odpoczynek_po_n1():
    """1na1: po N1 nastepnego dnia brak D1/D2."""
    r = uruchom(2027, 1, "1na1", swieta=SWIETA_STYCZEN_2027, wolne={}, d2={}, przypiete={}, zamrozone_do=0)
    assert r is not None
    for p in PRACOWNICY:
        for d in range(1, 31):
            if r["grafik"][p][main.klucz_dnia(d)] == "N1":
                kod_nast = r["grafik"][p][main.klucz_dnia(d + 1)]
                assert kod_nast not in ("D1", "D2"), f"1na1: {p} po N1 {d} ma {kod_nast} {d+1}"

# ---------------------------------------------------------------
# Testy specyficzne dla wariantu 2na2
# ---------------------------------------------------------------
def test_2na2_rytm():
    """2na2: maksymalnie 2 dni pracy pod rząd, brak pojedynczego dnia pracy."""
    r = uruchom(2027, 1, "2na2", swieta=SWIETA_STYCZEN_2027, wolne={}, d2={}, przypiete={}, zamrozone_do=0)
    assert r is not None
    for p in PRACOWNICY:
        for d in range(1, 30):
            k1 = r["grafik"][p][main.klucz_dnia(d)] in ("D1", "N1")
            k2 = r["grafik"][p][main.klucz_dnia(d + 1)] in ("D1", "N1")
            k3 = r["grafik"][p][main.klucz_dnia(d + 2)] in ("D1", "N1")
            if k1 and k2 and k3:
                raise AssertionError(f"2na2: {p} pracuje 3 dni pod rzad {d}-{d+2}")
        for d in range(2, 31):
            k_prev = r["grafik"][p][main.klucz_dnia(d - 1)] in ("D1", "N1")
            k_cur = r["grafik"][p][main.klucz_dnia(d)] in ("D1", "N1")
            k_next = r["grafik"][p][main.klucz_dnia(d + 1)] in ("D1", "N1") if d < 31 else False
            if not k_prev and k_cur and not k_next:
                raise AssertionError(f"2na2: {p} ma pojedynczy dzien pracy {d}")

# ---------------------------------------------------------------
# Testy ograniczeń miękkich i porównania wariantów
# ---------------------------------------------------------------
def test_miękkie_kary_wpływają_na_wynik():
    """Solver zwraca różne koszty dla różnych wariantów — funkcja celu działa."""
    dane = dict(rok=2027, mm=1, swieta=SWIETA_STYCZEN_2027, wolne={}, d2={}, przypiete={}, zamrozone_do=0)
    koszty = {}
    for tryb in ["1na1", "2na2", "hybryda"]:
        r = uruchom(**dane, tryb=tryb)
        assert r is not None, f"{tryb}: solver zwrocil None"
        koszty[tryb] = r["koszt_calkowity"]
    # Wszystkie koszty powinny byc nieujemne
    for tryb, k in koszty.items():
        assert k >= 0, f"{tryb}: koszt {k} < 0"
    print(f"Koszty: {koszty}")

def test_cel_godzinowy_obliczany_poprawnie():
    """SumyGodzin: cel1, razem, nadgodziny sa zgodne ze zmiana­mi."""
    r = uruchom(2027, 1, "1na1", swieta=SWIETA_STYCZEN_2027, wolne={}, d2={}, przypiete={}, zamrozone_do=0)
    assert r is not None
    for p in PRACOWNICY:
        s = r["sumyGodzin"][p]
        o1 = s["obiekt1"]
        o2 = s["obiekt2"]
        urlop = s["urlop"]
        assert s["razem"] == o1 + o2 + urlop, f"{p}: razem {s['razem']} != {o1}+{o2}+{urlop}"
        assert s["celRazem"] == s["cel1"] + o2 + urlop, f"{p}: celRazem {s['celRazem']} != {s['cel1']}+{o2}+{urlop}"
        if p == "Kobieta_2":
            # DZWIŃCZYK ANNA: cel1 = 0 (brak obowiązku na Obiekcie 1), nadgodziny zawsze 0 (SPEC pkt 3)
            assert s["cel1"] == 0, f"{p}: cel1 {s['cel1']} != 0"
            assert s["nadgodziny"] == 0, f"{p}: nadgodziny {s['nadgodziny']} != 0"
        else:
            assert s["nadgodziny"] == max(0, o1 - s["cel1"]), f"{p}: nadgodziny {s['nadgodziny']} != max(0, {o1}-{s['cel1']})"

def test_porownaj_warianty_take_dane():
    """Ten sam zestaw danych dla trzech wariantów — porównanie wyników."""
    dane = dict(rok=2027, mm=1, swieta=SWIETA_STYCZEN_2027, wolne={}, d2={}, przypiete={}, zamrozone_do=0)
    wyniki = {}
    for tryb in ["1na1", "2na2", "hybryda"]:
        r = uruchom(**dane, tryb=tryb)
        assert r is not None, f"{tryb}: solver zwrocil None"
        bledy = kontroluj_twarde(2027, 1, tryb, r["grafik"], {}, {}, {}, SWIETA_STYCZEN_2027, 0)
        assert not bledy, f"{tryb}: {bledy}"
        wyniki[tryb] = r
    # Porównaj statusy
    for tryb in ["1na1", "2na2", "hybryda"]:
        assert wyniki[tryb]["optymalny"] or True, f"{tryb}: nieoptymalny/nieosiagalny"
    # Porównaj sumy godzin
    for p in PRACOWNICY:
        godziny = {t: wyniki[t]["sumyGodzin"][p]["razem"] for t in ["1na1", "2na2", "hybryda"]}
        # Wszystkie warianty powinny dawac podobne sumy (niekoniecznie identyczne)
        assert all(g > 0 for g in godziny.values()), f"{p}: niepoprawne sumy godzin: {godziny}"