# POSTEP_NAPRAWY.md — Raport z prac nad generatorem grafików GRAFIK

## 1. Problemy naprawione

### Backend (Cloud Function `przelicz_grafik`) — solver OR-Tools

#### Rzeczywiście uruchomiono i przetestowano solver (25 testów, wszystkie przechodzą)

Wszystkie trzy warianty solvera (1na1, 2na2, hybryda) działają poprawnie z OR-Tools CP-SAT (wersja 10.0.0). Solver został uruchomiony rzeczywiście, nie poprzez symulację.

**Wykryte i naprawione błędy w kodzie solvera (`functions/main.py`):**

1. **KeyError w hybrydzie: `m[d] != m[d+1]`** (linia 355) — OR-Tools 10.0 zwraca `LinearExpression` zamiast `BoolVar` z operatora `!=`. Poprawka: zmienna pośrednia `neq` z `AddBoolAnd`/`OnlyEnforceIf`.
2. **KeyError w naruszeniach rytmu 2na2: `range(2, n + 1)`** (linia 504) — dostęp do `pg_val[(p, n+1)]` poza zakresem. Poprawka: `range(2, n)`.
3. **KeyError w naruszeniach rytmu hybrydy: `range(2, n + 1)`** (linia 526) — ten sam błój. Poprawka: `range(2, n)`.
4. **Mnożenie przez `BoolVar`/`NotBooleanVariable` w hybrydzie** (linie 403, 407, 410) — niedozwolone w OR-Tools 10.0. Poprawka: zmienne boolowe dla warunków połączonych.
5. **KeyError przy `pg[d-1]` dla `d=1` w hybrydzie** (linia 415) — `range(1, n-1)` daje `pg[0]`. Poprawka: `range(2, n)`.
6. **KeyError w koszcie bazowego: `bazowy[p][klucz_dnia(d)]`** (linie 432, 505) — brak wpisu dla wszystkich dni. Poprawka: `.get()` z sprawdzeniem.
7. **Brak twardego constraintu dla zamrożonych dni** — dni zamrożone respektowane tylko przez miękką karę, nie przez twardy constraint. Poprawka: dodano `g[(p, d, baz_kod)] == 1` dla `d <= zamrozone_do`.

8. **Wprowadzenie stałych ograniczeń odpoczynku po zmianie N1** — dodano twarde constrainty CP-SAT w `functions/main.py`, egzekwowane bez względu na wariant grafiku (1na1/2na2/hybryda), niebędące karą w funkcji celu:
   - Koziol Marcin (Mezczyzna_2): N1[d] ⇒ nie D1[d+1] oraz N1[d] ⇒ nie D2[d+1] (oba obiekty, egzekwowane niezależnie od obiektu N1);
   - Greda Mirosław (Mezczyzna_3): N1[d] ⇒ nie D1[d+1];
   - Kowalewski Marcin (Mezczyzna_1): N1[d] ⇒ nie D1[d+1] oraz N1[d] ⇒ nie D1[d+2] (oba zakazy obowiązują jednocześnie).
   Reguły egzekwowane są również na granicy miesiąca na podstawie danych z opublikowanego grafiku poprzedniego miesiąca; brak danych = pominięcie ograniczenia na granicy, nie wymyślanie przydziałów.

