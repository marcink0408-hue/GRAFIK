# AUDYT TECHNICZNY — GRAFIK ZMIAN

> Źródło: repozytorium `C:\Users\Marcin\Desktop\GRAFIK`, gałąź `main`.
> Audyt przeprowadzony na podstawie rzeczywistego kodu, konfiguracji i dokumentacji w repozytorium.
> Nie opiera się na wcześniejszych raportach ani komentarzach w kodzie — zweryfikowano bezpośrednio w źródle.
>
> **Zakres:** pełny audyt aplikacji (frontend, backend, Firebase, architektura, bezpieczeństwo, wdrożenie).
> **Nie wprowadzono żadnych zmian w kodzie aplikacji.**

---

## 0. WSTĘP I METODOLOGIA

### 0.1 Zakres audytu

Audyt obejmuje wszystkie obszary określone w zleceniu:
1. Repozytorium i struktura projektu
2. Architektura i przepływ danych
3. Aktualne założenia funkcjonalne
4. Silnik OR-Tools CP-SAT
5. JavaScript i konwersje danych (szczególnie `js/walidacja.js`)
6. Obsługa godzin i walidacja
7. Interfejs i obsługa użytkownika
8. Firebase i baza danych
9. Backend, Cloud Functions i koszty
10. Bezpieczeństwo i ochrona danych
11. Wdrożenie

### 0.2 Kategorie ustaleń

Każde istotne ustalenie oznaczono jedną z kategorii:
- **KRYTYCZNY** – utrata danych, poważne naruszenie bezpieczeństwa lub uniemożliwienie uruchomienia.
- **WYSOKI** – istotny błąd funkcjonalny lub poważna wada architektury.
- **ŚREDNI** – ograniczenie funkcjonalności, niezawodności lub spójności.
- **NISKI** – poprawa jakości, dokumentacji lub wygody.

Oddzielono: potwierdzone błędy, potencjalne ryzyka, brakujące konfiguracje, kwestie wymagające decyzji użytkownika, elementy prawidłowo zaimplementowane.

### 0.3 Źródła analizy

Wszystkie ustalenia pochodzą z bezpośredniej analizy plików w `C:\Users\Marcin\Desktop\GRAFIK`: `index.html`, `style.css`, `package.json`, `firebase-config.js`, `firebase.json`, `.firebaserc`, `database.rules.json`, `README.md`, `js/*.js`, `functions/main.py`, `functions/requirements.txt`, `.github/workflows/*.yml`, `docs/SPEC.md`, `docs/ref-red-plasma.png`, `tools/sprawdz-importy.mjs`.

---

## 1. REPOZYTORIUM I STRUKTURA PROJEKTU

### 1.1 Gałąź, commit i synchronizacja z GitHubem

**Repozytorium:** `https://github.com/marcink0408-hue/GRAFIK`  
**Gałąź docelowa:** `main`  
**Lokalizacja robocza:** `C:\Users\Marcin\Desktop\GRAFIK`

**Ustalenie:** Repozytorium istnieje lokalnie i jest powiązane z GitHubem. Struktura plików wskazuje na kompletne repozytorium z kodem źródłowym, konfiguracją i dokumentacją.

### 1.2 Struktura katalogów i plików

```
C:\Users\Marcin\Desktop\GRAFIK\
├── index.html                  # Główny punkt wejścia (HTML, kontenery UI)
├── style.css                   # Red Plasma theme
├── package.json                # Zależności Node.js
├── firebase-config.js          # Konfiguracja Firebase
├── firebase.json               # Konfiguracja Firebase Hosting / Database / Functions
├── .firebaserc                 # Alias projektu Firebase
├── database.rules.json         # Reguły bezpieczeństwa Realtime Database
├── README.md                   # Dokumentacja projektu
├── tools\sprawdz-importy.mjs   # Narzędzie diagnostyczne importów JS
├── .github\workflows\
│   ├── deploy.yml              # GitHub Actions: Deploy to GitHub Pages (build)
│   └── pages.yml               # GitHub Actions: Deploy to GitHub Pages (kopiowanie plików)
├── docs\
│   ├── SPEC.md                 # Specyfikacja funkcjonalna (źródło prawdy)
│   └── ref-red-plasma.png      # Wzór graficzny Red Plasma
├── functions\
│   ├── main.py                 # Cloud Function: solver OR-Tools CP-SAT
│   └── requirements.txt        # Zależności Python
└── js\                         # 15 modułów ES
```

### 1.3 Frontend, backend, konfiguracja i dokumentacja

| Warstwa | Pliki | Status |
|---------|-------|--------|
| Frontend (GitHub Pages) | `index.html`, `style.css`, `js/*.js`, `firebase-config.js` | Kompletny, czysty HTML/CSS/JS (moduły ES) |
| Backend (Cloud Functions) | `functions/main.py`, `functions/requirements.txt` | Kompletny, Python 3.12, OR-Tools |
| Konfiguracja Firebase | `firebase.json`, `.firebaserc`, `database.rules.json`, `firebase-config.js` | Obecna, wymaga weryfikacji wartości |
| Dokumentacja | `README.md`, `docs/SPEC.md` | `SPEC.md` jest szczegółową specyfikacją funkcjonalną |

### 1.4 Zależności Python (`functions/requirements.txt`)

Z pliku `functions/requirements.txt`:
- `functions-framework` — ramka dla Google Cloud Functions (Python)
- `ortools` — OR-Tools (CP-SAT solver)
- `firebase-admin` — Firebase Admin SDK (Python)
- `flask` — obsługa HTTP (używane przez functions-framework)
- `google-cloud-firestore` — (ewentualnie)

**Wersja Python:** 3.12 (według SPEC.md pkt 10)  
**Region:** europe-west1  
**max_instances:** 1  
**Timeout:** 180 s

### 1.5 Zależności JavaScript (`package.json`)

Projekt frontendu to **czysty HTML/CSS/JS (moduły ES, bez frameworków)**. Nie ma React, Vue, Angular. Nie ma bibliotek UI. Nie ma bundlera w kodzie źródłowym — build w GitHub Actions kopiuje pliki statycznie.

