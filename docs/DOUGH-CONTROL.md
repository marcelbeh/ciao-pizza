# Intelligent Dough Control & Quality Management

## Bedienung

**Teigqualität** ist direkt beim aktiven Teig und im Reifemonitor erreichbar. Im Kochmodus erscheinen freiwillige Hinweise bei Wasser, Kneten, Temperatur und gemeinsamem Gärstart. Vor Portionieren und Backen führt der Zeitplan zur passenden Kontrolle. Unter **Einstellungen → Weitere Bereiche → Teigqualität & Backprotokoll** bleibt auch das Protokoll erreichbar. Die Hauptnavigation bleibt **Teig · Zeitplan · Zubereitung**.

Die fünf lokalen Bereiche sind Vorbereiten, Teig prüfen, Backen, Dough Lab und Vergleichen. Eingaben sind optional, mit explizitem Speichern und Verwerfen. Unfertige Eingaben blockieren Navigation und PWA-Update; Speicherfehler erhalten den Entwurf. Ein übersprungener Check wird ausdrücklich als solcher gespeichert, nicht als positiver Befund.

### Mehl und Hefe

Im Teigplan stehen die sechs Mehlbezeichnungen als Eingabevorschläge zur Verfügung; eigene Bezeichnungen bleiben erlaubt. Im Qualitätsprotokoll lässt sich die tatsächlich verwendete Packungsvariante dokumentieren. Das ändert keine bereits begonnene Rezeptur. Bei Abweichung vom letzten abgeschlossenen Backvorgang wird auf mögliche Unterschiede der Wasseraufnahme, Stabilität und Reifung hingewiesen.

Herstellerangaben, geprüft am **30.11.2026**:

