# GRAFIK – aplikacja do układania grafików zmianowych

Statyczna strona (HTML + CSS + czysty JavaScript, moduły ES) z bazą Firebase Realtime Database. Cały interfejs po polsku. Styl "Red Plasma".

## Struktura
- `index.html` – główny plik HTML
- `css/style.css` – styl Red Plasma (czerń, czerwień, srebro, biel, szarości; chromowane akcenty, ścięte rogi, neonowa poświata)
- `js/firebase-config.js` – konfiguracja Firebase (puste pola = tryb lokalny)
- `js/config.js` – osoby, kody, reguły, święta PL
- `js/util.js` – funkcje pomocnicze
- `js/db.js` – integracja z Firebase Realtime Database
- `js/store.js` – stan, localStorage, synchronizacja
- `js/solver-worker.js` – silnik beam search w Web Workerze (3 warianty)
- `js/ui.js` – renderowanie i interakcja
- `js/main.js` – punkt wejścia
- `database.rules.json` – reguły bazy Firebase

## Wdrożenie Firebase (krok po kroku)

### 1. Utwórz projekt w Firebase
1. Wejdź w [https://console.firebase.google.com/](https://console.firebase.google.com/)
2. Utwórz nowy projekt (plan Spark – darmowy)
3. W konsoli projektu wybierz **Realtime Database** → **Utwórz bazę** → wybierz region → tryb testowy (zamienimy reguły)

### 2. Reguły bazy danych
W sekcji Realtime Database → **Reguły** wklej zawartość pliku `database.rules.json` i opublikuj:

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "g": {
      "$klucz": {
        ".read": "$klucz.length >= 32",
        ".write": "$klucz.length >= 32"
      }
    }
  }
}
```

Reguły zapewniają, że do ścieżki `g/{klucz}` można się dostać tylko wtedy, gdy klucz ma co najmniej 32 znaki. Root jest zamknięty (brak odczytu i zapisu).

### 3. Konfiguracja aplikacji
Otwórz plik `js/firebase-config.js` i uzupełnij dane z konsoli Firebase:
**Ustawienia projektu → Ogólne → Twoje aplikacje → dodaj aplikację internetową (</>)** → skopiuj obiekt `firebaseConfig`.

```js
export const firebaseConfig = {
  apiKey: "TWÓJ_API_KEY",
  authDomain: "TWOJ-PROJEKT.firebaseapp.com",
  databaseURL: "https://TWOJ-PROJEKT-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "TWOJ-PROJEKT-ID",
  storageBucket: "TWOJ-PROJEKT.appspot.com",
  messagingSenderId: "...",
  appId: "..."
};
```

Jeśli pola pozostaną puste, aplikacja działa w trybie wyłącznie lokalnym (localStorage) bez synchronizacji z Firebase.

### 4. GitHub Pages
Republikator publikuje stronę z gałęzi `main`. W ustawieniach repo (Settings → Pages):
- Źródło: **Deploy from a branch**
- Gałąź: `main`, folder: `/ (root)`

Strona będzie dostępna pod: `https://marcink0408-hue.github.io/GRAFIK/`

## Jak działa aplikacja

1. Przy pierwszym uruchomieniu generowany jest losowy klucz 40 znaków (zapisywany w localStorage i w hashu adresu `#klucz`).
2. Przycisk **KOPIUJ MÓJ LINK** kopiuje pełny adres z kluczem – dzięki niemu można otwierać ten sam grafik na innym urządzeniu.
3. Wybierz miesiąc i osobę. Kliknij komórkę w kalendarzu, aby wybrać kod: **D, N, X, U, CH, Z12, Z9, WYCZYŚĆ**.
4. Silnik (Web Worker) automatycznie przelicza trzy warianty: **1/1, 2/2, HYBRYDA** (debounce 500 ms, wyświetlany komunikat "PRZELICZAM...").
5. Każdy wariant ma własną pętlę poziomów (P0→P1→P2→P3). Wyniki są walidowane niezależnym walidatorem.
6. Wybierz zakładkę wariantu, a następnie kliknij **USTAW JAKO OBOWIĄZKUJĄCY** – zapisuje wybrany wariant, poprzednią wersję trafia do ARCHIWUM.
7. Dni sprzed dzisiaj są zablokowane do edycji.
8. **DRUKUJ** generuje miesięczny blankiet (A4 poziomo, czarno na białym).

## Reguły skrótowo
- Obiekt 1: D 06:00–18:00 (12 h), N 18:00–06:00 (12 h); każdego dnia dokładnie 1 osoba na D i 1 na N.
- Obiekt 2: DZW i KOZ zaznaczają Z12 (12 h) lub Z9 (9 h); silnik nie rusza obiektu 2.
- K1, M1, M2, M3: etat 168 h/obiekt 1. DZW: łącznie 210 h.
- CYR: tylko D, maks. 2 dni pod rząd. DZW: obiekt 1 tylko D w sob/niedź/święta, maks. 4 dni pod rząd.
- KOW, KOZ, GRĘ: D i N; po N brak D następnego dnia (KOW też d+2); nigdy 4 pod rząd, nigdy DDD.
- Święta PL (w tym Wielkanoc, Poniedziałek Wielkanocny, Zielone Świątki, Boże Ciało – algorytm Meeusa).