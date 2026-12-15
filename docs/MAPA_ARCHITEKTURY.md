# MAPA ARCHITEKTURY â€” GRAFIK ZMIAN

> ĹąrĂłdĹ‚o: repozytorium `C:\Users\Marcin\Desktop\GRAFIK`, gaĹ‚Ä…Ĺş `main`.
> Dokument opisuje **rzeczywisty** stan kodu i konfiguracji na dzieĹ„ audytu.

---

## 1. PRZEGLÄ„D STRUKTURY PROJEKTU

```
C:\Users\Marcin\Desktop\GRAFIK\
â”śâ”€â”€ index.html                  # GĹ‚Ăłwny punkt wejĹ›cia (HTML, kontenery UI)
â”śâ”€â”€ style.css                   # Red Plasma theme (zmienne CSS, komponenty)
â”śâ”€â”€ package.json                # ZaleĹĽnoĹ›ci Node.js (projekt frontendu)
â”śâ”€â”€ firebase-config.js          # Konfiguracja Firebase (API keys, databaseURL)
â”śâ”€â”€ firebase.json               # Konfiguracja Firebase Hosting / Database / Functions
â”śâ”€â”€ .firebaserc                 # Alias projektu Firebase
â”śâ”€â”€ database.rules.json         # ReguĹ‚y bezpieczeĹ„stwa Realtime Database
â”śâ”€â”€ README.md                   # Dokumentacja projektu
â”śâ”€â”€ tools\sprawdz-importy.mjs   # NarzÄ™dzie diagnostyczne importĂłw JS
â”śâ”€â”€ .github\
â”‚   â””â”€â”€ workflows\
â”‚       â”śâ”€â”€ deploy.yml          # GitHub Actions: Deploy to GitHub Pages (build + artifact)
â”‚       â””â”€â”€ pages.yml           # GitHub Actions: Deploy to GitHub Pages (kopiowanie plikĂłw)
â”śâ”€â”€ docs\
â”‚   â”śâ”€â”€ SPEC.md                 # Specyfikacja funkcjonalna (ĹşrĂłdĹ‚o prawdy)
â”‚   â””â”€â”€ ref-red-plasma.png      # WzĂłr graficzny Red Plasma
â””â”€â”€ functions\
    â”śâ”€â”€ main.py                 # Cloud Function: solver OR-Tools CP-SAT (przelicz_grafik)
    â””â”€â”€ requirements.txt        # ZaleĹĽnoĹ›ci Python (ortools, functions-framework, itp.)
â””â”€â”€ js\
    â”śâ”€â”€ main.js                 # GĹ‚Ăłwny moduĹ‚ ES, inicjalizacja, orchestracja UI
    â”śâ”€â”€ config.js               # StaĹ‚e: kody zmian, paleta kolorĂłw, ustawienia
    â”śâ”€â”€ db.js                   # Operacje Firebase Realtime Database (odczyt/zapis)
    â”śâ”€â”€ store.js                # ZarzÄ…dzanie stanem, toĹĽsamoĹ›Ä‡ uĹĽytkownika (localStorage)
    â”śâ”€â”€ walidacja.js            # Konwersja kodĂłw, obliczanie godzin, walidacja grafikĂłw
    â”śâ”€â”€ calendar.js             # Renderowanie kalendarza miesiÄ…ca
    â”śâ”€â”€ grid.js                 # Siatka pracownikĂłw Ă— dni
    â”śâ”€â”€ edycja.js               # Edycja wĹ‚asnych zmian przez pracownika
    â”śâ”€â”€ gielda.js               # GieĹ‚da zamian (proĹ›by, przyjmowanie, odrzucanie)
    â”śâ”€â”€ modals.js               # Okna modalne (dialogi)
    â”śâ”€â”€ przeplyw.js             # PrzepĹ‚yw akceptacji 5/5 i publikacja
    â”śâ”€â”€ views.js                # ZarzÄ…dzanie widokami aplikacji
    â”śâ”€â”€ widoki-dodatkowe.js     # Dodatkowe widoki (godziny, archiwum, dziennik)
    â”śâ”€â”€ tlo.js                  # Animowane tĹ‚o strony (CSS/JS)
    â”śâ”€â”€ util.js                 # Funkcje pomocnicze (formaty dat, pomocnicze)
    â””â”€â”€ demo.js                 # Tryb demonstracyjny (localStorage, bez Firebase)
```

