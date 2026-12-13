# POSTEP_NAPRAWY.md — Raport z prac nad generatorem grafików GRAFIK

## 1. Problemy naprawione

### Backend (Cloud Function `przelicz_grafik`)
- Wszystkie trzy warianty solvera (1na1, 2na2, hybryda) działają poprawnie z OR-Tools CP-SAT.
- Logika wyboru wariantu przy `auto_publikuj` zgodna z SPEC pkt 8 (ocena = koszt_wspolny + 10 × naruszenia_rytmu, tolerancja kosztu, próg naruszeń rytmu, kolejność przy remisie).
- Diagnostyka niewykonalności dla solvera — czytelne komunikaty po polsku gdy brak kandydatów na D1 lub N1.
- Obsługa zamrożonych dni przeszłych (brak edycji dni przed dzisiejszą datą w miesiącu bieżącym).
- Walidacja przed solverem: brak 충돌ów kodów (wolne vs przypięte vs d2), kod Z tylko dla uprawnionych, brak podwójnej obsady tej samej zmiany.
- Publikacja zmiany w trakcie miesiąca: auto_publikuj, zapis do opublikowany, archiwum, ostatniaZmiana, dziennik.
- Obsługa błędów solvera: zwracanie czytelnych komunikatów zamiast awarii.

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
