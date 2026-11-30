# Dough Control · Visuelle und funktionale Abnahme

Echte Screenshots des Produktionsbuilds mit isolierten Beispieldaten. Primärer mobiler Viewport: **393 × 852 CSS-Pixel**. Vollseitenbilder sind länger als der Bildschirm; die feste Navigation und Speichern-Leiste sind an ihrer tatsächlichen Viewportposition sichtbar. Das automatisierte Upload-Beispiel verwendet ein künstliches Testbild, keine Aufnahme eines echten Nutzerteigs.

| Bereich | Hell | Dunkel |
| --- | --- | --- |
| Vorbereiten / Wasser | [393 px](prepare-light-393.png) | [393 px](prepare-dark-393.png) |
| Temperatur / Fenstertest / Checks | [393 px](checks-light-393.png) | [393 px](checks-dark-393.png) |
| Pre-Bake / Stein | [393 px](prebake-light.png) | [393 px](prebake-dark.png) |
| Dough Lab | [393 px](lab-light-393.png) | [393 px](lab-dark-393.png) |
| Aktiver Reifemonitor | [393 px](monitor-light.png) | [393 px](monitor-dark.png) |
| Desktop: Vorbereiten | [1280 px](prepare-light-1280.png) | [1280 px](prepare-dark-1280.png) |
| Desktop: Checks | [1280 px](checks-light-1280.png) | [1280 px](checks-dark-1280.png) |
| Desktop: Dough Lab | [1280 px](lab-light-1280.png) | [1280 px](lab-dark-1280.png) |

[Referenzprofil: gemeinsamer Zeitplan](reference-plan-dark.png) · [Browserbericht](browser-report.json)

## Prüfungen

- `npm run check`: **356 Tests in 27 Dateien**, Typecheck und Produktionsbuild erfolgreich. Enthält die vorhandenen 324 Main-Tests und 32 neue Qualitäts-/Speicher-/UI-Fälle.
- Chromium **320 / 393 / 430 / 1280 px**, jeweils Hell/Dunkel: Wassertemperatur-Schätzung, Fenstertest, kombinierte Beobachtungen, lokales Foto, tatsächliche Steinmessung, mehrere Symptome und vorgemerkte Verbesserung.
- Offline-Neustart stellt Protokoll, Messungen, Fotos und Verbesserungsauftrag unverändert wieder her.
- Vorhandene Datensätze bleiben im Qualitätsablauf identisch; ausschließlich `forno:quality:v1` wird verändert.
- Referenzprofil: keine Speicherung durch bloße Auswahl, erst nach Vorschau und Bestätigung in einem neuen Entwurf; aktiver Teig bleibt erhalten. 40 Minuten gemeinsames Zusatzbudget, unveränderte 48 Stunden Gare und ein zusammengefasster Zubereitungsblock.
- Keine horizontalen Überläufe oder JavaScript-Laufzeitfehler im geprüften Ablauf.
- Visuell geprüft: aktiver Monitor in beiden Themes, Vorbereitung und Referenz-Zeitplan bei 393 px. Kennwertdetails wurden verdichtet und lange Zustandslabels im Monitor gekürzt; vollständige Begründung bleibt erreichbar.

**Grenzen:** Kein echter iPhone-/Safari-, Thermomix- oder Ofentest. WebKit ist nicht installiert; keine Reparatur-/Installationsversuche. Verbleibender nicht blockierender Build-Hinweis: Haupt-JavaScript-Chunk über 500 kB. Schätzwerte und persönliche Arbeitsziele bleiben von Messwerten getrennt.

Die vollständige [Architektur-, Quellen- und Modelldokumentation](../DOUGH-CONTROL.md) erläutert Kompatibilität, Grenzen und Speicherung.

Wiederholung bei laufendem Produktionspreview auf Port 4176:

```sh
node scripts/check-quality.cjs
```

Der Browserprüfer nutzt extern verfügbares Playwright und Chromium; es wurden keine Projektabhängigkeiten ergänzt.
