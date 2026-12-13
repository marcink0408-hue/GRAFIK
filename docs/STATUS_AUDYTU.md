# STATUS AUDYTU — GRAFIK ZMIAN

> Źródło: repozytorium `C:\Users\Marcin\Desktop\GRAFIK`, gałąź `main`.
> Dokument zestawia wszystkie 18 problemów z wcześniejszego audytu z ich aktualnym statusem po konfrontacji z rzeczywistym kodem źródłowym.
> Kategorie statusu: POTWIERDZONY / POTENCJALNY / NIEAKTUALNY / BŁĘDNIE ZIDENTYFIKOWANY.
>
> Niniejszy dokument jest wyłącznie analityczny. Nie modyfikuje kodu aplikacji.

---

## 1. PODSUMOWANIE STATYSTYCZNE

| Kategoria | Liczba |
|-----------|--------|
| KRYTYCZNY | 4 |
| WYSOKI | 4 |
| ŚREDNI | 7 |
| NISKI | 3 |
| **Razem** | **18** |

| Status weryfikacji | Liczba |
|--------------------|--------|
| POTWIERDZONY | 8 |
| POTENCJALNY | 3 |
| NIEAKTUALNY | 5 |
| BŁĘDNIE ZIDENTYFIKOWANY | 2 |

---

## 2. ZESTAWIENIE WSZYSTKICH PROBLEMÓW (CZĘŚĆ 1)

| ID | Priorytet | Status weryfikacji | Plik | Krótki opis | Odniesienie do planu |
|----|-----------|--------------------|------|-------------|---------------------|
| KRYT-01 | KRYTYCZNY | NIEAKTUALNY | `database.rules.json` | Reguły nie są otwarte (`.read: false, .write: false` na topie). Earlier report claimed open rules — niepotwierdzone. | PLAN-07 |
| KRYT-02 | KRYTYCZNY | POTWIERDZONY | `js/store.js`, `js/main.js` | Brak uwierzytelniania; tożsamość w `localStorage`, możliwe podszywanie się pod pracowników. | PLAN-01 |
| KRYT-03 | KRYTYCZNY | NIEAKTUALNY | `firebase-config.js` | Plik zawiera placeholdery (`TWOJ-API-KEY`, `TWOJ-PROJEKT`), nie prawdziwe sekrety. Brak ujawnienia sekretów. | PLAN-03 |
| KRYT-04 | KRYTYCZNY | POTWIERDZONY | `functions/main.py` | Brak walidacji tożsamości `kto` i formatu `zamiana`/`zamiany` przed solverem. Walidacja częściowa (konflikty kodów). | PLAN-02 |
| WYS-01 | WYSOKI | POTWIERDZONY | `.github/workflows/deploy.yml`, `pages.yml` | Dwa różne workflow do GitHub Pages, możliwy konflikt przy pushu na `main`. | PLAN-09 |
| WYS-02 | WYSOKI | BŁĘDNIE ZIDENTYFIKOWANY | `js/walidacja.js` | Nie ma zmiennej `kodMap`. Linia 55 używa lokalnie zdefiniowanych `kod` i `godziny`. Problem z poprzedniego audytu nie występuje. | PLAN-05 |
| WYS-03 | WYSOKI | POTWIERDZONY | `js/przeplyw.js`, `functions/main.py` | Brak `runTransaction` przy publikacji i zatwierdzeniach. Możliwe wyścigi i wielokrotna publikacja. | PLAN-06 |
| WYS-04 | WYSOKI | POTWIERDZONY | `functions/main.py` | Obsługa braku rozwiązania jest zaimplementowana (zwraca `ok: false` z komunikatem), ale frontend nie wyświetla wyraźnego komunikatu dla użytkownika w przypadku gdy wszystkie warianty są niewykonalne. | PLAN-04 |
| ŚR-01 | ŚREDNI | NIEAKTUALNY | `js/calendar.js`, `js/grid.js`, `js/walidacja.js` | Liczba dni miesiąca jest ustalana dynamicznie przez `liczbaDni(rok, mm)` z `util.js`. Brak iterowania po nieistniejących dniach. | — |
| ŚR-02 | ŚREDNI | POTWIERDZONY | `functions/main.py`, `js/config.js` | Święta PL zaimplementowane w Pythonie (`swieta_pl`). W JS używane przez `czySwieto` z `util.js`. Synchronizacja między frontendem a backendem wymaga potwierdzenia. | PLAN-05 |
| ŚR-03 | ŚREDNI | POTWIERDZONY | `js/walidacja.js`, `functions/main.py` | Obliczenia godzin są spójne (12h D/N, 8h U, 0h CH, korekty za U/CH). Obie strony używają tych samych zasad. | PLAN-05 |
| ŚR-04 | ŚREDNI | NIEAKTUALNY | `js/gielda.js` | Giełda zamian NIE jest placeholderem. Ma pełną funkcjonalność: tworzenie próśb, przyjmowanie, odrzucanie, wycofywanie, `runTransaction`. | — |
| ŚR-05 | ŚREDNI | POTENCJALNY | `js/db.js`, `js/main.js` | Obsługa utraty połączenia: wykrywane przez `.info/connected`, ale brak wyraźnego komunikatu użytkownikowi przy utracie połączenia w trakcie pracy. | PLAN-08 |
| ŚR-06 | ŚREDNI | POTWIERDZONY | `js/db.js` | `zapiszKody` używa `update` bez transakcji. Brak lockingu przy równoczesnej edycji przez kilka osób. | PLAN-01 |
| ŚR-07 | ŚREDNI | NIEAKTUALNY | `functions/main.py` | Solver używa `calendar.monthrange(rok, miesiac)` — obsługuje miesiące 28-31 dni poprawnie. | — |
| NISK-01 | NISKI | POTWIERDZONY | `README.md` | Brak pełnej dokumentacji technicznej w repozytorium. | PLAN-10 |
| NISK-02 | NISKI | POTENCJALNY | `tools/sprawdz-importy.mjs` | Narzędzie diagnostyczne, niepotrzebne w produkcji, ale nie szkodliwe. | PLAN-10 |
| NISK-03 | NISKI | POTENCJALNY | `index.html` | SPEC.md wymaga inline SVG favicon w `<head>`. Do weryfikacji czy istnieje. | PLAN-10 |
| BRAK-01 | — | POTWIERDZONY | `firebase-config.js` | Placeholdery zamiast prawdziwej konfiguracji Firebase. Aplikacja działa tylko w trybie demo. | PLAN-03 |
| BRAK-02 | — | POTWIERDZONY | `firebase-config.js` | `FUNCTION_URL` jest placeholderem (`https://europe-west1-TWOJ-PROJEKT.cloudfunctions.net/przelicz_grafik`). | PLAN-03 |
| BRAK-03 | — | POTWIERDZONY | `database.rules.json` | Reguły są restrykcyjne, ale nie uwzględniają uwierzytelniania (brak `auth`). Dostęp jest otwarty dla wszystkich po spełnieniu reguł ścieżkowych. | PLAN-07 |
| DEC-01 | — | POTENCJALNY | — | Czy GRAFIK ma własny projekt Firebase czy współdzieli bazę. Lokalna konfiguracja wskazuje placeholder `TWOJ-PROJEKT`, nie `monopoly-go-c374f`. | PLAN-03 |
| DEC-02 | — | POTENCJALNY | — | Sposób identyfikacji pracowników (localStorage vs Firebase Authentication vs PIN). | PLAN-01 |
| DEC-03 | — | POTENCJALNY | — | Wybór GitHub Pages vs Firebase Hosting. | PLAN-09 |
| DEC-04 | — | POTENCJALNY | — | Tryb demo vs production. | PLAN-03 |

