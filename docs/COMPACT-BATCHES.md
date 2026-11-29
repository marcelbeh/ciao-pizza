# Kompakter Zeitplan

Die Teigzubereitung erscheint in Zeitplan und Planungsvorschau als **ein gemeinsamer Block**, etwa „Teigzubereitung · 3 Chargen“. Angezeigt wird das vollständige Zeitfenster vom Beginn der ersten Charge bis zum geplanten gemeinsamen Stockgare-Start.

Einwiegen, Autolyse und Kneten werden nicht mehr pro Charge als gleichrangige Hauptschritte aufgelistet. Unter **Chargendetails anzeigen** bleiben sämtliche bisherigen Einzelschritte mit ihren unveränderten Zeitangaben erreichbar. Die Chargen werden praktisch weiterhin einzeln zubereitet; Geräte- und Mehlgrenzen bleiben unverändert.

Reine Darstellungsänderung: keine Änderungen an Mengen, Chargenzahl, Gesamtzeit, Rezeptur, Planbudgets, Kochfortschritt oder gespeicherten Daten. Vorbereitungsbeginn bleibt korrigierbar. Der gemeinsame Block gilt erst mit bestätigtem Stockgare-Start als abgeschlossen.

Die bestehende kompakte Übersichtsprojektion wird für die übrigen Zeitplanansichten wiederverwendet. Auch alte Planbudget-Semantiken bleiben erhalten. Tests prüfen den kompakten Standardzustand, vollständige aufklappbare Chargenschritte und unveränderte Datensätze.

Prüfung: `npm run check` erfolgreich mit 324 Tests in 24 Dateien, Typecheck und Produktionsbuild. `scripts/check-compact-batches.cjs` prüft bei 320, 393 und 1280 × 852 jeweils Hell/Dunkel: sechs Hauptzeilen statt vierzehn im Drei-Chargen-Beispiel, neun aufklappbare Einzelschritte, kein horizontaler Überlauf, unveränderte gespeicherte Datensätze und Offline-Neustart. [Screenshots und Browserbericht](compact-batches/). Chromium-Simulation; kein echter iPhone-/Safari-Test.
