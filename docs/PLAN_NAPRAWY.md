# PLAN NAPRAWY — GRAFIK ZMIAN

> Źródło: repozytorium `C:\Users\Marcin\Desktop\GRAFIK`, gałąź `main`.
> Dokument zawiera kompletny, uporządkowany plan naprawy aplikacji na podstawie audytu technicznego.
> To zadanie jest wyłącznie analityczne i dokumentacyjne. Nie modyfikuje kodu aplikacji, konfiguracji Firebase, reguł bezpieczeństwa ani workflow.
>
> Plan obejmuje wszystkie 18 problemów z audytu (KRYTYCZNY, WYSOKI, ŚREDNI, NISKI) oraz brakujące konfiguracje i kwestie wymagające decyzji.
>
> Identyfikatory planu: PLAN-01 do PLAN-10.

---

## 0. WPROWADZENIE I ZAŁOŻENIA

### 0.1 Założenia projektowe

- GRAFIK ma być samodzielną aplikacją internetową.
- Nie integrować z MARCIN PLATFORM.
- Nie dodawać wspólnego logowania SSO.
- Nie dodawać integracji z innymi aplikacjami użytkownika.
- Nie zakładać współdzielenia bazy danych z Monopoly GO ani Kalkulatorem Emerytalnym.
- Nie usuwać żadnych istniejących danych.
- Nie wykonywać migracji danych bez wyraźnej potrzeby i osobnej decyzji.
- Preferować bezpłatne rozwiązania (plan Firebase Spark, GitHub Pages).
- Nie proponować płatnych usług bez uzasadnienia.
- Zachować dotychczasowe funkcje biznesowe i zasady układania grafików.
- Nie zmieniać reguł solvera tylko dlatego, że można je uprościć.
- Zachować istniejący mechanizm zbierania preferencji, przeliczania, głosowania, zatwierdzania i publikowania grafiku, chyba że audyt wykaże konkretny problem.

### 0.2 Kolejność realizacji

Zmiany podzielono na trzyグループy:

1. **Konieczne przed uruchomieniem produkcyjnym** — bez nich aplikacja nie może działać bezpiecznie dla 5 osób.
2. **Ważne, ale niewymagane do pierwszego uruchomienia** — można wdrożyć po pierwszym uruchomieniu.
3. **Usprawnienia opcjonalne** — poprawa jakości, dokumentacji, wygody.

Zmiany muszą być wdrażane w kolejności uwzględniającej zależności techniczne. Nie proponować wykonywania zmian, które mogą doprowadzić do utraty dostępu do bazy, danych lub aplikacji.

---

## 1. OBSZAR PLAN-01: BEZPIECZEŃSZWO I UPRAWNIENIA

### PLAN-01.1: Ochrona przed podszywaniem się pod pracowników (KRYT-02)

**Priorytet:** KRYTYCZNY  
**Status weryfikacji:** POTWIERDZONY  
**Pliki:** `js/store.js`, `js/main.js`, `js/db.js`, `functions/main.py`

**Opis problemu:** Tożsamość użytkownika jest wybierana z listy i zapisywana w `localStorage`. Dowolna osoba może zmienić tożsamość w konsoli przeglądarki i podszyć się pod dowolnego pracownika. Brak uwierzytelniania oznacza brak autoryzacji — każdy może głosować, publikować i edytować dane każdego pracownika.

**Konsekwencje:** Nieautoryzowana edycja zmian, nieautoryzowane głosowanie, nieautoryzowana publikacja grafiku, brak odpowiedzialności za działania.

**Rekomendowane rozwiązanie:**
1. Dodać walidację po stronie serwera w `functions/main.py`: funkcja `przelicz_grafik` powinna walidować czy parametr `kto` należy do listy `PRACOWNICY` i odrzucać żądanie jeśli nie.
2. Dodać walidację w `js/db.js` przy zapisie kodów (`zapiszKody`) — sprawdzać czy `idOsoby` należy do listy PRACOWNICY.
3. Dodać komunikat w UI gdy użytkownik nie wybrał tożsamości (już częściowo istnieje w `przeplyw.js`).
4. W zależności od decyzji D-02: albo pozostawić localStorage jako jedyną identyfikację z walidacją serwerową, albo dodać prosty PIN/hasło per pracownik.

