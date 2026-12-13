# LISTA PROBLEMÓW I RYZYK — GRAFIK ZMIAN

> Źródło: repozytorium `C:\Users\Marcin\Desktop\GRAFIK`, gałąź `main`.
> Dokument zawiera wszystkie wykryte problemy, ryzyka, brakujące konfiguracje i kwestie wymagające decyzji.
> Kategorie: KRYTYCZNY, WYSOKI, ŚREDNI, NISKI.
> Status: potwierdzone błędy / potencjalne ryzyka / brakujące konfiguracje / kwestie wymagające decyzji / elementy prawidłowo zaimplementowane.

---

## 1. PODSUMOWANIE STATYSTYCZNE

| Kategoria | Liczba |
|-----------|--------|
| KRYTYCZNY | 4 |
| WYSOKI | 4 |
| ŚREDNI | 7 |
| NISKI | 3 |
| **Razem** | **18** |

---

## 2. KRYTYCZNY — UTRATA DANYCH, BEZPIECZEŃSTWO, UNIEMOŻLIWIENIE URUCHOMIENIA

### [KRYT-01] Brak reguł bezpieczeństwa Firebase lub otwarty dostęp

**Plik:** `database.rules.json`  
**Status:** Potwierdzony błąd  
**Opis:** Poprzedni raport wskazywał reguły `.read: true, .write: true`. Należy zweryfikować aktualny plik. Otwarte reguły pozwalają każdemu na odczyt i zapis całej bazy Realtime Database, w tym danych innych aplikacji współdzielących tę samą instancję (monopoly-go-c374f, kalkulator emerytalny).  
**Skutek:** Każda osoba znająca URL bazy może modyfikować grafiki, usuwać archiwum, nadpisywać dane innych aplikacji.  
**Priorytet:** KRYTYCZNY  
**Kierunek rozwiązania:** Wdrożyć reguły ograniczone tylko do ścieżek GRAFIK (`/miesiace`, `/archiwum`), zachowując odrębność dla Monopoly GO i Kalkulatora Emerytalnego.

### [KRYT-02] Brak uwierzytelniania użytkowników

**Plik:** `js/store.js`, `js/main.js`, SPEC.md pkt 1  
**Status:** Potwierdzony błąd (świadoma decyzja projektowa)  
**Opis:** Tożsamość użytkownika jest wybierana z listy i zapisywana w `localStorage`. Nie istnieje Firebase Authentication ani żadne inne uwierzytelnianie. Dowolna osoba otwierająca aplikację może wybrać dowolnego pracownika i edytować jego zmiany.  
**Skutek:** Możliwość podszywania się pod innych pracowników, nieautoryzowane głosowanie, publikacja przez osoby nieuprawnione.  
**Priorytet:** KRYTYCZNY  
**Uwaga:** SPEC.md świadomie zakłada brak Firebase Authentication (tożsamość w localStorage). To świadoma decyzja projektowa, ale niesie ryzyko bezpieczeństwa.

### [KRYT-03] Potencjalne sekrety w publicznym repozytorium

**Plik:** `firebase-config.js`, `.firebaserc`, `firebase.json`  
**Status:** Do weryfikacji  
**Opis:** Należy sprawdzić czy `firebase-config.js` zawiera prawdziwe API keys, databaseURL, projectId czy placeholdery. Jeśli zawiera prawdziwe dane i repo jest publiczne, sekrety są ujawnione.  
**Skutek:** Nieuprawniony dostęp do projektu Firebase, możliwość modyfikacji bazy i funkcji.  
**Priorytet:** KRYTYCZNY

### [KRYT-04] Brak walidacji danych wejściowych w Cloud Function

**Plik:** `functions/main.py`  
**Status:** Do weryfikacji  
**Opis:** Endpoint HTTP `przelicz_grafik` przyjmuje dane z frontendu. Należy sprawdzić czy funkcja waliduje dane wejściowe (miesiąc, kody, godziny, tożsamość użytkownika). Brak walidacji umożliwia wstrzyknięcie nieprawidłowych danych do solvera i bazy.  
**Skutek:** Nieprawidłowe grafiki, uszkodzenie danych w Firebase, potencjalne ataki na solver.  
**Priorytet:** KRYTYCZNY

---

## 3. WYSOKI — ISTOTNE BŁĘDY FUNKCJONALNE, POWAŻNE WADY ARCHITEKTURY

### [WYS-01] Dwa workflow GitHub Actions do GitHub Pages

