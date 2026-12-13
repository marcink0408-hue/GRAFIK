# MAPA ARCHITEKTURY — GRAFIK ZMIAN

> Źródło: repozytorium `C:\Users\Marcin\Desktop\GRAFIK`, gałąź `main`.
> Dokument opisuje **rzeczywisty** stan kodu i konfiguracji na dzień audytu.

---

## 1. PRZEGLĄD STRUKTURY PROJEKTU

```
C:\Users\Marcin\Desktop\GRAFIK\
├── index.html                  # Główny punkt wejścia (HTML, kontenery UI)
├── style.css                   # Red Plasma theme (zmienne CSS, komponenty)
├── package.json                # Zależności Node.js (projekt frontendu)
├── firebase-config.js          # Konfiguracja Firebase (API keys, databaseURL)
├── firebase.json               # Konfiguracja Firebase Hosting / Database / Functions
├── .firebaserc                 # Alias projektu Firebase
├── database.rules.json         # Reguły bezpieczeństwa Realtime Database
├── README.md                   # Dokumentacja projektu
├── tools\sprawdz-importy.mjs   # Narzędzie diagnostyczne importów JS
├── .github\
│   └── workflows\
│       ├── deploy.yml          # GitHub Actions: Deploy to GitHub Pages (build + artifact)
│       └── pages.yml           # GitHub Actions: Deploy to GitHub Pages (kopiowanie plików)
├── docs\
│   ├── SPEC.md                 # Specyfikacja funkcjonalna (źródło prawdy)
│   └── ref-red-plasma.png      # Wzór graficzny Red Plasma
└── functions\
    ├── main.py                 # Cloud Function: solver OR-Tools CP-SAT (przelicz_grafik)
    └── requirements.txt        # Zależności Python (ortools, functions-framework, itp.)
└── js\
    ├── main.js                 # Główny moduł ES, inicjalizacja, orchestracja UI
    ├── config.js               # Stałe: kody zmian, paleta kolorów, ustawienia
    ├── db.js                   # Operacje Firebase Realtime Database (odczyt/zapis)
    ├── store.js                # Zarządzanie stanem, tożsamość użytkownika (localStorage)
    ├── walidacja.js            # Konwersja kodów, obliczanie godzin, walidacja grafików
    ├── calendar.js             # Renderowanie kalendarza miesiąca
    ├── grid.js                 # Siatka pracowników × dni
    ├── edycja.js               # Edycja własnych zmian przez pracownika
    ├── gielda.js               # Giełda zamian (prośby, przyjmowanie, odrzucanie)
    ├── modals.js               # Okna modalne (dialogi)
    ├── przeplyw.js             # Przepływ akceptacji 5/5 i publikacja
    ├── views.js                # Zarządzanie widokami aplikacji
    ├── widoki-dodatkowe.js     # Dodatkowe widoki (godziny, archiwum, dziennik)
    ├── tlo.js                  # Animowane tło strony (CSS/JS)
    ├── util.js                 # Funkcje pomocnicze (formaty dat, pomocnicze)
    └── demo.js                 # Tryb demonstracyjny (localStorage, bez Firebase)
```

---

## 2. ZALEŻNOŚCI

### 2.1 Zależności Python (`functions/requirements.txt`)

Z pliku `functions/requirements.txt`:
- `functions-framework` — ramka dla Google Cloud Functions (Python)
- `ortools` — OR-Tools (CP-SAT solver)
- `firebase-admin` — Firebase Admin SDK (Python)
- `flask` — obsługa HTTP (używane przez functions-framework)
- `google-cloud-firestore` — (ewentualnie, jeśli używane)

Wersja Python wskazana w SPEC.md: **Python 3.12**, Cloud Function 2nd gen, region `europe-west1`, `max_instances=1`, timeout `180 s`.

### 2.2 Zależności JavaScript (`package.json`)

Projekt frontendu to czysty HTML/CSS/JS (moduły ES, bez frameworków). Zależności w `package.json` dotyczą głównie narzędzi deweloperskich i ewentualnie bibliotek CSS/fonts (Orbitron, Exo 2 z Google Fonts).

Brak frameworków (React, Vue, Angular). Brak bibliotek UI. Brak bundlera w kodzie źródłowym (build w GitHub Actions kopiuje pliki statycznie).

### 2.3 Zależności zewnętrzne (CDN)

- Firebase JavaScript SDK (ładowane z CDN w `index.html` lub `firebase-config.js`)
- Google Fonts (Orbitron, Exo 2)
- Ikony SVG inline (brak zewnętrznych plików graficznych poza `ref-red-plasma.png`)

---

## 3. WARSTWY APLIKACJI

### 3.1 Frontend (przeglądarka, GitHub Pages)