**Zależności:** Wymaga decyzji D-02 (sposób identyfikacji).  
**Wymaga decyzji użytkownika:** Tak (D-02).

### PLAN-01.2: Brak lockingu przy równoczesnej edycji (ŚR-06)

**Priorytet:** ŚREDNI  
**Status weryfikacji:** POTWIERDZONY  
**Pliki:** `js/db.js`, `js/edycja.js`

**Opis problemu:** `zapiszKody` w `js/db.js` używa `update` bez transakcji. Gdy dwie osoby edytują swoje zmiany jednocześnie, jedna może nadpisać dane drugiej.

**Konsekwencje:** Utrata danych, nadpisywanie zmian innych pracowników, niespójność stanu grafik.

**Rekomendowane rozwiązanie:**
1. W `functions/main.py` dodać endpoint lub zmodyfikować istniejący, aby przyjmował zapisy kodów z walidacją transakcyjną.
2. Albo w `js/db.js` użyć `runTransaction` dla zapisów kodów per pracownik per dzień.
3. Dodać blokadę edycji w etapie „opublikowany” (już częściowo istnieje w `calendar.js` linia 392-395).

**Zależności:** Wymaga decyzji D-06 (zakres edycji).  
**Wymaga decyzji użytkownika:** Tak (D-06).

---

## 2. OBSZAR PLAN-02: WALIDACJA DANYCH WEJŚCIOWYCH

### PLAN-02.1: Walidacja danych przekazywanych do Cloud Function (KRYT-04)

**Priorytet:** KRYTYCZNY  
**Status weryfikacji:** POTWIERDZONY  
**Pliki:** `functions/main.py`

**Opis problemu:** Endpoint HTTP `przelicz_grafik` w `functions/main.py` przyjmuje dane z frontendu (`miesiac`, `kto`, `typ`, `zamiana`, `zamiany`, `auto_publikuj`, `przyjal`). Istnieje walidacja częściowa (konflikty kodów, linia 751-797), ale brak walidacji tożsamości `kto` (czy należy do listy PRACOWNICY) oraz braku pełnej walidacji formatu `zamiana`/`zamiany`.

**Konsekwencje:** Nieprawidłowe grafiki, uszkodzenie danych w Firebase, potencjalne wstrzyknięcie nieprawidłowych danych do solvera.

**Rekomendowane rozwiązanie:**
1. Dodać walidację na początku `przelicz_grafik`: sprawdzić czy `kto` jest na liście `PRACOWNICY`, odrzucić jeśli nie (HTTP 403).
2. Dodać walidację formatu `miesiac` (już częściowo istnieje, linia 578-588).
3. Dodać walidację struktury `zamiana` i `zamiany` (pola `pracownik`, `dzien`, `kod` muszą istnieć i być poprawne).
4. Dodać walidację czy `typ` jest jedną z dozwolonych wartości (`generuj`, `zmiana`).
5. Zwracać wyraźne komunikaty błędu po polsku.

**Zależności:** Wymaga decyzji D-02 (lista uprawnionych użytkowników).  
**Wymaga decyzji użytkownika:** Tak (D-02).

---

## 3. OBSZAR PLAN-03: KONFIGURACJA FIREBASE I ZMIENNE ŚRODOWISKOWE

### PLAN-03.1: Uzupełnienie prawdziwej konfiguracji Firebase (BRAK-01, BRAK-02)

**Priorytet:** KRYTYCZNY (dla production)  
**Status weryfikacji:** POTWIERDZONY  
**Pliki:** `firebase-config.js`, `.firebaserc`

**Opis problemu:** `firebase-config.js` zawiera placeholdery (`TWOJ-API-KEY`, `TWOJ-PROJEKT`, itp.). `FUNCTION_URL` jest placeholderem. `.firebaserc` zawiera `"TWOJ-PROJEKT-ID"`. Aplikacja działa tylko w trybie demo.

**Konsekwencje:** Aplikacja nie łączy się z Firebase, solver nie jest wywoływany, dane nie są współdzielone między użytkownikami.

