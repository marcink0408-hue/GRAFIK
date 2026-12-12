import calendar
import json
import os
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from ortools.sat.python import cp_model

import firebase_admin
from firebase_admin import credentials, db as rtdb

from firebase_functions import https_fn, options

PRACOWNICY = ["Kobieta_1", "Kobieta_2", "Mezczyzna_1", "Mezczyzna_2", "Mezczyzna_3"]
KOBIETY = ["Kobieta_1", "Kobieta_2"]
LACZENI = ["Kobieta_2", "Mezczyzna_1"]
ZMIANY = ["OFF", "D1", "N1", "D2"]

WARSAW = ZoneInfo("Europe/Warsaw")


def klucz_dnia(d):
    return f"d{d:02d}"


def normalizuj_liste(we):
    """None / lista z None / dict -> zawsze posortowana lista intow."""
    if we is None:
        return []
    if isinstance(we, dict):
        out = []
        for k in we.keys():
            try:
                out.append(int(k))
            except (ValueError, TypeError):
                pass
        return sorted(out)
    if isinstance(we, list):
        return sorted([int(x) for x in we if x is not None])
    return []


def normalizuj_d2(we):
    """{pracownik: {"d03": 8}} -> {pracownik: {3: 8}} przed solverem."""
    if not we:
        return {}
    out = {}
    for p, dni in we.items():
        if not dni:
            out[p] = {}
            continue
        nd = {}
        for k, v in dni.items():
            try:
                d = int(k)
            except (ValueError, TypeError):
                d = int(str(k).replace("d", ""))
            nd[d] = int(v)
        out[p] = nd
    return out


def denormalizuj_d2(we):
    """{pracownik: {3: 8}} -> {pracownik: {"d03": 8}} przy zapisie do RTDB."""
    if not we:
        return {}
    out = {}
    for p, dni in we.items():
        out[p] = {klucz_dnia(d): int(v) for d, v in dni.items()}
    return out


def normalizuj_przypiete(we):
    """{pracownik: {"d03": "D1"}} -> {pracownik: {3: "D1"}} przed solverem."""
    if not we:
        return {}
    out = {}
    for p, dni in we.items():
        if not dni:
            out[p] = {}
            continue
        nd = {}
        for k, v in dni.items():
            try:
                d = int(k)
            except (ValueError, TypeError):
                d = int(str(k).replace("d", ""))
            nd[d] = str(v).upper()
        out[p] = nd
    return out


def teraz_ts():
    return int(datetime.now(timezone.utc).timestamp())


def teraz_warsaw():
    return datetime.now(WARSAW)

