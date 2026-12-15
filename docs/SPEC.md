GRAFIK: specyfikacja (źródło prawdy)
1. Cel

Aplikacja webowa (GitHub Pages, repo GRAFIK) do tworzenia i zatwierdzania grafików zmianowych. Frontend: czysty HTML/CSS/JS (moduły ES, bez frameworków). Dane: Firebase Realtime Database. Przeliczanie: Cloud Function w Pythonie z OR-Tools (etap 8). Bez Firebase Authentication (tożsamość to wybór osoby zapamiętany w localStorage). Wzorzec graficzny: docs/ref-red-plasma.png.

2. Osoby (ID w bazie, nazwa wyświetlana, trzyliterowy skrót do awatara)
Obiekt 1: ŚCL , Obiekt 2: WCR 
Kobieta_1: CYROŃ HALINA, CYR (obiekt 1 główny etat, wymiar 168 h, dopuszczalne nadgodziny na Obiekcie 1)
Kobieta_2: DZWIŃCZYK ANNA, DZW (obiekt 2 główny etat, wymiar 168 h na Obiekcie 2; Obiekt 1 tylko soboty/niedziele/święta, praca dodatkowa, bez nadgodzin na Obiekcie 1)
Mezczyzna_1: KOWALEWSKI MARCIN, KOW (obiekt 1 główny etat, wymiar 168 h, dopuszczalne nadgodziny na Obiekcie 1)
Mezczyzna_2: KOZIOŁ MARCIN, KOZ (obiekt 1 główny etat, wymiar 168 h, dopuszczalne nadgodziny na Obiekcie 1; Obiekt 2 dodatkowy etat, możliwy każdego dnia)
Mezczyzna_3: GRĘDA MIROSŁAW, GRĘ (obiekt 1 główny etat, wymiar 168 h, dopuszczalne nadgodziny na Obiekcie 1)
ID zostają w bazie i solverze; w interfejsie zawsze nazwa wyświetlana.
3. Reguły biznesowe
Obiekt 1: zmiana D (6:00–18:00, 12 h) i N (18:00–6:00, 12 h). Każdego dnia dokładnie 1 osoba na D i 1 na N.
Kobieta_1 i Kobieta_2 nigdy na N. Kobieta_2 na D tylko w weekendy i święta (solver wybiera które, w sumie ok. 4 dni w miesiącu).
Po nocy N: następnego dnia brak D oraz dwa dni po nocy N także brak D tej samej osoby - ten wariant dotyczy tylko obiektu 1 oraz Po nocy N: następnego dnia brak Z tej samej osoby na obiekcie 2, na obiekcie dwa nie obowiązuje zasada dwa dni po nocy N także brak D tej samej osoby. 
Obiekt 2 (kod Z): tylko Kobieta_2 (DZWIŃCZYK ANNA) i Mezczyzna_2 (KOZIOŁ MARCIN). Dni i godziny wpisywane RĘCZNIE (domyślnie 12 h w poniedziałek, 8 h w inne dni, edytowalne). Dla solvera to twarde stałe wejście, bez ograniczeń dni i bez kar za serie dni pod rząd. Po publikacji grafiku zablokowane. Cyron, Kowalewski i Greda mają całkowity zakaz pracy na Obiekcie 2.
Rozdzielne rozliczanie obiektów (twardo): godziny etatowe na Obiekcie 1, godziny etatowe na Obiekcie 2, dodatkowe godziny na Obiekcie 1, dodatkowe godziny na Obiekcie 2, nadgodziny na Obiekcie 1 — liczone osobno, nie sumuje się ich między obiektami. Wymiar etatowy Obiektu 1: wymiarH (domyślnie 168 h) jest TWARDYM ograniczeniem solvera (h1 >= cel1) dla Kobieta_1, Mezczyzna_1, Mezczyzna_2, Mezczyzna_3. Godziny na Obiekcie 2 nie zastępują wymiaru Obiektu 1. Dla Kobieta_2 cel na Obiekcie 1 wynosi 0 (brak obowiązku godzinowego na Obiekcie 1); jej 168 h na Obiekcie 2 to wymiar etatowy (dane wejściowe d2). Godziny Anny na Obiekcie 1 tylko w soboty/niedziele/święta, praca dodatkowa, bez nadgodzin na Obiekcie 1. Koziol (Mezczyzna_2) może dodatkowo pracować na Obiekcie 2 każdego dnia. Nadgodziny na Obiekcie 1 dla czterech pracowników Obiektu 1 są dopuszczalne ale nie preferowane — miękka optymalizacja z wysoką wagą (WAGA_NADGODZIN = 1000), solver minimalizuje liczbę i łączny wymiar nadgodzin. U (urlop) = 8 h za każdy dzień, liczony do godzin pracownika (do bilansu) = obiekt 1 + obiekt 2 + 8 × dni U; dzień U to dla solvera twarde wolne (OFF). CH (chorobowe) = 0 h; dzień CH to twarde wolne, cel godzin zmniejsza się o 8 h za każdy dzień CH. Cel obiektu 1 po korektach: cel1 = max(0, wymiarH − 8·liczba_U − 8·liczba_CH) dla czterech pracowników Obiektu 1; cel1 = 0 dla Kobieta_2. Nadgodziny = max(0, godziny obiektu 1 − cel1) tylko dla czterech pracowników Obiektu 1; dla Kobieta_2 zawsze 0. Godziny obiektu 2 nigdy nie są nadgodzinami.
W tabeli GODZINY i raportach godziny Obiektu 1 i Obiektu 2 przedstawia się osobno (kolumny OBIEKT 1 H, OBIEKT 2 H), RAZEM = OBIEKT 1 + OBIEKT 2 + URLOP, CEL (cel1 po korektach) oraz NADGODZINY tylko z Obiektu 1 (tylko dla czterech pracowników Obiektu 1; dla Kobiety_2 zawsze 0) — bez podwójnego naliczania godzin między obiektami.
Rytm na obiekcie 1, ZAWSZE generowane trzy warianty: 1na1 (1 dzień pracy / 1 wolny, kara 15 za dwa dni pracy pod rząd), 2na2 (2 dni pracy / 2 wolne, kara 25 za trzy dni pracy pod rząd, kara 10 za pojedynczy dzień pracy) oraz hybryda jako tryb dnia ze zmienną m[d] (0 = rytm 1/1, 1 = rytm 2/2) wspólną dla wszystkich osób; maksymalnie 2 przełączenia (kara 20 za przełączenie). Kary rytmu zależne od trybu dnia: para dni pracy (d,d+1) karana 15 tylko gdy m[d]==0; trójka dni pracy (d..d+2) karana 25 oraz pojedynczy dzień pracy (wolne-praca-wolne) karany 10 tylko gdy m[d]==1 (dla trójki użyj m[d+1]). Po rozwiązaniu buduje się segmenty (zakresy dni o tym samym trybie) {od, do, rytm:"1na1"|"2na2"}.
Granica miesięcy: wczytywany jest /miesiace/{poprzedni RRRR-MM}/opublikowany.grafik; osoby, które ostatniego dnia poprzedniego miesiąca miały N1, nie mogą mieć D1 ani D2 pierwszego dnia bieżącego miesiąca (twardo). Brak danych poprzedniego miesiąca = pomiń.
Serie bez dnia wolnego (miękko, kody D, N, Z): dla każdego okna 7 kolejnych dni, jeśli osoba pracuje we wszystkich (status różny od OFF), kara 150 (to kara, nie twardy zakaz, bo ręcznie wpisane dni obiektu 2 mogą ją wymusić); to samo jako ostrzeżenie w walidujGrafik „7 DNI PRACY BEZ DNIA WOLNEGO: {osoba}”.
Święta PL: funkcja swieta_pl(rok, miesiac) (Python i JS) — stałe 1.01, 6.01, 1.05, 3.05, 15.08, 1.11, 11.11, 24.12 (od 2025), 25.12, 26.12 oraz ruchome od Wielkanocy (algorytm Gaussa/Meeusa): niedziela i poniedziałek wielkanocny, Zielone Świątki (+49), Boże Ciało (+60). Gdy ustawienia.swieta jest puste, używa swieta_pl jako domyślnych.
Wpisy osób: X, U, CH = dzień niedostępny (twarde wolne); D/N = przypięta zmiana na obiekcie 1 (twarde); Z = dzień obiektu 2 z godzinami (twarde); Z8H/Z9H (lub wartość 1–12) zapisują godziny 8/9 (lub wpisane) w kody i d2; solver traktuje Z jak dotychczas (twarde, ręczne).
sumyGodzin rozszerzone o pola: urlop (8·nU), chDni (nCH); razem = obiekt1 + obiekt2 + urlop; cel1 (po korektach); celRazem = cel1 + obiekt2 + urlop; nadgodziny jak wyżej. Tabela GODZINY: kolumny OBIEKT 1 H, OBIEKT 2 H, URLOP (8H/DZIEŃ), CH (DNI, 0H), RAZEM, CEL, NADGODZ.; kolory wyłącznie z palety (równo = srebrny, niedobór = przygaszony szary, nadgodziny = jaskrawoczerwony). To samo przelicz po stronie klienta w js/walidacja.js (sumyGodzin) i w js/demo.js.
przelicz_grafik rozszerzony o: zamiany (lista {pracownik, dzien, kod, godziny?} stosowana do kodyEfektywne; pochodne wolneEfektywne (X, U, CH), d2Efektywne (Z), przypieteEfektywne (D, N) przeliczane z nich; dzienZ/dzienNa zostają jako zgodność wsteczna), auto_publikuj (gdy true: po udanym obliczeniu wariantu równego opublikowany.wariant zapis wynik wprost do opublikowany z wersja = poprzednia + 1, scal dane efektywne do danych miesiąca, dopisz wpis do archiwum z polami kto, przyjal, opisem „ZAMIANA PRZYJĘTA: {autor}, {lista zmian}, PRZYJĄŁ: {przyjal}”, ustaw etap="opublikowany", status.stan="gotowy", wyczyść zatwierdzenia, dopisz dziennik i ostatniaZmiana) oraz przyjal.