**Rekomendowane rozwiązanie:**
1. Po podjęciu decyzji D-01 (własny projekt Firebase), utworzyć nowy projekt Firebase dla GRAFIK.
2. Uzupełnić `firebase-config.js` prawdziwymi wartościami (apiKey, authDomain, databaseURL, projectId, appId).
3. Uzupełnić `.firebaserc` prawdziwym ID projektu.
4. Uzupełnić `FUNCTION_URL` prawdziwym endpointem Cloud Function po wdrożeniu.
5. Nie commitać prawdziwych sekretów do publicznego repozytorium — rozważyć zmienne środowiskowe lub plik wykluczony z Git.

**Zależności:** Wymaga decyzji D-01 (własny projekt Firebase). Wymaga wdrożenia Cloud Function (PLAN-04).  
**Wymaga decyzji użytkownika:** Tak (D-01, D-04).

### PLAN-03.2: Reguły bezpieczeństwa Firebase (BRAK-03, KRYT-01)

**Priorytet:** KRYTYCZNY  
**Status weryfikacji:** POTWIERDZONY (reguły są restrykcyjne, ale bez uwierzytelniania)  
**Pliki:** `database.rules.json`

**Opis problemu:** Reguły w `database.rules.json` są restrykcyjne na topie (`.read: false, .write: false`), ale nie uwzględniają uwierzytelniania (brak warunku `auth`). Dostęp jest otwarty dla wszystkich po spełnieniu reguł ścieżkowych. Nie ma reguł dla `/archiwum` w kontekście `miesiace` (jest osobny węzeł `/archiwum`).

**Konsekwencje:** Każda osoba znająca URL bazy może odczytywać i modyfikować dane w ścieżkach objętych regułami. Brak rozróżnienia między pracownikami.

**Rekomendowane rozwiązanie:**
1. Dodać warunek `auth != null` do reguł zapisu w `/miesiace` i `/archiwum`.
2. Ograniczyć zapis do właściciela danych (np. `$uid` musi pasować do uwierzytelnionego użytkownika).
3. Zachować odczyt publiczny dla `/miesiace` i `/archiwum` (pracownicy muszą widzieć grafiki innych).
4. Nie otwierać całej bazy — reguły mają obejmować wyłącznie ścieżki GRAFIK.
5. Nie naruszać danych innych aplikacji (Monopoly GO, Kalkulator) — te ścieżki pozostają poza regułami GRAFIK.

**Uwaga:** Nie publikujemy ani nie zmieniamy reguł Firebase w ramach tego zadania. Plan określa co należy zrobić po podjęciu decyzji.

**Zależności:** Wymaga decyzji D-01 (własny projekt Firebase) i D-02 (uwierzytelnianie).  
**Wymaga decyzji użytkownika:** Tak (D-01, D-02).

---

## 4. OBSZAR PLAN-04: OBSŁUGA BŁĘDÓW SOLVERA I BRAKU ROZWIĄZANIA

### PLAN-04.1: Wyraźny komunikat braku rozwiązania (WYS-04)

**Priorytet:** WYSOKI  
**Status weryfikacji:** POTWIERDZONY  
**Pliki:** `functions/main.py`, `js/przeplyw.js`, `js/main.js`

**Opis problemu:** Backend (`functions/main.py`) poprawnie obsługuje brak rozwiązania — zwraca `{"ok": False, ...}` z komunikatem (linia 838-850, 891-910). Jednak frontend (`js/przeplyw.js`) nie wyświetla wyraźnego komunikatu dla użytkownika w przypadku gdy wszystkie warianty są niewykonalne — użytkownik może nie wiedzieć dlaczego nie wygenerowano grafiku.

**Konsekwencje:** Użytkownik nie wie dlaczego nie wygenerowano grafiku, brak informacji o przyczynie, możliwe confusion i wielokrotne próby przeliczenia.

**Rekomendowane rozwiązanie:**
1. W `js/przeplyw.js` w funkcji `przeliczGrafik` dodać obsługę przypadku gdy `wynik.ok === false` lub gdy wszystkie warianty mają `ok: false`.
2. Wyświetlić wyraźny toast z komunikatem błędu z backendu.
3. W `renderujPasekAkceptacji` już istnieje diagnostyka dla niewykonalnych wariantów (linia 404-426) — zachować i ewentualnie rozszerzyć.
4. W `functions/main.py` zachować istniejącą obsługę (diagnostyka_niewykonalnosci, komunikaty o braku obsady) — jest poprawna.

