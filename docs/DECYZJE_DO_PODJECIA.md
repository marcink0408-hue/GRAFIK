# DECYZJE DO PODJĘCIA — GRAFIK ZMIAN

> Źródło: repozytorium `C:\Users\Marcin\Desktop\GRAFIK`, gałąź `main`.
> Dokument zawiera listę decyzji wymagających akceptacji użytkownika przed rozpoczęciem naprawy aplikacji.
> Każda decyzja ma rekomendowany wariant i uzasadnienie. Nie podejmujemy decyzji za użytkownika.
>
> Niniejszy dokument jest wyłącznie analityczny. Nie modyfikuje kodu aplikacji.

---

## 1. WPROWADZENIE

Poniższe decyzje wynikają z audytu technicznego i mapy architektury. Nie można ich bezpiecznie podjąć samodzielnie, ponieważ dotyczą fundamentalnych wyborów architektonicznych, bezpieczeństwa i kosztów. Każda decyzja ma wpływ na zakres i kolejność prac naprawczych opisanych w `docs/PLAN_NAPRAWY.md`.

---

## 2. DECYZJA D-01: WŁASNY PROJEKT FIREBASE DLA GRAFIK

**Powiązane problemy:** BRAK-01, BRAK-02, DEC-01, DEC-04  
**Plik:** `firebase-config.js`, `.firebaserc`

**Opis:** Lokalna konfiguracja zawiera placeholdery (`TWOJ-API-KEY`, `TWOJ-PROJEKT`, `TWOJ-PROJEKT-ID`). Aplikacja obecnie działa wyłącznie w trybie demo (dane w `localStorage`). Aby uruchomić wersję production, trzeba podjąć decyzję czy GRAFIK ma własny projekt Firebase, czy współdzieli bazę z innymi aplikacjami użytkownika (Monopoly GO, Kalkulator Emerytalny).

**Rekomendowany wariant:** Własny, osobny projekt Firebase dla GRAFIK.  
**Uzasadnienie:** Zapewnia pełną izolację danych, eliminuje ryzyko nadpisania danych innych aplikacji, umożliwia niezależne zarządzanie regułami bezpieczeństwa i kosztami. Zgodnie z wymaganiem użytkownika, GRAFIK nie powinien współdzielić bazy z Monopoly GO ani Kalkulatorem Emerytalnym.

**Decyzja wymagana:** Czy GRAFIK otrzymuje własny projekt Firebase?

---

## 3. DECYZJA D-02: SPOSÓB IDENTYFIKACJI PRACOWNIKÓW

**Powiązane problemy:** KRYT-02, ŚR-06, DEC-02  
**Plik:** `js/store.js`, `js/main.js`, `js/db.js`, `functions/main.py`

**Opis:** Aplikacja obecnie nie wymaga logowania. Tożsamość jest wybierana z listy i zapisywana w `localStorage`. Dowolna osoba może zmienić tożsamość w konsoli przeglądarki i podszyć się pod dowolnego pracownika. Brak uwierzytelniania oznacza też brak autoryzacji — każdy może głosować, publikować i edytować dane każdego pracownika.

**Rekomendowany wariant:** Prosta identyfikacja oparta na `localStorage` z dodatkową warstwą autoryzacji po stronie serwera (Cloud Function waliduje czy `kto` jest z listy PRACOWNICY), bez wprowadzania Firebase Authentication.  
**Uzasadnienie:** Najprostsze rozwiązanie, które zachowuje dotychczasowy model (brak SSO, brak wspólnego logowania), jednocześnie dodając walidację po stronie serwera. Nie wymaga płatnych usług ani zmian w modelu tożsamości użytkownika.

**Alternatywy:**
- Firebase Authentication (wymaga kont Google/email, płatne przy większej liczbie użytkowników, zmiana modelu tożsamości).
- Prosty PIN/hasło per pracownik (wymaga przechowywania haseł, dodatkowy interfejs logowania).
- Pozostawienie obecnego rozwiązania bez zmian (ryzyko podszywania się, niezalecane).

**Rozróżnienie pojęć:**
- **Identyfikacja:** rozpoznawanie, kim jest użytkownik (obecnie: wybór z listy w localStorage).
- **Uwierzytelnianie:** potwierdzenie tożsamości (obecnie: brak, każdy może się podszyć).
- **Autoryzacja:** sprawdzenie czy użytkownik może wykonać daną operację (obecnie: brak, każdy może wszystko).
- **Uprawnienia administratora:** nie istnieją w obecnym kodzie.
- **Uprawnienia pracownika:** nie istnieją w obecnym kodzie (każdy ma te same uprawnienia).

**Operacje wymagające egzekwowania po stronie serwera:**
- Zapis zmian pracownika (Cloud Function powinien walidować czy `kto` ma prawo edytować dane tego pracownika).
- Głosowanie na wariant (powinno być ograniczone do 5 określonych pracowników, po jednym głosie na osobę).
- Publikacja grafiku (powinna wymagać transakcji i sprawdzenia czy wszystkie 5 osób zaakceptowało ten sam wariant).

**Decyzja wymagana:** Jaki sposób identyfikacji i ochrony operacji przyjąć?

---

## 4. DECYZJA D-03: HOSTING — GITHUB PAGES CZY FIREBASE HOSTING

**Powiązane problemy:** WYS-01, DEC-03  
**Plik:** `.github/workflows/deploy.yml`, `.github/workflows/pages.yml`, `firebase.json`

