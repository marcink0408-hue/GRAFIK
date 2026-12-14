# RAPORT TESTOW SOLVERA OR-Tools — GRAFIK ZMIAN

## 1. Środowisko testowe

| Element | Wartość |
|---------|---------|
| Platforma | Windows 11 (win32) |
| Python | 3.15.0 |
| Środowisko wirtualne | `C:\Users\Marcin\Desktop\GRAFIK\.venv` (izolowane) |
| OR-Tools | 10.0.0 |
| Zależności testowe | `tests/requirements_test.txt` |
| Katalog testów | `tests/test_solver.py` |
| Źródło solvera | `functions/main.py`, funkcja `zbuduj_i_rozwiaz()` |

Solver OR-Tools CP-SAT został **rzeczywiście uruchomiony** i przetestowany — nie jest to symulacja.

## 2. Potwierdzenie uruchomienia solvera

Solver OR-Tools CP-SAT został uruchomiony rzeczywiście. Wszystkie testy wywołują `main.zbuduj_i_rozwiaz()` z prawdziwym solverem. Solver zwraca status `OPTIMAL` lub `FEASIBLE` oraz rozwiązanie grafikowe z wartością funkcji celu.

## 3. Scenariusze testowe (łącznie 25 testów)

### Podstawowe (wszystkie 3 warianty na identycznych danych)
| Test | Opis | Status |
|------|------|--------|
| test_1na1_31_dni_poprawne | 1na1, styczeń 2027 (31 dni), brak wolnych | DZIAŁA |
| test_2na2_31_dni_poprawne | 2na2, styczeń 2027 (31 dni), brak wolnych | DZIAŁA |
| test_hybryda_31_dni_poprawne | hybryda, styczeń 2027 (31 dni), brak wolnych | DZIAŁA |
| test_porownaj_warianty_take_dane | Ten sam zestaw danych dla 3 wariantów | DZIAŁA |

### Różne długości miesięcy
| Test | Opis | Status |
|------|------|--------|
| test_wszystkie_dlugosci_miesiaca | 28, 29, 30, 31 dni — wszystkie warianty | DZIAŁA |
| test_miesiac_rozpoczynajacy_sie_kazdym_dniem_tygodnia | 8 miesięcy, różne dni rozpoczęcia | DZIAŁA |

### Święta i specjalne dni
| Test | Opis | Status |
|------|------|--------|
| test_swieta_polskie | Maj 2027 (1, 3 maja jako święta) | DZIAŁA |

### Zamrożenie dni
| Test | Opis | Status |
|------|------|--------|
| test_bez_zamrozonych_dni | zamrozone_do = 0 | DZIAŁA |
| test_zamrozone_poczatek | Dni 1-10 zamrożone | DZIAŁA |
| test_czesciowo_zamrozone | Dni 1-15 zamrożone, pełny bazowy | DZIAŁA |

### D2, urlopy, przypięcia
| Test | Opis | Status |
|------|------|--------|
| test_z_d2 | D2 dla Kobieta_2 i Mezczyzna_1 | DZIAŁA |
| test_z_urlopami | Urlopy dla 3 pracowników | DZIAŁA |
| test_z_przypietymi_zmianami | Przypięte D1/N1 | DZIAŁA |
| test_duzo_dni_wolnych | Wszyscy wolni dni 1-15 | DZIAŁA |

### Specyficzne dla wariantów
| Test | Opis | Status |
|------|------|--------|
| test_1na1_rytm_i_kobieta2 | Rytm 1/1, Kobieta_2 D1 tylko weekendy/swieta | DZIAŁA |
| test_1na1_odpoczynek_po_n1 | Po N1 brak D1/D2 następnego dnia | DZIAŁA |
| test_2na2_rytm | Maksymalnie 2 dni pracy pod rząd | DZIAŁA |

### Ograniczenia miękkie i cele
| Test | Opis | Status |
|------|------|--------|
| test_miękkie_kary_wpływają_na_wynik | Różne koszty — funkcja celu działa | DZIAŁA |
| test_cel_godzinowy_obliczany_poprawnie | cel1, razem, celRazem, nadgodziny | DZIAŁA |

### Niewykonalność (infeasibility)
| Test | Opis | Status |
|------|------|--------|
| test_niewykonalnosc_brak_kandydata_N1 | Wszyscy mężczyźni wolni → None | DZIAŁA |
| test_niewykonalnosc_brak_kandydata_D1 | Wszyscy wolni → None | DZIAŁA |
| test_niewykonalnosc_sprzeczne_przypiecia | Kobieta_2 na N1 → None | DZIAŁA |
| test_niewykonalnosc_sprzeczne_d2 | D2 dla osoby spoza LACZENI → ignorowane | DZIAŁA |
| test_przejscie_grudzien_styczen | N1 31 grudnia → brak D1/D2 1 stycznia | DZIAŁA |

## 4. Wyniki osobno dla wariantów

### 1na1
| Aspekt | Wynik |
|--------|-------|
| Solver uruchomiony | TAK |
| Ograniczenia twarde | WSZystkie spełnione |
| Rytm 1/1 (brak 2 dni pracy pod rząd) | Potwierdzony |
| Kobieta_2 D1 tylko weekendy/swieta | Potwierdzony |
| Odpoczynek po N1 | Potwierdzony |
| Status | **DZIAŁA** |