**Zależności:** Brak.  
**Wymaga decyzji użytkownika:** Nie.

---

## 5. OBSZAR PLAN-05: FRONTEND, WALIDACJA I KONWERSJE

### PLAN-05.1: Problem `kodMap` — nie występuje (WYS-02)

**Priorytet:** WYSOKI  
**Status weryfikacji:** BŁĘDNIE ZIDENTYFIKOWANY  
**Pliki:** `js/walidacja.js`

**Opis problemu:** Poprzedni raport wskazywał na linię `wynik[pid][klucz] = { kod: kodMap, godziny };` z niezdefiniowaną zmienną `kodMap`. W aktualnym kodzie (`js/walidacja.js` linia 55) nie ma zmiennej `kodMap`. Używane są lokalnie zdefiniowane zmienne `kod` i `godziny`. Problem nie występuje.

**Konsekwencje:** Brak — problem nie istnieje.

**Rekomendowane rozwiązanie:** Brak interwencji wymaganej.

**Zależności:** Brak.  
**Wymaga decyzji użytkownika:** Nie.

### PLAN-05.2: Święta PL — synchronize frontend/backend (ŚR-02)

**Priorytet:** ŚREDNI  
**Status weryfikacji:** POTWIERDZONY  
**Pliki:** `functions/main.py`, `js/util.js`, `js/config.js`

**Opis problemu:** Święta PL są zaimplementowane w Pythonie (`swieta_pl` w `functions/main.py`, linia 118-139). W JavaScript używana jest funkcja `czySwieto` z `util.js`. Należy potwierdzić czy obie strony używają tych samych dat świąt i czy są zsynchronizowane.

**Konsekwencje:** Nieprawidłowe traktowanie dni świątecznych w ograniczeniach (np. Kobieta_2 na D1 tylko w weekendy i święta).

**Rekomendowane rozwiązanie:**
1. Porównać listę świąt w `functions/main.py` (`swieta_pl`) z listą w `js/util.js` (`czySwieto`).
2. Upewnić się że obie strony używają tego samego algorytmu Wielkanocy i tych samych świąt stałych.
3. Dodać test porównawczy (opcjonalnie).

**Zależności:** Brak.  
**Wymaga decyzji użytkownika:** Nie.

### PLAN-05.3: Spójność obliczeń godzin (ŚR-03)

**Priorytet:** ŚREDNI  
**Status weryfikacji:** POTWIERDZONY  
**Pliki:** `js/walidacja.js`, `functions/main.py`

**Opis problemu:** Obliczenia godzin są spójne między frontendem a backendem. Obie strony używają: 12h dla D/N, 8h dla U, 0h dla CH, korekty celu za U i CH (`cel1 = max(0, cel_bazowy − 8·nU − 8·nCH)`), nadgodziny = `max(0, obiekt1 − cel1)`.

**Konsekwencje:** Brak — obliczenia są spójne.

**Rekomendowane rozwiązanie:** Brak interwencji wymaganej. Zachować spójność przy ewentualnych zmianach.

**Zależności:** Brak.  
**Wymaga decyzji użytkownika:** Nie.

### PLAN-05.4: Dynamiczna liczba dni miesiąca — OK (ŚR-01)

**Priorytet:** ŚREDNI  
**Status weryfikacji:** NIEAKTUALNY  
**Pliki:** `js/calendar.js`, `js/grid.js`, `js/walidacja.js`

**Opis problemu:** Liczba dni miesiąca jest ustalana dynamicznie przez `liczbaDni(rok, mm)` z `util.js` we wszystkich plikach. Brak iterowania po nieistniejących dniach.

**Konsekwencje:** Brak.

**Rekomendowane rozwiązanie:** Brak interwencji wymaganej.

**Zależności:** Brak.  
**Wymaga decyzji użytkownika:** Nie.

