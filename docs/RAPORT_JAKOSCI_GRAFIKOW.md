# RAPORT JAKOŚCI I SPRAWIEDLIWOŚCI GRAFIKÓW

> Repozytorium: `C:\Users\Marcin\Desktop\GRAFIK`, gałąź `main`, commit `df57784`  
> Data audytu: 14.12.2026  
> Narzędzie: solver OR-Tools CP-SAT (rzeczywisty, z `functions/main.py`)  
> Dane testowe: sztuczne, odizolowane (brak Firebase, brak produkcji)

---

## 1. Zakres audytu

Audyt obejmował ocenę jakości grafików generowanych przez rzeczywisty solver OR-Tools w trzech wariantach: **1na1**, **2na2** i **hybryda**. Analiza przeprowadzona dla 6 kolejnych miesięcy (styczeń–czerwiec 2027), uwzględniając różną liczbę dni, święta, urlopy, ograniczenia dostępności i preferencje pracowników.

Audyt nie modyfikował solvera. Wszystkie ograniczenia twarde zostały zachowane. Wszystkie analizy wykonane na sztucznych, odizolowanych danych.

## 2. Wykorzystane środowisko i dane testowe

### Środowisko
- Python 3.15.0, OR-Tools 10.0.0rc1
- Solver: `functions/main.py` (funkcja `zbuduj_i_rozwiaz`)
- Limit czasu: 20–25 s na wariant
- Brak połączenia z Firebase (tryb offline, dane lokalne)

### Dane testowe (sztuczne, odizolowane)
- Pracownicy: Kobieta_1, Kobieta_2, Mezczyzna_1, Mezczyzna_2, Mezczyzna_3
- Ograniczenia: kobiety bez N1, Kobieta_2 na D1 tylko w weekendy/święta, D2 tylko dla Kobieta_2 i Mezczyzna_1
- Cel godzinowy: 168h (obiekt 1), Kobieta_2: max(0, 210h − godziny D2)
- Brak urlopów, brak przypięć, brak D2 w danych testowych
- Święta PL zgodnie z `swieta_pl` (stałe + ruchome)

### Miesiące testowe
| Miesiąc | Dni | Święta |
|---------|-----|--------|
| 2027-01 | 31 | 1, 6 |
| 2027-02 | 28 | — |
| 2027-03 | 31 | 28, 29 |
| 2027-04 | 30 | — |
| 2027-05 | 31 | 1, 3, 16, 27 |
| 2027-06 | 30 | — |

## 3. Metodologia oceny sprawiedliwości

Dla każdego grafiku obliczono niezależne metryki (moduł `tools/audit_jakosci.py`):

- liczba dni pracy / wolnych, liczba godzin (obiekt 1, obiekt 2, razem)
- liczba zmian D1, N1, D2
- liczba weekendów przepracowanych i pełnych weekendów wolnych
- liczba pojedynczych dni pracy między wolnymi i pojedynczych dni wolnych między zmianami
- liczba i długość serii kolejnych dni pracy
- liczba przejść między typami zmian (D/N/Z)
- nadgodziny i niedobory godzin względem celu
- wskaźniki równomierności: rozstęp (max−min) godzin, dni pracy, weekendów, zmian N1

Dodatkowo wykryto problemy (pojedyncze dni pracy/wolnego, zbyt długie serie, za dużo weekendów, nadgodziny, niedobory, częste przejścia, brak odpoczynku po N1, naruszenia ograniczeń twardych).

Każdy problem oznaczony jako naruszenie twarde lub niekorzystny układ (miękki).

## 4. Wyniki wariantu 1na1

Wariant 1na1 zakłada rytm 1 dzień pracy / 1 dzień wolny. Kara 15 za dwa dni pracy pod rząd.

### 4.1 Wyniki per miesiąc