def build_and_solve(rok, miesiac, tryb, swieta, wolne, d2, bazowy=None,
                    zamrozone_do=0, chce_pracowac=None, limit_s=20, przypiete=None):
    chce_pracowac = chce_pracowac or {}
    _, n = calendar.monthrange(rok, miesiac)
    dni = list(range(1, n + 1))
    model = cp_model.CpModel()
    g = {}
    for p in PRACOWNICY:
        for d in dni:
            for z in ZMIANY:
                g[(p, d, z)] = model.NewBoolVar(f"{p}_{d}_{z}")
    for p in PRACOWNICY:
        for d in dni:
            model.Add(sum(g[(p, d, z)] for z in ZMIANY) == 1)
    for d in dni:
        model.Add(sum(g[(p, d, "D1")] for p in PRACOWNICY) == 1)
        model.Add(sum(g[(p, d, "N1")] for p in PRACOWNICY) == 1)
    for k in KOBIETY:
        for d in dni:
            model.Add(g[(k, d, "N1")] == 0)
    for d in dni:
        dt = calendar.weekday(rok, miesiac, d)
        if not ((dt in [5, 6]) or (d in swieta)):
            model.Add(g[("Kobieta_2", d, "D1")] == 0)
    for p in PRACOWNICY:
        dni_d2 = d2.get(p, {}) if p in LACZENI else {}
        for d in dni:
            model.Add(g[(p, d, "D2")] == (1 if d in dni_d2 else 0))
    for p, lista in wolne.items():
        for d in lista:
            if 1 <= d <= n:
                model.Add(g[(p, d, "OFF")] == 1)
    for p in PRACOWNICY:
        for d in range(1, n):
            model.Add(g[(p, d, "N1")] + g[(p, d + 1, "D1")] + g[(p, d + 1, "D2")] <= 1)
    przypiete = przypiete or {}
    for p, dni in przypiete.items():
        if p not in PRACOWNICY:
            continue
        for d, zmiana in dni.items():
            if d < 1 or d > n:
                continue
            model.Add(g[(p, d, zmiana)] == 1)
    if bazowy and zamrozone_do > 0:
        for p in PRACOWNICY:
            for d in range(1, min(zamrozone_do, n + 1)):
                model.Add(g[(p, d, bazowy[p][klucz_dnia(d)])] == 1)
    kary = []
    cele1 = {}
    for p in PRACOWNICY:
        h_d2 = sum(d2.get(p, {}).values()) if p in LACZENI else 0
        cel1 = max(0, 210 - h_d2) if p == "Kobieta_2" else 168
        cele1[p] = cel1
        h1 = sum((g[(p, d, "D1")] + g[(p, d, "N1")]) * 12 for d in dni)
        plus = model.NewIntVar(0, 400, f"plus_{p}")
        minus = model.NewIntVar(0, 400, f"minus_{p}")
        model.Add(h1 - cel1 == plus - minus)
        kary.append(plus * 100)
        kary.append(minus * 100)
        pg = {}
        for d in dni:
            pg[d] = model.NewBoolVar(f"pg_{p}_{d}")
            model.Add(pg[d] == g[(p, d, "D1")] + g[(p, d, "N1")])
        if tryb == "1na1":
            for d in range(1, n):
                v = model.NewBoolVar(f"dwa_{p}_{d}")
                model.AddBoolAnd([pg[d], pg[d + 1]]).OnlyEnforceIf(v)
                model.AddBoolOr([pg[d].Not(), pg[d + 1].Not()]).OnlyEnforceIf(v.Not())
                kary.append(v * 15)
        else:
            for d in range(1, n - 1):
                v = model.NewBoolVar(f"trzy_{p}_{d}")
                model.AddBoolAnd([pg[d], pg[d + 1], pg[d + 2]]).OnlyEnforceIf(v)
                model.AddBoolOr([pg[d].Not(), pg[d + 1].Not(), pg[d + 2].Not()]).OnlyEnforceIf(v.Not())
                kary.append(v * 25)
            for d in range(2, n):
                v = model.NewBoolVar(f"poj_{p}_{d}")
                model.AddBoolAnd([pg[d - 1].Not(), pg[d], pg[d + 1].Not()]).OnlyEnforceIf(v)
                model.AddBoolOr([pg[d - 1], pg[d].Not(), pg[d + 1]]).OnlyEnforceIf(v.Not())
                kary.append(v * 10)
        if bazowy:
            for d in dni:
                kary.append(40 * (1 - g[(p, d, bazowy[p][klucz_dnia(d)])]))
        for d in chce_pracowac.get(p, []):
            if 1 <= d <= n:
                kary.append(60 * (1 - pg[d]))
    model.Minimize(sum(kary))
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = limit_s
    solver.parameters.num_workers = 8
    status = solver.Solve(model)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return None
    grafik, sumy = {}, {}
    for p in PRACOWNICY:
        grafik[p] = {}
        o1 = 0
        for d in dni:
            wybrane = "OFF"
            for z in ZMIANY:
                if solver.Value(g[(p, d, z)]) == 1:
                    wybrane = z
            grafik[p][klucz_dnia(d)] = wybrane
            if wybrane in ("D1", "N1"):
                o1 += 12
        o2 = sum(d2.get(p, {}).values()) if p in LACZENI else 0
        sumy[p] = {"obiekt1": o1, "obiekt2": o2, "razem": o1 + o2,
                   "cel1": cele1[p], "celRazem": cele1[p] + o2,
                   "nadgodziny": max(0, o1 - cele1[p])}
    return {"grafik": grafik, "sumyGodzin": sumy, "koszt": int(solver.ObjectiveValue())}