### PLAN-05.5: Miesiące o różnej długości w solverze — OK (ŚR-07)

**Priorytet:** ŚREDNI  
**Status weryfikacji:** NIEAKTUALNY  
**Pliki:** `functions/main.py`

**Opis problemu:** Solver używa `calendar.monthrange(rok, miesiac)` (linia 295), co poprawnie obsługuje miesiące 28, 29, 30, 31 dni.

**Konsekwencje:** Brak.

**Rekomendowane rozwiązanie:** Brak interwencji wymaganej.

**Zależności:** Brak.  
**Wymaga decyzji użytkownika:** Nie.

### PLAN-06.1: Ochrona przed wielokrotną publikacją (WYS-03)

**Priorytet:** WYSOKI  
**Status weryfikacji:** POTWIERDZONY  
**Pliki:** `js/przeplyw.js`, `functions/main.py`, `js/db.js`

**Opis problemu:** SPEC.md wymaga publikacji tylko gdy wszystkie 5 osób zaakceptuje ten sam wariant (użycie `runTransaction`). W aktualnym kodzie:
- `js/db.js` używa zwykłego `set` dla zapisywania zatwierdzeń (linia 135: `set(ref(_db, ...), {wariant, wersja, kiedy})`) — nie jest to transakcja.
- Publikacja w `js/przeplyw.js` funkcja `_publikuj` używa zwykłych operacji `set` i `update` — nie ma `runTransaction` dla atomowej publikacji.
- Cloud Function `functions/main.py` nie używa transakcji przy publikacji w `auto_publikuj`.

**Konsekwencje:** Możliwe wyścigi przy głosowaniu, wielokrotna publikacja, nadpisywanie opublikowanego grafiku, utrata historii.

**Rekomendowane rozwiązanie:**
1. W `js/db.js` zmodyfikować `glosuj` aby używać `runTransaction` przy zapisie zatwierdzenia (sprawdzić czy użytkownik już nie głosował, czy wariant jest taki sam).
2. W `js/przeplyw.js` funkcja `_publikuj` powinna używać `runTransaction` aby sprawdzić czy wszystkie 5 osób zaakceptowało ten sam wariant przed zapisem do `/opublikowany`.
3. W `functions/main.py` przy `auto_publikuj` użyć transakcji Firebase Admin (`rtdb.reference(...).transaction()`) dla atomowej publikacji.
4. Dodać sprawdzenie czy etap jest „propozycja” przed publikacją.

**Zależności:** Wymaga decyzji D-02 (uwierzytelnianie) i D-06 (zakres edycji).  
**Wymaga decyzji użytkownika:** Tak (D-02, D-06).

---

## 7. OBSZAR PLAN-07: REGUŁY BEZPIECZEŃSTWA FIREBASE

### PLAN-07.1: Reguły bezpieczeństwa Firebase (BRAK-03, KRYT-01)

**Priorytet:** KRYTYCZNY  
**Status weryfikacji:** POTWIERDZONY (reguły są restrykcyjne, ale bez uwierzytelniania)  
**Pliki:** `database.rules.json`

**Opis problemu:** Reguły w `database.rules.json` są restrykcyjne na topie (`.read: false, .write: false`), ale nie uwzględniają uwierzytelniania (brak warunku `auth`). Dostęp jest otwarty dla wszystkich po spełnieniu reguł ścieżkowych. Nie ma rozróżnienia między pracownikami.

**Konsekwencje:** Każda osoba znająca URL bazy może odczytywać i modyfikować dane w ścieżkach objętych regułami. Brak rozróżnienia między pracownikami.

**Rekomendowane rozwiązanie:**
1. Dodać warunek `auth != null` do reguł zapisu w `/miesiace` i `/archiwum`.
2. Ograniczyć zapis do właściciela danych (np. `$uid` musi pasować do uwierzytelnionego użytkownika) dla operacji edycji własnych zmian.
3. Zachować odczyt publiczny dla `/miesiace` i `/archiwum` (pracownicy muszą widzieć grafiki innych).
4. Nie otwierać całej bazy — reguły mają obejmować wyłącznie ścieżki GRAFIK (`/miesiace`, `/archiwum`).
5. Nie naruszać danych innych aplikacji (Monopoly GO, Kalkulator) — te ścieżki pozostają poza regułami GRAFIK.
6. Jeśli GRAFIK ma własny projekt Firebase (decyzja D-01), reguły dotyczą wyłącznie bazy GRAFIK.