3.4 Indywidualne ograniczenia odpoczynku po zmianie N1 (twarde, bezwzględnie egzekwowane)

Niezależnie od wybranego wariantu grafiku (1na1, 2na2 lub hybrydowy) obowiązują poniższe stałe, twarde ograniczenia solvera CP-SAT. Nie są to preferencje, sugestie ani kary w funkcji celu — nie mogą być wyłączone przez wybór wariantu grafiku i są egzekwowane bezwarunkowo.

a) Koziol Marcin (Mezczyzna_2): jeśli pracuje na zmianie N1 w dniu d, to w dniu d+1:
   - nie może otrzymać zmiany D1 na Obiekcie 1;
   - nie może otrzymać zmiany D1 na Obiekcie 2 (kod D2/Z).
   Zakaz dotyczy obu obiektów i jest egzekwowany niezależnie od tego, na którym obiekcie zrealizowana jest zmiana N1.
   Zależność logiczna: N1[d] ⇒ nie D1[d+1] oraz N1[d] ⇒ nie D2[d+1].

b) Greda Mirosław (Mezczyzna_3): jeśli pracuje na zmianie N1 w dniu d, to w dniu d+1 nie może otrzymać zmiany D1 na Obiekcie 1.
   Zależność logiczna: N1[d] ⇒ nie D1[d+1].

