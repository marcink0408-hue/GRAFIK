**Ta aplikacja nie używa Authentication, reguły bazy danych są otwarte, używaj tylko do wewnętrznych testów zaufanego zespołu.**

GRAFIK — aplikacja webowa do tworzenia i zatwierdzania grafików zmianowych. Frontend: czysty HTML/CSS/JS (moduły ES). Dane: Firebase Realtime Database.

Wdrożenie:
1. Wdróż reguły i funkcje: `firebase deploy --only functions,database`
2. Włącz GitHub Pages w ustawieniach repo (źródło: GitHub Actions)
3. Uzupełnij `firebase-config.js` własnymi danymi z projektu Firebase

Tryb demo: gdy `firebase-config.js` zawiera placeholdery, aplikacja uruchamia się w trybie demonstracyjnym z przykładowym grafikiem i banerem ostrzegawczym.

Generator solvera zawsze liczy trzy warianty rytmu na obiekcie 1 — 1na1, 2na2 i hybryda — prezentowane do wspólnej akceptacji zespołu (5/5 osób musi wybrać ten sam wariant).

Rozwiązywanie problemów:
- tryb demo aktywny = uzupełnij `firebase-config.js` (brakujące klucze)
- `permission_denied` = wdróż reguły bazy (`firebase deploy --only database`)
- 404/CORS przy przeliczaniu = wdróż funkcję backendową (`firebase deploy --only functions`)

## Wdrożenie krok po kroku

1. **Zainstaluj Firebase CLI** (jeśli nie masz):
   ```bash
   npm install -g firebase-tools
   ```

2. **Zaloguj się do Firebase**:
   ```bash
   firebase login
   ```

3. **Wybierz projekt**:
   ```bash
   firebase use TWOJ-PROJEKT-ID
   ```

4. **Wdróż reguły bazy danych i funkcje backendowe**:
   ```bash
   firebase deploy --only functions,database
   ```

5. **Uzupełnij `firebase-config.js`** własnymi danymi z projektu Firebase oraz `FUNCTION_URL` (adres funkcji `przelicz_grafik`, np. `https://europe-west1-TWOJ-PROJEKT.cloudfunctions.net/przelicz_grafik`).

6. **Włącz GitHub Pages**:
   - Wejdź w ustawienia repo → Pages
   - Źródło: GitHub Actions
   - Push na gałąź `main` uruchomi deploy przez `.github/workflows/pages.yml`

7. **Aplikacja będzie dostępna pod**:
   `https://marcink0408-hue.github.io/GRAFIK/`

Archiwum w bazie (/archiwum) jest chronione przed nadpisaniem — wpisy można tylko tworzyć (append-only), nie można ich nadpisać ani usunąć przez klienta.