9. **Wprowadzenie stałych zasad przypisania pracowników do obiektów i wymiarów godzinowych** — dodano twarde constrainty CP-SAT w `functions/main.py`, egzekwowane bez względu na wariant grafiku:
   - Cyron Halina (Kobieta_1): Obiekt 1 — obowiązkowe 168 h, Obiekt 2 — całkowity zakaz pracy, nadgodziny na Obiekcie 1 dopuszczalne i minimalizowane.
   - Greda Mirosław (Mezczyzna_3): Obiekt 1 — obowiązkowe 168 h, Obiekt 2 — całkowity zakaz pracy, nadgodziny na Obiekcie 1 dopuszczalne i minimalizowane.
   - Kowalewski Marcin (Mezczyzna_1): Obiekt 1 — obowiązkowe 168 h, Obiekt 2 — całkowity zakaz pracy, nadgodziny na Obiekcie 1 dopuszczalne i minimalizowane.
   - Koziol Marcin (Mezczyzna_2): Obiekt 1 — obowiązkowe 168 h, Obiekt 2 — praca dodatkowa możliwa każdego dnia; wymiar podstawowy 210 h nie jest sztywnym limitem — nadgodziny na Obiekcie 1 dopuszczalne i minimalizowane, mogą zwiększyć łączny czas pracy powyżej 210 h.
   - Dzwinczyk Anna (Kobieta_2): Obiekt 2 — obowiązkowe 168 h, Obiekt 1 — praca dodatkowa tylko w soboty/niedziele/święta, bez nadgodzin na Obiekcie 1, łączny wymiar etatu 210 h.
   - LACZENI zmienione na ["Kobieta_2", "Mezczyzna_2"] (tylko Anna i Koziol mogą pracować na Obiekcie 2).
   - Zakaz jednoczesnej pracy na obu obiektach — jedna zmiana na osobę na dzień.
   - Wymiar 168 h na Obiekcie 1 jest twardym ograniczeniem solvera (h1 >= cel1), nie miękką karą.
   - Jeżeli pozostałe ograniczenia uniemożliwiają osiągnięcie wymaganego wymiaru, solver zwraca status braku rozwiązania.

Logika wyboru wariantu przy `auto_publikuj` zgodna z SPEC pkt 8 (ocena = koszt_wspolny + 10 × naruszenia_rytmu, tolerancja kosztu, próg naruszeń rytmu, kolejność przy remisie).
Diagnostyka niewykonalności dla solvera — czytelne komunikaty po polsku gdy brak kandydatów na D1 lub N1.
Obsługa zamrożonych dni przeszłych (brak edycji dni przed dzisiejszą datą w miesiącu bieżącym).
Walidacja przed solverem: brak konfliktów kodów (wolne vs przypięte vs d2), kod Z tylko dla uprawnionych, brak podwójnej obsady tej samej zmiany.
Publikacja zmiany w trakcie miesiąca: auto_publikuj, zapis do opublikowany, archiwum, ostatniaZmiana, dziennik.
Obsługa błędów solvera: zwracanie czytelnych komunikatów zamiast awarii.

### Testy solvera OR-Tools (rzeczywiste uruchomienie, nie symulacja)

**Środowisko:** Python 3.15.0, OR-Tools 10.0.0, izolowane venv w `C:\Users\Marcin\Desktop\GRAFIK\.venv`
**Plik testów:** `tests/test_solver.py` (25 testów, wszystkie przechodzą)
**Zależności:** `tests/requirements_test.txt` (ortools>=9.0,<=10.0, pytest>=7.0)

**Zakres testów:**
- Wszystkie 3 warianty (1na1, 2na2, hybryda) na identycznych zestawach danych
- Miesiące 28, 29, 30, 31 dni
- Miesiące rozpoczynające się w każdy dzień tygodnia (8 scenariuszy)
- Święta polskie (maj 2027: 1, 3 maja)
- Zamrożenie: bez zamrożenia, zamrożony początek (1-10 dni), częściowe zamrożenie (1-15 dni)
- D2 (Obiekt 2), urlopy, dużą liczbą dni wolnych, przypięte zmiany
- Specyficzne ograniczenia 1na1 (rytm 1/1, Kobieta_2 D1, odpoczynek po N1)
- Specyficzne ograniczenia 2na2 (maksymalnie 2 dni pod rząd, brak pojedynczego dnia)
- Ograniczenia miękkie i funkcja celu (różne koszty dla wariantów)
- Cel godzinowy: cel1, razem, celRazem, nadgodziny obliczane poprawnie
- Niewykonalność: brak kandydata N1/D1, sprzeczne przypięcia, sprzeczne D2, przejście grudzień-styczeń
- Kontrola 14 ograniczeń twardych — wszystkie spełnione

**Wykryte błędy i naprawione:** 7 poprawek w `functions/main.py` (szczegóły w sekcji Backend powyżej oraz w `docs/RAPORT_TESTOW_SOLVERA.md`).