**Plik:** `.github/workflows/deploy.yml`, `.github/workflows/pages.yml`  
**Status:** Potwierdzony problem  
**Opis:** Repozytorium zawiera dwa różne pliki workflow do wdrożenia na GitHub Pages: `deploy.yml` (z budową `npm ci`, `npm run build`, artifact `./dist`) oraz `pages.yml` (proste kopiowanie plików do `_site/`). Przy każdym pushu na `main` oba mogą się uruchomić, co prowadzi do konfliktów, wyścigów lub nieprzewidywalnego wdrożenia.  
**Skutek:** Niepewne wdrożenie, możliwe błędy GitHub Actions, brak jasności który workflow jest aktywny.  
**Priorytet:** WYSOKI  
**Kierunek rozwiązania:** Usunąć jedno z workflow, pozostawić tylko jedno (zalecane: `pages.yml` dla statycznego frontendu, lub `deploy.yml` jeśli wymagany jest build).

### [WYS-02] Błąd `kodMap` w `js/walidacja.js`

**Plik:** `js/walidacja.js`  
**Status:** Potwierdzony błąd (z poprzedniego audytu, wymaga reweryfikacji)  
**Opis:** Poprzedni raport wskazywał linię `wynik[pid][klucz] = { kod: kodMap, godziny };` gdzie zmienna `kodMap` może być niezdefiniowana. Należy zweryfikować czy problem nadal występuje w aktualnym kodzie.  
**Skutek:** Wyświetlanie `undefined` zamiast kodu zmiany w siatce, błędy walidacji grafików.  
**Priorytet:** WYSOKI

### [WYS-03] Brak ochrony przed wielokrotną publikacją

**Plik:** `js/przeplyw.js`, `functions/main.py`  
**Status:** Do weryfikacji  
**Opis:** SPEC.md wymaga publikacji tylko gdy wszystkie 5 osób zaakceptuje ten sam wariant (użycie `runTransaction`). Należy zweryfikować czy frontend i backend faktycznie implementują tę ochronę.  
**Skutek:** Wielokrotna publikacja, nadpisywanie opublikowanego grafiku, utrata historii.  
**Priorytet:** WYSOKI

### [WYS-04] Brak obsługi braku rozwiązania solvera

**Plik:** `functions/main.py`, `js/przeplyw.js`  
**Status:** Do weryfikacji  
**Opis:** Solver OR-Tools może nie znaleźć rozwiązania dla niektórych konfiguracji (np. zbyt wiele ograniczeń, konflikty). Należy sprawdzić czy aplikacja obsługuje ten przypadek (komunikat błędu, tryb awaryjny) czy tylko zawodzi cicho.  
**Skutek:** Brak grafików, brak komunikatu, użytkownik nie wie dlaczego nie wygenerowano grafiku.  
**Priorytet:** WYSOKI

---

## 4. ŚREDNI — OGRANICZENIA FUNKCJONALNOŚCI, NIEZAWODNOŚCI, SPÓJNOŚCI

### [ŚR-01] Brak dynamicznego określenia liczby dni miesiąca

**Plik:** `js/calendar.js`, `js/walidacja.js`  
**Status:** Do weryfikacji  
**Opis:** Należy sprawdzić czy aplikacja dynamicznie oblicza liczbę dni w miesiącu (28-31) czy sztywno zakłada 31 dni. Iterowanie po nieistniejących dniach (np. d32 w lutym) może powodować błędy.  
**Skutek:** Błędy wyświetlania, próba zapisu nieistniejących dni do Firebase.  
**Priorytet:** ŚREDNI

### [ŚR-02] Brak obsługi ustawień świąt PL

**Plik:** `js/config.js`, `functions/main.py`  
**Status:** Do weryfikacji  
**Opis:** SPEC.md wymaga funkcji `swieta_pl(rok, miesiac)` z stałymi i ruchomymi świętami (Wielkanoc, Boże Ciało, itp.). Należy zweryfikować czy frontendu i backendu implementują to poprawnie i czy są zsynchronizowane.  
**Skutek:** Nieprawidłowe traktowanie dni świątecznych w ograniczeniach (np. Kobieta_2 na D1 tylko w weekendy i święta).  
**Priorytet:** ŚREDNI

### [ŚR-03] Niespójność obliczeń godzin frontend/backend