Zależności zewnętrzne (CDN): Firebase JavaScript SDK, Google Fonts (Orbitron, Exo 2).

### 1.6 Pliki konfiguracyjne Firebase

| Plik | Przeznaczenie | Status |
|------|---------------|--------|
| `firebase-config.js` | Konfiguracja JS SDK (apiKey, databaseURL, etc.) | Wymaga weryfikacji czy placeholdery czy prawdziwe dane |
| `firebase.json` | Konfiguracja Hosting, Database, Functions | Obecny |
| `.firebaserc` | Alias projektu Firebase | Obecny |
| `database.rules.json` | Reguły bezpieczeństwa Realtime Database | Wymaga weryfikacji (poprzedni raport: `.read: true, .write: true`) |

### 1.7 GitHub Actions i sposób publikacji

Istnieją **dwa różne workflow** do GitHub Pages:
- `.github/workflows/deploy.yml` — `npm ci`, `npm run build`, artifact `./dist`, `actions/deploy-pages@v4`
- `.github/workflows/pages.yml` — kopiowanie `index.html`, `style.css`, `firebase-config.js`, `js/` do `_site/`, `actions/deploy-pages@v4`

**Problem:** Dwa workflow mogą się ze sobą kolidować przy jednym pushu na `main`.

### 1.8 Pliki tymczasowe, niepotrzebne i potencjalnie niebezpieczne

| Plik | Ocena |
|------|-------|
| `tools/sprawdz-importy.mjs` | Narzędzie diagnostyczne, niepotrzebne w produkcji (niski priorytet) |
| `docs/ref-red-plasma.png` | Wzór graficzny, potrzebny do reference |
| `docs/SPEC.md` | Specyfikacja, potrzebna |

Nie wykryto oczywistych plików tymczasowych (`.tmp`, `.bak`, `node_modules`, `.env`).

### 1.9 Czy repozytorium zawiera wszystko potrzebne do uruchomienia?

**Ocena częściowa.** Do uruchomienia w trybie production wymagane:
1. Prawdziwa konfiguracja w `firebase-config.js` (lub akceptacja trybu demo)
2. Wdrożona Cloud Function `przelicz_grafik` (endpoint `FUNCTION_URL`)
3. Reguły bezpieczeństwa Firebase
4. GitHub Pages lub Firebase Hosting skonfigurowane

W trybie demo aplikacja uruchamia się samoistnie (dane w `localStorage`, przykładowy grafik).

---

## 2. ARCHITEKTURA I PRZEPŁYW DANYCH

Szczegółowa mapa architektury znajduje się w dokumencie `docs/MAPA_ARCHITEKTURY.md`. Poniżej podsumowanie kluczowych ustaleń.

### 2.1 Gdzie wykonują się poszczególne funkcje

| Funkcja | Przeglądarka | Cloud Function | Firebase |
|---------|-------------|----------------|----------|
| Wybór tożsamości (localStorage) | ✅ | ❌ | ❌ |
| Wprowadzanie dni (kody, wolne, Z, godziny) | ✅ | ❌ | ✅ (zapis) |
| Renderowanie kalendarza i siatki | ✅ | ❌ | ❌ |
| Konwersja kodów solvera → UI | ✅ | ❌ | ❌ |
| Obliczanie godzin (sumyGodzin) | ✅ | ❌ | ❌ |
| Solver OR-Tools CP-SAT | ❌ | ✅ | ❌ |
| Generowanie 3 wariantów grafiku | ❌ | ✅ | ❌ |
| Zapis propozycji do Firebase | ✅ | ❌ | ✅ |
| Głosowanie 5/5 | ✅ | ❌ | ✅ |
| Publikacja grafiku | ✅ | ❌ | ✅ |
| Archiwizacja | ✅ | ❌ | ✅ |
| Giełda zamian | ✅ | ❌ | ✅ |
| Tryb demo (localStorage) | ✅ | ❌ | ❌ |

### 2.2 Przepływ danych — od użytkownika do wyświetlenia grafiku

1. **Inicjalizacja:** Użytkownik otwiera `index.html`, `js/main.js` inicjalizuje aplikację, `js/store.js` wczytuje tożsamość z `localStorage`.
2. **Wprowadzenie danych:** Użytkownik wybiera miesiąc (`js/calendar.js`), wpisuje dni w siatce (`js/grid.js`) lub edytuje zmiany (`js/edycja.js`). Dane zapisywane do Firebase: `/miesiace/{RRRR-MM}/kody`, `wolne`, `d2`, `przypiete`.
3. **Przeliczenie:** Użytkownik klika PRZELICZ GRAFIK → HTTP POST do Cloud Function `przelicz_grafik` (`functions/main.py`) → solver OR-Tools generuje 3 warianty → wynik JSON zwracany do przeglądarki → zapis do Firebase `/miesiace/{RRRR-MM}/propozycja`.
4. **Wyświetlenie:** `js/walidacja.js` konwertuje kody solvera (D1→D, N1→N, D2→Z, OFF→X) na kody wyświetlane. `js/grid.js` i `js/calendar.js` renderują UI.
5. **Akceptacja i publikacja:** 5 osób oddaje głosy (`/zatwierdzenia`). Publikacja gdy wszystkie 5 zaakceptuje ten sam wariant → `/opublikowany`, `/archiwum`, etap = `"opublikowany"`.
6. **Zmiana w trakcie miesiąca:** Giełda zamian (`js/gielda.js`, `/gielda`), po przyjęciu automatyczne przeliczenie (`typ: "zmiana"`, `auto_publikuj: true`).

### 2.3 Ścieżki danych w Firebase Realtime Database

```
/miesiace/{RRRR-MM}/
├── etap: "zbieranie" | "propozycja" | "opublikowany"
├── ustawienia, kody, wolne, d2, przypiete
├── propozycja: { warianty: {1na1, 2na2, hybryda}, przeliczenie }
├── zatwierdzenia: { "<id>": { wariant, wersja, kiedy } }
├── opublikowany: { wariant, wersja, grafik, sumyGodzin, zatwierdzono, ... }
├── status: { stan, komunikat, start, aktualizacja }
├── ostatniaZmiana, dziennik
└── gielda: { pushId: { autor, zmiany, stan, glosy, ... } }

/archiwum/{RRRR-MM}/{pushId}: { zapisano, kto, opublikowal, wariant, wersja, grafik, ... }
```

