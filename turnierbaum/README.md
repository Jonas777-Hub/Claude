# Prediction Turnierbaum

Turnierbäume tippen: Voreinstellung wählen (z. B. **Darts-WM 2027**), alle Spiele sind schon drin.
Im Turnierbaum auf den oberen oder unteren Spieler klicken – der kommt eine Runde weiter.
So baut man sich den Baum bis zum Finale und sieht, wer in jeder Runde gegeneinander spielt.

## Reiter

| Reiter | Was es kann |
|---|---|
| **Spiele** | Alle Spiele einer Runde als Karten (gut am Handy), Filter „noch nicht getippt“ / „schon gespielt“, Spielersuche |
| **Prediction Turnierbaum** | Der ganze Baum mit Linien; Ansicht ganzer Baum, je Viertel („Obere Hälfte 1“ …), ab Achtelfinale, Halbfinale & Finale; Zoom, Spieler finden, Weg eines Spielers hervorheben |
| **Mein Tipp** | Dein Sieger, Finale, Halbfinale …, Trefferquote und Punkte gegen die echten Ergebnisse; Favoriten (Setzliste) oder zufällig ausfüllen, echte Ergebnisse übernehmen, Tipp per Link teilen |
| **Turniere** | Voreinstellungen, eigenes Turnier aus einer Namensliste (Freilose werden verteilt), beliebige Wikipedia-Seite mit Turnierbaum laden |

Mehrere Tipps pro Turnier über die Auswahl oben rechts („+ Neuer Tipp…“).

## Daten

- `presets.js`: Darts-WM 2027 (128 Spieler, Setzliste, Ergebnisse Stand 19.12.2026) aus Wikipedia (CC BY-SA 4.0).
- Beim Öffnen holt die App neue Ergebnisse direkt von Wikipedia (höchstens alle 15 Minuten, Knopf ↻ unter „Turniere“).
  Tipps mit Haken „Neue echte Ergebnisse automatisch eintragen“ übernehmen sie.
- Alles wird nur im Browser gespeichert (`localStorage`), kein Konto, kein Server.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche und Gestaltung |
| `app.js` | Reiter, Klicks, Speichern, Teilen, Wikipedia laden |
| `logic.js` | Baumlogik, Tipps, Auto-Ausfüllen, Wikipedia-Parser (getestet in `tests/turnierbaum.test.js`) |
| `presets.js` | Voreinstellungen |

Lokal testen: im Repo-Ordner `npx serve .` und `http://localhost:3000/turnierbaum/` öffnen.
Veröffentlicht wird über GitHub Pages unter `…/turnierbaum/`.