c) Kowalewski Marcin (Mezczyzna_1): jeśli pracuje na zmianie N1 w dniu d, to:
   - w dniu d+1 nie może otrzymać zmiany D1 na Obiekcie 1;
   - w dniu d+2 (dwa dni po N1) również nie może otrzymać zmiany D1 na Obiekcie 1.
   Oba zakazy obowiązują jednocześnie.
   Zależność logiczna: N1[d] ⇒ nie D1[d+1] oraz N1[d] ⇒ nie D1[d+2].

Granica miesiąca: jeśli zakaz wynikający z N1 obejmuje dzień w kolejnym miesiącu, ograniczenie jest egzekwowane na podstawie opublikowanego grafiku poprzedniego miesiąca (/miesiace/{poprzedni RRRR-MM}/opublikowany.grafik). Ograniczenie nie wygasa przy zmianie miesiąca. Brak danych poprzedniego miesiąca oznacza pominięcie ograniczenia na granicy — nie wymyśla się przydziałów. Zachowuje się istniejący mechanizm obsługi grafiku bazowego i zamrożonych dni.

3.5 Przypisanie pracowników do obiektów i wymiar godzinowy (stałe, bezwzględnie egzekwowane)

a) Cyron Halina (Kobieta_1): Obiekt 1 — obowiązkowe 168 godzin; Obiekt 2 — całkowity zakaz pracy; nadgodziny na Obiekcie 1 dopuszczalne, minimalizowane.
b) Greda Mirosław (Mezczyzna_3): Obiekt 1 — obowiązkowe 168 godzin; Obiekt 2 — całkowity zakaz pracy; nadgodziny na Obiekcie 1 dopuszczalne, minimalizowane.
c) Kowalewski Marcin (Mezczyzna_1): Obiekt 1 — obowiązkowe 168 godzin; Obiekt 2 — całkowity zakaz pracy; nadgodziny na Obiekcie 1 dopuszczalne, minimalizowane.
d) Koziol Marcin (Mezczyzna_2): Obiekt 1 — obowiązkowe minimum 168 godzin; Obiekt 2 — praca dodatkowa możliwa każdego dnia; wymiar podstawowy 210 godzin (168h Obiekt 1 + dodatkowe na Obiekcie 2) — nie jest to sztywny limit; nadgodziny na Obiekcie 1 dopuszczalne, minimalizowane, mogą zwiększyć łączny czas pracy powyżej 210h.
e) Dzwinczyk Anna (Kobieta_2): Obiekt 2 — obowiązkowe 168 godzin; Obiekt 1 — praca dodatkowa wyłącznie w soboty, niedziele i święta, bez nadgodzin; łączny wymiar etatu 210 godzin (168h Obiekt 2 + do 42h dodatkowych na Obiekcie 1); zakaz pracy na Obiekcie 1 w dni robocze.