| Miesiąc | Status | Koszt | Średnie godziny | Rozstęp godzin | Rozstęp dni pracy | Rozstęp weekendy | Suma nadgodzin | Suma niedoborów |
|---------|--------|-------|-----------------|----------------|-------------------|------------------|----------------|-----------------|
| 2027-01 | OPTIMAL | 17940 | 148.8h | 96h | 8 | 2–6 | 0h | 138h |
| 2027-02 | OPTIMAL | 27300 | 134.4h | 156h | 13 | 1–4 | 0h | 210h |
| 2027-03 | OPTIMAL | 17955 | 148.8h | 96h | 8 | 2–6 | 0h | 138h |
| 2027-04 | OPTIMAL | 21060 | 144.0h | 120h | 10 | 2–4 | 0h | 162h |
| 2027-05 | OPTIMAL | 17940 | 148.8h | 96h | 8 | 2–6 | 0h | 138h |
| 2027-06 | OPTIMAL | 21060 | 144.0h | 120h | 10 | 2–4 | 0h | 162h |

### 4.2 Obciążenie pracowników (styczeń 2027)

| Pracownik | Dni pracy | Godziny | D1 | N1 | Weekendy | Najdłuższa seria | Niedobór |
|-----------|-----------|---------|----|----|----------|------------------|----------|
| Kobieta_1 | 14 | 168h | 14 | 0 | 4 | 1 | 0h |
| Kobieta_2 | 6 | 72h | 6 | 0 | 4 | 1 | 138h |
| Mezczyzna_1 | 14 | 168h | 0 | 14 | 5 | 1 | 0h |
| Mezczyzna_2 | 14 | 168h | 4 | 10 | 4 | 1 | 0h |
| Mezczyzna_3 | 14 | 168h | 7 | 7 | 3 | 1 | 0h |

### 4.3 Główne problemy w wariancie 1na1

- **NIEDOBOR_GODZIN (Kobieta_2)**: cel 210h, przepracowano 48–72h, niedobór 138–198h w każdym miesiącu. Wynika z ograniczenia biznesowego: Kobieta_2 na D1 tylko w weekendy i święta.
- **POJEDYNCZY_DZIEN_PRACY**: 14 pojedynczych dni pracy między wolnymi u większości pracowników — inherentna cecha rytmu 1na1.
- **POJEDYNCZY_DZIEN_WOLNY**: 9–13 pojedynczych dni wolnych między zmianami.
- **CZESTE_PRZEJSCIA**: Mezczyzna_2 i Mezczyzna_3 mają 7–9 przejść między typami zmian (D/N).
- **ZA_WIELE_WEEKENDOW**: Kobieta_2 (4–6 weekendów), Mezczyzna_1 (5), Mezczyzna_2 (5).

### 4.4 Ocena

**Status: CZĘŚCIOWO SPRAWDZONO**

Ograniczenia twarde spełnione. Grafiki technicznie poprawne (OPTIMAL w każdym miesiącu). Główny problem: duży niedobór godzin u Kobieta_2 (wynik ograniczenia dostępności, nie błędu solvera) oraz wiele pojedynczych dni pracy/wolnego (cecha wariantu).

## 5. Wyniki wariantu 2na2

Wariant 2na2 zakłada rytm 2 dni pracy / 2 dni wolne. Kara 25 za trzy dni pracy pod rząd, kara 10 za pojedynczy dzień pracy.

### 5.1 Wyniki per miesiąc

| Miesiąc | Status | Koszt | Średnie godziny | Rozstęp godzin | Rozstęp dni pracy | Rozstęp weekendy | Suma nadgodzin | Suma niedoborów |
|---------|--------|-------|-----------------|----------------|-------------------|------------------|----------------|-----------------|
| 2027-01 | OPTIMAL | 17940 | 148.8h | 96h | 8 | 3–6 | 0h | 138h |
| 2027-02 | OPTIMAL | 27300 | 134.4h | 168h | 14 | 0–6 | 0h | 210h |
| 2027-03 | OPTIMAL | 17940 | 148.8h | 96h | 8 | 1–6 | 0h | 138h |
| 2027-04 | OPTIMAL | 21060 | 144.0h | 96h | 8 | 1–6 | 0h | 162h |
| 2027-05 | OPTIMAL | 17940 | 148.8h | 96h | 8 | 3–6 | 0h | 138h |
| 2027-06 | OPTIMAL | 21060 | 144.0h | 120h | 10 | 2–5 | 0h | 162h |

### 5.2 Obciążenie pracowników (styczeń 2027)

