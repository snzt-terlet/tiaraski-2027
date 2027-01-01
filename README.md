# Tiaraski 2027

Sneeuw-app voor Les Arcs: https://snzt-terlet.github.io/tiaraski-2027/

De site is er in het Nederlands en Engels. De Engelse teksten staan in `EN` in `index.html`; de sleutel is de Nederlandse tekst.

- **Bij elk bezoek opgehaald:** temperatuur en verse sneeuw, van Open-Meteo (gratis voor niet-commercieel gebruik).
- **Overdag elk uur bijgewerkt:** sneeuwhoogte, liften, pistes en lawinegevaar in `data.json`, door `.github/workflows/stand.yml` met `bijwerken.py`. Kloppen de aantallen niet, dan verandert er niets en stuurt GitHub een foutmelding.
- De taak loopt van december tot en met april. Na 60 dagen zonder activiteit zet GitHub hem uit; zet hem dan aan het begin van het seizoen weer aan onder **Actions**.

## Route naar huis

`route.html` zoekt de snelste route over open pistes en liften van heel Paradiski. `netwerk.json` en `route.js` zijn gelijk aan die in `familie-naardesneeuw`; daar staat ook het script waarmee het netwerk is gemaakt (OpenStreetMap, © OpenStreetMap-bijdragers, ODbL). De status van Les Arcs staat in `data.json`, die van La Plagne komt uit de `data.json` van `familie-naardesneeuw`. De plek van het huisje wordt alleen in de eigen browser bewaard.

`plekken.json` bevat restaurants, wc’s en picknickplekken binnen 250 m van de pistes (OpenStreetMap, gemaakt met `plekken_maken.py` in `familie-naardesneeuw`). De snelheden van de Technische en de Snelle groep staan bovenin `route.js` (`TEMPO`).

## Zonder internet

`sw.js` en `offline.js` (in beide apps gelijk) bewaren na het openen de pagina's, de laatste standen, het weer, de lettertypes en de bekeken stukken kaart op het toestel. Bij geen of traag internet toont de app die kopie, met een melding erbij. De routezoeker gebruikt alleen een bewaarde stand van vandaag. De live pistekaart en de webcams werken alleen met internet. Komt er een bestand bij dat zonder internet nodig is, zet het dan in `PAGINA` of `VAST` in `sw.js` en verhoog `V`.