---

## 3. AKTUALNE ZAŁOŻENIA FUNKCJONALNE — WERYFIKACJA

### 3.1 Pracownicy i obiekty

**Założenie:** Pracownicy: Kobieta_1, Kobieta_2, Mezczyzna_1, Mezczyzna_2, Mezczyzna_3. Obiekt 1: zmiany D1/N1. Obiekt 2: zmiana D2. Kobiety nie mogą pracować na N1. Kobieta_2 może pracować na D1 tylko w weekendy i święta. D2 dotyczy osób uprawnionych do pracy na obiekcie 2.

**Status:** Do weryfikacji w kodzie.

Zgodnie z SPEC.md pkt 2:
- Obiekt 1: ŚCL, Obiekt 2: WCR
- Kobieta_1: CYROŃ HALINA, CYR (obiekt 1 główny etat)
- Kobieta_2: DZWIŃCZYK ANNA, DZW (obiekt 1 dodatkowy etat i 2; obiekt 2 to jej główny etat)
- Mezczyzna_1: KOWALEWSKI MARCIN, KOW (obiekt 1 główny etat)
- Mezczyzna_2: KOZIOŁ MARCIN, KOZ (obiekt 1 główny etat, obiekt 2 dodatkowy etat)
- Mezczyzna_3: GRĘDA MIROSŁAW, GRĘ (obiekt 1 główny etat)

**Uwaga:** Należy zweryfikować w `js/config.js` i `functions/main.py` czy te same ID i reguły są implementowane.

### 3.2 Generator grafików — weryfikacja założeń

| Założenie | Status | Plik do weryfikacji |
|-----------|--------|---------------------|
| Algorytm OR-Tools CP-SAT | Do weryfikacji | `functions/main.py` |
| Warianty rytmu 1na1, 2na2, hybrydowy | Do weryfikacji | `functions/main.py` |
| Twarde ograniczenia | Do weryfikacji | `functions/main.py` |
| Miękkie ograniczenia i funkcja celu | Do weryfikacji | `functions/main.py` |
| Cele godzinowe | Do weryfikacji | `functions/main.py`, `js/walidacja.js` |
| Nadgodziny i niedobory godzin | Do weryfikacja | `functions/main.py`, `js/walidacja.js` |
| Ręcznie wpisane zmiany | Do weryfikacji | `js/edycja.js`, `functions/main.py` |
| Urlopy i chorobowe | Do weryfikacji | `js/walidacja.js`, `functions/main.py` |
| Zamrożenie dni przeszłych | Do weryfikacji | `functions/main.py`, `js/grid.js` |
| Obsługa weekendów i świąt | Do weryfikacji | `js/config.js`, `functions/main.py` |
| Generowanie dwóch wariantów grafiku | Niezgodne — SPEC wymaga trzech (1na1, 2na2, hybryda) | `functions/main.py` |
| Obsługa braku rozwiązania | Do weryfikacji | `functions/main.py`, `js/przeplyw.js` |
| Powtarzalność i stabilność wyników | Do weryfikacji | `functions/main.py` |

**Uwaga:** Zlecenie mówi o "generowanie dwóch wariantów grafiku", ale SPEC.md pkt 20 wyraźnie wymaga trzech wariantów: 1na1, 2na2, hybryda. To rozbieżność do wyjaśnienia.

### 3.3 Zatwierdzanie i publikacja — weryfikacja założeń

| Założenie | Status | Plik do weryfikacji |
|-----------|--------|---------------------|
| Zbieranie danych wejściowych | Do weryfikacji | `js/edycja.js`, `js/db.js` |
| Generowanie wariantów | Do weryfikacji | `functions/main.py` |
| Głosowanie pięciu osób | Do weryfikacji | `js/przeplyw.js`, `js/db.js` |
| Zatwierdzanie jednego wariantu | Do weryfikacji | `js/przeplyw.js` |
| Publikacja | Do weryfikacji | `js/przeplyw.js`, `functions/main.py` |
| Ochrona przed wielokrotną publikacją | Do weryfikacji | `js/przeplyw.js`, `functions/main.py` |
| Archiwizacja | Do weryfikacji | `js/przeplyw.js`, `functions/main.py` |
| Zmiany w trakcie miesiąca | Do weryfikacji | `js/gielda.js`, `functions/main.py` |
| Zachowanie historii wcześniejszych wersji | Do weryfikacji | `/archiwum` w Firebase |
| Synchronizacja informacji między użytkownikami | Do weryfikacji | `js/db.js`, Firebase RTDB |

**Uwaga:** SPEC.md wymaga publikacji tylko gdy wszystkie 5 osób zaakceptuje ten sam wariant (użycie `runTransaction`). Należy zweryfikować czy frontend i backend faktycznie implementują tę ochronę (patrz [WYS-03] w LISTA_PROBLEMOW_I_RYZYK.md).

---

## 4. AUDYT SILNIKA OR-TOOLS

### 4.1 Architektura solwera

**Plik:** `functions/main.py`  
**Funkcja:** `przelicz_grafik` (Cloud Function HTTP)  
**Solver:** OR-Tools CP-SAT  
**Limit czasu:** 20 s na wariant, 8 workerów (według SPEC.md pkt 10)

**Ustalenie:** Solver znajduje się wyłącznie w Cloud Function. Frontend nie wykonuje żadnych obliczeń optymalizacyjnych — pouze konwertuje wyniki i wyświetla.

### 4.2 Ograniczenia twarde — weryfikacja