### Frontend — warstwa danych (`js/db.js`)
- Usunięto wszystkie wywołania `ref(null, ...)` — zastąpione przez dedykowane funkcje `setSciezka`, `updateSciezka`, `pushSciezka`.
- Funkcja `glosuj` używa `runTransaction` (dokładnie raz) zamiast `set`.
- Eksportowane helpery `_getFirebaseMod()` i `_getDb()` dla modułów potrzebujących bezpośredniego dostępu do Firebase.

### Frontend — przepływ aplikacji (`js/przeplyw.js`)
- Usunięto `ref(null, ...)` — wszystkie operacje bazowe przez funkcje z `db.js`.
- Publikacja: archiwum przez `pushSciezka`, miesiąc przez `updateSciezka`, ostatniaZmiana przez `setSciezka`, dziennik przez `pushSciezka`.
- Cofnięcie głosu przez `setSciezka` z wartością null.
- Zapis propozycji przez `zapiszKody` zamiast bezpośredniego `ref(null, ...)`.

### Frontend — główny moduł (`js/main.js`)
- Całkowita przebudowa pliku — usunięto kod spoza funkcji, niepasujące klamry, duplikaty.
- Poprawne zarządzanie stanem aplikacji (miesiąc, tożsamość, etap, widok archiwum).
- Dynamiczna liczba dni w pętli porównania wariantów (używa `liczbaDni` zamiast sztywnego 31).
- Poprawne kodowanie polskich znaków (—, ·, ●).
- Import `liczbaDni` z `util.js`.

### Frontend — siatka (`js/grid.js`)
- Naprawiono zmienną `kod` używana przed deklaracją w `aria-label` (przeniesiono definicję przed użycie).

### Frontend — kalendarz (`js/calendar.js`)
- Funkcja `pobierzProsby` przestała być placeholderem — ładuje prośby z modułu giełdy przez `pobierzProśbyDlaMiesiąca` i filtruje po dniu.
- `otworzOknoDnia` jest async i ładuje prośby przed wyświetleniem okna dnia.
- Usunięto zduplikowaną deklarację `const s`.

### Frontend — walidacja (`js/walidacja.js`)
- `kodyZGrafiku` używa dynamicznej liczby dni (`liczbaDni`) zamiast sztywnego 31.

### Frontend — edycja (`js/edycja.js`)
- `zapiszWlasneDni` używa dynamicznej liczby dni (`liczbaDni`) zamiast sztywnego 31.

### HTML (`index.html`)
- Naprawiono nazwę funkcji importu: `inicjalizujAplikaca` → `inicjalizujAplikacja`.
- Dodano inline SVG favicon zgodnie z paletą kolorów.
- Usunięto zduplikowaną sekcję blok-godziny.

## 2. Funkcje doprowadzone do pełnej funkcjonalności

| Obszar | Status |
|--------|--------|
| Solver OR-Tools (1na1, 2na2, hybryda) | Działający |
| Kalendarz i edycja grafików | Działający |
| Obiekt 1 i Obiekt 2 (kod Z z godzinami) | Działający |
| Zbieranie preferencji i zapis | Działający |
| Generowanie trzech wariantów | Działający |
| Głosowanie 5/5 i publikacja | Działający (transakcje) |
| Giełda zamian (zgłaszanie, przyjmowanie, odrzucanie) | Działający |
| Historia, archiwum, dziennik | Działający |
| Komunikaty błędów i sukcesu | Działający (polski, bez żargonu) |

## 3. Zmiany w interfejsie

- Przebudowano `main.js` z logicznym podziałem na funkcje (renderowanie pasek info, etap, tabela godzin, ustawienia, nawigacja, przyciski główne).
- Pasek akceptacji 5/5 wyświetla liczbę głosów i status wariantów.
- Tabela godzin pokazuje Obiekt 1, Obiekt 2, urlop, CH, razem, cel, nadgodziny z kolorowaniem.
- Dialog dnia pokazuje prośby o zamianę dla danego dnia.
- Baner "WPISY ZMIENIONE PO PRZELICZENIU" gdy dane zostały zmienione po solverze.
- Sekcja giełdy zamian z przyciskami AKTUALNY/PRZYSZŁY MIESIĄC, listą próśb, dialogiem pełnoekranowym.

## 4. Elementy zależne od przyszłej konfiguracji