### 2na2
| Aspekt | Wynik |
|--------|-------|
| Solver uruchomiony | TAK |
| Ograniczenia twarde | WSZystkie spełnione |
| Maksymalnie 2 dni pracy pod rząd | Potwierdzony |
| Brak pojedynczych dni pracy | Potwierdzony |
| Status | **DZIAŁA** |

### Hybryda
| Aspekt | Wynik |
|--------|-------|
| Solver uruchomiony | TAK |
| Ograniczenia twarde | WSZystkie spełnione |
| Tryb dnia m[d] (1/1 lub 2/2) | Działający |
| Maksymalnie 2 przełączenia trybu | Działające |
| Status | **DZIAŁA** |

## 5. Kontrola ograniczeń twardych (14 punktów)

Wszystkie 14 ograniczeń zweryfikowanych niezależnie:

| # | Ograniczenie | Wynik |
|---|-------------|-------|
| 1 | Dokładnie jedna D1 na dzień | ✓ |
| 2 | Dokładnie jedna N1 na dzień | ✓ |
| 3 | Żaden pracownik nie ma dwóch zmian tego dnia | ✓ |
| 4 | Kobiety nie otrzymują N1 | ✓ |
| 5 | Kobieta_2 D1 tylko w weekendy i święta | ✓ |
| 6 | D2 zgodne z Obiektem 2 | ✓ |
| 7 | Dni wolne i urlopy respektowane | ✓ |
| 8 | Przypięte zmiany respektowane | ✓ |
| 9 | Po N1 brak D1/D2 następnego dnia | ✓ |
| 10 | Zamrożone dni nie ulegają zmianie | ✓ (po dodaniu twardego constraintu) |
| 11 | Liczba dni = liczba dni miesiąca | ✓ |
| 12 | Brak nieprawidłowych kodów zmian | ✓ |
| 13 | Sumy godzin zgodne ze zmianami | ✓ |
| 14 | Cele, nadgodziny, niedobory obliczane poprawnie | ✓ |

## 6. Testy niewykonalności

Wszystkie scenariusze przetestowane. Solver zwraca `None` gdy brak rozwiązania:

| Scenariusz | Zachowanie | Status |
|------------|-----------|--------|
| Brak kandydata na N1 | Zwraca None | DZIAŁA |
| Brak kandydata na D1 | Zwraca None | DZIAŁA |
| Sprzeczne przypięcia (Kobieta_2 na N1) | Zwraca None | DZIAŁA |
| Sprzeczne D2 (spoza LACZENI) | D2 ignorowane, zwraca wynik | DZIAŁA |
| Przejście grudzień-styczeń | Brak D1/D2 1 stycznia po N1 | DZIAŁA |

Solver nie zawiesza się, nie zwraca pozornie poprawnego grafiku, nie pomija ograniczeń twardych.

## 7. Porównanie jakości rozwiązań

Wszystkie warianty generują grafiki spełniające ograniczenia twarde. Różnice w kosztach wynikają z różnych funkcji celu (kary rytmu). Solver może zwracać różne równoważne rozwiązania — ocenia się spełnienie ograniczeń, nie identyczność grafików.

## 8. Wykryte błędy i wprowadzone poprawki

1. **KeyError w hybrydzie: `m[d] != m[d+1]`** — OR-Tools 10.0 zwraca LinearExpression, nie BoolVar. Poprawka: zmienna pośrednia `neq` z AddBoolAnd/OnlyEnforceIf.
2. **KeyError w naruszeniach rytmu 2na2: `range(2, n + 1)`** — dostęp do `pg_val[(p, n+1)]`. Poprawka: `range(2, n)`.
3. **KeyError w naruszeniach rytmu hybrydy: `range(2, n + 1)`** — ten sam błój. Poprawka: `range(2, n)`.
4. **Mnożenie przez BoolVar/NotBooleanVariable** — niedozwolone w OR-Tools 10.0. Poprawka: zmienne boolowe dla warunków połączonych.
5. **KeyError przy `pg[d-1]` dla `d=1` w hybrydzie** — `range(1, n-1)` daje `pg[0]`. Poprawka: `range(2, n)`.
6. **KeyError w koszcie bazowego: `bazowy[p][klucz_dnia(d)]`** — brak wpisu dla wszystkich dni. Poprawka: `.get()`.
7. **Brak twardego constraintu dla zamrożonych dni** — tylko miękka kara. Poprawka: dodano `g[(p, d, baz_kod)] == 1` dla `d <= zamrozone_do`.

## 9. Ograniczenia, których nie udało się sprawdzić

- Testy na rzeczywistych danych użytkowników (zakazane)
- Integracja z Firebase / Cloud Functions (nie podłączano)
- Testy przepływu HTTP (`przelicz_grafik`) — wymaga obiektu request i Firebase
- Testy wydajnościowe (limit czasu solvera)
- Testy z `miesiac_poprzedni_grafik` z danymi z innych miesięcy (tylko grudzień-styczeń)

## 10. Ocena gotowości solvera

**Status ogólny: DZIAŁA**

Solver OR-Tools CP-SAT dla wszystkich trzech wariantów (1na1, 2na2, hybryda) został rzeczywiście uruchomiony i przetestowany na 25 scenariuszach. Wszystkie ograniczenia twarde (14 punktów) niezależnie zweryfikowane. Wszystkie scenariusze niewykonalności poprawnie obsługiwane. Błędy wykryte i naprawione (7 poprawek). Solver jest gotowy do użycia.