Łączny wymiar etatu 210 godzin dotyczy wyłącznie Anny i Koziola. Nie oznacza to 210 godzin na każdym obiekcie. Dla Anny 210h to limit łączny (h1 + h2 <= 210); dla Koziola 210h to wymiar podstawowy, nie limit — nadgodziny na Obiekcie 1 mogą zwiększyć jego łączny czas pracy powyżej 210h. Godziny dodatkowe na jednym obiekcie nie zastępują podstawowego wymiaru na drugim. Nadgodziny są rozliczane osobno od podstawowego wymiaru etatu.

Zakaz jednoczesnej pracy na obu obiektach: żaden pracownik nie może być przydzielony do pracy na Obiekcie 1 i Obiekcie 2 w tym samym czasie (dla zmian dziennych wynika to z faktu, że jedna osoba może przyjąć tylko jedną zmianę w danym dniu; dla różnych przedziałów czasowych sprawdza się nakładanie się godzin).

4. Kody (jedna stała KODY w js/config.js)

D dzień obiekt 1 (6–18); N noc obiekt 1 (18–6); X wolne; U urlop; Z obiekt 2 (z godzinami); CH chorobowe.
Z solvera: D1→D, N1→N, D2→Z, OFF→X (jeśli w kody jest U lub CH, pokaż U/CH).
Wyswietlanie kodow wylacznie paleta z pkt 5 (rozroznienie kolorem tla, obramowaniem i kontrastem, ZAWSZE z litera kodu na wierzchu, position:relative; z-index:2, pogrubiona, wysoki kontrast; brak szrafow/nakladek):

