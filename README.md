# Tiaraski 2027

Sneeuw-app voor Les Arcs: https://snzt-terlet.github.io/tiaraski-2027/

- **Bij elk bezoek opgehaald:** temperatuur en verse sneeuw, van Open-Meteo (gratis voor niet-commercieel gebruik).
- **Overdag elk uur bijgewerkt:** sneeuwhoogte, liften, pistes en lawinegevaar in `data.json`, door `.github/workflows/stand.yml` met `bijwerken.py`. Kloppen de aantallen niet, dan verandert er niets en stuurt GitHub een foutmelding.
- De taak loopt van december tot en met april. Na 60 dagen zonder activiteit zet GitHub hem uit; zet hem dan aan het begin van het seizoen weer aan onder **Actions**.
