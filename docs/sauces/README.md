# Pizzasoßen · Browserabnahme

Echte Screenshots des lokalen Produktionsbuilds, aufgenommen mit Chromium. Mobile Zielgröße: **393 × 852 CSS-Pixel**. Die Bilder zeigen isolierte Beispieldaten, keine persönlichen Nutzerbestände. Vollseitenaufnahmen sind länger als der Viewport; fest positionierte Navigation bleibt an ihrer tatsächlichen Bildschirmposition sichtbar.

## Ansichten

| Ansicht | Hell | Dunkel |
| --- | --- | --- |
| Rezept und optionale Planung | [Screenshot](recipe-light-393.png) | [Screenshot](recipe-dark-393.png) |
| Gemeinsamer Backplan mit einem Soßenblock | [Screenshot](timeline-light.png) | [Screenshot](timeline-dark.png) |
| Vorbereitung | [Screenshot](cook-1-light.png) | [Screenshot](cook-1-dark.png) |
| Zerkleinern | [Screenshot](cook-2-light.png) | [Screenshot](cook-2-dark.png) |
| Einkochen und Timer | [Screenshot](cook-3-light-393.png) | [Screenshot](cook-3-dark-393.png) |
| Gewicht und Reduktion | [Screenshot](cook-4-light.png) | [Screenshot](cook-4-dark.png) |
| Abschmecken | [Screenshot](cook-5-light.png) | [Screenshot](cook-5-dark.png) |
| Abkühlen und freiwillige Erfahrung | [Screenshot](cook-6-light.png) | [Screenshot](cook-6-dark.png) |
| Desktop-Rezept | [Screenshot](recipe-light-1280.png) | [Screenshot](recipe-dark-1280.png) |
| Desktop-Kochen | [Screenshot](cook-3-light-1280.png) | [Screenshot](cook-3-dark-1280.png) |

[Mehrchargen-Wiederaufnahme](multiple-batches-dark.png) · [Maschinenlesbarer Browserbericht](browser-report.json)

## Prüfungen

- `npm run check`: **365 Tests in 27 Dateien**, Typecheck und Produktionsbuild erfolgreich.
- Chromium bei **320, 393, 430 und 1280 px**, jeweils Hell/Dunkel: Skalierung und Speicherung, ein integrierter Soßenblock, alle sechs Kochschritte, Offline-Neustart bei laufendem Timer, zusätzliche 15 Minuten, gemessene Reduktion und Abschluss mit Erfahrung.
- Vorhandene Datensätze vor/nach dem Ablauf identisch; ausschließlich `forno:sauces:v1` verändert.
- Zwölf Pizzen: zwei Soßenchargen, Vortagsplanung und Wiederaufnahme in Charge 2 nach Neuladen.
- Keine JavaScript-Laufzeitfehler oder horizontalen Überläufe im geprüften Ablauf.
- Visuell geprüft: Rezeptkarte und Kochansicht bei 393 px in beiden Themes. Der Timer wurde nach Sichtprüfung weiter nach oben gestellt; Verwaltungsdetails sind eingeklappt.

**Grenzen:** Kein Test auf einem echten iPhone oder Thermomix. WebKit ist in der Umgebung nicht installiert. Keine Installationsversuche. Der Produktionsbuild meldet weiterhin einen nicht blockierenden Hinweis auf einen Haupt-Chunk über 500 kB. Keine Behauptung einer Gerätesteuerung oder garantierten Verdampfungs-/Abkühlzeit.

Wiederholen bei laufender lokaler Vorschau:

```sh
node scripts/check-sauces.cjs
```

Der Browserprüfer verwendet extern verfügbares Playwright/Chromium; dafür wurden keine Projektabhängigkeiten ergänzt.