D: tlo #b3122a, tekst bialy, podpis 6-18
N: tlo #d8132f, tekst czarny, podpis 18-6
Z8: tlo #7a0a1c, tekst bialy, podpis "Z8H"
Z9: tlo #7a0a1c, tekst bialy, podpis "Z9H"
Z{n}: tlo #7a0a1c, tekst bialy, podpis "Z{n}H" (n = 1-12, pole opcjonalne)
X: tlo #0a0406, tekst bialy #f4f6fb, obrys srebrny ciagly
WYCZYSĆ: przycisk czyszczący kod dnia
U: tlo #3a3f55 (jednolite ciemnosrebrne), tekst bialy, obrys srebrny ciagly #6c7290, podpis "8H", bez szrafu
CH: tlo #d8132f (jednolite jaskrawoczerwone), tekst bialy, obrys bialy ciagly #fff, podpis "0H", bez szrafu
5. Paleta (WYŁĄCZNIE ta, jak na zrzucie Red Plasma)

Zakaz: niebieski, fioletowy/lawendowy, zielony, pomarańczowy, żółty, różowy, turkus.

Czernie: #050203 (tło), #0a0406, #12060a (panele), #1a0a0f
Czerwienie: #5c0a16, #7a0a1c, #b3122a, #d8132f, neon #ff1f3d (poświata rgba(255,31,61,.45))
Srebro/biel: #f4f6fb, #e9ecf5, #c9cde0, #9ea4bd, #6c7290, #3a3f55 (chrom: gradient 180° #fff → #c9cfe6 → #6b7190)
Komunikaty: sukces = srebrny/biały znacznik ✓; ostrzeżenie i błąd = czerwień (trójkąt czerwony z „!”); informacja = srebro. Żadnych innych odcieni.
Typografia: nagłówki, przyciski, etykiety: Orbitron, wersaliki, szeroki rozstaw liter; treść i tabele: Exo 2; fallback system-ui. Tytuł „GRAFIK ZMIAN” jako chromowany napis (gradient + cień) z małym czerwonym nadtytułem „SYSTEM GRAFIKÓW ZMIANOWYCH” o bardzo szerokim rozstawie.
Komponenty: ścięte rogi (clip-path, fazy 8–16 px) zamiast zaokrągleń; cienka czerwona ramka z neonową poświatą, srebrny metaliczny fragment obrysu na lewym górnym i prawym dolnym rogu, ornament 4 czerwonych kropek w prawym górnym rogu; tytuły okien jako ścięty „baner” na górnej krawędzi (pierwszy człon czerwony, reszta srebrna); przyciski z fakturą szczotkowanego metalu, srebrnym obrysem i czerwoną poświatą, główny przycisk w gradiencie czerwieni; hover: uniesienie translateY(-2px), większa poświata, przemiatający połysk; active: wciśnięcie; focus: czerwony ring. Dekoracja: podwójny czerwony szewkon „>>”. Własne select/input/checkbox. Tło strony: czysty CSS/SVG/canvas (czerń, ukośne rozmyte srebrne wstęgi o krycie 8–16%, czerwone poświaty w narożnikach, drobne cząsteczki światła, winieta), bez obrazów.
6. Układ okien (desktop >= 1100 px)

Kontenery w index.html (id):

#pasek-info (góra, pełna szerokość): lewa „GRAFIK”, srodkowe (osoba · miesiąc · status), prawa data.
#baner (pod paskiem info): nadtytuł „SYSTEM GRAFIKÓW ZMIANOWYCH” + chromowany tytuł „GRAFIK ZMIAN”, nawigacja miesiąca ◀ ▶ z nazwą miesiąca, po prawej tożsamość (avatar + nazwa).
#okno-glowne (główne okno): pasek narzędzi (ZAPISZ MOJE DNI, PRZELICZ GRAFIK, DRUKUJ / PDF), zakładki wariantów (tylko etap propozycja), kalendarz-container (7 kolumn Pn–Nd), okno-dzien (dialog dnia), paleta-kodow (dialog kodów), pasek-akceptacji (5/5, tylko etap propozycja), blok-godziny (tabela godzin).
#nawigacja (pod oknem głównym): 3 duże przyciski (GRAFIKI, GIEŁDA, ARCHIWUM).
#sekcja-zamiana (giełda zamian, ukrywana/domknięta): baner „POTRZEBNA ZAMIANA”, przyciski AKTUALNY/PRZYSZŁY MIESIĄC, lista próśb, dialog pełnoekranowy dlg-zamiana.
#stopka (dół): tekst statusu bazy.

