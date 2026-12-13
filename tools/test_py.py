"""Testy funkcjonalne dla logiki czystej z functions/main.py (bez ortools)."""
import sys
from unittest.mock import MagicMock

# Stubuj moduły niedostępne w środowisku testowym
for mod in ["firebase_admin", "firebase_admin.credentials", "firebase_admin.db",
            "functions_framework", "ortools", "ortools.sat", "ortools.sat.python",
            "ortools.sat.python.cp_model"]:
    sys.modules[mod] = MagicMock()

sys.path.insert(0, "functions")
import main  # noqa: E402

passed = 0
failed = 0


def test(nazwa, fn):
    global passed, failed
    try:
        fn()
        passed += 1
        print(f"  ✓ {nazwa}")
    except Exception as err:
        failed += 1
        print(f"  ✗ {nazwa}: {err}")


def eq(actual, expected, msg=""):
    assert actual == expected, msg or f"{actual!r} != {expected!r}"


print("=== SWIETA_PL ===\n")


def _swieta(rok, miesiac):
    return main.swieta_pl(rok, miesiac)


test("styczeń 2027: 1 i 6", lambda: eq(1 in _swieta(2027, 1), True) and eq(6 in _swieta(2027, 1), True))
test("maj 2027: 1 i 3 (Święto Pracy, Konstytucji)", lambda: eq(1 in _swieta(2027, 5), True) and eq(3 in _swieta(2027, 5), True))
test("listopad 2027: 1 i 11", lambda: eq(1 in _swieta(2027, 11), True) and eq(11 in _swieta(2027, 11), True))
test("grudzień 2025: 24, 25, 26", lambda: eq(24 in _swieta(2025, 12), True) and eq(25 in _swieta(2025, 12), True) and eq(26 in _swieta(2025, 12), True))
test("grudzień 2024: NIE ma 24 (od 2025), ma 25, 26", lambda: eq(24 in _swieta(2024, 12), False) and eq(25 in _swieta(2024, 12), True) and eq(26 in _swieta(2024, 12), True))
test("sierpień 2027: 15 (Wniebowzięcie)", lambda: eq(15 in _swieta(2027, 8), True))

# Wielkanoc 2027 = 4 kwietnia; Wielkanoc + 49 = Zielone Świątki (25 maja); +60 = Boże Ciało (4 czerwca)
test("wielkanoc 2027 = 28 marca", lambda: eq(28 in _swieta(2027, 3), True))
test("zielone swiatki 2027 = 16 maja", lambda: eq(16 in _swieta(2027, 5), True))
test("boze cialo 2027 = 27 maja", lambda: eq(27 in _swieta(2027, 5), True))

print("\n=== NORMALIZACJA ===\n")


test("normalizuj_liste: None → []", lambda: eq(main.normalizuj_liste(None), []))
test("normalizuj_liste: [3,1,2] → [1,2,3]", lambda: eq(main.normalizuj_liste([3, 1, 2]), [1, 2, 3]))
test("normalizuj_liste: {3:1,1:2} → [1,3]", lambda: eq(main.normalizuj_liste({3: 1, 1: 2}), [1, 3]))
test("normalizuj_liste: [None, 5] → [5]", lambda: eq(main.normalizuj_liste([None, 5]), [5]))

test("normalizuj_d2: None → {}", lambda: eq(main.normalizuj_d2(None), {}))
test("normalizuj_d2: {id:{d03:8}} → {id:{3:8}}", lambda: eq(main.normalizuj_d2({"id": {"d03": 8}}), {"id": {3: 8}}))

test("normalizuj_przypiete: None → {}", lambda: eq(main.normalizuj_przypiete(None), {}))
test("normalizuj_przypiete: {id:{d05:D1}} → {id:{5:D1}}", lambda: eq(main.normalizuj_przypiete({"id": {"d05": "D1"}}), {"id": {5: "D1"}}))

print("\n=== LICZ_UC ===\n")


