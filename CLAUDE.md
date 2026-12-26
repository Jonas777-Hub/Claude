# Feste Regeln für dieses Projekt (vom Nutzer gewünscht)

- Preise immer echt recherchieren, mit Shop, Link und Datum. So lange suchen, bis etwas Belastbares da ist. Nie Preise erfinden.
- Findet sich kein echter Preis, den Posten klar als „geschätzt“ markieren. Aktionspreise zählen nicht, gerechnet wird mit dem Normalpreis.
- Am Ende jeder Aufgabe immer alle erstellten Dateien schicken, nicht nur die geänderten, dazu den Link zur Seite.
- Antworten kurz und in einfachem Deutsch. Der Nutzer will ohne Suchen sehen, was fertig ist.

Hausplan: `hausplan/haus.py` erzeugt daten.js, hausplan.dxf, hausplan.pdf und materialliste.xlsx. Shoppreise stehen in `hausplan/vergleich.py`.
Rundgang: `haus_innen.py` + `haus_moebel.py` (Blender) schreiben haus_*.json und licht_*.jpg, `raum.js` zeigt sie. Nach Änderungen am Grundriss neu rechnen.
Garten und Haus von außen: `garten.js` (Garten und Terrasse stehen in den Listen, bei Änderungen Mengen in `material.py` anpassen).
Hütte mit Sauna und Whirlpool zählen zum Budget (`material.py`).
Gerätehütte mit Mähroboter: `SCHUPPEN`, `WEG2` in `spaeter.py`. Steht links neben dem Haus (Ostseite), nie vor dem Haus. Zählt zum Budget.
Ideen in Klammern (Anbau, Pool): `hausplan/spaeter.py`, zählen nie in die Summe. Bauplatz ca. 600 m², Form 24 × 25 m angenommen.
LED-Bänder: `licht.py`. Antippen im Rundgang zeigt Preis und Shops: `dinge.py`, Namen kommen aus `N('…')` in den Blender-Dateien und `N_('…')` in `garten.js`. Neue Dinge immer mit bis zu 3 echten Angeboten eintragen.
Geplant wird das Grundhaus ohne Pool, der Pool ist nur einblendbar. Kein Kältebecken.
Kleiderschrank: gewählt ist der neue (früher Vorschlag B, `SCHRANK=2` bei ankleide_bild.py und haus_innen.py, Bereich `ank2`). Er ist Standard im Rundgang und Rundflug und zählt in den Listen (`PAX2`). Der alte (A) steht nur noch als Bild auf der Seite. Das Licht vom Obergeschoss (`dg`) immer mit `SCHRANK=2` rechnen, sonst liegen Schatten vom alten Schrank auf den Wänden.
Farblicht im Bad: eigene Lichtkarte `licht_dg_farbe.jpg`, die Farbe rechnet `raum.js` dazu.
Weg, Zaun, Tor: Lage in `spaeter.py`. Außenlicht: `AUSSEN` in `licht.py`.
Rundflug: Wegpunkte in `flug.js`, nach Änderungen am Grundriss oder an Möbeln prüfen, dass der Weg frei ist.

# Schneller rechnen (mit dem Nutzer abgemacht)

- Licht nur neu rechnen, wenn sich im Haus etwas ändert, und nur die betroffenen Bereiche. Garten, Hütte, Zaun, Außenlicht, Texte und Preise brauchen kein neues Licht.
- Erst eine schnelle Vorschau zeigen (`haus_innen.py` mit 1100 8), Rückmeldung abwarten, dann einmal in voller Qualität (2048 56) rechnen.
- Erdgeschoss: eine Lichtkarte je Raum (`eg_kueche`, `eg_speis`, `eg_wc`, `eg_essen`, `eg_wohnen`, `eg_diele`, Liste `EG_` in `haus_innen.py`, `BEREICHE` in `raum.js`). Nur den geänderten Raum rechnen, z. B. `nur=eg_kueche`. Das Obergeschoss bei der nächsten Änderung dort genauso aufteilen.

# Kauflinks (vom Nutzer gewünscht)

- Jeder Link muss genau zum Produkt führen, nie auf eine Übersicht oder Suche. `direkt()` in `vergleich.py` wirft Übersichten weg, der erste Eintrag in `dinge.py` ist immer das geplante Produkt.
- Kleiderschrank: `schrank.py` rechnet Zuschnitt und Höhen und schreibt `kaufliste_kleiderschrank.pdf`. Die Maße gehören zu `ankleide_bild.py`, bei Änderungen dort hier nachziehen und `plan_schrank_1.jpg`, `plan_schrank_2.jpg` neu aus dem PDF machen (Seite 2 und 3).