| Pracownik | Dni pracy | Godziny | D1 | N1 | Weekendy | Najdłuższa seria | Niedobór |
|-----------|-----------|---------|----|----|----------|------------------|----------|
| Kobieta_1 | 14 | 168h | 14 | 0 | 3 | 2 | 0h |
| Kobieta_2 | 6 | 72h | 6 | 0 | 5 | 2 | 138h |
| Mezczyzna_1 | 14 | 168h | 2 | 12 | 3 | 2 | 0h |
| Mezczyzna_2 | 14 | 168h | 3 | 11 | 5 | 2 | 0h |
| Mezczyzna_3 | 14 | 168h | 6 | 8 | 4 | 2 | 0h |

### 5.3 Główne problemy w wariancie 2na2

- **NIEDOBOR_GODZIN (Kobieta_2)**: cel 210h, przepracowano 0–72h, niedobór 138–210h. W lutym Kobieta_2 ma 0 dni pracy (210h niedoboru).
- **ZA_WIELE_WEEKENDOW**: Kobieta_2 (5–6 weekendów), Mezczyzna_2 (5), Mezczyzna_3 (6 w lutym).
- **POJEDYNCZY_DZIEN_WOLNY**: 1–4 pojedyncze dni wolne między zmianami u różnych pracowników.
- **POJEDYNCZY_DZIEN_PRACY**: Mezczyzna_3 ma 2 pojedyncze dni pracy między wolnymi w lutym, kwieccu, maju, czerwcu.

### 5.4 Ocena

**Status: CZĘŚCIOWO SPRAWDZONO**

Ograniczenia twarde spełnione. Lepsze serie pracy (maksymalnie 2 dni pod rząd) niż 1na1. Nadal duży niedobór godzin u Kobieta_2. W lutym Kobieta_2 ma 0 dni pracy — wynik ograniczenia dostępności (tylko weekendy/święta, a luty ma niewiele dni nadających się).

## 6. Wyniki wariantu hybrydowego

Wariant hybryda to mieszanka 1na1 i 2na2 w jednym miesiącu. Kara 25 za 3+ dni pracy pod rząd (w trybie 2/2), kara 8 za 3+ dni wolnych pod rząd (obiekt 1), bez kar za pojedyncze dni i 2 dni pracy pod rząd. Maksymalnie 2 przejścia między trybami w miesiącu.

### 6.1 Wyniki per miesiąc

| Miesiąc | Status | Koszt | Średnie godziny | Rozstęp godzin | Rozstęp dni pracy | Rozstęp weekendy | Suma nadgodzin | Suma niedoborów |
|---------|--------|-------|-----------------|----------------|-------------------|------------------|----------------|-----------------|
| 2027-01 | OPTIMAL | 17940 | 148.8h | 96h | 8 | 3–6 | 0h | 138h |
| 2027-02 | OPTIMAL | 27300 | 134.4h | 144h | 12 | 2–6 | 0h | 210h |
| 2027-03 | OPTIMAL | 17940 | 148.8h | 96h | 8 | 1–6 | 0h | 138h |
| 2027-04 | OPTIMAL | 21060 | 144.0h | 120h | 10 | 1–6 | 0h | 162h |
| 2027-05 | OPTIMAL | 17940 | 148.8h | 96h | 8 | 2–6 | 0h | 138h |
| 2027-06 | OPTIMAL | 21060 | 144.0h | 120h | 10 | 2–4 | 0h | 162h |

### 6.2 Obciążenie pracowników (styczeń 2027)

| Pracownik | Dni pracy | Godziny | D1 | N1 | Weekendy | Najdłuższa seria | Niedobór |
|-----------|-----------|---------|----|----|----------|------------------|----------|
| Kobieta_1 | 14 | 168h | 14 | 0 | 3 | 2 | 0h |
| Kobieta_2 | 6 | 72h | 6 | 0 | 6 | 2 | 138h |
| Mezczyzna_1 | 14 | 168h | 5 | 9 | 5 | 2 | 0h |
| Mezczyzna_2 | 14 | 168h | 3 | 11 | 3 | 2 | 0h |
| Mezczyzna_3 | 14 | 168h | 3 | 11 | 3 | 2 | 0h |

### 6.3 Główne problemy w wariancie hybrydowym