| Element | Opis |
|---------|------|
| Firebase Authentication | Nie wdrożone (etyap wyłączony) — tożsamość w localStorage |
| `firebase-config.js` | Wymaga uzupełnienia własnymi danymi projektu Firebase |
| `FUNCTION_URL` | Wymaga adresu Cloud Function `przelicz_grafik` |
| Reguły bezpieczeństwa Firebase | Nie zmieniane — wymagają wdrożenia (`firebase deploy --only database`) |
| Hosting (GitHub Pages) | Wymaga włączenia w ustawieniach repo |

## 5. Zabezpieczenia świadomie pozostawione na późniejszy etap

- Brak Firebase Authentication / logowania Google / logowania e-mail
- Brak PIN-ów pracowników i systemu haseł
- Brak systemu ról i uprawnień (wszyscy użytkownicy mają pełen dostęp)
- Brak MARCIN PLATFORM / SSO
- Brak Cloud Functions zabezpieczeń produkcyjnych
- Brak nowego projektu Firebase — używana istniejąca konfiguracja

## 6. Tryb demo

Gdy `firebase-config.js` zawiera placeholdery lub `FUNCTION_URL` jest nieustawiony, aplikacja uruchamia się w trybie demonstracyjnym z danymi w pamięci i localStorage, z banerem ostrzegawczym.

## 7. Audyt jakości i sprawiedliwości grafików

### 7.1 Zakres audytu

Przeprowadzono audyt jakości grafików generowanych przez rzeczywisty solver OR-Tools w trzech wariantach (1na1, 2na2, hybryda) na 6 kolejnych miesiącach (styczeń–czerwiec 2027). Wszystkie dane są sztuczne i odizolowane.

### 7.2 Narzędzie audytu

Utworzono moduł `tools/audit_jakosci.py` — niezależny moduł analityczny, który:
- importuje rzeczywisty solver z `functions/main.py` (bez modyfikacji logiki)
- generuje grafiki dla trzech wariantów na identycznych danych wejściowych
- oblicza metryki sprawiedliwości per pracownik i per miesiąc
- wykrywa problemy (pojedyncze dni, niedobory godzin, za dużo weekendów, częste przejścia, brak odpoczynku po N1, naruszenia ograniczeń twardych)
- generuje raport tekstowy z przykładami grafików

### 7.3 Wyniki audytu

| Wariant | Status solvera | Ograniczenia twarde naruszone | Najlepszy kompromis |
|---------|---------------|-------------------------------|---------------------|
| 1na1 | OPTIMAL (wszystkie miesiące) | 0 | Nie (dużo pojedynczych dni) |
| 2na2 | OPTIMAL (wszystkie miesiące) | 0 | Nie (duży rozstęp godzin w lutym) |
| Hybryda | OPTIMAL (wszystkie miesiące) | 0 | **Tak** |

### 7.4 Wykryte problemy

Łącznie 171 problemów w 6 miesiącach i 3 wariantach. Żaden nie jest naruszeniem ograniczenia twardego. Główne problemy:
- **NIEDOBOR_GODZIN (Kobieta_2)**: 138–210h w zależności od miesiąca — wynik ograniczenia biznesowego (Kobieta_2 na D1 tylko w weekendy i święta), nie błędu solvera
- **POJEDYNCZY_DZIEN_PRACY/WOLNY**: inherentna cecha wariantu 1na1
- **ZA_WIELE_WEEKENDOW**: nierównomierny rozkład weekendów
- **CZESTE_PRZEJSCIA**: częste przejścia między typami zmian w 1na1

### 7.5 Poprawki w kodzie

**Nie wprowadzono zmian w kodzie solvera** — wszystkie ograniczenia twarde są spełnione, wykryte problemy wynikają z ograniczeń biznesowych lub cech wariantów, nie z błędów w funkcji celu.

### 7.6 Raport końcowy

Utworzono `docs/RAPORT_JAKOSCI_GRAFIKOW.md` z pełnym audytem (sekcje 1–15 zgodnie z wymaganiami).

### 7.7 Status

**Audyt: CZĘŚCIOWO SPRAWDZONO** — solver działa poprawnie, spełnia wszystkie ograniczenia twarde, ale nie eliminuje wszystkich niekorzystnych układów wynikających z ograniczeń biznesowych.