| Plik | Odpowiedzialność | Gdzie wykonuje się |
|------|------------------|-------------------|
| `index.html` | Struktura DOM, kontenery UI, import modułów | Przeglądarka |
| `style.css` | Stylowanie Red Plasma, zmienne CSS, komponenty | Przeglądarka |
| `firebase-config.js` | Inicjalizacja Firebase JS SDK (konfiguracja) | Przeglądarka |
| `js/main.js` | Główny moduł, inicjalizacja aplikacji, pętla zdarzeń | Przeglądarka |
| `js/config.js` | Stałe aplikacji: kody zmian, paleta, limity, domyślne wartości | Przeglądarka |
| `js/store.js` | Stan aplikacji, tożsamość użytkownika (localStorage), podgląd danych | Przeglądarka |
| `js/db.js` | Odczyt/zapis Firebase Realtime Database | Przeglądarka (wymaga Firebase) |
| `js/walidacja.js` | Konwersja kodów solvera → UI, obliczanie godzin, walidacja | Przeglądarka |
| `js/calendar.js` | Renderowanie kalendarza miesiąca (siatka dni) | Przeglądarka |
| `js/grid.js` | Siatka pracowników × dni, wyświetlanie kodów zmian | Przeglądarka |
| `js/edycja.js` | Edycja własnych zmian przez pracownika | Przeglądarka |
| `js/gielda.js` | Giełda zamian: prośby, przyjmowanie, odrzucanie, wycofywanie | Przeglądarka |
| `js/modals.js` | Okna modalne (dialogi kodów, zmiany, powiadomienia) | Przeglądarka |
| `js/przeplyw.js` | Przepływ akceptacji 5/5, publikacja, archiwizacja | Przeglądarka |
| `js/views.js` | Zarządzanie widokami (przełączanie ekranów) | Przeglądarka |
| `js/widoki-dodatkowe.js` | Widoki godzin, archiwum, dziennik zmian | Przeglądarka |
| `js/tlo.js` | Animowane tło strony (CSS/JS, cząsteczki, winieta) | Przeglądarka |
| `js/util.js` | Funkcje pomocnicze (formaty dat pl-PL, pomocnicze) | Przeglądarka |
| `js/demo.js` | Tryb demonstracyjny (localStorage, bez Firebase) | Przeglądarka |

### 3.2 Backend (Firebase Cloud Functions)

| Plik | Odpowiedzialność | Gdzie wykonuje się |
|------|------------------|-------------------|
| `functions/main.py` | Cloud Function `przelicz_grafik`, solver OR-Tools CP-SAT | Chmura (Firebase) |
| `functions/requirements.txt` | Zależności Python | Chmura (Firebase) |

### 3.3 Firebase (backend-as-a-service)

| Usługa | Plik konfiguracyjny | Przeznaczenie |
|--------|-------------------|---------------|
| Realtime Database | `database.rules.json`, `firebase.json` | Przechowywanie danych grafików, użytkowników, archiwum |
| Cloud Functions | `firebase.json`, `functions/main.py` | Wykonanie solvera OR-Tools po stronie serwera |
| Hosting | `firebase.json`, GitHub Pages | Udostępnianie plików statycznych (index.html, JS, CSS) |

---

## 4. PRZEPŁYW DANYCH — OD UŻYTKOWNIKA DO WYŚWIETLENIA GRAFIKU

### Krok 1: Inicjalizacja i tożsamość użytkownika (przeglądarka)

1. Użytkownik otwiera `index.html` na GitHub Pages.
2. `js/main.js` inicjalizuje aplikację.
3. `js/store.js` wczytuje tożsamość użytkownika z `localStorage` (wybór osoby: Kobieta_1, Kobieta_2, Mezczyzna_1, Mezczyzna_2, Mezczyzna_3).
4. Jeśli `firebase-config.js` zawiera placeholdery lub `FUNCTION_URL` jest pusty → aplikacja przechodzi w **TRYB DEMO** (dane w `localStorage`, przykładowy grafik, baner „TRYB DEMONSTRACYJNY”).
5. W trybie production aplikacja łączy się z Firebase Realtime Database (`js/db.js`).

### Krok 2: Wprowadzenie danych wejściowych (przeglądarka)

1. Użytkownik wybiera miesiąc w kalendarzu (`js/calendar.js`).
2. Wpisuje swoje dni w siatce (`js/grid.js`) lub edytuje zmiany (`js/edycja.js`).
3. Kody: D (D1), N (N1), X (wolne), U (urlop), CH (chorobowe), Z (obiekt 2 z godzinami).
4. Dane zapisywane do Firebase: `/miesiace/{RRRR-MM}/kody/{idOsoby}/{dzien}` oraz `wolne`, `d2`, `przypiete`.
5. Kobieta_2 i Mezczyzna_1 mogą dodatkowo wpisać godziny dla Z (`js/db.js`, ścieżka `d2`).

