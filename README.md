**Ta aplikacja nie używa Authentication, reguły bazy danych są otwarte, używaj tylko do wewnętrznych testów zaufanego zespołu.**

Otwarte reguły dotyczą wyłącznie węzłów `/miesiace` i `/archiwum` (wymagane przez solver Cloud Function). Pozostałe węzły są zamknięte (`.read: false`, `.write: false` w korzeniu).

1. `firebase init` – wybierz Realtime Database, Functions, Hosting; projekt `TWOJ-PROJEKT-ID`.
2. Skopiuj pliki do katalogu projektu i uruchom `firebase deploy --only functions,database`.
3. Włącz GitHub Pages w ustawieniach repo (źródło: GitHub Actions).
4. Wpisz dane z konsoli Firebase do `firebase-config.js` (apiKey, authDomain, databaseURL, projectId, appId) oraz `FUNCTION_URL` (URL funkcji `przelicz_grafik`).
5. Cloud Functions wymagają planu Blaze (przy kilku kliknięciach miesięcznie koszt to praktycznie 0 zł).
6. Jeśli domyślny URL bazy nie działa (starsze projekty), ustaw `DATABASE_URL=https://{projekt}-default-rtdb.firebaseio.com` w `functions/.env`.

Lokalnie: otwórz `index.html` w przeglądarce.

## Rozwiązywanie problemów

- Puste przyciski / brak reakcji = sprawdź `firebase-config.js` i `FUNCTION_URL` (czy nie zawierają placeholderów `TWOJ` / `YOUR`).
- `permission_denied` = wdróż reguły: `firebase deploy --only database`.
- CORS / 404 przy przeliczaniu = wdróż funkcję: `firebase deploy --only functions`.