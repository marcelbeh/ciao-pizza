# FORNO. by Marcel

FORNO. begleitet deinen Pizzateig: Menge und Backtermin planen, Teig zubereiten und die Gare im Blick behalten. Lokal und offline, ohne Konto oder externe API. Die Hauptnavigation konzentriert sich auf **Teig · Zeitplan · Zubereitung**. Belagrezepte und Pizzaabende bleiben als zusätzliche Bereiche unter den Einstellungen erhalten. [Bedienung und Datenerhalt](docs/DOUGH-FIRST.md).

[Fresh-Food-Design, Theme-Verhalten und Prüfungen](docs/FRESH-FOOD.md) · [P3: Bedienung, Datenerhalt und Prüfung](docs/P3-PIZZA-NIGHT.md)

[Premium-Oberfläche: Ansichten, Screenshots und Prüfung](docs/premium-ui/README.md)

Der Zeitplan bündelt alle Chargen in einem Zubereitungsblock; Einzelschritte bleiben aufklappbar. [Kompakte Chargendarstellung](docs/COMPACT-BATCHES.md).

## Teigqualität & Dough Lab

Freiwillige Qualitätskontrollen verbinden Mehl-/Hefedokumentation, kalibrierbare Wassertemperatur-Schätzung, Fenstertest, Teigtemperatur, Falten/Ruhe und Pre-Bake-Check. Der Reifemonitor unterscheidet Planzeit von zustandsbasierter Einschätzung. Lokale Fotos, Backprotokoll, Vergleich und symptomübergreifende Prüfhilfen unterstützen den nächsten Versuch. Keine automatische Rezeptkorrektur oder erfundene Messgenauigkeit. [Bedienung, Herstellerquellen, Modellannahmen und Datenerhalt](docs/DOUGH-CONTROL.md).

## P5 · Kochmodus und Terminverwaltung

TM5-Schrittführung mit lokal fortsetzbarem Kochfortschritt, Chargenwechsel und optionalem
Autolyse-Timer. Unter Zeitplan lässt sich der gespeicherte Backtermin nach Bestätigung löschen;
Monitor-Messungen bleiben erhalten, die Prognose pausiert ohne passenden Termin.
[Bedienung, Datenerhalt, Prüfungen und Screenshots](docs/P5.md).

## P6 · Premium Design & UX

Reifemonitor mit getrennter Planzeit, letzter Messung und Beobachtung sowie direktem Check-Zugang.
Kochmodus mit strukturierten Gerätefeldern und klarer nächster Aktion; bestehende Fachlogik und
Offline-Speicherung unverändert. [Änderungen, Screenshots und Prüfungen](docs/P6.md).

## P8 · Cinematic Fermentation

Der Reife-Monitor zeigt bestätigte Gärphasen, Planzeit-Ring und tatsächliche Temperaturmessungen in einer neuen mobilen Hell-/Dunkelansicht. Phasendetails, Messkurven und freiwillige Teig-Checks bleiben offline verfügbar. Keine Änderung an Rezepten, Prognosemodell oder gespeicherten Daten. [Umfang, Screenshots und Prüfungen](docs/P8.md).

## P7 · Pizza-Session und TM7 Guided Cooking

**Pizza-Session planen** verbindet Backtermin, Rezept, Zutaten, Zeitplan, Kochfortschritt und
Reifemonitor in einer gemeinsamen lokalen Session. Standardgerät ist TM7; TM6, TM5 und Handarbeit
sind in den Einstellungen auswählbar. Die neue Premium-Oberfläche folgt dem freigegebenen Geräte-Entwurf. Eine einzige Anleitung
für alle Chargen zeigt Mengen je Charge mit Rundungsausgleich; Fortschritt, Timer und Temperaturen
lassen sich offline fortsetzen. Die aktuelle Hauptnavigation ist Teig, Zeitplan und Zubereitung. Nach Beginn bleiben Mengen und Gerät eingefroren. Plan-/Ist-Zeiten
bleiben getrennt; kein Gerät wird angesteuert und keine biologische Messgenauigkeit vorgetäuscht.

Die Übernahme bisheriger Planung erfolgt nur nach ausdrücklicher Vorschau und Speicherung;
sämtliche alten Schlüssel bleiben erhalten. [Bedienung, Architektur, Migration, offizielle
Gerätequellen, Grenzen und Screenshots](docs/P7.md).

[P7 Experience: neue Oberfläche, einmaliger Chargenablauf, Budget-Kompatibilität und Abnahme](docs/P7-EXPERIENCE.md).

Neue Vorgaben: **64 % Hydration und 3 % Salz vom Mehlgewicht**, auch im optionalen 48-Stunden-Profil. Gespeicherte Rezepturen und Teigpläne werden nicht automatisch verändert.