Mobile (< 1100 px): jedna kolumna, #nawigacja jako pasek dolny, ścięcia 8–10 px, clip-path na oknach i przyciskach.
7. Model danych (Realtime Database, klucze dni zawsze d01…d31, bo Firebase zamienia kolejne liczby na tablice)

/miesiace/{RRRR-MM}/

etap: "zbieranie"|"propozycja”|"opublikowany”
ustawienia: { swieta: [int], wymiarH: int (domyślnie 168), wymiarLaczonyH: int (domyślnie 210), wejscieZmienione: ts }
kody: { "<id osoby>": { "d03": {kod:"D"|"N"|"X"|"U"|"Z"|"CH", godziny?:int} } }
wolne: { "<id>": [int] } (dni z kodami X,U,CH)
d2: { "Kobieta_2": {"d03": 8}, "Mezczyzna_1": {...} } (godziny dla kodu Z)
przypiete: { "<id>": {"d05":"D1"|"N1"} }
propozycja: { wersja:int, typ:"generuj”|"zmiana”, wygenerowal, kiedy:ts, komunikat, zamiana:{pracownik,dzienZ,dzienNa,opis}|null, wolneEfektywne, d2Efektywne, kodyEfektywne, przypieteEfektywne, warianty:{ "1na1":{ok,komunikat,grafik:{"<id>":{"d01":"OFF"|"D1"|"N1"|"D2"}},sumyGodzin:{"<id>":{obiekt1,obiekt2,razem,cel1,celRazem,nadgodziny}},koszt_calkowity,koszt_rytmu,koszt_wspolny,optymalny,naruszenia_rytmu,segmenty}, "2na2":{...} }, przeliczenie: { <wariant>:{ok,koszt_wspolny,naruszenia_rytmu}, wybrany, zmienionoSystem } }
zatwierdzenia: { "<id>": {wariant, wersja, kiedy:ts} }
opublikowany: { wariant, wersja, grafik, sumyGodzin, zatwierdzono:ts, wolne, d2, kody, przypiete, ustawienia }
status: { stan:"brak"|"liczenie"|"gotowy"|"blad", komunikat, start:ts, aktualizacja:ts }
ostatniaZmiana: { kto, kiedy:ts, opis }
dziennik: { pushId: { kto, kiedy:ts, akcja, opis } }
 gielda: { pushId: { autor, typ:"aktualny"|"przyszly", zmiany:{ "d15":{kod, godziny?, bylo} }, opis, utworzono:ts, stan:"oczekuje"|"przyjeta"|"odrzucona"|"wycofana", glosy:{ "<id>":{decyzja:"przyjmuje"|"odrzuca", kiedy:ts} }, przyjal:"<id>"|null, przyjeto:ts|null, blad:string|null} }