def waliduj(rok, miesiac, swieta, wolne, d2, przypiete=None):
    _, n = calendar.monthrange(rok, miesiac)
    dni_miesiaca = set(range(1, n + 1))
    for p in PRACOWNICY:
        for d in normalizuj_liste(wolne.get(p)):
            if d not in dni_miesiaca:
                return False, f"{p}: dzien {d} spoza zakresu miesiaca."
    for p in LACZENI:
        for d in d2.get(p, {}):
            if d not in dni_miesiaca:
                return False, f"{p}: obiekt 2 dzien {d} spoza zakresu miesiaca."
    for p in ["Kobieta_1", "Mezczyzna_2", "Mezczyzna_3"]:
        if p in d2 and d2[p]:
            return False, f"{p} nie moze miec wpisanego obiektu 2 (D2)."
    for p in PRACOWNICY:
        wolne_p = set(normalizuj_liste(wolne.get(p)))
        d2_p = set(d2.get(p, {}).keys()) if p in LACZENI else set()
        kolizja = wolne_p & d2_p
        if kolizja:
            return False, f"{p}: dzien/y {sorted(kolizja)} jednoczesnie wolne i obiekt 2."
    przypiete = przypiete or {}
    for p in PRACOWNICY:
        wolne_p = set(normalizuj_liste(wolne.get(p)))
        for d, zmiana in (przypiete.get(p) or {}).items():
            if d not in dni_miesiaca:
                return False, f"{p}: przypieta zmiana dnia {d} spoza zakresu miesiaca."
            if zmiana == "N1" and p in KOBIETY:
                return False, f"{p}: kobieta nie moze miec przypieta nocy (N1) dnia {d}."
            if zmiana == "D1" and p == "Kobieta_2":
                dt = calendar.weekday(rok, miesiac, d)
                if not ((dt in [5, 6]) or (d in swieta)):
                    return False, f"{p}: Kobieta_2 nie moze miec przypieta zmiany D1 dnia {d} poza weekendem/swietem."
            if d in wolne_p:
                return False, f"{p}: dzien {d} jest jednoczesnie wolny i przypiety ({zmiana})."
    for d in dni_miesiaca:
        for zmiana in ["D1", "N1"]:
            osoby = [pp for pp in PRACOWNICY if (przypiete.get(pp) or {}).get(d) == zmiana]
            if len(osoby) > 1:
                return False, f"Dzien {d}: dwie osoby ({osoby[0]} i {osoby[1]}) przypiete do tej samej zmiany {zmiana}."
    return True, ""

def zapisz_dziennik(root, kto, akcja, opis):
    root.child("ostatniaZmiana").set({"kto": kto, "kiedy": teraz_ts(), "opis": opis})
    root.child("dziennik").push({"kto": kto, "kiedy": teraz_ts(), "akcja": akcja, "opis": opis})


