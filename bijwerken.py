#!/usr/bin/env python3
"""Werkt data.json bij met het openbare sneeuwbulletin van Les Arcs (Lumiplan).

Gebruik: python3 bijwerken.py            (haalt het bulletin op)
         python3 bijwerken.py pagina.html (leest een opgeslagen pagina, om te testen)
Er wordt niets opgeslagen als er liften, pistes of sneeuwhoogtes ontbreken.
"""
import datetime, html, json, pathlib, re, sys, time, unicodedata, urllib.request, zoneinfo
URL = 'https://bulletin.lumiplan.pro/bulletin.php?station=les-arcs&region=alpes&pays=france&lang=fr'
P = pathlib.Path(__file__).with_name('data.json')
TYPES = dict(FUNI='kabelspoor', TPH='kabelbaan', TC='gondel', TB='gondel', TSD='stoeltjeslift', TSDB='stoeltjeslift', TS='stoeltjeslift',
             TK='sleeplift', TR='loopband', TLC='touwlift')
GEBIED = {'VILLAROGER': 'Villaroger', 'ARC 2000': 'Arc 2000', 'ARC 1600': 'Arc 1600', 'ARC 1800': 'Arc 1800', 'PEISEY-VALLANDRY': 'Peisey-Vallandry'}
HOOGTE = {'GRAND COL': 'berg', 'ARC 2000': 'midden', 'ARC 1600': 'dal'}
KLEIN = {'de', 'du', 'des', 'le', 'la', 'les', 'et'}

class Onvolledig(Exception): pass

def eis(ok, tekst):
    if not ok: raise Onvolledig(tekst)

def tekst(s):
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', s or '')).split())

def naam(s):
    w = [x if i and x in KLEIN else re.sub(r"(^|[-'])(\w)", lambda m: m[1] + m[2].upper(), x) for i, x in enumerate(s.strip(' .').lower().split())]
    return ' '.join(w).replace("L'", "l'")

def tijd(s):
    m = re.fullmatch(r'(\d+)\s*H\s*(\d\d)?', s.strip()); return f"{int(m[1])}:{m[2] or '00'}"

def opmerking(t, open_, staat):
    t = ''.join(c for c in unicodedata.normalize('NFD', t) if not unicodedata.combining(c)).upper(); uit = []
    if not open_:
        for pat, nl in ((r'TECHNIQUE|PANNE|MAINTENANCE', 'Technische storing'), (r'NEIGE|ENNEIGEMENT', 'Te weinig sneeuw'), (r'\bVENT', 'Harde wind'),
                        (r'AVALANCHE|SECURISATION', 'Gebied wordt veiliggesteld'), (r'METEO|INTEMPERIE', 'Slecht weer'), (r'POUR LA JOURNEE', 'Dicht voor vandaag')):
            if re.search(pat, t): uit.append(nl)
        m = re.search(r'VERS (\d+ ?H ?(?:\d\d)?)', t)
        if m: uit.append(f'verwacht open rond {tijd(m[1])} uur')
        elif staat == 'P': uit.append('opening verwacht')
        elif staat == 'HP': uit.append('buiten het seizoen')
    m = re.search(r'FERMETURE DE (\d+ ?H ?(?:\d\d)?) A (\d+ ?H ?(?:\d\d)?)', t)
    if m: uit.append(f'pauze {tijd(m[1])}–{tijd(m[2])}')
    if 'EXPERTS' in t: uit.append('alleen voor ervaren skiërs')
    s = ', '.join(uit); return s[:1].upper() + s[1:] if s else ''

