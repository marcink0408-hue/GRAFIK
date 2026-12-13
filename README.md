**Ta aplikacja nie używa Authentication, reguły bazy danych są otwarte, używaj tylko do wewnętrznych testów zaufanego zespołu.**

GRAFIK — aplikacja webowa do tworzenia i zatwierdzania grafików zmianowych. Frontend: czysty HTML/CSS/JS (moduły ES). Dane: Firebase Realtime Database.

Wdrożenie:
1. Wdróż reguły i funkcje: `firebase deploy --only functions,database`
2. Włącz GitHub Pages w ustawieniach repo (źródło: GitHub Actions)
3. Uzupełnij `firebase-config.js` własnymi danymi z projektu Firebase

Tryb demo: gdy `firebase-config.js` zawiera placeholdery, aplikacja uruchamia się w trybie demonstracyjnym z przykładowym grafikiem i banerem ostrzegawczym.

Rozwiązywanie problemów:
- tryb demo aktywny = uzupełnij `firebase-config.js` (brakujące klucze)
- `permission_denied` = wdróż reguły bazy (`firebase deploy --only database`)
- 404/CORS przy przeliczaniu = wdróż funkcję backendową (`firebase deploy --only functions`)