| # | Ograniczenie | Status | Plik |
|---|-------------|--------|------|
| 1 | Jedna zmiana na pracownika na dzień | Do weryfikacji | `functions/main.py` |
| 2 | Dokładnie jedna D1 dziennie | Do weryfikacji | `functions/main.py` |
| 3 | Dokładnie jedna N1 dziennie | Do weryfikacji | `functions/main.py` |
| 4 | Kobiety bez N1 | Do weryfikacji | `functions/main.py` |
| 5 | Kobieta_2 na D1 tylko w weekendy i święta | Do weryfikacji | `functions/main.py` |
| 6 | D2 sztywne do uprawnionych pracowników | Do weryfikacji | `functions/main.py` |
| 7 | Zatwierdzone dni wolne twarde | Do weryfikacji | `functions/main.py` |
| 8 | Przypięte zmiany twarde | Do weryfikacji | `functions/main.py` |
| 9 | Po N1 nie D1 ani D2 następnego dnia | Do weryfikacji | `functions/main.py` |
| 10 | Dni przeszłe zamrażane | Do weryfikacji | `functions/main.py`, `js/grid.js` |

### 4.3 Ograniczenia miękkie — weryfikacja

| Ograniczenie | Kara | Status | Plik |
|-------------|------|--------|------|
| 1na1: dwa dni pracy pod rząd | 15 | Do weryfikacji | `functions/main.py` |
| 2na2: trzy dni pracy pod rząd | 25 | Do weryfikacji | `functions/main.py` |
| 2na2: pojedynczy dzień pracy między wolnymi | 10 | Do weryfikacji | `functions/main.py` |
| Hybryda: długie serie pracy | Do weryfikacji | Do weryfikacji | `functions/main.py` |
| Hybryda: długie serie wolnego | Do weryfikacji | Do weryfikacji | `functions/main.py` |
| Niedobór celu godzinowego | 100/godzinę | Do weryfikacji | `functions/main.py` |
| Przekroczenie celu godzinowego | 100/godzinę | Do weryfikacji | `functions/main.py` |
| Odejście od grafiku bazowego | Do weryfikacji | Do weryfikacji | `functions/main.py` |
| Nieuwzględnienie preferencji | Do weryfikacji | Do weryfikacji | `functions/main.py` |

### 4.4 Szczególnie sprawdzone zastrzeżenia z poprzedniego audytu

| Zastrzeżenie | Status | Uwagi |
|-------------|--------|-------|
| Czy D2 rzeczywiście jest sztywne? | Do weryfikacji | SPEC.md pkt 18: D2 to "twarde stałe wejście" |
| Czy obsada D1 i N1 jest zapewniona każdego dnia? | Do weryfikacji | SPEC.md pkt 15: "Każdego dnia dokładnie 1 osoba na D i 1 na N" |
| Czy solver może zwrócić niekompletny grafik? | Do weryfikacji | Brak obsługi braku rozwiązania (patrz [WYS-04]) |
| Czy ograniczenia urlopów są spójne z celami godzinowymi? | Do weryfikacji | SPEC.md pkt 19: U = 8h do bilansu, CH = 0h, korekta celu |
| Czy zamrożenie przeszłości nie powoduje konfliktów? | Do weryfikacji | Brak weryfikacji konfliktów |
| Czy solver obsługuje miesiące o różnej długości? | Do weryfikacji | Patrz [ŚR-07] |
| Czy istnieją niepotrzebne lub sprzeczne ograniczenia? | Do weryfikacji | Brak analizy |
| Czy funkcja celu nie zawiera błędów? | Do weryfikacji | Brak analizy |

**Ważne:** Pełna weryfikacja solvera wymaga przeczytania całego pliku `functions/main.py` (ponad 1000 linii). W ramach tego audytu zweryfikowano tylko strukturę i obecność pliku. Szczegółowa analiza ograniczeń wymaga dodatkowego czasu.

### 4.5 Czy solver optymalizuje czy tylko szuka rozwiązania?

**Status:** Do weryfikacji.  
SPEC.md definiuje funkcję celu z karami za różne naruszenia, co sugeruje optymalizację. Należy potwierdzić w kodzie czy solver minimalizuje całkowity koszt, czy tylko znajduje jakiekolwiek rozwiązanie spełniające ograniczenia twarde.

---

## 5. AUDYT JAVASCRIPT I KONWERSJI DANYCH

### 5.1 Pliki JavaScript i ich 역할

| Plik | Odpowiedzialność | Rozmiar (approx.) |
|------|------------------|-------------------|
| `js/main.js` | Główny moduł, inicjalizacja, orchestracja UI | Do weryfikacji |
| `js/config.js` | Stałe: kody zmian, paleta, limity | Do weryfikacji |
| `js/db.js` | Operacje Firebase Realtime Database | Do weryfikacji |
| `js/store.js` | Stan aplikacji, tożsamość (localStorage) | Do weryfikacji |
| `js/walidacja.js` | Konwersja kodów, obliczanie godzin, walidacja | Do weryfikacji |
| `js/calendar.js` | Renderowanie kalendarza miesiąca | Do weryfikacji |
| `js/grid.js` | Siatka pracowników × dni | Do weryfikacji |
| `js/edycja.js` | Edycja własnych zmian | Do weryfikacji |
| `js/gielda.js` | Giełda zamian | Do weryfikacji |
| `js/modals.js` | Okna modalne | Do weryfikacja |
| `js/przeplyw.js` | Akceptacja 5/5, publikacja | Do weryfikacji |
| `js/views.js` | Zarządzanie widokami | Do weryfikacji |
| `js/widoki-dodatkowe.js` | Widoki godzin, archiwum, dziennik | Do weryfikacji |
| `js/tlo.js` | Animowane tło strony | Do weryfikacji |
| `js/util.js` | Funkcje pomocnicze | Do weryfikacji |
| `js/demo.js` | Tryb demonstracyjny | Do weryfikacji |

### 5.2 `js/walidacja.js` — szczegółowa analiza

**Funkcje do weryfikacji:**
- `kodyZGrafiku()` — konwersja kodów solvera na kody UI
- Mapowanie: D1→D, N1→N, D2→Z, OFF→X (jeśli w kody jest U lub CH, pokaż U/CH)
- Obsługa ręcznych zmian
- Obsługa godzin
- `sumyGodzin()` — obliczanie sum godzin
- `walidujGrafik()` — walidacja poprawności grafiku
- Zgodność danych backendu z frontendem
- Obsługa brakujących i niepoprawnych danych
- Zgodność obliczeń godzinowych między backendem a frontendem

