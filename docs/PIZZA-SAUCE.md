# Pizzasoßen · San Marzano Intenso

## Bedienung

Im **Zeitplan** führt „Optional: Pizzasoße planen“ zur Kategorie Pizzasoßen. Sie ist außerdem über **Einstellungen → Weitere Bereiche → Pizzasoßen** und aus der bisherigen Rezeptverwaltung erreichbar. Die Hauptnavigation bleibt Teig · Zeitplan · Zubereitung.

Das Standardrezept enthält für sechs Pizzen genau **800 g geschälte San-Marzano-Tomaten samt Saft und 5 g feines Meersalz**. Ziel sind ungefähr **450 g fertige Soße**, also **75 g pro Pizza**, glatt/sämig/streichfähig. Keine weiteren Zutaten werden ergänzt.

Die Pizzaanzahl kommt aus dem aktiven Teigplan. Die Soßenmenge pro Pizza ist zwischen 10 und 250 g anpassbar; die Zutaten skalieren mit `Pizzaanzahl × Soße pro Pizza / Rezept-Zielgewicht`. Änderungen werden als Vorschau berechnet und erst nach ausdrücklichem Speichern dauerhaft übernommen. Eigene Rezepte können angelegt, bearbeitet und nach Bestätigung gelöscht werden. Sie verwenden denselben sechsteiligen TM7-Tomatensoßenablauf; andere Kochverfahren benötigen bewusst ein weiteres Rezeptverfahren, nicht nur einen anderen Namen.

Nach dem Start sind Anzahl, Portionsgröße und Rezeptversion als Kochrezeptur eingefroren. Änderungen am Teigplan ändern eine begonnene Soße nicht. Abweichende Pizzaanzahlen werden angezeigt. Änderungen/Löschungen in der Bibliothek verändern keine gespeicherten Plan- und Kochrezeptkopien. Nach Abschluss kann eine neue Zubereitung begonnen werden; bisherige Ergebnisse bleiben erhalten.

## Sechs Schritte

1. Ausgangszutaten inklusive Tomatensaft je Charge einwiegen. Optional tatsächliches Ausgangsgewicht erfassen.
2. 5 Sekunden / Stufe 5, ohne Heizung; moderate Zerkleinerung kalter/lauwarmer Tomaten.
3. Zunächst 60 Minuten / 100 °C / Stufe 1, Originaldeckel samt Kappe. Bei eigenen Rezepten gilt deren ausdrücklich gespeicherte erste Kochzeit.
4. Konsistenz prüfen; optional Gewicht **vor dem Salzen** erfassen. „Soße ist fertig“ bestätigt die Kontrolle. Alternativ 15 oder 30 Minuten weiter einkochen, jeweils mit eigenem Timerintervall.
5. Berechnetes Salz bzw. bewusst konfigurierte Abschmeckzutaten hinzugeben; 10 Sekunden / Stufe 3, ohne zusätzliche Heizvorgabe.
6. Zügig abkühlen und bis zur Verwendung im Kühlschrank aufbewahren. Erst nach manueller Bestätigung gilt die Charge als abgeschlossen.

**Gewichtsbezug:** Die 450 g Zielgewicht enthalten bereits die 5 g Salz. Vor dem Salzen werden deshalb zusätzlich ungefähr **445 g** als Zwischenziel angezeigt. Die Konsistenz hat Vorrang vor diesen Richtgewichten. Ein manuell gemessenes Gewicht von 450 g vor dem Salzen bleibt selbstverständlich speicherbar; es führt nicht zu einer automatischen Korrektur.

Die Reduktionsanzeige vor dem Salzen berechnet `(Ausgangsgewicht − Endgewicht) / Ausgangsgewicht × 100`. Ohne gemessenes Ausgangsgewicht verwendet sie ausdrücklich gekennzeichnet die Rezept-Ausgangsmenge; ein fehlendes Endgewicht erzeugt keine Anzeige. Kein Gewicht wird beim weiteren Kochen automatisch fortgeschrieben. Fertiggewicht nach Salz ist ein eigenes optionales Erfahrungsfeld.

## TM7, Chargen und Timer

Verwendet werden die bestehenden FORNO.-Geräteflächen und die eigene Mixtopfillustration. `CookingProgress` und `DeviceSettings` sind mit dem bisherigen Teig-Kochmodus geteilt. Beide Timer verwenden dieselbe reine Deadline-Funktion. Keine Verbindung, Steuerung oder Messwertübertragung zum Thermomix.

Offizielle Quellen, geprüft am 29.11.2026:

- [TM7-Gebrauchsanleitung](https://www.vorwerk.com/de/de/c/dam-home/downloads/user-manuals/thermomix/gebrauchsanleitung_thermomix-tm7_vorwerk-de.pdf), Abschnitte 2, 3.1 und 7: 2,2-l-Maxmarkierung, Deckel mit Kappe beim Kochen, manuelle Einstellungen für Zeit, Temperatur und Drehzahl; Verriegelungslogik über Stufe 2.
- [Vorwerk TM7-FAQ](https://www.vorwerk.com/de/de/c/home/service/thermomix/haeufige-fragen/faq-tm7): Mixtopfvolumen und Unterschiede zum Modus Offenes Kochen.

Die konkreten 5 s/5, 60 Min./100 °C/1 und 10 s/3 sind **persönliche Rezeptvorgaben des Nutzers**, keine Behauptung einer Vorwerk-Rezeptfreigabe. „Offenes Kochen“ ohne Messerbewegung wird nicht als Ersatz für Stufe 1 verwendet.

Die App teilt konservativ auf **höchstens 800 g Ausgangszutaten pro Charge** auf – eine Basisrezeptmenge. Das ist eine App-Arbeitsgrenze und keine aus Litern erfundene Hersteller-Grammgrenze. Die 2,2-l-Maxmarkierung ist weiterhin am Gerät zu prüfen. Kleinere Mengen werden nicht mit einer erfundenen Verdampfungsformel zeitlich skaliert; die App fordert frühzeitige und regelmäßige Konsistenzkontrolle. Kochzeit bleibt ein Richtwert.

Centigramm-Rundungen werden über die Chargen ausgeglichen. Die Summen der angezeigten Zutaten stimmen exakt mit den auf 0,01 g gerundeten Gesamtmengen überein; die gespeicherte Rezeptur bleibt ungerundet. Über eine kompakte Chargenauswahl hat jede Charge ihren eigenen Fortschritt, Timer und ihre eigenen Beobachtungen. Der Backplan zeigt trotzdem nur **einen** Soßenblock.

Timer starten nur durch ausdrückliche Bedienung. Gespeicherte absolute Endzeiten erlauben die Wiederaufnahme nach App-Neustart/offline. Ein Schrittwechsel bei laufendem Timer verlangt eine bewusste Bestätigung und beendet nur den App-Timer. Beim Chargenwechsel wird der Kochtimer pausiert; ein Abkühltimer kann für paralleles Abkühlen weiterlaufen. Das Gerät muss separat bedient werden. Es wird kein zuverlässiger Hintergrundalarm versprochen. Timerablauf bestätigt weder fertige Soße noch eine gemessene Abkühltemperatur.

## Planung und Erfahrungswerte

Die Soßenzubereitung ist standardmäßig **ausgeschaltet**. Bei Aktivierung beginnt sie planmäßig drei Stunden vor dem Backbeginn. Alternativ kann sie am vorherigen Kalendertag zur gleichen lokalen Startuhrzeit in der gespeicherten Teigplan-Zeitzone liegen. Nicht existierende oder doppeldeutige Vortag-Uhrzeiten bei Zeitumstellung verlangen eine bewusste andere Planung.

Zeitbudget: je Charge fünf Minuten Vorbereitung (App-Annahme), 5 s Zerkleinern, Kochschätzung, 10 s Mischen und frei einstellbare Reserve. Nach der letzten Charge folgt das einstellbare Abkühlbudget (standardmäßig 60 Minuten); frühere Chargen können parallel abkühlen. Zusätzliche 15-/30-Minuten-Intervalle verlängern den Soßenblock, ohne Teigplan oder Backtermin umzuschreiben. Eine zu späte Fertigstellung erzeugt einen Hinweis, keine automatische Rezept- oder Terminänderung. Planzeiten, tatsächlicher Start/Abschluss und verbleibende Zeitschätzung bleiben getrennt; pausierte Timer werden nicht als fertig gekochte Zeit ausgegeben.

Optional pro Charge: gemessenes Ausgangsgewicht, Gewicht vor dem Salzen, fertiges Gewicht nach dem Salzen, Kochdauer (App-Timer oder ausdrücklich manuell korrigiert), Tomatenmarke, Konsistenz, Geschmack, Notizen und 1–5 Sterne. Fehlende Werte bleiben fehlend.

Die persönliche Kochzeitschätzung verwendet erst ab **drei** passenden abgeschlossenen Chargen den Median, auf fünf Minuten aufgerundet. Vergleich: gleiche Rezept-ID/-Version, Ausgangsmenge innerhalb ±20 %, Konsistenz ausdrücklich als passend erfasst; bei angegebener Marke nur diese Marke. Zukünftig datierte Abschlüsse werden nicht verwendet. Ohne genügend passende Daten gilt die Rezeptzeit. Das ist eine dokumentierte Auswahlheuristik, keine wissenschaftliche Verdampfungsformel. Geschmack, Sterne und Notizen dienen der eigenen Rezeptoptimierung und ändern keine Rezeptur automatisch. Eine längere persönliche Schätzung wird nicht nochmals um bereits darin enthaltene zusätzliche Intervalle erhöht: eingeplant wird das Maximum aus Rezeptzeit plus angeforderten Intervallen, persönlicher Schätzung und bereits beobachteter Kochzeit; bewusst gewählte Reserve kommt hinzu. Mindestens die erste konfigurierte Rezeptzeit bleibt als vorsichtiges Budget erhalten. Der erste Kochdurchgang bleibt die konfigurierte Rezeptzeit; eine Schätzung ist keine automatische Geräteprogrammierung.

## Architektur und Bestandsschutz

Neuer Schlüssel **`forno:sauces:v1`**: `{version:1, revision, recipes, plans, runs}`. Die Datenbank bleibt **ciao-pizza**, Version **1**, Store **key-value**. Ein Plan referenziert die bestehende Teigplan-ID und speichert keine unabhängige aktuelle Pizzaanzahl oder keinen eigenen Backtermin. Erst ein tatsächlicher Kochstart erzeugt den unveränderlichen Mengen-/Rezeptsnapshot.

Fehlender Schlüssel bedeutet einen leeren Modulzustand mit Standardrezept im Speicher, **ohne Schreibvorgang beim Laden**. Sobald der Datensatz existiert, wird ein gelöschtes Standardrezept nicht wiederhergestellt. Bekannte Daten werden beim Lesen und Schreiben validiert; unbekannte Versionen/beschädigte Daten sperren ausschließlich das Soßenmodul und bleiben vollständig erhalten.

Alle Änderungen am Moduldatensatz erfolgen atomar über `store.update` mit Revisionsvergleich. Kochsnapshots und abgeschlossene Chargen werden zusätzlich vor versehentlicher Änderung geschützt. Die anderen Datenkeys werden durch Soßenschreibvorgänge nicht verändert. Vor Kochstart wird der gespeicherte aktive Teigplan nochmals gegen die angezeigte Revision geprüft. Teig und Soße liegen bewusst in getrennten Keys; eine gleichzeitige Änderung aus einem anderen Tab wird spätestens durch Snapshot-Vergleich sichtbar und verändert keine begonnene Rezeptur rückwirkend.

Es gibt keine Datenmigration, Cloud, Anmeldung oder zusätzliche Abhängigkeit. Alte Teigpläne bleiben unverändert nutzbar. Für alte Standalone-P2-Daten bleibt der vorhandene ausdrückliche Übernahmepfad in einen gemeinsamen Teigplan bestehen; keine stille Übernahme. Das Löschen eines Teigplans löscht keine gespeicherten Soßenerfahrungen. Die vollständige Sicherung enthält den neuen Key auch im Repository-Fallback ohne `store.entries`.

Entwürfe werden gegen Navigation/PWA-Update geschützt. Bibliotheksaktionen sind gesperrt, solange eine Soßenplanung ungespeichert bearbeitet wird. Speicherfehler erhalten den Entwurf; Erfolg wird erst nach dem Commit angezeigt.

## Grenzen und Abnahme

- Eigene Varianten verwenden derzeit den sechsteiligen TM7-Tomatensoßenablauf. Andere Geräte oder andere Kochverfahren werden nicht als geprüft ausgegeben.
- Abkühlzeit, Vorbereitung und Kochdauer sind Budget-/Schätzwerte, keine Temperatur- oder Garzustandsmessung.
- Kein echter iPhone-/Safari-Test. Die Browserabnahme verwendet Chromium bei iPhone-ähnlichen CSS-Größen; WebKit wird nur verwendet, falls bereits verfügbar, ohne Installations-/Reparaturversuche.
- [Echte Screenshots und Browserbericht](sauces/) dokumentieren die tatsächliche Implementierung.
- `npm run check` prüft alle bisherigen Tests und die neuen Mengen-, Planungs-, Snapshot-, Timer-, Persistenz-, Fehler- und Wiederaufnahmetests; `scripts/check-sauces.cjs` den vollständigen Offline-Kochablauf in beiden Themes.