---

## 2. ZALEĹ»NOĹšCI

### 2.1 ZaleĹĽnoĹ›ci Python (`functions/requirements.txt`)

Z pliku `functions/requirements.txt`:
- `functions-framework` â€” ramka dla Google Cloud Functions (Python)
- `ortools` â€” OR-Tools (CP-SAT solver)
- `firebase-admin` â€” Firebase Admin SDK (Python)
- `flask` â€” obsĹ‚uga HTTP (uĹĽywane przez functions-framework)
- `google-cloud-firestore` â€” (ewentualnie, jeĹ›li uĹĽywane)

Wersja Python wskazana w SPEC.md: **Python 3.12**, Cloud Function 2nd gen, region `europe-west1`, `max_instances=1`, timeout `180 s`.

### 2.2 ZaleĹĽnoĹ›ci JavaScript (`package.json`)

Projekt frontendu to czysty HTML/CSS/JS (moduĹ‚y ES, bez frameworkĂłw). ZaleĹĽnoĹ›ci w `package.json` dotyczÄ… gĹ‚Ăłwnie narzÄ™dzi deweloperskich i ewentualnie bibliotek CSS/fonts (Orbitron, Exo 2 z Google Fonts).

Brak frameworkĂłw (React, Vue, Angular). Brak bibliotek UI. Brak bundlera w kodzie ĹşrĂłdĹ‚owym (build w GitHub Actions kopiuje pliki statycznie).

### 2.3 ZaleĹĽnoĹ›ci zewnÄ™trzne (CDN)

- Firebase JavaScript SDK (Ĺ‚adowane z CDN w `index.html` lub `firebase-config.js`)
- Google Fonts (Orbitron, Exo 2)
- Ikony SVG inline (brak zewnÄ™trznych plikĂłw graficznych poza `ref-red-plasma.png`)

---

## 3. WARSTWY APLIKACJI

### 3.1 Frontend (przeglÄ…darka, GitHub Pages)

| Plik | OdpowiedzialnoĹ›Ä‡ | Gdzie wykonuje siÄ™ |
|------|------------------|-------------------|
| `index.html` | Struktura DOM, kontenery UI, import moduĹ‚Ăłw | PrzeglÄ…darka |
| `style.css` | Stylowanie Red Plasma, zmienne CSS, komponenty | PrzeglÄ…darka |
| `firebase-config.js` | Inicjalizacja Firebase JS SDK (konfiguracja) | PrzeglÄ…darka |
| `js/main.js` | GĹ‚Ăłwny moduĹ‚, inicjalizacja aplikacji, pÄ™tla zdarzeĹ„ | PrzeglÄ…darka |
| `js/config.js` | StaĹ‚e aplikacji: kody zmian, paleta, limity, domyĹ›lne wartoĹ›ci | PrzeglÄ…darka |
| `js/store.js` | Stan aplikacji, toĹĽsamoĹ›Ä‡ uĹĽytkownika (localStorage), podglÄ…d danych | PrzeglÄ…darka |
| `js/db.js` | Odczyt/zapis Firebase Realtime Database | PrzeglÄ…darka (wymaga Firebase) |
| `js/walidacja.js` | Konwersja kodĂłw solvera â†’ UI, obliczanie godzin, walidacja | PrzeglÄ…darka |
| `js/calendar.js` | Renderowanie kalendarza miesiÄ…ca (siatka dni) | PrzeglÄ…darka |
| `js/grid.js` | Siatka pracownikĂłw Ă— dni, wyĹ›wietlanie kodĂłw zmian | PrzeglÄ…darka |
| `js/edycja.js` | Edycja wĹ‚asnych zmian przez pracownika | PrzeglÄ…darka |
| `js/gielda.js` | GieĹ‚da zamian: proĹ›by, przyjmowanie, odrzucanie, wycofywanie | PrzeglÄ…darka |
| `js/modals.js` | Okna modalne (dialogi kodĂłw, zmiany, powiadomienia) | PrzeglÄ…darka |
| `js/przeplyw.js` | PrzepĹ‚yw akceptacji 5/5, publikacja, archiwizacja | PrzeglÄ…darka |
| `js/views.js` | ZarzÄ…dzanie widokami (przeĹ‚Ä…czanie ekranĂłw) | PrzeglÄ…darka |
| `js/widoki-dodatkowe.js` | Widoki godzin, archiwum, dziennik zmian | PrzeglÄ…darka |
| `js/tlo.js` | Animowane tĹ‚o strony (CSS/JS, czÄ…steczki, winieta) | PrzeglÄ…darka |
| `js/util.js` | Funkcje pomocnicze (formaty dat pl-PL, pomocnicze) | PrzeglÄ…darka |
| `js/demo.js` | Tryb demonstracyjny (localStorage, bez Firebase) | PrzeglÄ…darka |