/archiwum/{RRRR-MM}/{pushId}: { zapisano:ts, kto (kto wywołał przeliczenie), opublikowal (kto oddał ostatni głos), zatwierdzili:{id:ts}, wariant, wersja, grafik, sumyGodzin, wolne, d2, kody, ustawienia, opis }
Reguły bazy: tylko /miesiace i /archiwum otwarte do odczytu i zapisu, reszta zamknięta.
8. Przepływ
ZBIERANIE: w grudniu każdy wpisuje dni na styczeń (domyślny miesiąc to NASTĘPNY miesiąc); każdy edytuje tylko własny wiersz; Kobieta_2 i Mezczyzna_1 dodatkowo kod Z z godzinami.
PRZELICZ GRAFIK (każdy może, tylko na przycisk, z potwierdzeniem): funkcja zapisuje propozycję z TRZYMA wariantami (1na1, 2na2, hybryda), zeruje zatwierdzenia, etap „propozycja”.
AKCEPTACJA: jeden głos na osobę na wybrany wariant; publikacja dopiero gdy WSZYSTKIE 5 osób zaakceptuje TEN SAM wariant (runTransaction, dokładnie raz). Publikacja kopiuje wariant do opublikowany, scala dane *Efektywne do danych miesiąca, dopisuje wpis do archiwum, ustawia etap „opublikowany”.
WYBÓR WARIANTU PO ZAMIANIE (auto_publikuj): nie porównuje się surowego kosztu między wariantami. Spośród wariantów z ok:true licz ocena = koszt_wspolny + 10 · naruszenia_rytmu. Jeśli dotychczas zatwierdzony wariant jest ok oraz naruszenia_rytmu <= PROG_NARUSZEN_RYTMU (domyślnie 4, liczony tylko w dniach po zamrożeniu) oraz koszt_wspolny <= najlepszy_koszt_wspolny + TOLERANCJA_KOSZTU (domyślnie 60), zostaje bez zmian. W przeciwnym razie wygrywa wariant z najniższą oceną, a przy remisie kolejność: zatwierdzony, hybryda, 2na2, 1na1. W archiwum i opublikowanym pole przeliczenie zawiera dla każdego wariantu {ok, koszt_wspolny, naruszenia_rytmu}, wybrany wariant i zmienionoSystem.
GIEŁDA ZAMIAN (pkt 12): sekcja „POTRZEBNA ZAMIANA” z dwoma przyciskami (AKTUALNY MIESIĄC / PRZYSZŁY MIESIĄC). Klik otwiera pełnoekranowy dialog <dialog id="dlg-zamiana"> z kalendarzem miesiąca; osoba zaznacza dni we własnym wierszu i wybiera kod z palety (D, N, Z8H, Z9H, X, U, CH); zmienione dni obrysowane na czerwono z zapisem „było X → ma być Y”. Dni sprzed dzisiaj w bieżącym miesiącu zablokowane. Dla miesiąca aktualnego wymagany etap opublikowany, w przeciwnym razie komunikat. Na dole pole OPIS (opcjonalnie) oraz przyciski ZAPISZ PROŚBĘ i ZAMKNIJ.
 Po zamknięciu okna w sekcji widać listę próśb (karty, najnowsze u góry, z obu miesięcy): AUTOR (nazwa wyświetlana), miesiąc, lista zmian („15.01: D → X”), opis, czas, stan. Karty pokazują stan: OCZEKUJE, PRZYJĘTA (z napisem „PRZYJĄŁ: {nazwa osoby}, {data i godzina}”), ODRZUCONA, WYCOFANA. Inne osoby (nie autor) mają przyciski PRZYJMUJĘ i ODRZUCAM; autor ma WYCOFAJ. Zasada: prośba jest przyjęta, gdy KTÓRAKOLWIEK inna osoba kliknie PRZYJMUJĘ (pierwsza przyjmująca zostaje zapisana jako „przyjął”); jest odrzucona, gdy wszystkie 4 pozostałe osoby kliknęły ODRZUCAM. Brak wpisu = oczekuje.
 NATYCHMIAST po zapisaniu prośby (zanim ktokolwiek ją przyjmie) w kalendarzu głównym, w oknie dnia i w druku dni objęte prośbą mają widoczny znacznik (czerwona ikona strzałek ⇄ w rogu pigułki osoby, tooltip „PROŚBA: {autor} chce {kod} zamiast {kod}, oczekuje”). Po przyjęciu lub odrzuceniu znacznik znika, a przy przyjęciu grafik jest od razu przeliczony i zaktualizowany.
 Po przyjęciu prośby, AUTOMATYCZNIE (bez dodatkowej akceptacji 5/5):
 - miesiąc aktualny (etap opublikowany): wywołaj funkcję przelicz_grafik z typ:"zmiana", zamiany:[{pracownik, dzien, kod, godziny?}, …] (wszystkie dni z prośby), auto_publikuj:true, przyjal:{id osoby przyjmującej}. Funkcja przelicza, publikuje nową wersję wprost do opublikowany (z tym samym wariantem co dotychczas) i dopisuje wpis do archiwum z informacją, kto wywołał i kto przyjął.
 - miesiąc przyszły (etap zbieranie lub propozycja): zapisz zmiany w danych autora (atomowo: kody, wolne, d2, przypięte jak przy ZAPISZ MOJE DNI), a jeśli istnieje propozycja, uruchom typ:"generuj" (nowa propozycja, zerowanie akceptacji 5/5; sama publikacja nowego miesiąca nadal wymaga akceptacji wszystkich 5 osób).
 Po sukcesie karta dostaje stan PRZYJĘTA z danymi przyjmującego; przy błędzie funkcji karta ma stan „PRZYJĘTA, BŁĄD PRZELICZENIA” z przyciskiem „PRZELICZ PONOWNIE”.
 Każde zdarzenie (nowa prośba, przyjęcie, odrzucenie, wycofanie) zapisane w ostatniaZmiana i dziennik.
 Nowy węzeł w bazie /miesiace/{RRRR-MM}/gielda/{pushId}: {autor, typ:"aktualny"|"przyszly", zmiany:{ "d15":{kod, godziny?, bylo} }, opis, utworzono:ts, stan:"oczekuje"|"przyjeta"|"odrzucona"|"wycofana", glosy:{ "<id>":{decyzja:"przyjmuje"|"odrzuca", kiedy:ts} }, przyjal:"<id>"|null, przyjeto:ts|null, blad:string|null} (klucze dni zawsze dXX). Przyjęcie i odrzucenie rób w runTransaction (dokładnie raz).
 W trybie demo ta sama logika w pamięci i localStorage, z lokalnym „przeliczeniem”.
 ZMIANA W TRAKCIE MIESIĄCA (etap opublikowany, zastąpiona przez GIEŁDĄ ZAMIAN): dane obiektu 2 zablokowane; osoba wskazuje dzień wolny (dzienZ) i opcjonalnie dzień pracy na obiekcie 1 (dzienNa); „Przelicz zmianę” tworzy nową propozycję (typ „zmiana”, dni sprzed dzisiaj zamrożone, kara stabilności względem zatwierdzonego grafiku), wymagającą ponownej akceptacji WSZYSTKICH 5 osób.