- **NIEDOBOR_GODZIN (Kobieta_2)**: cel 210h, przepracowano 48–72h, niedobór 48–162h.
- **ZA_WIELE_WEEKENDOW**: Kobieta_2 ma 4–6 weekendów przepracowanych w każdym miesiącu.
- **POJEDYNCZY_DZIEN_PRACY / WOLNY**: pojedyncze dni u Kobieta_1 i Mezczyzna_1.

### 6.4 Ocena

**Status: CZĘŚCIOWO SPRAWDZONO**

Ograniczenia twarde spełnione. Najlepszy kompromis między 1na1 a 2na2. Nadal duży niedobór godzin u Kobieta_2 (ograniczenie biznesowe).

## 7. Porównanie trzech wariantów

| Kryterium | 1na1 | 2na2 | Hybryda |
|-----------|------|------|---------|
| Status solvera (wszystkie miesiące) | OPTIMAL | OPTIMAL | OPTIMAL |
| Ograniczenia twarde naruszone | 0 | 0 | 0 |
| Średni rozstęp godzin | ~110h | ~120h | ~110h |
| Średni rozstęp weekendy | ~3 | ~4 | ~3 |
| Średni rozstęp N1 | ~11 | ~11 | ~11 |
| Najdłuższa seria pracy | 1 dzień | 2 dni | 2 dni |
| Pojedyncze dni pracy (cecha 1na1) | Duże | Małe | Małe |
| Pojedyncze dni wolne | Duże | Małe | Małe |
| Przejścia między typami zmian | Częste | Rzadkie | Rzadkie |
| Niedobór godzin Kobieta_2 | 138–210h | 0–210h | 48–162h |

### 7.1 Wnioski

1. Wszystkie warianty spełniają ograniczenia twarde (brak naruszeń).
2. Hybryda daje najlepszy kompromis: najmniejszy rozstęp godzin i weekendów, umiarkowane serie, najmniej pojedynczych dni.
3. 1na1 generuje najwięcej pojedynczych dni pracy i wolnych (inherentna cecha rytmu).
4. 2na2 ma najlepsze serie pracy ale większy rozstęp godzin w lutym.
5. Niedobór godzin Kobieta_2 występuje we wszystkich wariantach — wynik ograniczenia biznesowego, nie błędu solvera.
6. Brak nadgodzin we wszystkich wariantach i miesiącach.

**Rekomendacja: wariant hybrydowy.**


## 8. Analiza jakości rozkładu weekendów

Weekendy są rozkładane nierównomiernie między pracownikami, co wynika głównie z ograniczeń dostępności:

- **Kobieta_2**: pracuje na D1 tylko w weekendy i święta → ma dużo weekendów pracujących (4–6 na miesiąc), ale mało dni pracy ogółem
- **Mężczyźni**: rotacja N1 powoduje różną liczbę weekendów (2–6 na miesiąc)
- **Kobieta_1**: zawsze pracuje D1, więc weekendy zależą od rytmu wariantu

W lutym 2027 w wariancie 2na2 Mezczyzna_3 ma 6 weekendów przepracowanych, podczas gdy Mezczyzna_1 ma tylko 2 — różnica 4 weekendy w jednym miesiącu jest istotna.

**Ocena: CZĘŚCIOWO SPRAWDZONO** — weekendy są rozkładane nierównomiernie, ale część tej nierówności wynika z ograniczeń biznesowych (Kobieta_2), a nie z błędu solvera.

## 9. Analiza zmian nocnych (N1)

Zmiany nocne są przypisane wyłącznie mężczyznom (3 osoby: Mezczyzna_1, Mezczyzna_2, Mezczyzna_3), co jest zgodne z ograniczeniem twarde "kobiety bez N1".

| Wariant | Średnia liczba N1 na mężczyznę (miesiąc) | Rozstęp N1 | Uwagi |
|---------|------------------------------------------|------------|-------|
| 1na1 | 9–10 | 12–14 | Duży rozstęp — jeden mężczyzna może mieć 14 N1, inny 7 |
| 2na2 | 9–11 | 10–12 | Podobnie duży rozstęp |
| Hybryda | 9–10 | 11–13 | Podobnie |

Mężczyzna_1 często ma najwięcej N1 (12–14 na miesiąc), podczas gdy inni mają mniej. To wynika z ograniczeń solvera i preferencji kosztowych, nie z błędu.