## Entwickeln

Node.js >=22.12 (empfohlen 24 LTS), npm:

```sh
npm ci
npm run dev
npm test
npm run typecheck
npm run build
npm run preview
```

`npm test` führt die relevanten Rechner-, Zeitplan-, Speicher- und UI-Tests aus. `npm run check` kombiniert diese mit Typecheck und Build. Basispfad bleibt `/ciao-pizza/`; Navigation per Hash. Der Pages-Workflow bleibt ausschließlich manuell auf `main` mit `FREIGEGEBEN`. Ein Push oder PR veröffentlicht nichts.

## P1

- Sofortige Mengenberechnung mit acht Pizzen à 280 g, 64 % Hydration, 3 % Salz, 0,1 % Trockenhefe und Caputo Pizzeria 00 als Ausgangswerten.
- Optionale TM5-Rezeptansicht mit dynamischen Mengen, persönlicher 400-g-Mehl-Aufteilung, 30 Minuten Autolyse und gemeinsamer Teigtemperatur im Reifemonitor. Konkrete Geräteintervalle und allgemeine Hersteller-Chargengrenze sind nicht bestätigt. [Ablauf, Quellen und Grenzen](docs/P4-MATURITY-TM5.md).
- Mehl = Gesamtteig / (1 + Hydration/100 + Salz/100 + Trockenhefe/100). Der vorhandene Berechnungskern bleibt erhalten. Zwischenwerte werden nicht gerundet.
- Automatisches lokales Speichern gültiger Änderungen; Fehler werden sichtbar angezeigt. Ungültige Eingaben überschreiben keine gespeicherten Werte.
- Dashboard zeigt die aktuellen Teigeinstellungen und den aktuellen Pizzaabend mit Pizzaanzahl und gespeichertem P2-Backtermin. Ein lesbarer alter Abend bleibt separat als „Bisheriger Pizzaabend“ sichtbar. Ohne Zeitplandaten werden keine nächsten Zeitpunkte erfunden.
- Geliefertes illustriertes FORNO.-Logo, Terrakotta-/Oliv-Akzente, lokale Food-Fotos und passende Ofen-Icons in beiden Themes: [Marke und Design](docs/BRANDING.md).
- Die UI verwendet lokales Inter (SIL-OFL-Lizenz unter `public/fonts/`); die Dashboard-Begrüßung eine kursive System-Serifenschrift. Keine externen Schriftabrufe.

## P2 · Zeitplan

Backtermin, Raum-/Kühlschrankphasen und daraus rückwärts berechnete Arbeitsschritte. Für neue Planungen gibt es ausschließlich „Teichner · 48 Stunden“ mit 24 h kalte Stockgare, 20 h kalte Stückgare und 4 h Akklimatisierung, mit zusätzlicher Knetzeit und parallelem Vorheizen. Gespeicherte ältere Pläne bleiben lesbar und werden erst auf ausdrücklichen Wunsch umgestellt. Vorschau mit ausdrücklichem Speichern; nächster geplanter Schritt im Dashboard. Keine automatische Gärprognose oder Anpassung der Hefemenge. [Bedienung, Grenzen und Datenerhalt](docs/P2-SCHEDULE.md).

## P3 · Pizzaabend und Belagrezepte