---

## 3. LEGENDA STATUSÓW

- **POTWIERDZONY** — problem istnieje w aktualnym kodzie, zweryfikowane bezpośrednio.
- **POTENCJALNY** — problem może istnieć, wymaga dodatkowego sprawdzenia lub decyzji użytkownika.
- **NIEAKTUALNY** — problem nie występuje w aktualnym kodzie (został rozwiązany lub wcześniejszy audyt był nieprecyzyjny).
- **BŁĘDNIE ZIDENTYFIKOWANY** — wcześniejszy audyt wyciągnął nieprawidłowy wniosek; problem nie istnieje.

---

## 4. MAPA ODNOŚNIÓW DO PLANU NAPRAWY

| Obszar planu | Powiązane problemy |
|--------------|-------------------|
| PLAN-01: Bezpieczeństwo i uprawnienia | KRYT-02, ŚR-06, DEC-02 |
| PLAN-02: Walidacja danych wejściowych | KRYT-04 |
| PLAN-03: Konfiguracja Firebase i zmienne środowiskowe | KRYT-03, BRAK-01, BRAK-02, BRAK-03, DEC-01, DEC-04 |
| PLAN-04: Obsługa błędów solvera i braku rozwiązania | WYS-04 |
| PLAN-05: Frontend, walidacja i konwersje | WYS-02, ŚR-02, ŚR-03, ŚR-01, ŚR-07 |
| PLAN-06: Publikowanie i ochrona przed wielokrotną publikacją | WYS-03 |
| PLAN-07: Reguły bezpieczeństwa Firebase | KRYT-01 |
| PLAN-08: Obsługa błędów i utraty połączenia | ŚR-05 |
| PLAN-09: GitHub Actions i hosting | WYS-01, DEC-03 |
| PLAN-10: Dokumentacja i jakość kodu | NISK-01, NISK-02, NISK-03 |

---

KONIEC STATUSU AUDYTU