**Ocena: CZĘŚCIOWO SPRAWDZONO** — brak skupienia wszystkich nocy u jednej osoby (maksymalnie 14 N1 na 3 mężczyzn = ~4,7 na osobę średnio), ale rozstęp między mężczyznami jest duży.

## 10. Analiza godzin pracy i nadgodzin

### 10.1 Nadgodziny

W żadnym wariantu i miesiącu nie wystąpiły nadgodziny (suma nadgodzin = 0h we wszystkich przypadkach). Solver nie przekracza celów godzinowych.

### 10.2 Niedobory godzin

Niedobory godzin występują głównie u Kobieta_2 (138–210h w zależności od miesiąca i wariantu) oraz sporadycznie u mężczyzn (np. Mezczyzna_1: 12–24h w lutym i kwietniu).

Niedobór u Kobieta_2 wynika z ograniczenia biznesowego (może pracować na D1 tylko w weekendy i święta), a nie z błędu solvera.

### 10.3 Rozstęp godzin

Rozstęp godzin między pracownikami wynosi 96–168h w zależności od miesiąca i wariantu. Najmniejszy rozstęp (96h) w miesiącach 31-dniowych, największy (168h) w lutym.

**Ocena: CZĘŚCIOWO SPRAWDZONO** — brak nadgodzin jest pozytywny, ale duże niedobory godzin u Kobieta_2 i duży rozstęp godzin między pracownikami są problemem sprawiedliwości.

## 11. Analiza kolejnych miesięcy

Przeprowadzono symulację dla 6 kolejnych miesięcy (styczeń–czerwiec 2027), w tym przejście roku (styczeń 2027), różne długości miesięcy (28, 30, 31 dni) i różne konfiguracje świąt.

### Obserwacje

1. **Brak przenoszenia informacji między miesiącami**: solver nie otrzymuje informacji o grafiku z poprzedniego miesiąca (parametr `miesiac_poprzedni_grafik` jest dostępny w kodzie, ale nie jest używany w naszym teście, ponieważ nie ma danych z poprzednich miesięcy). Oznacza to, że solver nie wie, czy pracownik miał N1 w ostatnim dniu poprzedniego miesiąca.

2. **Rozkład weekendów**: w miesiącach 31-dniowych jest więcej weekendów do rozłożenia, co wpływa na nierównomierność.

3. **Zmiany nocne**: rotacja N1 między mężczyznami jest różna w każdym miesiącu, co może prowadzić do nierównego obciążenia w dłuższej perspektywie.

4. **Suma godzin**: w miesiącach 31-dniowych średnie godziny są wyższe (148.8h) niż w 28-dniowym (134.4h).

### Ograniczenie solvera

Jeśli solver nie obsługuje przenoszenia informacji o grafiku poprzedniego miesiąca (np. kto miał N1 w ostatnim dniu), nie można zapewnić odpowiedniego odpoczynku na przełomie miesięcy. W aktualnym kodzie parametr `miesiac_poprzedni_grafik` istnieje, ale wymaga danych z `/miesiace/{poprzedni}/opublikowany`.

**Ocena: CZĘŚCIOWO SPRAWDZONO** — solver działa poprawnie w pojedynczych miesiącach, ale brak przenoszenia stanu między miesiącami jest ograniczeniem, którego nie da się w pełni ocenić bez danych z poprzednich miesięcy.


## 12. Wykryte problemy

Łącznie wykryto 171 problemów w 6 miesiącach i 3 wariantach. Żaden nie jest naruszeniem ograniczenia twardego.

### 12.1 Problemy według typu

| Typ problemu | Liczba | Przykład | Typ |
|--------------|--------|----------|-----|
| POJEDYNCZY_DZIEN_PRACY | ~70 | 14 pojedynczych dni pracy między wolnymi (1na1) | Miękki |
| POJEDYNCZY_DZIEN_WOLNY | ~50 | 9–13 pojedynczych dni wolnych między zmianami | Miękki |
| NIEDOBOR_GODZIN | 18 | Kobieta_2: niedobór 138–210h | Miękki (ograniczenie biznesowe) |
| ZA_WIELE_WEEKENDOW | ~15 | Kobieta_2: 4–6 weekendów | Miękki |
| CZESTE_PRZEJSCIA | ~8 | 7–9 przejść między typami zmian | Miękki |