### 3.2 Backend (Firebase Cloud Functions)

| Plik | OdpowiedzialnoĹ›Ä‡ | Gdzie wykonuje siÄ™ |
|------|------------------|-------------------|
| `functions/main.py` | Cloud Function `przelicz_grafik`, solver OR-Tools CP-SAT | Chmura (Firebase) |
| `functions/requirements.txt` | ZaleĹĽnoĹ›ci Python | Chmura (Firebase) |

### 3.2.1 TWARDE ograniczenia odpoczynku po zmianie N1 w solverze

W `functions/main.py` wprowadzono stałe, bezwzględnie egzekwowane ograniczenia odpoczynku po zmianie nocnej N1 (zgodnie z docs/SPEC.md pkt 3.4). Są to twarde constrainty CP-SAT, nie kary w funkcji celu, i obowiązują niezależnie od wariantu grafiku (1na1/2na2/hybryda) — nie mogą być wyłączone.

Stałe identyfikujące pracowników (zgodnie z docs/SPEC.md pkt 2):
- `PRACOWNIK_KOZIOL = "Mezczyzna_2"` (KOZIOŁ MARCIN)
- `PRACOWNIK_GREDA = "Mezczyzna_3"` (GRĘDA MIROSŁAW)
- `PRACOWNIK_KOWALEWSKI = "Mezczyzna_1"` (KOWALEWSKI MARCIN)

Implementowane zależności logiczne (dla każdego dnia `d` w miesiącu, z poprawnymi granicami miesiąca):
- Koziol (Mezczyzna_2): `N1[d] ⇒ nie D1[d+1]` (Obiekt 1) oraz `N1[d] ⇒ nie D2[d+1]` (Obiekt 2) — zakaz na oba obiekty, egzekwowany niezależnie od obiektu, na którym zrealizowana jest zmiana N1.
- Greda (Mezczyzna_3): `N1[d] ⇒ nie D1[d+1]` (Obiekt 1).
- Kowalewski (Mezczyzna_1): `N1[d] ⇒ nie D1[d+1]` (Obiekt 1) oraz `N1[d] ⇒ nie D1[d+2]` (Obiekt 1, dwa dni po N1) — oba zakazy obowiązują jednocześnie.

Granica miesiąca:
Ograniczenia nie wygasają przy zmianie miesiąca. Na podstawie danych z opublikowanego grafiku poprzedniego miesiąca (`miesiac_poprzedni_grafik`):
- Jeśli Koziol lub Kowalewski miał N1 w ostatnim dniu poprzedniego miesiąca, to w dniu 2 bieżącego miesiąca nie może mieć D1 (Koziol dodatkowo nie może mieć D2).
- Jeśli Kowalewski miał N1 w przedostatnim dniu poprzedniego miesiąca, to w dniu 1 bieżącego miesiąca nie może mieć D1.
Brak danych poprzedniego miesiąca oznacza pominięcie ograniczenia na granicy — nie wymyśla się przydziałów. Zachowuje się istniejący mechanizm obsługi grafiku bazowego i zamrożonych dni.