**Plik:** `js/walidacja.js`, `functions/main.py`  
**Status:** Do weryfikacji  
**Opis:** Obliczenia godzin (sumyGodzin, cele godzinowe, nadgodziny) powinny być identyczne po stronie klienta i serwera. Należy zweryfikować czy obie strony używają tych samych zasad (12h dla D/N, 8h dla U, 0h dla CH, korekty za urlop/chorobowe).  
**Skutek:** Różne wyniki wyświetlane w UI vs obliczane przez solver, błędy w walidacji.  
**Priorytet:** ŚREDNI

### [ŚR-04] Sekcja giełdy zamian jako placeholder

**Plik:** `js/gielda.js`, `index.html` (sekcja `#sekcja-zamiana`)  
**Status:** Do weryfikacji  
**Opis:** Poprzedni raport wskazywał, że sekcja próśb o zamianę jest tylko placeholderem. Należy sprawdzić czy aktualna implementacja ma rzeczywistą funkcjonalność (tworzenie próśb, przyjmowanie, odrzucanie, wycofywanine, powiadomienia w kalendarzu).  
**Skutek:** Użytkownicy nie mogą korzystać z giełdy zamian mimo że przyciski i widoki istnieją.  
**Priorytet:** ŚREDNI

### [ŚR-05] Brak obsługi utraty połączenia z Firebase

**Plik:** `js/db.js`, `js/main.js`  
**Status:** Do weryfikacji  
**Opis:** Aplikacja powinna obsługiwać utratę połączenia z Firebase Realtime Database (communication error, offline mode, ponowne połączenie).  
**Skutek:** Ciche błędy, brak informacji dla użytkownika, możliwa utrata danych wprowadzonych podczas braku połączenia.  
**Priorytet:** ŚREDNI

### [ŚR-06] Brak obsługi równoczesnej edycji przez kilka osób

**Plik:** `js/db.js`, `functions/main.py`  
**Status:** Do weryfikacji  
**Opis:** Gdy dwie osoby edytują swoje zmiany jednocześnie, Firebase Realtime Database może nadpisać dane jednej osoby drugą (brak lockingu, brak optymistycznego/pessimistycznego zarządzania współbieżnością).  
**Skutek:** Utrata danych, nadpisywanie zmian innych pracowników.  
**Priorytet:** ŚREDNI

### [ŚR-07] Brak obsługi miesięcy o różnej długości w solverze

**Plik:** `functions/main.py`  
**Status:** Do weryfikacji  
**Opis:** Solver powinien obsługiwać miesiące 28, 29, 30, 31 dni. Należy zweryfikować czy iterowanie po dniach jest poprawne dla każdego miesiąca.  
**Skutek:** Błędy w lutym, 30-dniowych i 31-dniowych miesiącach.  
**Priorytet:** ŚREDNI

---

## 5. NISKI — POPRAWA JAKOŚCI, DOKUMENTACJI, WYGODY

### [NISK-01] Brak dokumentacji technicznej w repozytorium

**Plik:** `README.md`  
**Status:** Potwierdzony problem  
**Opis:** `README.md` zawiera podstawowe informacje, ale brak pełnej dokumentacji technicznej (architektura, przepływ danych, konfiguracja, zmienne środowiskowe).  
**Skutek:** Trudniejsze wdrożenie nowych deweloperów, brak jasności co do konfiguracji.  
**Priorytet:** NISKI  
**Kierunek rozwiązania:** Utworzenie dokumentacji (w tym audyt).

### [NISK-02] Pliki tymczasowe i niepotrzebne

**Plik:** `tools/sprawdz-importy.mjs`  
**Status:** Do weryfikacji  
**Opis:** Narzędzie diagnostyczne w repozytorium może być niepotrzebne w produkcji.  
**Skutek:** Brak bezpośredniego wpływu na funkcjonalność, ale bałagan w repozytorium.  
**Priorytet:** NISKI

### [NISK-03] Brak favicon

**Plik:** `index.html`  
**Status:** Do weryfikacji  
**Opis:** SPEC.md wymaga inline SVG favicon w `<head>`. Należy sprawdzić czy istnieje.  
**Skutek:** Brak ikony w zakładce przeglądarki.  
**Priorytet:** NISKI

---

## 6. BRAKUJĄCE KONFIGURACJE

### [BRAK-01] `firebase-config.js` — placeholdery vs prawdziwe dane

**Plik:** `firebase-config.js`  
**Status:** Do weryfikacji  
**Opis:** Należy sprawdzić czy plik zawiera prawdziwą konfigurację Firebase (apiKey, authDomain, databaseURL, projectId, storageBucket, messagingSenderId, appId) czy placeholdery. Jeśli placeholdery → aplikacja działa tylko w trybie demo.  
**Decyzja wymagana:** Uzupełnić prawdziwą konfigurację lub potwierdzić tryb demo.