Każda zmiana danych zapisuje ostatniaZmiana i wpis w dziennik (kto, kiedy, co). Archiwum przechowuje każdą opublikowaną wersję z danymi: kto wywołał, kto opublikował, data, zatwierdzili. Widok „poprzednia wersja” = wpis archiwum z największą wersją mniejszą niż opublikowany.wersja, z opcją porównania (różnice podświetlone).
9. Zasady kodu
Małe moduły ES w js/ (maks. ok. 250 linii każdy), jeden <script type="module" src="js/main.js">. Zero onclick= w HTML (addEventListener i delegacja). [hidden]{display:none!important}. <dialog> tylko przez .showModal(), nigdy z atrybutem open w HTML.
UI renderuje się ZAWSZE lokalnie, dane (Firebase lub tryb demo) ładują się potem w osobnym try/catch. Gdy firebase-config.js ma placeholdery lub FUNCTION_URL jest placeholderem: TRYB DEMO z przykładowym grafikiem i banerem „TRYB DEMONSTRACYJNY – uzupełnij firebase-config.js (brakuje: …)”.
Każdy przycisk daje widoczną reakcję (stan ładowania, toast z konkretną przyczyną po polsku). Brak cichych porażek, wszystkie fetch i zapisy w try/catch.
Tylko ścieżki względne (aplikacja działa pod /GRAFIK/). Favicon inline SVG w head. Teksty po polsku, daty pl-PL.
Kontrola składni po każdym etapie (PowerShell, w katalogu repo): Get-ChildItem js -Filter *.js | ForEach-Object { node --check .FullName; if (0 -ne 0) { Write-Host "BŁĄD SKŁADNI: " } }
Wszystkie kolory, ścięcia, poświaty i czasy animacji jako zmienne CSS w :root.
10. Backend

Cloud Function (Python 3.12, 2nd gen) przelicz_grafik, region europe-west1, max_instances=1, timeout 180 s, CORS dla POST. Wejście: {miesiac, kto, typ:"generuj”|"zmiana”, zamiana}. Blokada: jeśli status.stan == "liczenie” i teraz − status.start < 120 s zwraca HTTP 409. Solver OR-Tools CP-SAT (limit 20 s na wariant, 8 workerów).


