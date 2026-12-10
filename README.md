# FORNO. by Marcel

FORNO. begleitet deinen Pizzateig: Menge und Backtermin planen, Teig zubereiten und die Gare im Blick behalten. Lokal
und offline, ohne Konto oder externe API.

**Live:** https://marcelbeh.github.io/ciao-pizza/ · auf dem iPhone über Safari → Teilen → Zum Home-Bildschirm
installieren.

## Funktionen

- **Teig planen** (Pizza-Session): Termin, Menge, Rezeptur und Gerät in fünf Schritten. Standard sind 8 × 280 g, 64 %
  Hydration, 3 % Salz und 0,1 % Trockenhefe mit Caputo Pizzeria; Vorlage „Teichner · 48 Stunden“ (24 h kalte
  Stockgare, 20 h kalte Stückgare, 4 h Akklimatisieren). Ein Hinweis erscheint, wenn Hefeanteil und Gärzeit deutlich
  nicht zusammenpassen; die Rezeptur wird nie automatisch geändert.
- **Lernender Teig**: ab drei bewerteten Teigen ein persönlicher Hefevorschlag aus Reife-Checks, Teigqualität,
  Backabend-Bewertungen und gemessenen Raum-/Kühlschranktemperaturen. Mit Begründung, gerundet, nur auf Knopfdruck
  übernommen.
- **Zeitplan**: rückwärts vom Backtermin berechnet, inklusive Vorbereitung und Vorheizen. Als `.ics`-Datei mit
  Erinnerungen in den Handykalender übernehmbar.
- **Einkaufsliste** (Rezept & Zutaten): Teigzutaten mit kleiner Reserve und die Beläge des Pizzaabends, zum Teilen.
- **Backabend** (`/backabend`): Reihenfolge der Pizzen, große Backzeit-Uhr mit Drehhinweis, Steintemperatur und
  Bewertung je Pizza (Boden, Rand, Ausziehen). Hält den Bildschirm an, wo der Browser es erlaubt.
- **Zubereitung**: geführtes Kneten für Thermomix TM7, TM6, TM5 oder von Hand, mit Chargen à höchstens 400 g Mehl,
  Autolyse-Timer und Fortsetzen nach Unterbrechung. Nach Beginn sind Mengen und Gerät eingefroren.
- **Reifemonitor**: Gärphasen, Planzeit-Ring, Temperaturmessungen und freiwillige Teig-Checks. Qualitative
  Einschätzung, keine Reifeprozente.
- **Teigqualität & Dough Lab**: Mehl/Hefe, Wassertemperatur, Fenstertest, Fotos, Backprotokoll, Vergleich und
  Fehlerdiagnose.
- **Belagrezepte & Pizzaabend** (unter Einstellungen): neun Standardpizzen, eigene Rezepte, ein Abend mit festen
  Rezeptkopien.
- **Daten & Sicherung**: vollständige JSON-Sicherung herunterladen und wieder einspielen (mit Vorschau, atomar und
  einmal rückgängig machbar).

Details und Hintergründe: [Teigqualität](docs/DOUGH-CONTROL.md) · [Pizza-Session & Geräte](docs/P7.md) ·
[Zeitplan](docs/P2-SCHEDULE.md) · [Reifemonitor & TM5](docs/P4-MATURITY-TM5.md) · [Pizzaabend](docs/P3-PIZZA-NIGHT.md)
· [Marke](docs/BRANDING.md)

## Daten

Alles liegt im Browser in der IndexedDB **`ciao-pizza`** (Version 1, Object Store `key-value`). Jeder Bereich hat einen
eigenen, versionierten Schlüssel:

| Schlüssel                                  | Inhalt                                               |
| ------------------------------------------ | ---------------------------------------------------- |
| `forno:sessions:v1`                        | Pizza-Sessions (Rezeptur, Zeitplan, Kochfortschritt) |
| `forno:quality:v1`                         | Teigqualität und Backprotokoll                       |
| `forno:maturity:v1`                        | Reifemonitor (bisherige Ansicht)                     |
| `forno:pizza-night:v1`                     | Belagrezepte und Pizzaabend                          |
| `forno:bake-night:v1`                      | Backabende: Reihenfolge, Backzeiten, Bewertungen     |
| `forno:calculator:v1`, `forno:schedule:v1` | bisheriger Rechner und Zeitplan                      |
| `forno:tm5-session:v1`                     | bisheriger TM5-Kochfortschritt                       |
| `forno:restore-undo:v1`                    | vorheriger Stand der letzten Wiederherstellung       |
| `ciao-workspace:v2`, `dough-workspace:v1`  | Altbestand, nur gelesen, nie gelöscht                |

Grundsätze:

- Laden schreibt nie. Unlesbare oder unbekannte Daten werden gemeldet, nicht überschrieben; Sicherung bleibt möglich.
- Gespeicherte Sessions sind vorwärtskompatibel: unbekannte Zusatzfelder bleiben erhalten, abgeleitete Werte nicht
  begonnener Sessions werden beim Lesen neu berechnet, begonnene behalten ihren eingefrorenen Stand.
- Eine Wiederherstellung prüft alle bekannten Bereiche vorab, schreibt in einer einzigen Transaktion und lässt
  Bereiche, die nicht in der Sicherung stehen, unverändert.

Die bisherigen Ansichten (Rechner, Zeitplan, Monitor, Startseite) sind über „Wissen & Werkzeuge“ bzw. `?legacy=1`
erreichbar.

## Entwickeln

Node.js ≥ 22.12 (empfohlen 24 LTS):

```sh
npm ci
npm run dev           # Entwicklungsserver
npm test              # alle Tests (Vitest, findet *.test.ts(x) automatisch)
npm run typecheck
npm run format        # Prettier
npm run check         # Formatierung, Tests, Typecheck und Build – wie in CI
npm run build && npm run preview
```

Aufbau: `src/core` Fachlogik ohne React · `src/infrastructure` Speicher und PWA · `src/app` Seiten ·
`src/components` Bausteine. Navigation per Hash, Basispfad `/ciao-pizza/`. Die Skripte unter `scripts/` sind
optionale Playwright-Abnahmen für Screenshots und laufen nicht in CI.

## Veröffentlichung

CI prüft jeden Push und PR mit `npm run check`. Live geht nur der Workflow **„FORNO. — manueller
GitHub-Pages-Livegang“**: manuell auf `main` starten und `FREIGEGEBEN` eingeben. Ein Push veröffentlicht nichts.
Installierte Apps zeigen nach einem Update einen Hinweis und aktualisieren erst auf Klick.