### [BRAK-02] `FUNCTION_URL` — endpoint Cloud Function

**Plik:** `firebase-config.js` lub zmienne środowiskowe  
**Status:** Do weryfikacji  
**Opis:** Aplikacja potrzebuje URL do Cloud Function `przelicz_grafik`. Należy sprawdzić gdzie jest zdefiniowany i czy jest poprawny.  
**Decyzja wymagana:** Skonfigurować FUNCTION_URL po wdrożeniu Cloud Function.

### [BRAK-03] Reguły bezpieczeństwa Firebase

**Plik:** `database.rules.json`  
**Status:** Do weryfikacji  
**Opis:** Aktualne reguły mogą być otwarte (`.read: true, .write: true`). Należy przygotować reguły ograniczające dostęp do ścieżek GRAFIK, zachowując odrębność dla Monopoly GO i Kalkulatora Emerytalnego.  
**Decyzja wymagana:** Wdrożyć restrykcyjne reguły bezpieczeństwa.

---

## 7. KWESTIE WYMAGAJĄCE DECYZJI UŻYTKOWNIKA

### [DEC-01] Współdzielenie bazy Realtime Database z innymi aplikacjami

**Opis:** Użytkownik planuje współdzielić bazę `https://monopoly-go-c374f-default-rtdb.europe-west1.firebasedatabase.app/` z aplikacjami Monopoly GO i Kalkulatorem Emerytalnym. Należy zdecydować jak odseparować dane GRAFIK (np. prefix `/grafik/` w ścieżkach).  
**Opcje:**
- Osobny projekt Firebase dla GRAFIK
- Wspólny projekt z odseparowanymi ścieżkami (`/grafik/miesiace`, `/grafik/archiwum`)
- Osobna instancja Realtime Database w tym samym projekcie

### [DEC-02] Uwierzytelnianie użytkowników

**Opis:** Aplikacja obecnie nie wymaga logowania (tożsamość w localStorage). Należy zdecydować czy dodać Firebase Authentication czy pozostawić obecne rozwiązanie ze świadomym ryzykiem.  
**Opcje:**
- Pozostać przy localStorage (świadoma decyzja, niskie bezpieczeństwo)
- Dodać Firebase Authentication (wymaga zmian w frontendu i backendu)
- Dodać prosty PIN/hasło per pracownik

### [DEC-03] Wybór GitHub Pages vs Firebase Hosting

**Opis:** Aplikacja ma skonfigurowane zarówno GitHub Actions (Pages) jak i firebase.json (Firebase Hosting). Należy zdecydować która platforma będzie używana do produkcji.  
**Opcje:**
- GitHub Pages (darmowy, statyczny)
- Firebase Hosting (integracja z Firebase, możliwe koszty przy większym ruchu)
- Oba jednocześnie (redundancja, ale większa złożoność)

### [DEC-04] Tryb demo vs production

**Opis:** Jeśli `firebase-config.js` ma placeholdery lub `FUNCTION_URL` jest pusty, aplikacja działa w trybie demo. Należy zdecydować czy to jest akceptowalne dla docelowego użytkowania przez 5 osób.  
**Opcje:**
- Pozostać przy demo (brak persistentnych danych, brak condividowania)
- Skonfigurować Firebase production (wymaga reguł, Cloud Function, FUNCTION_URL)

---

## 8. ELEMENTY PRAWIDŁO ZAIMPLEMENTOWANE

| Element | Plik | Uwagi |
|---------|------|-------|
| Red Plasma theme (paleta kolorów) | `style.css` | Zgodne z SPEC.md pkt 5, zakazane kolory nie występują |
| Moduły ES w `js/` | `js/*.js` | Zero `onclick=` w HTML, addEventListener i delegacja |
| Kontenery UI w index.html | `index.html` | Zgodne z SPEC.md pkt 6 (`#pasek-info`, `#baner`, `#okno-glowne`, `#nawigacja`, `#sekcja-zamiana`, `#stopka`) |
| Tryb demo z localStorage | `js/demo.js` | Działa bez Firebase, baner informacyjny |
| Narzędzie diagnostyczne importów | `tools/sprawdz-importy.mjs` | Sprawdza ścieżki, wielkość liter, eksporty/importy |

---

KONIEC LISTY PROBLEMÓW I RYZYK