Neue lokale Sammlungen starten einmalig mit neun bearbeitbaren Standardpizzen: Margherita,
Salami, Funghi, Pesto, Bianca, Tonno, ’Nduja 🌶️, Marcello und Prosciutto e Funghi. Bereits mit Version 1 initialisierte
Sammlungen erhalten einmalig nur die beiden neuen Rezepte; gelöschte alte Rezepte bleiben gelöscht.
Bei bestehenden Sammlungen ohne Initialisierungsmarker erfolgt die Ergänzung ausschließlich mit **Standardpizzen ergänzen** hinzugefügt. Ein dauerhaft gespeicherter
Versionsmarker schützt eigene Änderungen und Löschungen vor erneutem Einfügen. Keine erfundenen
Mengen oder Zubereitungsschritte. [Initialisierung und Datenerhalt](docs/P3-PIZZA-NIGHT.md#standardpizzen).

Unter **Rezepte** Beläge mit Name, einer Zutat pro Zeile und optionaler Zubereitung anlegen,
anzeigen, bearbeiten und nach Bestätigung löschen. Unter **Pizzaabend** einen aktuellen Abend
mit Name, optionaler Notiz und Rezeptpositionen planen. Eine feste Rezeptkopie schützt den Abend
vor späteren Bibliotheksänderungen oder Löschungen. Erneutes Hinzufügen desselben Rezepts erhöht
seine Stückzahl. Der Mengenabgleich gibt Hinweise, verändert aber keine Teigwerte.

Beide Seiten speichern ausdrücklich; Abbrechen verwirft den Entwurf nach Rückfrage bei Änderungen.
Navigation und Browser-Zurück fragen vor dem Verwerfen; PWA-Updates bleiben während Bearbeitung
und Speichern gesperrt. Es gibt keinen eigenen Abendtermin: Es gilt immer der gespeicherte P2-Zeitplan.
Keine Rezeptskalierung oder Übernahme alter Daten; keine mehreren gleichzeitigen Abende und keine Import-/Archivfunktion.

## P4 · Reifemonitor und TM5

Dashboard-Reifeanzeige oder bisheriger Schnellzugriff **Reife-Monitor**: aktive Planung ausdrücklich
starten, Temperaturen erfassen/korrigieren und freiwillige Teig-Checks speichern oder überspringen.
Die Prognose bleibt qualitativ, mit erklärten Gründen und geringer/eingeschränkter Sicherheit;
keine Reifeprozente und keine automatisch verschobenen Termine. Rezept-/Zeitplanänderungen
überschreiben keine aktive Monitor-Planung. Frühere Monitoraufzeichnungen bleiben in der Sicherung.

Im **Teigrechner** die optionale TM5-Karte aufklappen. Gesamtes Wasser je Charge wird am Anfang
verwendet, die Autolyse ist mit 30 Minuten vorbelegt. Teigtemperatur dort nur einmal eingeben;
sie erscheint im aktiven Monitor. Die bestehende Rezeptur bleibt die Quelle aller Mengen.
[Annahmen, Bedienung, Herstellerprüfung und Einschränkungen](docs/P4-MATURITY-TM5.md).

## Daten bleiben erhalten

Die IndexedDB-Datenbank heißt weiterhin **`ciao-pizza`**, Version 1, Object Store `key-value`. Origin und Pages-Pfad bleiben gleich. FORNO. löscht oder überschreibt keine alten Datensätze.

`forno:maturity:v1` ergänzt ausschließlich Monitor-Snapshots, Messungen und TM5-Autolyse-Vorgabe. P4 benötigt kein DB-Upgrade und verändert keine bestehenden Keys.

`forno:calculator:v1` enthält ausschließlich die neue Rezeptur. `ciao-workspace:v2`, `dough-workspace:v1` und vorhandene Cloud-Caches bleiben unverändert. Persönliche Belagrezepte, Profile, Abende, Listen, Tagebuch und Fotos bleiben gespeichert, auch wenn die alten Ansichten entfernt wurden. Unter „Daten & Offline“ lässt sich eine JSON-Sicherung **aller** Einträge des Object Stores herunterladen. Die Sicherung ist ein Datenarchiv; eine Importoberfläche gibt es nicht. P3 verwendet ausschließlich den neuen Schlüssel `forno:pizza-night:v1` und übernimmt keine alten Rezepte oder Abende. Unbekannte oder beschädigte P3-Daten werden sichtbar gemeldet und nicht überschrieben; andere Bereiche und Sicherung bleiben erreichbar. Browserdaten nicht ohne Sicherung löschen.

Eine passende aktive alte Rezeptur wird lesend als Kopie übernommen: Mengenbasis Teiglinge, kein Öl/Zucker, manuell gewählte Hefe, gültige P1-Werte. Frischhefe wird mit der bisherigen 3:1-Konvention in Trockenhefe umgerechnet. Andere alte Rezepturen bleiben unverändert erhalten; der neue Rechner startet dann mit den Standardwerten. Neue FORNO.-Einstellungen haben Vorrang. Unbekannte/beschädigte FORNO.-Versionen werden mit Fehler abgewiesen, statt sie zu ersetzen.

Entfernt wurden Auth-/Sync-Clients, Cloud-Konfiguration, Academy, Teig-Doc, Tagebuch, Backcoach, Rezept-/Planungs-/Einkaufs-UIs, komplexe Navigation und Classico-Assets. Im Ausgangsstand gab es keine Gemini-/Premium-Implementierung. Historische SQL-Dateien unter `supabase/` bleiben als Schemahistorie erhalten und werden von der App weder eingebunden noch ausgeführt. Der Cloud-Dienst selbst wurde nicht verändert.

## Offline und Prüfung

Nach dem ersten vollständigen Online-Laden und der Service-Worker-Aktivierung sind Rechner, Navigation, lokale Schriften und Daten offline verfügbar. Updates erfordern einen bewussten Klick; während Speichern, ungültigen Eingaben oder einer P3-Bearbeitung ist die Aktualisierung gesperrt. Installation auf dem iPhone über Safari → Teilen → Zum Home-Bildschirm.

Abnahme und bekannte Grenzen: [P1-Prüfprotokoll](docs/P1-FORNO.md).