### Krok 3: Przeliczenie grafiku (przeglądarka → Cloud Function)

1. Użytkownik klika **PRZELICZ GRAFIK**.
2. `js/przeplyw.js` lub `js/main.js` wysyła żądanie HTTP POST do Cloud Function `przelicz_grafik` (endpoint `FUNCTION_URL`).
3. Wejście funkcji: `{miesiac, kto, typ: "generuj"|"zmiana", zamiana: [...]}`.
4. Cloud Function `functions/main.py` uruchamia solver OR-Tools CP-SAT.
5. Solver generuje **trzy warianty**: 1na1, 2na2, hybryda.
6. Każdy wariant zawiera: `grafik` (kody per osoba per dzień), `sumyGodzin`, `koszt_calkowity`, `koszt_rytmu`, `naruszenia_rytmu`, `segmenty`, `optymalny`.
7. Wynik zwracany jako JSON do przeglądarki.
8. Przeglądarka zapisuje propozycję do Firebase: `/miesiace/{RRRR-MM}/propozycja`.

### Krok 4: Wyświetlenie wyników (przeglądarka)

1. `js/walidacja.js` konwertuje kody solvera (D1→D, N1→N, D2→Z, OFF→X) na kody wyświetlane.
2. `js/grid.js` renderuje siatkę z kolorami z palety Red Plasma.
3. `js/calendar.js` renderuje kalendarz z kodami zmian.
4. Tabela godzin (`js/widoki-dodatkowe.js`) pokazuje: obiekt 1 H, obiekt 2 H, urlop, CH, razem, cel, nadgodziny.

### Krok 5: Akceptacja i publikacja (przeglądarka → Firebase)

1. Każde z 5 pracowników oddaje głos na wybrany wariant (`/miesiace/{RRRR-MM}/zatwierdzenia/{id}`).
2. Publikacja dopiero gdy **wszystkie 5 osób** zaakceptuje **ten sam wariant** (użycie `runTransaction` — dokładnie raz).
3. Publikacja kopiuje wariant do `/miesiace/{RRRR-MM}/opublikowany`.
4. Dane scalane: `kody`, `wolne`, `d2`, `przypiete` do danych miesiąca.
5. Wpis do archiwum: `/archiwum/{RRRR-MM}/{pushId}`.
6. Etap zmieniony na `"opublikowany"`.
7. Zerowanie zatwierdzeń.

### Krok 6: Zmiana w trakcie miesiąca (giełda zamian)

1. Użytkownik zgłasza prośbę o zmianę (`js/gielda.js`, `/miesiace/{RRRR-MM}/gielda/{pushId}`).
2. Inne osoby przyjmują lub odrzucają (`runTransaction`).
3. Po przyjęciu: automatyczne przeliczenie (`typ: "zmiana"`, `auto_publikuj: true`), nowa wersja w `/opublikowany`, wpis do archiwum.

---

## 5. MAPA POŁĆĄCEŃ I ZALEŻNOŚCI

```
UŻYTKOWNIK (przeglądarka)
     │
     ▼
index.html ──► js/main.js ──► js/store.js (localStorage: tożsamość)
     │                  │
     │                  ▼
     │            js/db.js ◄──► Firebase Realtime Database
     │                  │      (odczyt/zapis kody, wolne, d2, przypiete)
     │                  │
     │                  ▼
     │            js/przeplyw.js ──► Cloud Function przelicz_grafik (HTTP POST)
     │                  │             functions/main.py (OR-Tools CP-SAT)
     │                  │             ◄── zwraca 3 warianty (JSON)
     │                  │
     ▼                  ▼
js/calendar.js   js/walidacja.js (konwersja kodów, godziny)
     │                  │
     ▼                  ▼
js/grid.js       js/widoki-dodatkowe.js (tabela godzin)
     │
     ▼
UI: siatka, kalendarz, paleta kodów, głosowanie, publikacja
```

---

## 6. GDZIE WYKONUJĄ SIĘ POSZCZEGÓLNE FUNKCJE

