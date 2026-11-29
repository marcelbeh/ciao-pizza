# Teig im Mittelpunkt

Die Startseite öffnet direkt den aktiven Teig. Die Hauptnavigation besteht aus **Teig · Zeitplan · Zubereitung**. Die vorhandene gemeinsame Datenbasis und alle internen Routen bleiben erhalten.

## Weniger auf einmal

Die Teigübersicht und der Reife-Monitor zeigen zuerst:

- die bestätigte aktuelle Phase und qualitative Einschätzung;
- den Zeitring für den geplanten Phasenverlauf;
- den nächsten geplanten Schritt und Backtermin;
- eine kontextabhängige Handlung.

Temperaturwerte, Messzeiten, Prognosesicherheit, genauer Plan-/Ist-Vergleich und die vollständige Reife-Timeline stehen unter **Details**. Messungen und freiwillige Teig-Checks sind weiterhin direkt zugänglich. Weichen geplante und bestätigte Phase voneinander ab, bleibt ein kurzer Hinweis sichtbar. Eine bloße Abweichung des Startzeitpunkts belegt keine falsche Gare und dominiert die Übersicht nicht mehr. Sämtliche fachlichen Hinweise und Begründungen bleiben über das qualitative Statusfeld erreichbar. Der Ring bleibt eine Planzeitanzeige, keine Messung biologischer Reife.

**Rezept & Zutaten** öffnet die unveränderte Teigrezeptur. **Zeitplan** enthält weiterhin Ist-Bestätigungen, Terminbearbeitung und Terminlöschung. **Zubereitung** öffnet den bisherigen fortsetzbaren Kochmodus einschließlich Geräte-, Chargen- und Timerfunktionen.

## Bisherige Daten und Zusatzbereiche

Unter **Einstellungen → Weitere Bereiche** bleiben gespeicherte Teigpläne, Belagrezepte, Pizzaabend und Wissen/Altwerkzeuge erreichbar. Die Belagverwaltung wird aus dem Hauptablauf genommen, nicht gelöscht oder schreibgeschützt. Persönliche Namen gespeicherter Planungen bleiben erhalten.

Keine Datenmigration, neuen Schlüssel, neuen Abhängigkeiten oder Änderungen an Berechnungen, Session-Repository, IndexedDB und Prognosemodell. Die vollständige Sicherung bleibt in den Einstellungen zugänglich. Hell, Dunkel, System, Offline-PWA und Bearbeitungsschutz werden wiederverwendet.

## Prüfung

- `npm run check`: **323 Tests in 24 Dateien erfolgreich**, Typecheck und Produktionsbuild erfolgreich. Bestehende Tests plus gezielte Tests für die reduzierte Navigation, ausgeblendete/erreichbare Details und unveränderte persönliche Daten; Typecheck und Produktionsbuild.
- `node scripts/check-dough-focus.cjs`: echte Chromium-Prüfung bei 320, 375, 393, 430 und 1280 × 852 CSS-Pixeln, jeweils Hell/Dunkel. Übersicht, Details, Phasendialog, Messkurve, drei Navigationsziele, persönliche Rezepte über Einstellungen, Datenerhalt und Offline-Neustart.
- `FORNO_BEFORE=1 node scripts/check-dough-focus.cjs`: Vorher-Aufnahmen der veröffentlichten Vorversion; vor Veröffentlichung ausführen.

[Vorher/Nachher und Browserbericht](dough-first/). Chromium ist eine Simulation; ein echter iPhone-/Safari-Test wird nicht behauptet. WebKit ist nicht installiert.