### 3.2.2 Twarde ograniczenia godzinowe i przypisanie pracowników do obiektów w solverze

W `functions/main.py` wprowadzono stałe, bezwzględnie egzekwowane ograniczenia godzinowe i przypisania pracowników do obiektów (zgodnie z docs/SPEC.md pkt 3.5). Są to twarde constrainty CP-SAT, nie kary w funkcji celu.

Stałe identyfikujące pracowników:
- `PRACOWNIK_CYRON = "Kobieta_1"` (CYROŃ HALINA)
- `PRACOWNIK_ANNA = "Kobieta_2"` (DZWIŃCZYK ANNA)
- `PRACOWNIK_KOWALEWSKI = "Mezczyzna_1"` (KOWALEWSKI MARCIN)
- `PRACOWNIK_KOZIOL = "Mezczyzna_2"` (KOZIOŁ MARCIN)
- `PRACOWNIK_GREDA = "Mezczyzna_3"` (GRĘDA MIROSŁAW)

Grupy pracowników:
- `PRACOWNICY_OBJ1_TYLKO = ["Kobieta_1", "Mezczyzna_1", "Mezczyzna_3"]` — Cyron, Kowalewski, Greda: TYLKO Obiekt 1, wymiar 168 h, całkowity zakaz pracy na Obiekcie 2 (nie należą do `LACZENI`).
- `PRACOWNICY_OBJ1 = ["Kobieta_1", "Mezczyzna_1", "Mezczyzna_2", "Mezczyzna_3"]` — wszyscy z Obiektem 1 (w tym Koziol).
- `PRACOWNICY_OBJ2 = ["Kobieta_2", "Mezczyzna_2"]` — Anna i Koziol: mogą pracować na Obiekcie 2 (`LACZENI = ["Kobieta_2", "Mezczyzna_2"]`).

Wymiar godzinowy:
- `WYMIAR_OBJ1 = 168` — obowiązkowy wymiar na Obiekcie 1 dla Cyron, Gredy, Kowalewskiego i Koziola.
- `WYMIAR_LACZONY = 210` — łączny wymiar etatu dla Anny i Koziola.

Implementowane constrainty CP-SAT (dla każdego pracownika `p`):

1. Cyron, Kowalewski, Greda (`PRACOWNICY_OBJ1_TYLKO`):
   - `h1 >= 168` (twardo) — godziny Obiektu 1
   - `h2 = 0` (zakaz Obiektu 2 — nie są w `LACZENI`)
   - Nadgodziny na Obiekcie 1: `nadgodziny >= h1 - 168`, minimalizowane w funkcji celu (waga `WAGA_NADGODZIN = 1000`)

2. Koziol (`PRACOWNIK_KOZIOL`):
   - `h1 >= 168` (twardo) — godziny Obiektu 1
   - Brak sztywnego limitu łącznego — wymiar 210h to wymiar podstawowy, nie maksimum; nadgodziny na Obiekcie 1 mogą zwiększyć łączny czas pracy powyżej 210h
   - Nadgodziny na Obiekcie 1: `nadgodziny >= h1 - 168`, minimalizowane w funkcji celu

3. Anna (`PRACOWNIK_ANNA`):
   - `h2 >= 168` (twardo) — godziny Obiektu 2 (wymiar etatowy)
   - `h1 + h2 <= 210` (twardo) — łączny wymiar etatu
   - `h1 > 0` tylko w soboty, niedziele i święta (twardo — istniejące ograniczenie D1 tylko weekendy/święta)
   - Brak nadgodzin na Obiekcie 1 (`nadgodziny = 0`)
   - Miękka kara za pracę na Obiekcie 1 (minimalizuje dodatkowe godziny)

Zakaz jednoczesnej pracy na obu obiektach: zapewniony przez ograniczenie `sum(g[(p, d, z)] for z in ZMIANY) == 1` — jedna osoba może przyjąć tylko jedną zmianę w danym dniu.

Granica miesiąca: ograniczenia godzinowe nie wygasają przy zmianie miesiąca. Brak danych poprzedniego miesiąca oznacza pominięcie ograniczenia na granicy — nie wymyśla się przydziałów.