**Uwaga:** Nie publikujemy ani nie zmieniamy reguł Firebase w ramach tego zadania. Plan określa co należy zrobić po podjęciu decyzji.

**Zależności:** Wymaga decyzji D-01 (własny projekt Firebase) i D-02 (uwierzytelnianie).  
**Wymaga decyzji użytkownika:** Tak (D-01, D-02).

---

## 8. OBSZAR PLAN-08: OBSŁUGA BŁĘDÓW I UTRATA POŁĄCZENIA

## 8. OBSZAR PLAN-08: OBSŁUGA BŁĘDÓW I UTRATA POŁĄCZENIA

### PLAN-08.1: Obsługa utraty połączenia z Firebase (ŚR-05)

**Priorytet:** ŚREDNI  
**Status weryfikacji:** POTENCJALNY  
**Pliki:** `js/db.js`, `js/main.js`

**Opis problemu:** Aplikacja wykrywa utratę połączenia przez `.info/connected` (linia 41-44 w `db.js`), ale nie ma wyraźnego komunikatu dla użytkownika przy utracie połączenia w trakcie pracy. Nie ma obsługi trybu offline ani ponownego połączenia z automatycznym ponowieniem operacji.

**Konsekwencje:** Ciche błędy, brak informacji dla użytkownika, możliwa utrata danych wprowadzonych podczas braku połączenia.

**Rekomendowane rozwiązanie:**
1. Dodać wyraźny komunikat w UI gdy połączenie jest utracone (np. banner „Brak połączenia z bazą”).
2. Dodać ponowienie operacji zapisu po przywróceniu połączenia.
3. Dodać informację o statusie połączenia w pasku info (`#pasek-info`).
4. W trybie demo nie wymagać połączenia (już działa).

**Zależności:** Wymaga decyzji D-04 (tryb demo vs production).  
**Wymaga decyzji użytkownika:** Tak (D-04, parcialmente).

---

### PLAN-09.1: Usunięcie duplikatu workflow GitHub Pages (WYS-01)

**Priorytet:** WYSOKI  
**Status weryfikacji:** POTWIERDZONY  
**Pliki:** `.github/workflows/deploy.yml`, `.github/workflows/pages.yml`

**Opis problemu:** Repozytorium zawiera dwa różne workflow do wdrożenia na GitHub Pages:
- `deploy.yml` — builduje projekt (`npm ci`, `npm run build`), wrzuca artifact `./dist`.
- `pages.yml` — kopiuje pliki statyczne (`index.html`, `style.css`, `firebase-config.js`, `js/`) do `_site/`.

Przy jednym pushu na `main` oba mogą się uruchomić, powodując konflikty, wyścigi lub nieprzewidywalne wdrożenie.

**Konsekwencje:** Niepewne wdrożenie, możliwe błędy GitHub Actions, brak jasności który workflow jest aktywny.

**Rekomendowane rozwiązanie:**
1. Po podjęciu decyzji D-03 (hosting), usunąć jedno z dwóch workflow.
2. Jeśli wybrano GitHub Pages — pozostawić `pages.yml` (prostsze, bez buildu), usunąć `deploy.yml`.
3. Jeśli wybrano Firebase Hosting — usunąć oba workflow GitHub Pages (wdrożenie przez Firebase CLI lub GitHub Actions z Firebase).

**Zależności:** Wymaga decyzji D-03 (hosting).  
**Wymaga decyzji użytkownika:** Tak (D-03).

### PLAN-09.2: Wybór platformy hostingowej (DEC-03)

**Priorytet:** WYSOKI  
**Status weryfikacji:** POTENCJALNY  
**Pliki:** `firebase.json`, `.github/workflows/*.yml`

**Opis problemu:** Aplikacja ma skonfigurowane zarówno GitHub Actions (Pages) jak i `firebase.json` (Firebase Hosting). Należy zdecydować która platforma będzie używana do produkcji.