@https_fn.on_request(
    region="europe-west1",
    timeout_sec=180,
    memory=options.MemoryOption.MB_512,
    max_instances=1,
    cors=options.CorsOptions(cors_origins="*", cors_methods=["POST", "OPTIONS"]),
)
def przelicz_grafik(req: https_fn.Request) -> https_fn.Response:
    if req.method == "OPTIONS":
        return https_fn.Response("", status=204)
    if req.method != "POST":
        return https_fn.Response("Metoda niedozwolona", status=405)

    try:
        if not firebase_admin._apps:
            cred = credentials.ApplicationDefault()
            database_url = os.environ.get("DATABASE_URL")
            if not database_url:
                project = os.environ.get("GCLOUD_PROJECT", "TWOJ-PROJEKT-ID")
                database_url = f"https://{project}-default-rtdb.europe-west1.firebasedatabase.app"
            firebase_admin.initialize_app(cred, {"databaseURL": database_url})

        root = rtdb.reference()

        try:
            body = req.get_json(silent=True) or {}
        except Exception:
            body = {}
        miesiac = body.get("miesiac")
        kto = body.get("kto", "nieznany")
        typ = body.get("typ", "generuj")
        zamiana = body.get("zamiana") or None

        if not miesiac:
            return _json(400, {"ok": False, "komunikat": "Brak miesiaca."})

        rok, mm = int(miesiac[:4]), int(miesiac[5:7])
        _, n = calendar.monthrange(rok, mm)

        ref_status = root.child("status")
        snap_status = ref_status.get() or {}
        stan = snap_status.get("stan", "brak")
        start = snap_status.get("start", 0)
        if stan == "liczenie" and (teraz_ts() - start) < 120:
            return _json(409, {"ok": False, "komunikat": "Trwa liczenie, sprobuj za chwile."})

        ref_status.set({"stan": "liczenie", "start": teraz_ts(),
                        "aktualizacja": teraz_ts(), "komunikat": ""})

        ref_m = root.child("miesiace").child(miesiac)
        snap = ref_m.get() or {}
        ustawienia = snap.get("ustawienia") or {}
        swieta = normalizuj_liste(ustawienia.get("swieta"))
        wolne_raw = snap.get("wolne") or {}
        wolne = {p: normalizuj_liste(wolne_raw.get(p)) for p in PRACOWNICY}
        d2_raw = snap.get("d2") or {}
        d2 = normalizuj_d2(d2_raw)
        przypiete_raw = snap.get("przypiete") or {}
        przypiete_e = normalizuj_przypiete(przypiete_raw)
        opublikowany = snap.get("opublikowany") or {}

        ok, komunikat = waliduj(rok, mm, swieta, wolne, d2, przypiete_e)
        if not ok:
            ref_status.set({"stan": "blad", "start": teraz_ts(),
                            "aktualizacja": teraz_ts(), "komunikat": komunikat})
            zapisz_dziennik(root, kto, "blad_walidacji", komunikat)
            return _json(400, {"ok": False, "komunikat": komunikat})
        bazowy = None
        zamrozone_do = 0
        chce_pracowac = {}
        wolne_e = {p: list(wolne[p]) for p in PRACOWNICY}
        d2_e = d2
        zamiana_zapis = None
        dzien_z = None
        dzien_na = None
        pracownik = None

        if typ == "zmiana":
            if not opublikowany:
                err = "Brak zatwierdzonego grafiku do zmiany"
                ref_status.set({"stan": "blad", "start": teraz_ts(),
                                "aktualizacja": teraz_ts(), "komunikat": err})
                zapisz_dziennik(root, kto, "blad_zmiana", err)
                return _json(400, {"ok": False, "komunikat": err})
            pracownik = (zamiana or {}).get("pracownik")
            dzien_z = (zamiana or {}).get("dzienZ")
            dzien_na = (zamiana or {}).get("dzienNa")
            opis = (zamiana or {}).get("opis", "")
            if dzien_z is not None:
                dzien_z = int(dzien_z)
                if not (1 <= dzien_z <= n):
                    err = f"dzienZ {dzien_z} spoza zakresu miesiaca."
                    ref_status.set({"stan": "blad", "start": teraz_ts(),
                                    "aktualizacja": teraz_ts(), "komunikat": err})
                    zapisz_dziennik(root, kto, "blad_zmiana", err)
                    return _json(400, {"ok": False, "komunikat": err})
            if dzien_na is not None:
                dzien_na = int(dzien_na)
                if not (1 <= dzien_na <= n):
                    err = f"dzienNa {dzien_na} spoza zakresu miesiaca."
                    ref_status.set({"stan": "blad", "start": teraz_ts(),
                                    "aktualizacja": teraz_ts(), "komunikat": err})
                    zapisz_dziennik(root, kto, "blad_zmiana", err)
                    return _json(400, {"ok": False, "komunikat": err})
            dzis = teraz_warsaw().day
            if miesiac == teraz_warsaw().strftime("%Y-%m"):
                zamrozone_do = dzis
            if zamrozone_do > 0:
                if dzien_z is not None and dzien_z < zamrozone_do:
                    err = f"dzienZ {dzien_z} lezy w zamrozonej przeszlosci."
                    ref_status.set({"stan": "blad", "start": teraz_ts(),
                                    "aktualizacja": teraz_ts(), "komunikat": err})
                    zapisz_dziennik(root, kto, "blad_zmiana", err)
                    return _json(400, {"ok": False, "komunikat": err})
                if dzien_na is not None and dzien_na < zamrozone_do:
                    err = f"dzienNa {dzien_na} lezy w zamrozonej przeszlosci."
                    ref_status.set({"stan": "blad", "start": teraz_ts(),
                                    "aktualizacja": teraz_ts(), "komunikat": err})
                    zapisz_dziennik(root, kto, "blad_zmiana", err)
                    return _json(400, {"ok": False, "komunikat": err})
            wolne_pub = {p: normalizuj_liste(opublikowany.get("wolne", {}).get(p)) for p in PRACOWNICY}
            d2_e = normalizuj_d2(opublikowany.get("d2") or {})
            bazowy = opublikowany.get("grafik") or {}
            if dzien_z is not None:
                wolne_e = {p: list(wolne_pub[p]) for p in PRACOWNICY}
                if dzien_z in wolne_e.get(pracownik, []):
                    err = f"{pracownik} ma juz wolne dnia {dzien_z}."
                    ref_status.set({"stan": "blad", "start": teraz_ts(),
                                    "aktualizacja": teraz_ts(), "komunikat": err})
                    zapisz_dziennik(root, kto, "blad_zmiana", err)
                    return _json(400, {"ok": False, "komunikat": err})
                wolne_e.setdefault(pracownik, []).append(dzien_z)
                wolne_e[pracownik] = sorted(set(wolne_e[pracownik]))
            if dzien_na is not None:
                chce_pracowac = {pracownik: [dzien_na]}
            zamiana_zapis = {"pracownik": pracownik, "dzienZ": dzien_z,
                             "dzienNa": dzien_na, "opis": opis}
        else:
            wolne_e = {p: list(wolne[p]) for p in PRACOWNICY}
            d2_e = d2
        wyniki = {}
        for tryb in ["1na1", "2na2"]:
            res = build_and_solve(rok, mm, tryb, swieta, wolne_e, d2_e, bazowy=bazowy,
                                  zamrozone_do=zamrozone_do, chce_pracowac=chce_pracowac, limit_s=20,
                                  przypiete=przypiete_e)
            if res is None:
                wyniki[tryb] = {"ok": False, "komunikat":
                                f"Wariant {tryb} jest niewykonalny dla tego miesiaca i ograniczen.",
                                "grafik": {}, "sumyGodzin": {}, "koszt": 0}
            else:
                wyniki[tryb] = {"ok": True, "komunikat": "",
                                "grafik": res["grafik"],
                                "sumyGodzin": res["sumyGodzin"],
                                "koszt": res["koszt"]}

        prop = snap.get("propozycja") or {}
        wersja_prev = int(prop.get("wersja") or 0)
        wersja = wersja_prev + 1

        propozycja = {
            "wersja": wersja,
            "typ": typ,
            "wygenerowal": kto,
            "kiedy": teraz_ts(),
            "komunikat": "",
            "zamiana": zamiana_zapis,
            "wolneEfektywne": {p: sorted(set(wolne_e.get(p, []))) for p in PRACOWNICY},
            "d2Efektywne": denormalizuj_d2(d2_e),
            "warianty": wyniki,
        }

        ref_m.update({
            "propozycja": propozycja,
            "zatwierdzenia": {},
            "etap": "propozycja",
        })
        ref_status.set({"stan": "gotowy", "start": snap_status.get("start", teraz_ts()),
                        "aktualizacja": teraz_ts(), "komunikat": ""})
        opis_dz = ("Wygenerowano propozycje grafikow (1na1 i 2na2)"
                   if typ == "generuj" else
                   f"Propozycja zmiany: {pracownik}, wolne dnia {dzien_z}"
                   + (f", praca dnia {dzien_na}" if dzien_na is not None else "")
                   + f" – wersja {wersja}.")
        zapisz_dziennik(root, kto, "przeliczenie", opis_dz)

        return _json(200, {"ok": True, "wersja": wersja, "typ": typ,
                           "warianty": {t: {"ok": v["ok"], "komunikat": v["komunikat"],
                                            "koszt": v["koszt"]} for t, v in wyniki.items()}})

    except Exception as e:
        try:
            ref_status = rtdb.reference().child("status")
            ref_status.set({"stan": "blad", "start": teraz_ts(),
                            "aktualizacja": teraz_ts(), "komunikat": str(e)})
            rtdb.reference().child("dziennik").push({
                "kto": body.get("kto", "nieznany"),
                "kiedy": teraz_ts(), "akcja": "blad_wyjatku", "opis": str(e)})
        except Exception:
            pass
        return _json(500, {"ok": False, "komunikat": f"Blad serwera: {e}"})


def _json(status, obj):
    return https_fn.Response(json.dumps(obj, ensure_ascii=False), status=status,
                             headers={"Content-Type": "application/json; charset=utf-8"})