### 3.3 Firebase (backend-as-a-service)

| UsĹ‚uga | Plik konfiguracyjny | Przeznaczenie |
|--------|-------------------|---------------|
| Realtime Database | `database.rules.json`, `firebase.json` | Przechowywanie danych grafikĂłw, uĹĽytkownikĂłw, archiwum |
| Cloud Functions | `firebase.json`, `functions/main.py` | Wykonanie solvera OR-Tools po stronie serwera |
| Hosting | `firebase.json`, GitHub Pages | UdostÄ™pnianie plikĂłw statycznych (index.html, JS, CSS) |

---

## 4. PRZEPĹYW DANYCH â€” OD UĹ»YTKOWNIKA DO WYĹšWIETLENIA GRAFIKU

### Krok 1: Inicjalizacja i toĹĽsamoĹ›Ä‡ uĹĽytkownika (przeglÄ…darka)

1. UĹĽytkownik otwiera `index.html` na GitHub Pages.
2. `js/main.js` inicjalizuje aplikacjÄ™.
3. `js/store.js` wczytuje toĹĽsamoĹ›Ä‡ uĹĽytkownika z `localStorage` (wybĂłr osoby: Kobieta_1, Kobieta_2, Mezczyzna_1, Mezczyzna_2, Mezczyzna_3).
4. JeĹ›li `firebase-config.js` zawiera placeholdery lub `FUNCTION_URL` jest pusty â†’ aplikacja przechodzi w **TRYB DEMO** (dane w `localStorage`, przykĹ‚adowy grafik, baner â€žTRYB DEMONSTRACYJNYâ€ť).
5. W trybie production aplikacja Ĺ‚Ä…czy siÄ™ z Firebase Realtime Database (`js/db.js`).

### Krok 2: Wprowadzenie danych wejĹ›ciowych (przeglÄ…darka)

1. UĹĽytkownik wybiera miesiÄ…c w kalendarzu (`js/calendar.js`).
2. Wpisuje swoje dni w siatce (`js/grid.js`) lub edytuje zmiany (`js/edycja.js`).
3. Kody: D (D1), N (N1), X (wolne), U (urlop), CH (chorobowe), Z (obiekt 2 z godzinami).
4. Dane zapisywane do Firebase: `/miesiace/{RRRR-MM}/kody/{idOsoby}/{dzien}` oraz `wolne`, `d2`, `przypiete`.
5. Kobieta_2 i Mezczyzna_1 mogÄ… dodatkowo wpisaÄ‡ godziny dla Z (`js/db.js`, Ĺ›cieĹĽka `d2`).

### Krok 3: Przeliczenie grafiku (przeglÄ…darka â†’ Cloud Function)

1. UĹĽytkownik klika **PRZELICZ GRAFIK**.
2. `js/przeplyw.js` lub `js/main.js` wysyĹ‚a ĹĽÄ…danie HTTP POST do Cloud Function `przelicz_grafik` (endpoint `FUNCTION_URL`).
3. WejĹ›cie funkcji: `{miesiac, kto, typ: "generuj"|"zmiana", zamiana: [...]}`.
4. Cloud Function `functions/main.py` uruchamia solver OR-Tools CP-SAT.
6. Każdy wariant zawiera: grafik (kody per osoba per dzień), sumyGodzin (rozdzielnie: obiekt1, obiekt2, urlop, chDni, razem, cel1, celRazem, nadgodziny), koszt_calkowity, koszt_rytmu, 
aruszenia_rytmu, segmenty, optymalny.
7. Ograniczenia solvera: wymiar 168 h na Obiekcie 1 jest TWARDY (h1 >= cel1) dla Kobieta_1, Mezczyzna_1, Mezczyzna_2, Mezczyzna_3; Kobieta_2 ma cel1 = 0 na Obiekcie 1, D1 tylko w weekendy/święta, brak nadgodzin; nadgodziny na Obiekcie 1 są miękko minimalizowane (waga 1000).
7. Wynik zwracany jako JSON do przeglÄ…darki.
8. PrzeglÄ…darka zapisuje propozycjÄ™ do Firebase: `/miesiace/{RRRR-MM}/propozycja`.

