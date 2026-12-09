# Einsatzplan

Webseite zum Auswerten eines Einsatzplan-PDFs (Gantt-Export aus der Zeitwirtschaft):
Mitarbeiter nach Firma und Bereich (Pult, Klemmkasten, Aufbau, Verdrahtung, Eigenes Personal),
Anwesenheit pro Tag, Urlaub und Abwesenheiten, Bearbeiten von Hand und Urlaubslisten zum Ausdrucken.

## Datenschutz

Die Seite enthält **keine Mitarbeiterdaten**. Das PDF wird direkt im Browser gelesen
(mit [pdf.js](https://mozilla.github.io/pdf.js/), liegt unter `vendor/`) und nur im
`localStorage` des eigenen Browsers gespeichert. Es wird nichts an einen Server geschickt.
Über „Export“ / „Import“ lässt sich ein Stand als Datei auf ein anderes Gerät mitnehmen,
„Alle Daten aus diesem Browser löschen“ (unten auf der Seite) entfernt alles wieder.

**Keine PDFs oder Export-Dateien in dieses Repository legen** – es ist öffentlich.

## Benutzung

1. Seite öffnen, PDF hineinziehen oder „Neue PDF laden“.
2. Unter **Firmen** pro Firma den Standard-Bereich festlegen; einzelne Personen unter
   **Bereiche** per Drag & Drop verschieben. Die Zuteilung bleibt beim nächsten PDF erhalten.
3. Filtern nach Firma, Bereich, Kalenderwoche und Status; Name anklicken für die Detailansicht.
4. „Urlaubsliste drucken“: ein Blatt pro Mitarbeiter (mit Unterschrift) oder Sammelliste.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche und Gestaltung |
| `app.js` | Filter, Bereiche, Kalender, Bearbeiten, Drucken, Speichern im Browser |
| `parser.js` | liest das PDF: Texte aus der Textebene, Balken über die Farben der gerenderten Seite |
| `vendor/` | pdf.js 4.10.38 (Legacy-Build, Apache-2.0) |

Lokal testen: im Repo-Ordner `npx vite --open /einsatzplan/` oder einen beliebigen
statischen Webserver starten (wegen der JavaScript-Module nicht per Doppelklick öffnen).