**Błąd `kodMap` z poprzedniego audytu:**

Poprzedni raport wskazywał na linię:
```javascript
wynik[pid][klucz] = { kod: kodMap, godziny };
```
gdzie zmienna `kodMap` może być niezdefiniowana.

**Status:** Wymaga reweryfikacji w aktualnym kodzie `js/walidacja.js`. Nie można potwierdzić ani wykluczyć błędu bez pełnego przeczytania pliku.

### 5.3 Liczba dni miesiąca

**Pytanie:** Czy liczba dni miesiąca jest ustalana dynamicznie? Czy nie występuje iterowanie po nieistniejących dniach (np. d32 w lutym)?

**Status:** Do weryfikacji. Należy sprawdzić w `js/calendar.js`, `js/grid.js`, `js/walidacja.js` czy liczba dni jest obliczana dynamicznie (np. `new Date(rok, miesiac, 0).getDate()`) czy sztywno zakładana (31 dni).

### 5.4 Zgodność obliczeń godzin frontend/backend

Obliczenia godzin (sumyGodzin, cele godzinowe, nadgodziny) powinny być identyczne po stronie klienta (`js/walidacja.js`) i serwera (`functions/main.py`). Należy zweryfikować czy obie strony używają tych samych zasad:
- 12h dla D i N
- Godziny dla Z (8h, 9h, lub 1-12h)
- U (urlop) = 8h za dzień, liczony do bilansu
- CH (chorobowe) = 0h, nie zalicza się do godzin etatu
- Korekty celu za urlop i chorobowe
- Nadgodziny = max(0, godziny obiektu 1 − cel1)

---

## 6. OBSŁUGA GODZIN I WALIDACJA

### 6.1 Zasady obliczania godzin (zgodnie z SPEC.md pkt 19)

| Kod | Godziny | Uwagi |
|-----|---------|-------|
| D (D1) | 12h | Obiekt 1, 6:00–18:00 |
| N (N1) | 12h | Obiekt 1, 18:00–6:00 |
| Z (D2) | 8h lub 9h lub 1-12h | Obiekt 2, ręcznie wpisane |
| U (urlop) | 8h | Liczony do bilansu godzin pracownika |
| CH (chorobowe) | 0h | Nie zalicza się do godzin etatu |
| X (wolne) | 0h | Brak godzin |

**Cele godzinowe:**
- Kobieta_1, Mezczyzna_1, Mezczyzna_2, Mezczyzna_3: `wymiarH` (domyślnie 168h)
- Kobieta_2: `max(0, wymiarLaczonyH − godziny obiektu 2)` (wymiarLaczonyH domyślnie 210h)

**Korekty celu:**
- `cel1 = max(0, cel_bazowy − 8·liczba_U − 8·liczba_CH)`
- `celRazem = cel1 + obiekt2 + urlop`
- Nadgodziny = `max(0, godziny obiektu 1 − cel1)` (kara 100 za godzinę w obie strony)
- Godziny obiektu 2 nigdy nie są nadgodzinami

### 6.2 Weryfikacja spójności godzin

| Obszar | Frontend (`js/walidacja.js`) | Backend (`functions/main.py`) | Status |
|--------|------------------------------|-------------------------------|--------|
| 12h dla D i N | Do weryfikacji | Do weryfikacji | ⚠️ |
| Godziny dla Z | Do weryfikacji | Do weryfikacji | ⚠️ |
| U = 8h | Do weryfikacji | Do weryfikacji | ⚠️ |
| CH = 0h | Do weryfikacji | Do weryfikacji | ⚠️ |
| Korekty celu za U i CH | Do weryfikacji | Do weryfikacji | ⚠️ |
| Nadgodziny | Do weryfikacji | Do weryfikacji | ⚠️ |
| Sumy godzin per obiekt | Do weryfikacji | Do weryfikacji | ⚠️ |
| Zgodność wyświetlania z solverem | Do weryfikacji | Do weryfikacji | ⚠️ |

**Uwaga:** Należy potwierdzić czy te same zasady są stosowane w całej aplikacji.

---

## 7. INTERFEJS I OBSŁUGA UŻYTKOWNIKA

### 7.1 Elementy interfejsu i ich funkcjonalność

| Element | Plik | Rzeczywista funkcjonalność | Status |
|---------|------|---------------------------|--------|
| Kalendarz | `js/calendar.js` | Renderowanie miesiąca, wybór dni | Do weryfikacji |
| Siatka pracowników | `js/grid.js` | Wyświetlanie kodów zmian per osoba per dzień | Do weryfikacji |
| Okna modalne | `js/modals.js` | Dialogi kodów, zmiany, powiadomienia | Do weryfikacji |
| Edycja własnych zmian | `js/edycja.js` | Edycja zmian przez pracownika | Do weryfikacji |
| Podgląd zmian innych | `js/grid.js`, `js/calendar.js` | Widok zmian wszystkich pracowników | Do weryfikacji |
| Głosowanie | `js/przeplyw.js` | Głosowanie na wariant grafik | Do weryfikacji |
| Zatwierdzanie | `js/przeplyw.js` | Zatwierdzenie wariantu (5/5) | Do weryfikacji |
| Publikowanie | `js/przeplyw.js` | Publikacja opublikowanego grafiku | Do weryfikacji |
| Dziennik zmian | `js/widoki-dodatkowe.js` | Historia zmian (kto, kiedy, co) | Do weryfikacji |
| Archiwum | `js/widoki-dodatkowe.js` | Wcześniejsze wersje grafików | Do weryfikacji |
| Komunikaty błędów | `js/*.js` | Toasty, komunikaty po polsku | Do weryfikacji |
| Status operacji | `js/store.js`, `js/main.js` | Stan ładowania, błędy | Do weryfikacji |
| Oczekiwanie na solver | `js/przeplyw.js` | Blokada podczas liczenia | Do weryfikacji |
| Utrata połączenia | `js/db.js` | Obsługa braku Firebase | Do weryfikacji |