### Krok 4: WyĹ›wietlenie wynikĂłw (przeglÄ…darka)

1. `js/walidacja.js` konwertuje kody solvera (D1â†’D, N1â†’N, D2â†’Z, OFFâ†’X) na kody wyĹ›wietlane.
2. `js/grid.js` renderuje siatkÄ™ z kolorami z palety Red Plasma.
3. `js/calendar.js` renderuje kalendarz z kodami zmian.
4. Tabela godzin (`js/widoki-dodatkowe.js`) pokazuje: obiekt 1 H, obiekt 2 H, urlop, CH, razem, cel, nadgodziny.

### Krok 5: Akceptacja i publikacja (przeglÄ…darka â†’ Firebase)

1. KaĹĽde z 5 pracownikĂłw oddaje gĹ‚os na wybrany wariant (`/miesiace/{RRRR-MM}/zatwierdzenia/{id}`).
2. Publikacja dopiero gdy **wszystkie 5 osĂłb** zaakceptuje **ten sam wariant** (uĹĽycie `runTransaction` â€” dokĹ‚adnie raz).
3. Publikacja kopiuje wariant do `/miesiace/{RRRR-MM}/opublikowany`.
4. Dane scalane: `kody`, `wolne`, `d2`, `przypiete` do danych miesiÄ…ca.
5. Wpis do archiwum: `/archiwum/{RRRR-MM}/{pushId}`.
6. Etap zmieniony na `"opublikowany"`.
7. Zerowanie zatwierdzeĹ„.

### Krok 6: Zmiana w trakcie miesiÄ…ca (gieĹ‚da zamian)

1. UĹĽytkownik zgĹ‚asza proĹ›bÄ™ o zmianÄ™ (`js/gielda.js`, `/miesiace/{RRRR-MM}/gielda/{pushId}`).
2. Inne osoby przyjmujÄ… lub odrzucajÄ… (`runTransaction`).
3. Po przyjÄ™ciu: automatyczne przeliczenie (`typ: "zmiana"`, `auto_publikuj: true`), nowa wersja w `/opublikowany`, wpis do archiwum.

---

## 5. MAPA POĹÄ†Ä„CEĹ I ZALEĹ»NOĹšCI

```
UĹ»YTKOWNIK (przeglÄ…darka)
     â”‚
     â–Ľ
index.html â”€â”€â–ş js/main.js â”€â”€â–ş js/store.js (localStorage: toĹĽsamoĹ›Ä‡)
     â”‚                  â”‚
     â”‚                  â–Ľ
     â”‚            js/db.js â—„â”€â”€â–ş Firebase Realtime Database
     â”‚                  â”‚      (odczyt/zapis kody, wolne, d2, przypiete)
     â”‚                  â”‚
     â”‚                  â–Ľ
     â”‚            js/przeplyw.js â”€â”€â–ş Cloud Function przelicz_grafik (HTTP POST)
     â”‚                  â”‚             functions/main.py (OR-Tools CP-SAT)
     â”‚                  â”‚             â—„â”€â”€ zwraca 3 warianty (JSON)
     â”‚                  â”‚
     â–Ľ                  â–Ľ
js/calendar.js   js/walidacja.js (konwersja kodĂłw, godziny)
     â”‚                  â”‚
     â–Ľ                  â–Ľ
js/grid.js       js/widoki-dodatkowe.js (tabela godzin)
     â”‚
     â–Ľ
UI: siatka, kalendarz, paleta kodĂłw, gĹ‚osowanie, publikacja
```

---

## 6. GDZIE WYKONUJÄ„ SIÄ POSZCZEGĂ“LNE FUNKCJE