def lees(h):
    h = re.sub(r'\s+', ' ', h)
    m = re.search(r'Mise à jour le (\d\d)/(\d\d)/(\d{4}) à (\d\d):(\d\d)', html.unescape(h)); eis(m, 'geen datum gevonden')
    stand = datetime.datetime(int(m[3]), int(m[2]), int(m[1]), int(m[4]), int(m[5]), tzinfo=zoneinfo.ZoneInfo('Europe/Paris'))
    kop = {k: (int(a), int(b)) for k, a, b in re.findall(r'image/base/(\w+)\.svg" class="image"></span> <span class="text \w+"><span class="strong">(\d+)</span>/(\d+)', h)}
    eis('telecabine' in kop, 'geen totaal aantal liften gevonden')
    # liften per gebied
    gebieden, nu = {}, None
    for stuk in re.split(r'(?=<div class="sector )|(?=<div class="col-lg-6 col-12 prl_group)', h):
        s = re.match(r'<div class="sector [^>]*>([^<]*)<', stuk)
        if s: nu = tekst(s[1])
        if 'prl_group' not in stuk[:60] or nu not in GEBIED: continue
        ty = re.search(r'image/type/([^"]+)\.svg', stuk); n = re.search(r'prl_name"> <div class="text">(.*?)</div> <div class="subtext">(.*?)</div>', stuk)
        if not ty or ty[1] not in TYPES: continue
        st = re.search(r'image/etats/(\w+)\.svg" class="image_status"', stuk); eis(n and st, f'lift zonder naam of status in {nu}')
        b = re.search(r'prl_message" ?> <div class="text">(.*?)</div>', stuk); t = re.findall(r'\d\d:\d\d', n[2])
        op = st[1] == 'O'
        gebieden.setdefault(nu, []).append(dict(naam=naam(tekst(n[1])), type=TYPES[ty[1]], uren='–'.join(t[:2]), open=op, opm=opmerking(tekst(b[1]) if b else '', op, st[1])))
    eis(set(gebieden) == set(GEBIED), f'gebieden gevonden: {sorted(gebieden)}')
    L = [l for g in gebieden.values() for l in g]; op, tot = kop['telecabine']
    eis(len(L) == tot, f'{len(L)} liften gelezen, bulletin telt {tot}')
    # rond openen en sluiten loopt de samenvatting van het bulletin niet gelijk met de status per lift; die laatste is leidend
    if (n := sum(l['open'] for l in L)) != op: print(f'Let op: {n} liften staan op open, de samenvatting van het bulletin telt {op}')
    pistes = {nl: list(kop.get('piste_' + fr, (0, 0))) for fr, nl in (('verte', 'groen'), ('bleue', 'blauw'), ('rouge', 'rood'), ('noire', 'zwart'))}
    eis(all(0 <= a <= b and b for a, b in pistes.values()), f'pistes: {pistes}')
    # weer en sneeuw per hoogte
    sneeuw, temp, gevaar = dict.fromkeys(('berg', 'midden', 'dal')), dict.fromkeys(('berg', 'midden', 'dal')), []
    for stuk in h.split('center-meteo-smartphone">')[1:]:
        k = HOOGTE.get(stuk.split(' - ')[0].strip())
        if not k: continue
        z = re.search(r'title="Cumul de neige[^"]*"> <div class="subtext"><span class="bold">(\d+)<', stuk)
        if z and int(z[1]) <= 900: sneeuw[k] = int(z[1])
        t = [int(x) for x in re.findall(r'<div class="subtext"><span class="bold">(-?\d+)</span> ?°C', stuk.split('Cumul de neige')[0])]
        if t: temp[k] = [min(t), max(t)]
        a = re.search(r'<span class="bold">(\d)</span>/5', stuk)
        if a and 1 <= int(a[1]) <= 5: gevaar.append(int(a[1]))
    eis(sneeuw['berg'] is not None, 'geen sneeuwhoogte voor de berg gevonden')
    return stand, gebieden, pistes, sneeuw, temp, max(gevaar, default=None)

def status(h):
    """Per piste en lift, voor de routezoeker: 'gebied|soort|naam' -> '1 09:00–16:30' (open) of '0 ...' (dicht)"""
    h = re.sub(r'\s+', ' ', h); nu, uit = None, {}
    for stuk in re.split(r'(?=<div class="sector )|(?=<div class="col-lg-6 col-12 prl_group)', h):
        s = re.match(r'<div class="sector [^>]*>([^<]*)<', stuk)
        if s: nu = html.unescape(s[1]).strip()
        if 'prl_group' not in stuk[:60] or nu not in GEBIED: continue
        ty = re.search(r'image/type/([^"]+)\.svg', stuk); n = re.search(r'prl_name"> <div class="text">(.*?)</div> <div class="subtext">(.*?)</div>', stuk)
        st = re.search(r'image/etats/([\w-]+)\.svg" class="image_status"', stuk)
        if ty and n and st: uit[f'{nu}|{ty[1]}|{html.unescape(n[1]).strip()}'] = f"{int(st[1] == 'O')} {'–'.join(re.findall(r'[0-9]+:[0-9]+', n[2])[:2])}".strip()
    return uit

def ophalen():
    if len(sys.argv) > 1: return pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
    v = urllib.request.Request(URL, headers={'User-Agent': 'tiaraski-2027 (+https://github.com/snzt-terlet/tiaraski-2027)'})
    with urllib.request.urlopen(v, timeout=40) as r: return r.read().decode('utf-8', 'replace')

# Het bulletin is soms even leeg of onbereikbaar: drie pogingen. Lukt het dan nog niet, dan blijft de
# vorige stand staan. Pas als die ouder is dan een dag geldt de run als mislukt (en mailt GitHub).
for poging in range(3):
    if poging: time.sleep(30)
    try: stand, gebieden, pistes, sneeuw, temp, lawine = lees(h := ophalen()); break
    except (Onvolledig, OSError) as e: fout = e; print(f'Poging {poging + 1}: {e}')
else:
    vorige = datetime.datetime.fromisoformat(json.loads(P.read_text(encoding='utf-8'))['bijgewerkt'])
    oud = datetime.datetime.now(datetime.timezone.utc) - vorige
    if oud > datetime.timedelta(days=1): sys.exit(f'NIET OPGESLAGEN, stand is ouder dan een dag: {fout}')
    print('Niet opgeslagen; de vorige stand blijft staan.'); sys.exit()
D = json.loads(P.read_text(encoding='utf-8')); dag = stand.date().isoformat()
D['hoogte']['nu'] = [r for r in D['hoogte']['nu'] if not r['v'] and r['d'] < dag] + [dict(d=dag, **sneeuw, v=False)]
D['temp'] = [r for r in D['temp'] if r['d'] < dag][-13:] + [dict(d=dag, **temp, v=False)]
D['status'] = status(h)
D.update(bijgewerkt=stand.isoformat(timespec='seconds'), lawine=lawine, pistes=pistes, sectoren=[dict(naam=nl, liften=gebieden[fr]) for fr, nl in GEBIED.items()])
P.write_text(json.dumps(D, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
L = [l for s in D['sectoren'] for l in s['liften']]
print(f"Opgeslagen: bulletin van {stand:%d-%m-%Y %H:%M}, {sum(l['open'] for l in L)}/{len(L)} liften open, sneeuw {sneeuw}")
