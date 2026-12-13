# Aufgaben-Termine

Familienkalender und Aufgabenplaner in einer App. Grundlage ist die Analyse von 30 Familien-, Kalender- und Aufgaben-Apps ([ANALYSE.md](ANALYSE.md)). Aus jeder App wurden nur die Vorteile übernommen.

## Was die App kann

| Bereich | Funktionen |
|---|---|
| **Termine** | Eintragen mit Datum, Uhrzeit, Ende, ganztägig, Ort, Notiz, Personen, Wiederholung (täglich, wöchentlich, alle 2 Wochen, monatlich, jährlich, mit Enddatum), Erinnerung vorher. Schnelleingabe: „Zahnarzt morgen 15 Uhr“, „Fußball Freitag 17:30“, „Oma 24.12.“ |
| **Aufgaben über das Plus** | Wie oft: einmalig, täglich, wöchentlich, monatlich, alle X Tage/Wochen/Monate oder bestimmte Wochentage. Frist „bis Sonntag“ oder „bis zum 28.“. 12 Vorlagen (Müll, Spülmaschine, Bad …) |
| **Personen zuweisen** | Jeder für sich · Abwechselnd (automatische Rotation) · Einer reicht (gemeinsam) |
| **Tägliche Countdown-Erinnerung** | Jeden Tag zur gewählten Uhrzeit: „Hey Lea, du musst noch Bad putzen. Du hast noch 5 Tage Zeit.“ → 4 Tage → … → „Heute ist der letzte Tag!“ → „Schon 1 Tag überfällig!“. Wahlweise jeden Tag oder erst ab X Tagen vorher. Hört auf, sobald erledigt |
| **Heute** | Erinnerungen, heutige und morgige Termine, fällige Aufgaben mit Dringlichkeitsfarbe und Zeitbalken, Abhaken pro Person, Fortschrittsringe |
| **Kalender** | Monat (Punkte in Personenfarbe), Woche, Liste der nächsten 30 Tage; Termine und Aufgaben-Fristen zusammen |
| **Familie** | Personen mit Farbe, Bild und Rolle (Elternteil/Kind), Punkte, Level, Serien 🔥, Wochen-Rangliste, Belohnungen einlösen, Eltern-Bestätigung |
| **Sonstiges** | Hell/Dunkel, offline nutzbar, als App installierbar, Export als .ics, Datensicherung als Datei, keine Werbung, kein Konto nötig |

## Gemeinsam nutzen (live auf allen Handys)

Trägt deine Frau einen Termin ein oder hakt eine Aufgabe ab, siehst du es sofort, ohne neu zu laden, und bekommst einen Hinweis wie „📅 Anna hat einen Termin eingetragen: Kinderarzt · Mo, 14.12. 18:00“. Ohne Internet arbeitet die App weiter und gleicht später ab.

So geht's in der App: *Familie → Anmelden* → *Familie gründen* → *Einladung schicken* (z. B. per WhatsApp). Wer den Link öffnet, legt ein Konto an und ist direkt in derselben Familie.

### Einrichtung (einmalig, ca. 5 Minuten)

Die App nutzt dasselbe Supabase-Projekt wie „Drei am Tag“ (Zugangsdaten in `config.js`). Die Tabellen beginnen mit `at_`, die beiden Apps stören sich nicht.

1. Auf [supabase.com](https://supabase.com) das Projekt öffnen → links *SQL Editor* → *New query* → den kompletten Inhalt von `supabase.sql` einfügen → *Run*. Es muss „Success“ erscheinen. (Mehrfaches Ausführen schadet nicht.)
2. *Authentication* → *URL Configuration* → *Redirect URLs*: `https://jonas777-hub.github.io/Claude/aufgaben-termine/` hinzufügen (für die Bestätigungs- und Passwort-Mails).
3. Fertig. Wer schon ein Konto von „Drei am Tag“ hat, kann sich mit demselben anmelden.

## Starten

Ohne Installation: im Ordner `aufgaben-termine` einen statischen Server starten (`npx serve .` oder `python3 -m http.server`) und die Adresse öffnen. Veröffentlicht wird der Ordner automatisch mit GitHub Pages unter `…/aufgaben-termine/`.

Auf dem Handy installieren:
- **iPhone:** in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Danach die App vom Home-Bildschirm öffnen und unter *Familie → Mitteilungen* erlauben (geht auf dem iPhone nur so, ab iOS 16.4).
- **Android:** in Chrome öffnen → „App installieren“.

## Ehrliche Grenzen dieser ersten Version

- **Erinnerungen** kommen, wenn die App geöffnet oder im Hintergrund aktiv ist. Mitteilungen bei komplett geschlossener App brauchen Web-Push über eine Supabase-Funktion. Das ist der nächste Schritt.
- Ändern zwei Personen **gleichzeitig denselben** Eintrag, gilt die letzte Änderung.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Aufbau und Design |
| `app.js` | Oberfläche |
| `logic.js` | Zeiträume, Rotation, Countdown, Schnelleingabe, ICS (ohne Oberfläche, testbar) |
| `cloud.js` | Gemeinsamer Stand: Anmelden, Familie, Abgleich, Live-Updates |
| `config.js` | Supabase-Zugangsdaten (öffentliche Werte) |
| `supabase.sql` | Datenbank: Tabellen, Regeln, Funktionen |
| `vendor/` | Supabase-Bibliothek (supabase-js) |
| `sw.js` | Offline-Cache, Klick auf Mitteilungen |
| `ANALYSE.md` | Analyse der 30 Apps |