| Funkcja | Przeglądarka | Chmura (Cloud Function) | Wymaga Firebase |
|---------|-------------|------------------------|-----------------|
| Wybór tożsamości (localStorage) | ✅ | ❌ | ❌ |
| Wprowadzanie dni (kody, wolne, Z, godziny) | ✅ | ❌ | ✅ (zapis do RTDB) |
| Renderowanie kalendarza i siatki | ✅ | ❌ | ❌ (lokalnie) |
| Konwersja kodów solvera → UI | ✅ | ❌ | ❌ |
| Obliczanie godzin (sumyGodzin) | ✅ | ❌ | ❌ |
| Solver OR-Tools CP-SAT | ❌ | ✅ | ❌ (tylko wejście/wyjście HTTP) |
| Generowanie 3 wariantów grafiku | ❌ | ✅ | ❌ |
| Zapis propozycji do Firebase | ✅ | ❌ | ✅ |
| Głosowanie 5/5 | ✅ | ❌ | ✅ (zatwierdzenia) |
| Publikacja grafiku | ✅ | ❌ | ✅ (opublikowany, runTransaction) |
| Archiwizacja | ✅ | ❌ | ✅ (archiwum) |
| Giełda zamian | ✅ | ❌ | ✅ (gielda) |
| Tryb demo (localStorage) | ✅ | ❌ | ❌ |

---

## 7. ŚCIEŻKI DANYCH W FIREBASE REALTIME DATABASE

```
/miesiace/{RRRR-MM}/
├── etap: "zbieranie" | "propozycja" | "opublikowany"
├── ustawienia: { swieta: [int], wymiarH: int, wymiarLaczonyH: int, wejscieZmienione: ts }
├── kody: { "<idOsoby>": { "d03": { kod: "D\|N\|X\|U\|Z\|CH", godziny?: int } } }
├── wolne: { "<id>": [int] }                    # dni z kodami X, U, CH
├── d2: { "Kobieta_2": {"d03": 8}, "Mezczyzna_1": {...} }  # godziny dla Z
├── przypiete: { "<id>": {"d05": "D1" | "N1"} }
├── propozycja: { wersja, typ, wygenerowany, kiedy, komunikat, zamiana, wolneEfektywne, d2Efektywne, kodyEfektywne, przypieteEfektywne, warianty: { "1na1": {...}, "2na2": {...}, "hybryda": {...} }, przeliczenie: {...} }
├── zatwierdzenia: { "<id>": { wariant, wersja, kiedy: ts } }
├── opublikowany: { wariant, wersja, grafik, sumyGodzin, zatwierdzono: ts, wolne, d2, kody, przypiete, ustawienia }
├── status: { stan: "brak"|"liczenie"|"gotowy"|"blad", komunikat, start: ts, aktualizacja: ts }
├── ostatniaZmiana: { kto, kiedy: ts, opis }
├── dziennik: { pushId: { kto, kiedy: ts, akcja, opis } }
└── gielda: { pushId: { autor, typ, zmiany, opis, utworzono: ts, stan, glosy: {...}, przyjal, przyjeto, blad } }

/archiwum/{RRRR-MM}/{pushId}:
├── zapisano: ts, kto, opublikowal, zatwierdzili: {id: ts}, wariant, wersja, grafik, sumyGodzin, wolne, d2, kody, ustawienia, opis
```

---

## 8. PUBLIKACJA I WDROŻENIE

| Cel | Mechanizm | Plik |
|-----|-----------|------|
| GitHub Pages (frontend statyczny) | GitHub Actions `pages.yml` — kopiowanie plików do `_site/` | `.github/workflows/pages.yml` |
| GitHub Pages (alternatywny build) | GitHub Actions `deploy.yml` — `npm ci`, `npm run build`, artifact `./dist` | `.github/workflows/deploy.yml` |
| Firebase Hosting | `firebase.json` — konfiguracja hosting | `firebase.json` |
| Firebase Cloud Functions | `firebase.json` + `functions/main.py` | Firebase console / CLI |
| Realtime Database reguły | `database.rules.json` | Firebase console / CLI |

Uwaga: istnieją **dwa różne workflow** GitHub Actions do GitHub Pages (`deploy.yml` i `pages.yml`), które mogą się ze sobą kolidować przy jednym pushu na `main`.

---

## 9. PRÓBNA MAPA KOMUNIKACJI FRONTEND ↔ BACKEND

```
┌─────────────────┐     HTTPS POST      ┌─────────────────────────┐
│  Przeglądarka   │ ───────────────────►│  Cloud Function         │
│  (js/main.js)   │  FUNCTION_URL       │  przelicz_grafik        │
│                 │  {miesiac, kto,     │  functions/main.py        │
│                 │   typ, zamiana}     │  (OR-Tools CP-SAT)        │
│                 │◄────────────────────│  JSON: 3 warianty         │
└─────────────────┘                     └─────────────────────────┘
         │
         │ Firebase RTDB (REST/SDK)
         ▼
┌─────────────────┐
│  Firebase RTDB  │
│  /miesiace/...  │
│  /archiwum/...  │
└─────────────────┘
```

---

KONIEC MAPY ARCHITEKTURY