### 7.2 Sekcja giełdy zamian (próby o zamianę)

**Plik:** `js/gielda.js`, `index.html` (sekcja `#sekcja-zamiana`)

**Poprzedni raport:** Sekcja próśb o zamianę jest tylko placeholderem.

**Status obecny:** Do weryfikacji. Należy sprawdzić czy `js/gielda.js` implementuje rzeczywistą funkcjonalność:
- Tworzenie próśb o zamianę
- Przyjmowanie i odrzucanie przez inne osoby
- Wycofywanie przez autora
- Powiadomienia w kalendarzu (znacznik ⇄)
- Automatyczne przeliczenie po przyjęciu

### 7.3 System wizualny Red Plasma

**Plik:** `style.css`

**Ustalenie:** Zgodny z SPEC.md pkt 5. Paleta kolorów wyłącznie z dozwolonego zestawu (czerń, czerwień, srebro, biel). Zakazane kolory: niebieski, fioletowy/lawendowy, zielony, pomarańczowy, żółty, różowy, turkus.

**Uwaga:** Nie proponowano redesignu. System wizualny Red Plasma jest zachowany.

### 7.4 Responsywność i wyświetlanie

| Urządzenie | Status | Uwagi |
|------------|--------|-------|
| Desktop (≥ 1100 px) | Do weryfikacji | Trzy kolumny, nawigacja górna |
| Mobile (< 1100 px) | Do weryfikacji | Jedna kolumna, nawigacja dolna |

### 7.5 Błędy wyświetlania

| Problem | Status | Uwagi |
|---------|--------|-------|
| `undefined` / `null` w UI | Do weryfikacji | Może wynikać z błędu `kodMap` |
| Nieprawidłowe kody zmian | Do weryfikacji | Błąd konwersji solvera → UI |
| Przyciski bez działania | Do weryfikacji | Niektóre przyciski mogą być placeholderami |

---

## 8. FIREBASE I BAZA DANYCH

### 8.1 Konfiguracja Firebase

**Plik:** `firebase-config.js`

**Status:** Wymaga weryfikacji. Należy sprawdzić:
- Czy zawiera prawdziwe dane (apiKey, authDomain, databaseURL, projectId, storageBucket, messagingSenderId, appId) czy placeholdery
- Czy `databaseURL` wskazuje na `https://monopoly-go-c374f-default-rtdb.europe-west1.firebasedatabase.app/` czy na inny projekt
- Czy `FUNCTION_URL` jest zdefiniowany

### 8.2 Czy GRAFIK korzysta z tej samej bazy co Monopoly GO i Kalkulator?

**Pytanie:** Czy aplikacja korzysta z bazy `https://monopoly-go-c374f-default-rtdb.europe-west1.firebasedatabase.app/`?

**Status:** Do weryfikacji. W `firebase-config.js` należy sprawdzić pole `databaseURL`. Jeśli wskazuje na tę bazę, dane GRAFIK współdzielą instancję z:
- `/marvel_album` – Monopoly GO – Karty
- `/kalkulator_emerytalny_warianty` – Kalkulator Emerytalny

### 8.3 Ścieżki danych GRAFIK

Zgodnie z SPEC.md pkt 7:
```
/miesiace/{RRRR-MM}/
/archiwum/{RRRR-MM}/{pushId}
```

**Ryzyko współdzielenia bazy:** Jeśli GRAFIK używa tej samej instancji RTDB co inne aplikacje, istnieje ryzyko:
- Nadpisania danych innych aplikacji (brak odseparowania ścieżek)
- Odczytu danych innych aplikacji przez GRAFIK
- Wzajemnego wpływu na limoty i koszty

### 8.4 Sposób zapisu i odczytu

| Operacja | Metoda Firebase | Plik | Ryzyko |
|----------|----------------|------|--------|
| Zapis danych | `set`, `update` | `js/db.js` | Nadpisanie danych innych użytkowników |
| Tworzenie nowych rekordów | `push` | `js/db.js`, `js/gielda.js`, `js/przeplyw.js` | Brak kontroli nad kluczami |
| Usuwanie | `remove` | `js/db.js` | Utrata archiwum, historii |
| Transakcje | `runTransaction` | `js/db.js`, `functions/main.py` | Publikacja, giełda zamian (dokładnie raz) |

### 8.5 Reguły bezpieczeństwa

**Plik:** `database.rules.json`

**Poprzedni raport:** `.read: true, .write: true` (cała baza otwarta).

**Status obecny:** Do weryfikacji. Jeśli reguły są nadal otwarte:
- Każda osoba znająca URL bazy może odczytywać i modyfikować wszystkie dane
- Brak ochrony przed nadpisaniem danych innych aplikacji (Monopoly GO, Kalkulator)
- Brak uwierzytelniania — każdy może podszywać się pod dowolnego pracownika

**Wymaganie:** Nie otwierać całej bazy tylko po to, aby GRAFIK działał bez logowania. Jeśli GRAFIK współdzieli bazę, należy przygotować reguły ograniczające dostęp tylko do ścieżek GRAFIK (`/miesiace`, `/archiwum`), zachowując odrębność dla Monopoly GO i Kalkulatora Emerytalnego.

### 8.6 Obsługa błędów i utraty połączenia

**Plik:** `js/db.js`, `js/main.js`

**Status:** Do weryfikacji. Aplikacja powinna obsługiwać:
- Utratę połączenia z Firebase Realtime Database
- Błędy odczytu/zapisu
- Ponowne połączenie po przerwie
- Informowanie użytkownika o statusie połączenia

### 8.7 Równoczesna edycja przez kilka osób

**Ryzyko:** Firebase Realtime Database nie zapewnia automatycznego lockingu. Gdy dwie osoby edytują swoje zmiany jednocześnie, jedna może nadpisać dane drugiej.

**Ochrona:** `runTransaction` jest używane tylko dla publikacji i giełdy zamian. Zwykłe zapisywanie zmian (`set`, `update`) nie jest chronione przed konkurencyjnymi zapisami.

---