**Opis:** Repozytorium zawiera dwa różne workflow GitHub Actions do wdrożenia na GitHub Pages (`deploy.yml` i `pages.yml`) oraz konfigurację Firebase Hosting w `firebase.json`. Należy zdecydować która platforma będzie używana do produkcji i usunąć zbędne workflow.

**Rekomendowany wariant:** GitHub Pages (via `pages.yml`).  
**Uzasadnienie:** Frontend to czysty HTML/CSS/JS bez budowania, więc GitHub Pages jest najprostszym i darmowym rozwiązaniem. `pages.yml` kopiuje pliki statyczne bezpośrednio, bez zbędnego buildu. Firebase Hosting byłby redundantny przy braku potrzeby korzystania z funkcji specyficznych dla Firebase Hosting.

**Alternatywy:**
- Firebase Hosting — lepsza integracja z Firebase, ale wymaga dodatkowej konfiguracji i może generować koszty przy większym ruchu.
- Oba jednocześnie — redundancja, ale większa złożoność i koszty utrzymania.

**Decyzja wymagana:** Która platforma hostingowa ma być używana do produkcji?

---

## 5. DECYZJA D-04: TRYB DEMO CZY PRODUCTION

**Powiązane problemy:** BRAK-01, BRAK-02, DEC-04  
**Plik:** `firebase-config.js`, `js/db.js`

**Opis:** Jeśli `firebase-config.js` zawiera placeholdery lub `FUNCTION_URL` jest pusty, aplikacja przechodzi w tryb demo (dane w `localStorage`, brak persistentnych danych, brak współdzielenia między użytkownikami). Dla użytkowania przez 5 osób potrzebna jest wersja production z Firebase i Cloud Function.

**Rekomendowany wariant:** Skonfigurować wersję production z własnym projektem Firebase, wdrożoną Cloud Function `przelicz_grafik`, uzupełnionym `FUNCTION_URL` i prawdziwymi regułami bezpieczeństwa.  
**Uzasadnienie:** Tryb demo nie nadaje się do współpracy 5 osób — dane nie są współdzielone, nie ma persistentnego almacenia, każdy użytkownik ma własne dane w localStorage.

**Alternatywa:** Pozostać przy trybie demo — tylko jeśli aplikacja ma być używana przez jedną osobę lub dane nie muszą być współdzielone.

**Decyzja wymagana:** Czy aplikacja ma być uruchomiona w trybie production dla 5 osób?

---

## 6. DECYZJA D-05: ROLA ADMINISTRATORA

**Powiązane problemy:** KRYT-02, PLAN-01  
**Plik:** `js/store.js`, `js/db.js`, `functions/main.py`

**Opis:** Obecny kod nie rozróżnia ról — każdy pracownik ma te same uprawnienia. Należy zdecydować czy należy wprowadzić rolę administratora (np. osoba odpowiedzialna za konfigurację miesiąca, świąt, wymiarów godzin) i jak ma być wyznaczona.

**Rekomendowany wariant:** Nie wprowadzać roli administratora w pierwszej wersji naprawy. Zachować model gdzie wszyscy 5 pracowników mają te same uprawnienia, ale dodać walidację po stronie serwera (Cloud Function sprawdza czy `kto` należy do listy PRACOWNICY).  
**Uzasadnienie:** Najprostsze rozwiązanie, minimalizuje zmiany w kodzie i konfiguracji. Rola administratora może zostać dodana później jako osobna decyzja.

**Decyzja wymagana:** Czy wprowadzać rolę administratora w ramach tej naprawy?

---

## 7. DECYZJA D-06: ZAKRES EDYCJI DANYCH PRZEZ PRACOWNIKÓW

**Powiązane problemy:** ŚR-06, PLAN-01  
**Plik:** `js/db.js`, `js/edycja.js`, `js/gielda.js`

**Opis:** Obecnie każdy pracownik może edytować swoje zmiany w dowolnym momencie (przed publikacją). Brak lockingu przy równoczesnej edycji. Należy zdecydować jak bardzo ograniczyć edycję danych przez pracowników.

**Rekomendowany wariant:** Zezwolić pracownikom na edycję tylko własnych zmian i tylko w etapie „zbieranie” lub „propozycja”. W etapie „opublikowany” zmiany tylko przez giełdę zamian. Dodać transakcje (`runTransaction`) przy zapisie kodów w Cloud Function lub w regułach Firebase.  
**Uzasadnienie:** Zapewnia spójność danych i zapobiega nadpisywaniu zmian innych pracowników, przy jednoczesnym zachowaniu dotychczasowego modelu pracy.

**Decyzja wymagana:** W jakim zakresie pracownicy mogą samodzielnie edytować dane i w jakich etapach?

---

## 8. PODSUMOWANIE DECYZJI

| ID | Temat | Rekomendowany wariant | Decyzja użytkownika |
|----|-------|----------------------|---------------------|
| D-01 | Własny projekt Firebase | Tak, osobny projekt dla GRAFIK | ⏳ |
| D-02 | Identyfikacja pracowników | localStorage + walidacja po stronie serwera | ⏳ |
| D-03 | Hosting | GitHub Pages (`pages.yml`) | ⏳ |
| D-04 | Tryb demo vs production | Production z Firebase i Cloud Function | ⏳ |
| D-05 | Rola administratora | Nie wprowadzać w tej naprawie | ⏳ |
| D-06 | Zakres edycji przez pracowników | Tylko własne zmiany, tylko przed publikacją | ⏳ |

Symbol ⏳ oznacza oczekiwanie na decyzję użytkownika.

---

KONIEC DECYZJI DO PODJĘCIA