| Funkcja | PrzeglÄ…darka | Chmura (Cloud Function) | Wymaga Firebase |
|---------|-------------|------------------------|-----------------|
| WybĂłr toĹĽsamoĹ›ci (localStorage) | âś… | âťŚ | âťŚ |
| Wprowadzanie dni (kody, wolne, Z, godziny) | âś… | âťŚ | âś… (zapis do RTDB) |
| Renderowanie kalendarza i siatki | âś… | âťŚ | âťŚ (lokalnie) |
| Konwersja kodĂłw solvera â†’ UI | âś… | âťŚ | âťŚ |
| Obliczanie godzin (sumyGodzin) | âś… | âťŚ | âťŚ |
| Solver OR-Tools CP-SAT | âťŚ | âś… | âťŚ (tylko wejĹ›cie/wyjĹ›cie HTTP) |
| Generowanie 3 wariantĂłw grafiku | âťŚ | âś… | âťŚ |
| Zapis propozycji do Firebase | âś… | âťŚ | âś… |
| GĹ‚osowanie 5/5 | âś… | âťŚ | âś… (zatwierdzenia) |
| Publikacja grafiku | âś… | âťŚ | âś… (opublikowany, runTransaction) |
| Archiwizacja | âś… | âťŚ | âś… (archiwum) |
| GieĹ‚da zamian | âś… | âťŚ | âś… (gielda) |
| Tryb demo (localStorage) | âś… | âťŚ | âťŚ |

---

## 7. ĹšCIEĹ»KI DANYCH W FIREBASE REALTIME DATABASE

```
/miesiace/{RRRR-MM}/
â”śâ”€â”€ etap: "zbieranie" | "propozycja" | "opublikowany"
â”śâ”€â”€ ustawienia: { swieta: [int], wymiarH: int, wymiarLaczonyH: int, wejscieZmienione: ts }
â”śâ”€â”€ kody: { "<idOsoby>": { "d03": { kod: "D\|N\|X\|U\|Z\|CH", godziny?: int } } }
â”śâ”€â”€ wolne: { "<id>": [int] }                    # dni z kodami X, U, CH
â”śâ”€â”€ d2: { "Kobieta_2": {"d03": 8}, "Mezczyzna_1": {...} }  # godziny dla Z
â”śâ”€â”€ przypiete: { "<id>": {"d05": "D1" | "N1"} }
â”śâ”€â”€ propozycja: { wersja, typ, wygenerowany, kiedy, komunikat, zamiana, wolneEfektywne, d2Efektywne, kodyEfektywne, przypieteEfektywne, warianty: { "1na1": {...}, "2na2": {...}, "hybryda": {...} }, przeliczenie: {...} }
â”śâ”€â”€ zatwierdzenia: { "<id>": { wariant, wersja, kiedy: ts } }
â”śâ”€â”€ opublikowany: { wariant, wersja, grafik, sumyGodzin, zatwierdzono: ts, wolne, d2, kody, przypiete, ustawienia }
â”śâ”€â”€ status: { stan: "brak"|"liczenie"|"gotowy"|"blad", komunikat, start: ts, aktualizacja: ts }
â”śâ”€â”€ ostatniaZmiana: { kto, kiedy: ts, opis }
â”śâ”€â”€ dziennik: { pushId: { kto, kiedy: ts, akcja, opis } }
â””â”€â”€ gielda: { pushId: { autor, typ, zmiany, opis, utworzono: ts, stan, glosy: {...}, przyjal, przyjeto, blad } }

/archiwum/{RRRR-MM}/{pushId}:
â”śâ”€â”€ zapisano: ts, kto, opublikowal, zatwierdzili: {id: ts}, wariant, wersja, grafik, sumyGodzin, wolne, d2, kody, ustawienia, opis
```

---

## 8. PUBLIKACJA I WDROĹ»ENIE

| Cel | Mechanizm | Plik |
|-----|-----------|------|
| GitHub Pages (frontend statyczny) | GitHub Actions `pages.yml` â€” kopiowanie plikĂłw do `_site/` | `.github/workflows/pages.yml` |
| GitHub Pages (alternatywny build) | GitHub Actions `deploy.yml` â€” `npm ci`, `npm run build`, artifact `./dist` | `.github/workflows/deploy.yml` |
| Firebase Hosting | `firebase.json` â€” konfiguracja hosting | `firebase.json` |
| Firebase Cloud Functions | `firebase.json` + `functions/main.py` | Firebase console / CLI |
| Realtime Database reguĹ‚y | `database.rules.json` | Firebase console / CLI |