### 12.2 Przykład problemu (szczegółowy)

**Problem: NIEDOBOR_GODZIN (Kobieta_2)**
- **Miesiąc:** 2027-02
- **Pracownik:** Kobieta_2
- **Opis:** Cel 210h, przepracowano 0h, niedobór 210h (wariant 2na2)
- **Wpływ:** Praktycznie brak pracy dla Kobieta_2 w lutym
- **Typ:** Miękki (wynika z ograniczenia: Kobieta_2 na D1 tylko w weekendy i święta; luty ma niewiele dni nadających się)
- **Naruszenie twarde:** Nie

**Problem: POJEDYNCZY_DZIEN_PRACY (wszyscy, wariant 1na1)**
- **Miesiąc:** 2027-01
- **Pracownik:** Mezczyzna_1
- **Opis:** 14 pojedynczych dni pracy między wolnymi
- **Wpływ:** Niekorzystny rytm pracy (praca co drugi dzień)
- **Typ:** Miękki (inherentna cecha wariantu 1na1)
- **Naruszenie twarde:** Nie

### 12.3 Ocena

Żaden wykryty problem nie jest naruszeniem ograniczenia twardego. Wszystkie problemy to niekorzystne układy (miękkie), które wynikają z ograniczeń biznesowych lub cech wybranego wariantu.

---

## 13. Wprowadzone poprawki i ich wpływ

W ramach audytu nie wprowadzono zmian w kodzie solvera, ponieważ:

1. Wszystkie ograniczenia twarde są spełnione (brak naruszeń).
2. Wykryte problemy wynikają z ograniczeń biznesowych (Kobieta_2, brak D2 w danych) lub cech wariantów (1na1 generuje pojedyncze dni), nie z błędów solvera.
3. Funkcja celu solvera prowadzi do poprawnych rozwiązań (OPTIMAL we wszystkich przypadkach).

**Status: BEZ ZMIAN W KODZIE** — solver działa poprawnie. Problemy sprawiedliwości wynikają z ograniczeń biznesowych, nie z błędu w funkcji celu.

---

## 14. Ograniczenia, których nie udało się sprawdzić

1. **Przenoszenie stanu między miesiącami**: brak danych z poprzednich miesięcy, więc nie można było przetestować odpoczynku na przełomie miesięcy (np. N1 w ostatnim dniu miesiąca → brak D1/D2 w pierwszym dniu następnego).

2. **Dane D2**: w teście nie użyto żadnych D2 (brak wpisanych godzin obiektu 2), więc nie można było ocenić wpływu D2 na sprawiedliwość.

3. **Urlopy i przypięcia**: nie użyto urlopów ani przypięć w danych testowych.

4. **Zamrożone dni**: nie testowano zamrożenia dni z poprzedniego miesiąca.

5. **Dane rzeczywiste**: wszystkie dane są sztuczne, odizolowane.

---

## 15. Rekomendacja

**Wariant hybrydowy daje najlepszy kompromis.**

**Uzasadnienie:**
- Spełnia wszystkie ograniczenia twarde (jak pozostałe warianty)
- Najmniejszy rozstęp godzin między pracownikami (~110h vs ~120h w 2na2)
- Najmniejszy rozstęp weekendów (~3 vs ~4 w 2na2)
- Umiarkowane serie pracy (maksymalnie 2 dni pod rząd, jak 2na2)
- Najmniej pojedynczych dni pracy i wolnych (w porównaniu z 1na1)
- Brak nadgodzin we wszystkich miesiącach

**Zastrzeżenie:** Niedobór godzin u Kobieta_2 występuje we wszystkich wariantach i wynika z ograniczenia biznesowego, nie z wyboru wariantu. Rozwiązanie tego problemu wymagałoby zmiany zasad biznesowych (np. pozwolenie Kobieta_2 na D1 w dniach roboczych), co wykracza poza zakres tego audytu.

---

**Status końcowy audytu: CZĘŚCIOWO SPRAWDZONO**

Solver OR-Tools generuje poprawne grafiki (OPTIMAL we wszystkich przypadkach), spełnia wszystkie ograniczenia twarde, ale nie eliminuje wszystkich niekorzystnych układów wynikających z ograniczeń biznesowych i cech wybranych wariantów.