**Rekomendowane rozwiązanie:** GitHub Pages (darmowy, statyczny, prosty dla czystego HTML/CSS/JS).

**Zależności:** Powiązane z PLAN-09.1.  
**Wymaga decyzji użytkownika:** Tak (D-03).

---

## 10. OBSZAR PLAN-10: DOKUMENTACJA I JAKOŚĆ KODU

### PLAN-10.1: Dokumentacja techniczna (NISK-01)

**Priorytet:** NISKI  
**Status weryfikacji:** POTWIERDZONY  
**Pliki:** `README.md`

**Opis problemu:** `README.md` zawiera podstawowe informacje, ale brak pełnej dokumentacji technicznej (architektura, przepływ danych, konfiguracja, zmienne środowiskowe).

**Konsekwencje:** Trudniejsze wdrożenie nowych deweloperów, brak jasności co do konfiguracji.

**Rekomendowane rozwiązanie:** Utworzone dokumenty audytowe (`AUDYT_TECHNICZNY.md`, `MAPA_ARCHITEKTURY.md`, `LISTA_PROBLEMOW_I_RYZYK.md`) oraz niniejszy plan naprawy stanowią podstawę dokumentacji. Można je uzupełnić o instrukcję wdrożenia.

**Zależności:** Brak.  
**Wymaga decyzji użytkownika:** Nie.

### PLAN-10.2: Pliki tymczasowe (NISK-02)

**Priorytet:** NISKI  
**Status weryfikacji:** POTENCJALNY  
**Pliki:** `tools/sprawdz-importy.mjs`

**Opis problemu:** Narzędzie diagnostyczne w repozytorium może być niepotrzebne w produkcji, ale nie szkodliwe.

**Rekomendowane rozwiązanie:** Można usunąć lub przenieść do osobnego katalogu narzędzi. Nie jest to konieczne dla działania aplikacji.

**Zależności:** Brak.  
**Wymaga decyzji użytkownika:** Nie.

### PLAN-10.3: Favicon (NISK-03)

**Priorytet:** NISKI  
**Status weryfikacji:** POTENCJALNY  
**Pliki:** `index.html`

**Opis problemu:** SPEC.md wymaga inline SVG favicon w `<head>`. Do weryfikacji czy istnieje.

**Rekomendowane rozwiązanie:** Dodać inline SVG favicon do `index.html` jeśli nie istnieje.

**Zależności:** Brak.  
**Wymaga decyzji użytkownika:** Nie.

---

## 5. KOLEJNOŚĆ REALIZACJI

### 5.1 Zasady kolejności

Zmiany muszą być wdrażane w kolejności uwzględniającej zależności techniczne. Nie wolno wykonywać zmian, które mogą doprowadzić do utraty dostępu do bazy, danych lub aplikacji.

### 5.2 Grupa 1: Zmiany konieczne przed uruchomieniem produkcyjnym

Kolejność wdrożenia:

1. **PLAN-03.1** — Uzupełnienie prawdziwej konfiguracji Firebase (wymaga decyzji D-01, D-04). Bez tego aplikacja nie łączy się z bazą.
2. **PLAN-07.1** — Reguły bezpieczeństwa Firebase (wymaga D-01, D-02). Bez tego dane są niechronione.
3. **PLAN-01.1** — Ochrona przed podszywaniem się (wymaga D-02). Walidacja `kto` po stronie serwera.
4. **PLAN-02.1** — Walidacja danych wejściowych w Cloud Function (wymaga D-02).
5. **PLAN-06.1** — Ochrona przed wielokrotną publikacją (wymaga D-02, D-06).
6. **PLAN-03.2** — Wdrożenie Cloud Function `przelicz_grafik` i skonfigurowanie `FUNCTION_URL`.

### 5.3 Grupa 2: Zmiany ważne, ale niewymagane do pierwszego uruchomienia

1. **PLAN-01.2** — Brak lockingu przy równoczesnej edycji (wymaga D-06).
2. **PLAN-04.1** — Wyraźny komunikat braku rozwiązania solvera.
3. **PLAN-08.1** — Obsługa utraty połączenia z Firebase (wymaga D-04).
4. **PLAN-05.2** — Synchronizacja świąt PL frontend/backend.