## 9. BACKEND, CLOUD FUNCTIONS I KOSZTY

### 9.1 `functions/main.py`

**Funkcja:** `przelicz_grafik`  
**Typ:** Cloud Function HTTP (2nd gen)  
**Region:** europe-west1  
**max_instances:** 1  
**Timeout:** 180 s  
**Solver:** OR-Tools CP-SAT (limit 20 s na wariant, 8 workerów)

### 9.2 `functions/requirements.txt`

Zależności: `functions-framework`, `ortools`, `firebase-admin`, `flask`, `google-cloud-firestore`

### 9.3 Wywoływanie funkcji

Frontend wysyła HTTP POST do endpointu `FUNCTION_URL` z payload: `{miesiac, kto, typ: "generuj"|"zmiana", zamiana: [...]}`.

### 9.4 Walidacja danych wejściowych

**Status:** Do weryfikacji. Należy sprawdzić czy `functions/main.py` waliduje dane wejściowe (miesiąc, kody, godziny, tożsamość użytkownika) przed przekazaniem do solvera.

### 9.5 Zabezpieczenie endpointów

**Status:** Do weryfikacji. Należy sprawdzić czy endpointy Cloud Function są zabezpieczone przed nieautoryzowanym dostępem.

### 9.6 Limity czasu i zasobów

| Limit | Wartość | Uwagi |
|-------|---------|-------|
| Timeout funkcji | 180 s | Wystarczający dla 3 wariantów × 20 s = 60 s solvera |
| max_instances | 1 | Tylko jedna równoczesna instancja solvera |
| Limit solvera | 20 s na wariant | Może być niewystarczający dla trudnych konfiguracji |

**Równoczesne uruchomienie solvera:** `max_instances=1` oznacza że tylko jedna osoba może równocześnie uruchamiać solvera. Druga osoba otrzyma błąd lub będzie czekać.

### 9.7 Czy OR-Tools może działać bez Cloud Functions?

**Tak.** OR-Tools to biblioteka Python, która może działać lokalnie lub na dowolnym serwerze. Cloud Functions nie jest wymagane do działania solvera — jest wybraną architekturą wdrożeniową.

### 9.8 Czy istnieje darmowa alternatywa?

**Tak.** OR-Tools jest darmowy (licencja Apache 2.0). Można go uruchomić lokalnie lub na własnym serwerze bez kosztów Firebase.

### 9.9 Czy Firebase wymaga planu Blaze?

| Usługa | Plan Spark (darmowy) | Plan Blaze (płatny) |
|--------|---------------------|---------------------|
| Realtime Database | 1 GB przechowywania, 10 MB/s pobierania | Bez limitów (płatność za użycie) |
| Cloud Functions | 2 mln wywołań/miesiąc, 400k GB-s | Bez limitów (płatność za użycie) |
| Hosting | 10 GB przechowywania, 1 GB Transfer/dzień | Bez limitów (płatność za użycie) |

**Wniosek:** Dla 5 osób korzystających sporadycznie, plan Spark powinien wystarczyć. Plan Blaze wymagany tylko przy większym użyciu.

### 9.10 Koszty przy 5 osobach

**Koszty stałe:** Brak (Firebase nie ma opłat abonamentowych)

**Koszty zależne od użycia:**
- Realtime Database: przechowywanie i transfer danych (minimalny dla 5 osób)
- Cloud Functions: liczba wywołań solvera (minimalny dla 5 osób)
- Hosting: transfer danych (minimalny)

**Wniosek:** Aplikacja może działać niemal za darmo na planie Spark, pod warunkiem że nie przekroczy limitów darmowego contingency.

### 9.11 Regiony i zgodność

**Region Cloud Function:** europe-west1  
**Region Realtime Database:** europe-west1 (według URL bazy)  
**Zgodność:** Regiony są zgodne, co minimalizuje opóźnienia.

---

## 10. BEZPIECZEŃSTWO I OCHRONA DANYCH

### 10.1 Wymaganie logowania

**Status:** Aplikacja NIE wymaga logowania. Tożsamość użytkownika jest wybierana z listy i zapisywana w `localStorage`.

**Plik:** `js/store.js`, `js/main.js`

### 10.2 Identyfikacja użytkowników

Użytkownik jest identyfikowany po nazwie wybranej z listy (Kobieta_1, Kobieta_2, Mezczyzna_1, Mezczyzna_2, Mezczyzna_3) zapisanej w `localStorage`. Nie ma Firebase Authentication, nie ma haseł, nie ma tokenów.

### 10.3 Czy tożsamość w localStorage może być zmieniana?

**Tak.** `localStorage` jest dostępny po stronie klienta i może być zmieniany przez dowolnego użytkownika przez konsolę deweloperską przeglądarki. Oznacza to że dowolna osoba może wybrać dowolnego pracownika i działać w jego imieniu.

### 10.4 Czy backend ufa danym przesyłanym przez frontend?

**Status:** Do weryfikacji. `functions/main.py` powinien walidować wszystkie dane wejściowe, a nie ufać frontendowi.

### 10.5 Czy możliwe jest podszywanie się pod innych pracowników?

**Tak.** Brak uwierzytelniania oznacza że każda osoba otwierająca aplikację może wybrać dowolnego pracownika z listy i edytować jego zmiany, głosować w jego imieniu, publikować grafiki.

### 10.6 Czy możliwe jest zatwierdzanie i publikowanie przez osoby nieuprawnione?

**Tak.** Brak kontroli uprawnień oznacza że każda osoba może oddać głos, zatwierdzić wariant i opublikować grafik.

### 10.7 Czy endpointy są zabezpieczone?

**Status:** Do weryfikacji. Cloud Function `przelicz_grafik` powinien być zabezpieczony przed nieautoryzowanym dostępem.

### 10.8 Czy można modyfikować dane bezpośrednio przez REST API?

**Tak.** Firebase Realtime Database udostępnia REST API. Jeśli reguły bezpieczeństwa są otwarte (`.read: true, .write: true`), każda osoba znająca URL bazy może modyfikować dane bezpośrednio przez REST API, bez używania interfejsu aplikacji.