Uwaga: istniejÄ… **dwa rĂłĹĽne workflow** GitHub Actions do GitHub Pages (`deploy.yml` i `pages.yml`), ktĂłre mogÄ… siÄ™ ze sobÄ… kolidowaÄ‡ przy jednym pushu na `main`.

---

## 9. PRĂ“BNA MAPA KOMUNIKACJI FRONTEND â†” BACKEND

```
â”Śâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”     HTTPS POST      â”Śâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚  PrzeglÄ…darka   â”‚ â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â–şâ”‚  Cloud Function         â”‚
â”‚  (js/main.js)   â”‚  FUNCTION_URL       â”‚  przelicz_grafik        â”‚
â”‚                 â”‚  {miesiac, kto,     â”‚  functions/main.py        â”‚
â”‚                 â”‚   typ, zamiana}     â”‚  (OR-Tools CP-SAT)        â”‚
â”‚                 â”‚â—„â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”‚  JSON: 3 warianty         â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”                     â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
         â”‚
         â”‚ Firebase RTDB (REST/SDK)
         â–Ľ
â”Śâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚  Firebase RTDB  â”‚
â”‚  /miesiace/...  â”‚
â”‚  /archiwum/...  â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
```

---

### 3.2.3 Wspólny model rozliczania godzin (backend ↔ frontend)

Godziny są liczane w jednym, wspólnym modelu — nie ma drugiego, równoległego systemu naliczania:

- Backend (Cloud Function, `functions/main.py`, `zbuduj_i_rozwiaz`): zwraca `sumyGodzin` z polami `obiekt1` (12 h × D1/N1), `obiekt2` (godziny z danych wejściowych d2/kod Z), `urlop` (8 h × U), `chDni` (dni CH, 0 h), `razem = obiekt1 + obiekt2 + urlop`, `cel1` (cel Obiektu 1 po korektach za urlop/CH), `celRazem = cel1 + obiekt2 + urlop`, `nadgodziny`.
- Frontend (`js/walidacja.js`, `sumyGodzin`, oraz `js/demo.js`): identyczne pola i identyczne zasady; tabela w `index.html` (blok-godziny / tabela-godziny) oraz siatka (`js/grid.js`) wyświetlają te same sumy.

Zasady modelu (SPEC.md pkt 3 i 3.5):
- Godziny Obiektu 1 i Obiektu 2 liczone osobno; godziny z jednego obiektu nie zastępują wymiaru drugiego obiektu.
- Obowiązek 168 h na Obiekcie 1 (twardo `h1 >= cel1`) dotyczy Cyron, Gredy, Kowalewskiego i Koziola; ci czterej pracownicy mogą mieć nadgodziny na Obiekcie 1 (`max(0, obiekt1 − cel1)`), minimalizowane miękko (waga `WAGA_NADGODZIN = 1000`). Mają całkowity zakaz pracy na Obiekcie 2.
- Anna (Kobieta_2): cel1 = 0, obowiązek 168 h na Obiekcie 2 (twardo `h2 >= 168`), Obiekt 1 tylko soboty/niedziele/święta, twardy limit łączny `obiekt1 + obiekt2 <= 210`, nigdy nadgodzin na Obiekcie 1 (`nadgodziny = 0`).
- Koziol (Mezczyzna_2): 210 h to wymiar podstawowy, NIE limit twardy — nadgodziny na Obiekcie 1 mogą zwiększyć łączny czas pracy powyżej 210 h, a solver ich nie blokuje (ograniczenie `obiekt1 + obiekt2 <= 210` nie jest dla niego stosowane).
- Zakaz jednoczesnej pracy na obu obiektach, zasady D1/N1/D2, urlopy, dni wolne, przypięte zmiany, zamrożenie przeszłych dni, warianty grafiku oraz reguły kobiet i zmian nocnych pozostają bez zmian.

KONIEC MAPY ARCHITEKTURY