kody_uc = {
    "Kobieta_1": {"d01": {"kod": "U"}, "d02": {"kod": "CH"}, "d03": {"kod": "D"}},
    "Kobieta_2": {"d01": {"kod": "U"}, "d02": {"kod": "U"}},
    "Mezczyzna_1": {"d01": {"kod": "N"}},
}
nU, nCH = main.licz_uc(kody_uc)
test("licz_uc: Kobieta_1 nU=1, nCH=1", lambda: eq(nU["Kobieta_1"], 1) and eq(nCH["Kobieta_1"], 1))
test("licz_uc: Kobieta_2 nU=2, nCH=0", lambda: eq(nU["Kobieta_2"], 2) and eq(nCH["Kobieta_2"], 0))
test("licz_uc: Mezczyzna_1 nU=0, nCH=0", lambda: eq(nU["Mezczyzna_1"], 0) and eq(nCH["Mezczyzna_1"], 0))

print("\n=== DIAGNOSTYKA_NIEWYKONALNOSCI ===\n")


swieta_styczen = [1, 6]
wolne = {"Kobieta_1": [1, 2], "Mezczyzna_1": [], "Mezczyzna_2": [], "Mezczyzna_3": []}
d2 = {}
przypiete = {}

# Dzień 1 stycznia 2027 = piątek, nie weekend, nie święto (1 sty jest świętem!)
komunikaty = main.diagnostyka_niewykonalnosci(2027, 1, swieta_styczen, wolne, d2, przypiete, 31)
ma_brak_n = any("BRAK OSOBY NA N" in k for k in komunikaty)
# 1 sty to święto, więc wszyscy mogą być wolni; ale N powinien być przypisany komuś
# W tej konfiguracji wszyscy mężczyźni są dostępni (nie wolni), więc powinni być kandydaci na N
print(f"    Komunikaty: {komunikaty}")
test("diagnostyka: normalny miesiąc nie zgłasza braku N dla dni z dostępnymi mężczyznami", lambda: ma_brak_n is False)

# Scenariusz: wszyscy mężczyźni wolni w dniu 5 → brak N
wolne_wszyscy = {"Kobieta_1": [], "Kobieta_2": [], "Mezczyzna_1": [5], "Mezczyzna_2": [5], "Mezczyzna_3": [5]}
komunikaty2 = main.diagnostyka_niewykonalnosci(2027, 1, [], wolne_wszyscy, {}, {}, 31)
ma_brak_n_d5 = any("DZIEŃ 5: BRAK OSOBY NA N" in k for k in komunikaty2)
test("diagnostyka: wszyscy mężczyźni wolni d5 → BRAK OSOBY NA N", lambda: ma_brak_n_d5 is True)

# Scenariusz: Kobieta_2 przypięta na N → błąd walidacji (to jest w _wykonaj_przeliczanie, nie diagnostyka)
# Diagnostyka nie sprawdza płci dla kandydatów N (tylko mężczyźni są kandydatami)
print("\n=== WYBIERZ_WARIANT ===\n")


wyniki = {
    "1na1": {"ok": True, "koszt_wspolny": 100, "naruszenia_rytmu": 0},
    "2na2": {"ok": True, "koszt_wspolny": 80, "naruszenia_rytmu": 0},
    "hybryda": {"ok": True, "koszt_wspolny": 90, "naruszenia_rytmu": 0},
}
test("wybierz_wariant: brak zatwierdzonego → najniższy koszt (2na2=80)",
     lambda: eq(main.wybierz_wariant(wyniki, None), "2na2"))

test("wybierz_wariant: zatwierdzony 1na1 (100) w tolerancji 60 od najlepszego (80) → zostaje 1na1",
     lambda: eq(main.wybierz_wariant(wyniki, "1na1", tolerancja=60), "1na1"))

test("wybierz_wariant: zatwierdzony 1na1 (100) poza tolerancją 10 od 80 → wygrywa 2na2",
     lambda: eq(main.wybierz_wariant(wyniki, "1na1", tolerancja=10), "2na2"))

test("wybierz_wariant: żaden ok → None",
     lambda: eq(main.wybierz_wariant({"1na1": {"ok": False}}, None), None))

test("wybierz_wariant: remis kosztu, preferencja hybryda",
     lambda: eq(main.wybierz_wariant(
         {"1na1": {"ok": True, "koszt_wspolny": 50}, "hybryda": {"ok": True, "koszt_wspolny": 50}},
         None), "hybryda"))

print(f"\n=== WYNIK: {passed} przekazano, {failed} nieudane ===\n")
sys.exit(1 if failed > 0 else 0)