| Mehl / geprüfte Variante | W | Protein | Quelle |
| --- | --- | --- | --- |
| Caputo Pizzeria, 1 kg | 260–280 | 12,5 % | [Caputo](https://www.mulinocaputo.it/prodotti/pizzeria/) |
| Caputo Cuoco | nicht eindeutig verifiziert | nicht eindeutig verifiziert | [Caputo](https://www.mulinocaputo.it/) |
| Caputo Nuvola, 1 kg | 270–290 | 12,5 % | [Caputo](https://www.mulinocaputo.it/prodotti/nuvola/) |
| Caputo Nuvola Super, 25 kg | 320–340 | 13,5 % | [Caputo](https://www.mulinocaputo.it/prodotti/nuvola-super/) |
| Dallagiovanna laNapoletana, Tipo 00, 1 kg | 310 ± 20 | 12 % | [Produktblatt Rev. 0, 2020](https://www.shopdallagiovanna.it/dms/Ecommerce/SCHEDE%20COMMERCIALI/FAR%20PIZZA/SC_Linea_Far_Pizza_322012.01_00_NAPOLETANA_kg_1_Rev0.pdf) |
| Individuelles Mehl | unbekannt | unbekannt | eigene Packung |

Die Saccorosso-25-kg-Angaben werden **nicht** ungeprüft der Cuoco-Packung zugeordnet. Keine Hydrationsbereiche oder Gärstunden werden aus W/Protein errechnet. Wo keine genaue Herstellerempfehlung belegt ist, zeigt die App das offen an. Nuvolas Herstellerbeispiel 72 Stunden ist als solches erläutert und verändert den persönlichen 48-Stunden-Plan nicht.

Hefeart und Menge stammen aus dem vorhandenen Rezept. Ergänzend dokumentierbar: Öffnungsdatum, Raum/Kühlschrank/Gefrierschrank und luftdichte Lagerung. Das Öffnungsalter zeigt nur einen möglichen Aktivitätsverlust an. **Keine automatische Dosiserhöhung** und keine pauschale Haltbarkeitsbehauptung.

### Wassertemperatur und Kalibrierung

Verwendet wird die klassische Drei-Faktoren-Näherung für einen direkten Teig:

```
Wasser ≈ 3 × Ziel-Teigendtemperatur − Raum − Mehl − empirischer Reibungsfaktor
Reibungsfaktor = 3 × gemessene Teigendtemperatur − Raum − Mehl − Wasser
```

[King Arthur Baking: Dough Temperature](https://www.kingarthurbaking.com/pro/reference/dough-temperature) beschreibt die Methode und die Ermittlung des Reibungsfaktors durch einen gemessenen Probelauf. Die App übernimmt weder einen dort beispielhaft genannten Maschinenwert noch einen erfundenen TM7-Wert.

Ohne gemessenen oder bewusst selbst gesetzten Faktor gibt es **keine numerische Wasserempfehlung**. Ergebnis und Faktor bleiben Schätz-/Erfahrungswerte, keine physikalische Wärmesimulation. Die Mitte des konfigurierten Zielbereichs wird verwendet. Rechnerische Werte außerhalb 0–40 °C werden nicht als praktische Anweisung ausgegeben: Zutaten vorkühlen und Eingaben prüfen. Das gesamte Wasser wird weiterhin zu Beginn verwendet.

Kalibrieren ist vor dem tatsächlichen Stockgare-Start möglich: Raum-, Mehl-, Wasser- und tatsächliche Teigendtemperatur sowie Knetdauer müssen vorhanden sein. Die gemeinsame vorhandene Temperaturmessung wird verwendet, keine zweite Eingabe. Der Nutzer bestätigt bewusst, dass die Messung tatsächlich vom Knetende stammt. Andere Messungen werden nicht automatisch zu Kalibrierungen.

Vergleichbare gespeicherte Kalibrierungen: gleiches Gerät, gleiche dokumentierte Mehlbezeichnung, gleiche Knetdauer, gleiche Autolyse, Hydration innerhalb ±2 Prozentpunkten, Mehl je Charge innerhalb ±20 %. Diese Auswahlgrenzen sind praktische App-Filter, keine wissenschaftlichen Fehlergrenzen. Der mittlere sortierte Faktor kann bewusst übernommen werden; Ablauf, Mehl- und Mengenunterschiede begrenzen die Aussagekraft. Bei mehreren Chargen bleibt die gemeinsame Endtemperatur ein Erfahrungswert, kein Sensorwert je Charge.

Persönliches 48-h-Ziel: **23–24 °C am Knetende**, im Protokoll änderbar. Nach bestätigtem Stockgare-Start zeigt die Temperaturkarte stattdessen eine neutrale Gärmessung; kalter Teig wird nicht gegen das Knet-Endziel bewertet. Die Bewertung hat lückenlose Grenzen: unter Ziel−3 deutlich darunter, bis Zielbeginn darunter, Zielbereich inklusive Grenzen, bis Zielende+2 darüber, danach deutlich darüber. Daher sind auch 22,5 und 24,5 °C eindeutig eingeordnet. Keine automatische Gärzeitkorrektur.

### Qualität im Kochablauf

Der bestehende einmalige Guided-Cooking-Durchlauf für alle Chargen bleibt erhalten. Keine neue Pflichtschleife oder automatische Wiederholung. Die persönlichen 400 g Mehl je Charge und vorhandenen gerätespezifischen Grenzen werden nicht verändert. Es werden keine neuen TM7-Zeiten, Drehzahlen oder Fähigkeiten erfunden.

- Vor Wasserzugabe: Schätzung und Zutaten prüfen.
- Nach kontrolliertem Kneten: bebilderter Fenstertest mit vier auswählbaren Ergebnissen; auch direkt im Kochmodus speicherbar.
- Nach Entnahme/Zusammenführen: vorhandene gemeinsame Temperaturmessung.
- Optional: Stretch & Fold, tatsächliche Ruhe mit gespeichertem Startzeitpunkt und Countdown.
- Ein gemeinsamer tatsächlicher Stockgare-Start erfolgt weiterhin ausschließlich durch die vorhandene Bestätigung.

Der Fenstertest ist ein qualitativer Hinweis. Bei hoher gemessener Temperatur wird nicht pauschal weiteres Kneten empfohlen. Autolyse, Mehl, Hydration, Ruhe und schonendes Falten werden mitbedacht. Eigene SVG-Anleitungen erläutern Membran, Falten und Rundwirken. Im aufklappbaren Chargenbereich können einzelne Temperaturen und Auffälligkeiten dokumentiert werden, ohne jede Charge durchklicken zu müssen.

Die tatsächliche Anfangsruhe muss ausdrücklich vor dem bestätigten Gärbeginn gestartet/gespeichert werden; nach begonnener Gare wird kein rückwirkender Start erlaubt. Der Timer benutzt den gespeicherten Zeitpunkt und läuft nach Neustart weiter. Ablauf bestätigt keine Teigreife, startet keine Gare und garantiert keinen Hintergrundalarm.

### Zeitplanung und optionales Referenzprofil

„Profil im Backplan prüfen“ öffnet immer einen **neuen Planentwurf**, auch wenn der aktuelle Teig bereits begonnen oder abgeschlossen ist. Der aktive Plan wird nicht zur Bearbeitung dieses Referenzprofils entsperrt.

Das Referenzprofil wird nur über **Profil im Backplan prüfen → Referenzprofil in Entwurf übernehmen → Vorschau → Speichern** angewendet. Kein automatisches Überschreiben.

- Caputo Pizzeria, 64 % Wasser, 3 % Salz, 0,1 % Trockenhefe (1 g/kg).
- 30 Minuten Autolyse; keine feste Knetzeit.
- 24 Stunden kalte Stockgare, 20 Stunden kalte Stückgare, 4 Stunden Akklimatisierung; Kühlschrank 4 °C, Raum-Planwert 22 °C.
- Zusätzlich einmalig 30 Minuten gemeinsame Anfangsruhe und 10 Minuten Qualitäts-Arbeitsbudget.
- Temperaturziel 23–24 °C und Stein 420–430 °C (Mitte 425 °C) als persönliche Kontrollziele im Protokoll.

Das Öffnungsdatum der Hefe wird nicht erfunden; „frisch geöffnet“ ist selbst zu dokumentieren. Die neue gemeinsame Vorbereitung liegt vollständig **vor** den unveränderten 48 Stunden Gärphasen. Autolyse und vorhandene Arbeitsbudgets je Charge bleiben wie bisher. Zusätzliche Qualitätszeit wird nicht mit der Chargenanzahl multipliziert. Der Zeitplan zeigt weiter nur **einen** aufklappbaren Zubereitungsblock.

Begonnene Rezeptur, Gerät und Vorbereitungsbudgets bleiben wie bisher gesperrt. Eine Abweichung in der tatsächlichen Ruhe verschiebt den Backtermin nicht stillschweigend.

### Zustandsbasierter Reifemonitor

Modellversion **1** im Qualitätsmodul, zusätzlich zum unveränderten bisherigen Planmodell. Ring und Countdown bleiben ausschließlich **Planzeit**. Die neue Zustandsanzeige verwendet tatsächliche Phasen, datierte Beobachtungen und vorhandene Messungen. Die vollständige Begründung und Sicherheit sind aufklappbar.

- Ohne passende Beobachtungen: **Nicht ausreichend Daten für eine Bewertung** (kompakt: „Daten fehlen“).
- Wenig Volumen **und** schnelles Federn: **Noch nicht ausreichend gereift**.
- Mehrere passende Merkmale in bestätigter Phase: **Auf dem richtigen Weg**.
- Mindestens zwei unterstützende Merkmale nach bestätigter Akklimatisierung, bei dokumentiertem Triebmittel: **Wahrscheinlich backbereit**.
- Zusammen auftretende Instabilitätsmerkmale: **Auffällige Teiginstabilität**; zusätzlich starke Volumenzunahme: **Möglicherweise zu weit gereift**.

Ein einzelnes Merkmal reicht nicht für eine belastbare Gesamtbewertung. Temperatur allein löst keinen dieser Reifebefunde aus. 21–23 °C vor dem Backen sind persönliche Orientierung; **18–19 °C bedeuten nicht automatisch unreif**. Abgelaufene Planzeit beweist keine Übergare. Fehlende bestätigte Starts, fehlende Raum-/Kühlschrankmessungen und Temperaturabweichungen werden erläutert, nicht in erfundene Minuten umgerechnet. Sicherheit bleibt „Gering“ oder „Eingeschränkt gestützt“, niemals vermeintlich exakt.

Übersprungene und zukünftige Beobachtungen werden nicht als positive Hinweise verwendet. Frühere Stockgare-Beobachtungen werden nach tatsächlichem Wechsel zur Stückgare nicht als aktueller Stückgare-Befund weiterverwendet. Die vorhandenen alten Monitor-Checks werden weiterhin berücksichtigt. Messungen und Beobachtungen werden nicht doppelt gespeichert.

### Backen, Fotos, Dough Lab und Vergleich

Vor Portionieren: sieben einfache Teigzustände plus optionale Merkmale für Volumen, Oberfläche, Elastizität, Blasen und Stabilität. Rundwirken erläutert schonenden Aufbau von Oberflächenspannung.

Pre-Bake: vorhandene Teigbeobachtungen und -temperaturen, Stabilität/Oberfläche, manuell gemessene Steinwerte, ausdrücklich bestätigte Ofenbereitschaft. **420–430 °C für den Cozze 13 Zoll Classic sind eine persönliche Zielvorgabe, keine Hersteller-Garantie.** Bei beispielsweise 380 °C erscheint ein Hinweis auf längere Backzeit und mögliche schwächere Krustenentwicklung. Erneute Steinmessungen zwischen Pizzen bleiben als einzelne datierte Werte erhalten. Keine Ofenverbindung.

Öffnungshinweise: Luft von der Mitte zum Rand, äußere 1,5–2 cm schonen, gleichmäßig und nicht zu dünn öffnen, zeitnah einschießen.

Fotos nach Stock- und Stückgare sind optional: bis sechs Bilder je Teigplan, lokal im Browser auf maximal 900 px Kantenlänge verkleinert, als JPEG gespeichert, maximal 400.000 Zeichen pro Bild. Canvas-Neukodierung übernimmt keine ursprünglichen EXIF-Metadaten. Kein Upload, keine Bildanalyse. Nicht unterstützte Formate zeigen einen Fehler, vorhandene Entwürfe bleiben erhalten. Die vollständige Sicherung enthält die Bilder.

Dough Lab verbindet bis zwölf gemeinsam auswählbare Symptome mit den tatsächlich gespeicherten Prozessdaten. Priorisierte Prüffelder: Gluten, Reifung, Temperatur, Mehl, Hefe, Öffnen, Stein und Handhabung. Gründe nennen dokumentierte Werte und fehlende Informationen. Klebrigkeit plus geringer Trieb führt **nicht** zu einer definitiven Hefemangel-Diagnose. Keine Ursachenwahrscheinlichkeiten oder definitive Befunde.

Der Vergleich mit dem letzten abgeschlossenen Backvorgang nennt Rezept-/Verarbeitungsunterschiede und wiederholt dokumentierte Symptome. Der Vergleichsbereich stellt mehrere Protokolle nebeneinander dar, einschließlich Rezept, Hefe/Lagerung, Kneten, Fenstertest, Falten, Ist-Zeiten, Temperaturen, Stein, Fotos, Bewertung und Verbesserungen. Ein abgeschlossener Prozess kann mit seinem vorhandenen Session-Snapshot archiviert werden; Speichern nach Abschluss archiviert ihn ebenfalls.

Verbesserungen werden ausdrücklich gespeichert und für den nächsten Plan vorgemerkt. Bei kontrolliertem Versuch genau eine auswählen, alternativ Prozessoptimierung mit klarem Hinweis auf nicht isolierbare Ursachen. Der Planer zeigt vorgemerkte Hinweise; nach Anlegen wird die Übernahme in dessen Qualitätsprotokoll bewusst bestätigt. Keine automatische Rezept- oder Temperaturänderung.

## Architektur, Daten und Kompatibilität

- Neuer Schlüssel **`forno:quality:v1`**: `version`, `modelVersion`, `revision`, `records`, optionaler nächster Verbesserungsauftrag `next`. Ein Protokoll referenziert die bestehende Session-ID.
- Datenbank **ciao-pizza**, Version **1**, Store **key-value** unverändert. Kein Import und keine Migration/Normalisierung alter Daten. Fehlender Schlüssel erzeugt ausschließlich einen leeren Zustand im Speicher, keinen Schreibvorgang.
- Strikte Lese-/Schreibvalidierung mit Grenzen für IDs, Zahlen, Daten, Enumerationen, Referenzen und lokale Bildformate. Unbekannte Versionen/beschädigte Daten bleiben unverändert; nur der Qualitätsbereich wird schreibgeschützt. Teig, Monitor und vollständige Sicherung bleiben erreichbar.
- Alle Qualitätsänderungen atomar über **`store.update`** mit Revisionsprüfung. Hinweise für den nächsten Plan werden samt Zuordnung in derselben Transaktion übernommen. Keine neuen Abhängigkeiten.
- Gemeinsame Temperaturen, bestehende Checks, Rezept, Chargen und tatsächliche Phasen stammen weiterhin aus der kanonischen Session. Der optionale Archiv-Snapshot ist ausschließlich zur Dokumentation eines abgeschlossenen Prozesses gedacht.
- Optionales Session-Feld **`preparation.qualityControl: {restMinutes, workMinutes}`**. Fehlt es in alten Daten, bleibt das Verhalten exakt wie bisher. Nur bewusstes Speichern fügt es hinzu. Die Session-Version bleibt 1; die aktuelle Validierung liest beide Formen. Keine Garantie, neue optionale Felder in veralteten App-Versionen zu bearbeiten: diese bleiben bei unbekannter Struktur geschützt.
- Session- und Qualitäts-Schlüssel sind bewusst getrennt. Die UI versucht keinen unehrlichen Zwei-Schlüssel-Commit: Referenzprofil/Plan werden separat explizit gespeichert, Beobachtungen verändern nie den Plan. Revisionskonflikte verlangen Neuladen statt stilles Überschreiben.
- Vollständige Sicherung ergänzt den neuen Schlüssel auch im Fallback ohne `store.entries`. Unbekannte Daten werden unverändert exportiert. Teigplan-Löschung und Terminlöschung bleiben erhalten; Qualitätsdaten werden nicht stillschweigend mitgelöscht.
- Kernlogik in `core/quality` ist frei von React und deterministisch mit übergebener Zeit; UI, Persistenz und Fotokomprimierung sind getrennt. Lokale Assets und Lazy-Module werden vom bestehenden PWA-Build vorgehalten.

## Prüfung und Grenzen

[Reale Browser-Screenshots und Prüfbericht](quality/). Kein echter iPhone-, Thermomix- oder Ofentest. WebKit nur soweit bereits verfügbar; keine Installationsversuche. Ein simulierter 393×852-Viewport ist kein Gerätetest.

Temperatur-/Knet-/Ruheziele sind persönliche Arbeitsvorgaben, keine universellen Herstellerrezepte. Neue Geräteeinstellungen werden nicht behauptet. Empfehlungen bleiben qualitative Prüfhilfen, keine exakte biologische Prognose. Keine KI, Cloud, externen Laufzeit-APIs oder bezahlten Dienste.