### 5.4 Grupa 3: Usprawnienia opcjonalne

1. **PLAN-09.1** — Usunięcie duplikatu workflow GitHub Pages (wymaga D-03).
2. **PLAN-09.2** — Ostateczny wybór platformy hostingowej (wymaga D-03).
3. **PLAN-10.1** — Dokumentacja techniczna.
4. **PLAN-10.2** — Pliki tymczasowe.
5. **PLAN-10.3** — Favicon.

### 5.5 Zależności między zmianami

```
D-01 (własny Firebase) → PLAN-03.1 (konfiguracja) → PLAN-07.1 (reguły)
D-02 (identyfikacja)   → PLAN-01.1 (ochrona tożsamości)
D-02 + D-06            → PLAN-02.1 (walidacja wejścia)
D-02 + D-06            → PLAN-06.1 (ochrona publikacji)
D-06 (zakres edycji)   → PLAN-01.2 (locking)
D-03 (hosting)         → PLAN-09.1, PLAN-09.2
D-04 (demo/production) → PLAN-08.1 (połączenie)
```

---

## 6. PODSUMOWANIE

| Liczba punktów planu | 18 (PLAN-01.1 do PLAN-10.3) |
|----------------------|------------------------------|
| Konieczne przed production | 6 (PLAN-03.1, PLAN-07.1, PLAN-01.1, PLAN-02.1, PLAN-06.1, PLAN-03.2 wdrożenie CF) |
| Ważne, ale nieblokujące | 5 (PLAN-01.2, PLAN-04.1, PLAN-08.1, PLAN-05.2) |
| Opcjonalne | 5 (PLAN-09.1, PLAN-09.2, PLAN-10.1, PLAN-10.2, PLAN-10.3) |
| Decyzje użytkownika | 6 (D-01 do D-06) |

**Kluczowe uwagi:**
- Nie wdrażać żadnych zmian przed podjęciem decyzji D-01 do D-06.
- Nie zmieniać reguł Firebase bez wcześniejszej analizy wpływu na dane innych aplikacji.
- Nie commitać prawdziwych sekretów Firebase do publicznego repozytorium.
- Tryb demo jest w pełni funkcjonalny do testowania lokalnego bez konfiguracji Firebase.

---

KONIEC PLANU NAPRAWY

**Priorytet:** ŚREDNI  
**Status weryfikacji:** POTENCJALNY  
**Pliki:** `js/db.js`, `js/main.js`

**Opis problemu:** Aplikacja wykrywa utratę połączenia przez `.info/connected` (linia 41-44 w `db.js`), ale nie ma wyraźnego komunikatu dla użytkownika przy utracie połączenia w trakcie pracy. Nie ma obsługi trybu offline ani ponownego połączenia z automatycznym ponowieniem operacji.

**Konsekwencje:** Ciche błędy, brak informacji dla użytkownika, możliwa utrata danych wprowadzonych podczas braku połączenia.

**Rekomendowane rozwiązanie:**
1. Dodać wyraźny komunikat w UI gdy połączenie jest utracone (np. banner „Brak połączenia z bazą”).
2. Dodać ponowienie operacji zapisu po przywróceniu połączenia.
3. Dodać informację o statusie połączenia w pasku info (`#pasek-info`).
4. W trybie demo nie wymagać połączenia (już działa).

**Zależności:** Wymaga decyzji D-04 (tryb demo vs production).  
**Wymaga decyzji użytkownika:** Tak (D-04, parcialmente).

**Priorytet:** ŚREDNI  
**Status weryfikacji:** NIEAKTUALNY  
**Pliki:** `js/gielda.js`

**Opis problemu:** Giełda zamian nie jest placeholderem. Ma pełną funkcjonalność: tworzenie próśb, przyjmowanie, odrzucanie, wycofywanie, `runTransaction` dla głosów, powiadomienia w kalendarzu, automatyczne przeliczenie po przyjęciu.

**Konsekwencje:** Brak.

**Rekomendowane rozwiązanie:** Brak interwencji wymaganej.

**Zależności:** Brak.  
**Wymaga decyzji użytkownika:** Nie.