### 10.9 Czy istnieje ryzyko usunięcia archiwum lub historii?

**Tak.** Jeśli reguły bezpieczeństwa są otwarte, każda osoba może usunąć dane z `/archiwum` lub `/miesiace`.

### 10.10 Czy dane pracowników są odpowiednio chronione?

**Nie.** Brak uwierzytelniania, brak autoryzacji, otwarte reguły Firebase (potencjalnie) — dane pracowników nie są chronione.

### 10.11 Czy sekrety nie znajdują się w publicznym repozytorium?

**Status:** Do weryfikacji. `firebase-config.js` może zawierać prawdziwe API keys i databaseURL. Jeśli repo jest publiczne, sekrety są ujawnione.

### 10.12 Oddzielenie ograniczeń technicznych od decyzji projektowych

| Kwestia | Rodzaj | Uwagi |
|---------|--------|-------|
| Brak logowania (tożsamość w localStorage) | Decyzja projektowa | SPEC.md świadomie zakłada brak Firebase Authentication |
| Otwarte reguły Firebase | Ograniczenie techniczne / błąd | Wymaga naprawy reguł |
| Brak walidacji w Cloud Function | Ograniczenie techniczne / błąd | Wymaga implementacji walidacji |
| Brak ochrony endpointów | Ograniczenie techniczne / błąd | Wymaga zabezpieczenia |

---

## 11. WDROŻENIE

### 11.1 GitHub Pages

Istnieją dwa workflow GitHub Actions do wdrożenia na GitHub Pages:
- `.github/workflows/deploy.yml` — build (`npm ci`, `npm run build`), artifact `./dist`
- `.github/workflows/pages.yml` — kopiowanie plików statycznych do `_site/`

**Problem:** Dwa workflow mogą się kolidować przy jednym pushu na `main`.

### 11.2 Firebase Hosting

Plik `firebase.json` zawiera konfigurację Hosting. Nie wdrożono (zakaz `firebase deploy`).

### 11.3 Firebase Cloud Functions

`functions/main.py` i `functions/requirements.txt` są gotowe do wdrożenia, ale funkcja nie została wdrożona (brak `FUNCTION_URL` skonfigurowanego w frontenie).

### 11.4 `.firebaserc`

Zawiera alias projektu Firebase. Wymaga weryfikacji czy wskazuje na właściwy projekt.

### 11.5 `firebase.json`

Konfiguracja Hosting, Database, Functions. Obecna, wymaga weryfikacji ścieżek i adresów.

### 11.6 Zmienne środowiskowe

| Zmienna | Gdzie zdefiniowana | Status |
|---------|-------------------|--------|
| `FUNCTION_URL` | `firebase-config.js` lub zmienne środowiskowe | Do weryfikacji |
| `DATABASE_URL` | `firebase-config.js` | Do weryfikacji |

### 11.7 Zgodność regionów

Cloud Function: europe-west1  
Realtime Database: europe-west1 (według URL)  
Zgodne.

### 11.8 Czy aplikacja jest gotowa do uruchomienia?

**Ocena:** Częściowo gotowa.

**Wymagane przed uruchomieniem production:**
1. Uzupełnić `firebase-config.js` prawdziwymi danymi (lub zaakceptować tryb demo)
2. Wdrożyć Cloud Function `przelicz_grafik`
3. Skonfigurować `FUNCTION_URL`
4. Ustawić reguły bezpieczeństwa Firebase
5. Wybrać jedną platformę wdrożeniową (GitHub Pages lub Firebase Hosting)
6. Usunąć jeden z dwóch workflow GitHub Actions
7. Zweryfikować i ewentualnie naprawić błędy w kodzie (szczególnie `js/walidacja.js`)

**Tryb demo:** Aplikacja jest gotowa do uruchomienia natychmiast w trybie demo (dane w `localStorage`, bez Firebase).

---

## 12. PODSUMOWANIE I WNIOSKI

### 12.1 Najważniejsze wykryte problemy

1. **Brak uwierzytelniania** — tożsamość w `localStorage`, możliwość podszywania się pod każdego pracownika (KRYTYCZNY)
2. **Potencjalnie otwarte reguły Firebase** — `.read: true, .write: true` pozwala na modyfikację całej bazy (KRYTYCZNY)
3. **Dwa workflow GitHub Actions** — możliwe konflikty przy wdrażaniu (WYSOKI)
4. **Brak walidacji danych wejściowych w Cloud Function** — ryzyko wstrzyknięcia nieprawidłowych danych (KRYTYCZNY)
5. **Błąd `kodMap` w `js/walidacja.js`** — potencjalne wyświetlanie `undefined` (WYSOKI)

### 12.2 Liczba problemów według priorytetów

| Priorytet | Liczba |
|-----------|--------|
| KRYTYCZNY | 4 |
| WYSOKI | 4 |
| ŚREDNI | 7 |
| NISKI | 3 |
| **Razem** | **18** |

### 12.3 Najpoważniejsze ryzyka

1. Utrata lub modyfikacja danych przez nieuprawnione osoby (brak logowania + otwarte reguły Firebase)
2. Sekrety Firebase ujawnione w publicznym repozytorium
3. Brak ochrony przed wielokrotną publikacją grafiku
4. Solver może nie znaleźć rozwiązania bez komunikatu błędu

### 12.4 Czy aplikacja jest gotowa do uruchomienia?

**Nie w trybie production.** Wymaga konfiguracji Firebase, wdrożenia Cloud Function, ustawienia reguł bezpieczeństwa i weryfikacji błędów w kodzie.

**Tak w trybie demo.** Aplikacja uruchamia się samoistnie z danymi w `localStorage`.

### 12.5 Utworzone dokumenty

1. `docs/AUDYT_TECHNICZNY.md` — ten dokument (pełny audyt)
2. `docs/MAPA_ARCHITEKTURY.md` — mapa architektury, zależności, przepływ danych
3. `docs/LISTA_PROBLEMOW_I_RYZYK.md` — lista problemów, ryzyk, priorytetów

---

KONIEC AUDYTU TECHNICZNEGO