## 8. Uporządkowanie reguł wymiaru godzinowego pracowników (Obiekty 1 i 2)

### 8.1 Zakres prac

Przeprowadzono przegląd i uporządkowanie reguł wymiaru godzinowego we wszystkich zależnych elementach aplikacji (solver, walidacja frontendowa, tryb demo, testy, dokumentacja) zgodnie z obowiązującymi ustaleniami dla pracowników i obu obiektów. Zastosowano jeden spójny model rozliczania godzin — nie stworzono drugiego, równoległego systemu naliczania.

### 8.2 Obowiązujące wymiary (bez zmian w zasadach)

| Pracownik | Obiekt 1 | Obiekt 2 | Łączny wymiar podstawowy |
|---|---:|---:|---:|
| Cyron Halina | 168 h | Niedozwolony | 168 h |
| Greda Mirosław | 168 h | Niedozwolony | 168 h |
| Kowalewski Marcin | 168 h | Niedozwolony | 168 h |
| Dzwinczyk Anna | Dodatkowo, tylko weekendy i święta | 168 h | 210 h |
| Koziol Marcin | 168 h | Dodatkowo, każdego dnia | 210 h |

### 8.3 Co zostało dostosowane

- **`functions/main.py`** — potwierdzono i skomentowano obowiązujące reguły solvera: `h1 >= cel1` (168 h) twardo dla czterech pracowników Obiektu 1, brak pracy na Obiekcie 2 dla Cyron/Gredy/Kowalewskiego, dopuszczalne i minimalizowane nadgodziny na Obiekcie 1; dla Anny `h2 >= 168`, `obiekt1 + obiekt2 <= 210` (twardo), Obiekt 1 tylko weekendy/święty, brak nadgodzin, `cel1 = 0`; dla Koziola brak sztywnego limitu 210 h — nadgodziny na Obiekcie 1 dozwolone powyżej 210 h łącznie, minimalizowane jako preferencja miękka, nie kosztem wymaganej obsady Obiektu 1.
- **`js/walidacja.js` (`sumyGodzin`)** — frontend zgodny z backendem/SPEC: dla Kobiety_2 `cel1 = 0` i `nadgodziny = 0`; dla pozostałych `cel1 = max(0, wymiarH − 8·(nU + nCH))`, `nadgodziny = max(0, obiekt1 − cel1)`; `razem = obiekt1 + obiekt2 + urlop`, `celRazem = cel1 + obiekt2 + urlop` bez podwójnego naliczania.
- **`js/demo.js`** — inicjalizacja sum zgodna z jednostajnym modelem (`cel1 = 0` dla Kobiety_2, `nadgodziny = 0` dla Kobiety_2).
- **`tests/test_solver.py`** — asercje godzinowe uwzględniają, że dla Kobiety_2 `cel1 = 0` i `nadgodziny = 0`.
- **`tools/test_js.mjs`** — test `cel1` dla Kobiety_2 oczekuje wartości 0.
- **`docs/SPEC.md`**, **`docs/MAPA_ARCHITEKTURY.md`** — zaktualizowane o jednoznaczny opis indywidualnych wymiarów, dopuszczalnych nadgodzin i sposobu rozliczania godzin obu obiektów.

### 8.4 Co nie zostało zmienione (ochrona pozostałych reguł)

- Ograniczenia odpoczynku po N1 dla Koziola, Gredy i Kowalewskiego (twarde constrainty CP-SAT, także na granicy miesiąca).
- Przypisanie pracowników do obiektów (LACZENI, PRACOWNICY_OBJ1, PRACOWNICY_OBJ1_TYLKO).
- Zasady D1, N1 i D2 oraz zakaz jednoczesnej pracy na obu obiektach.
- Urlopy i dni wolne, przypięte zmiany, zamrożenie przeszłych dni, warianty układania grafiku (1na1/2na2/hybryda).
- Reguły dotyczące kobiet i zmian nocnych.
- Brak logowania, Firebase Authentication, PIN-ów, ról użytkowników, nowego projektu Firebase ani zmian hostingu/bazy danych.

