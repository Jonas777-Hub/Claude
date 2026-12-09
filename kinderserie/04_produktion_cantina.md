# Teil 4 – Produktion mit Cantina (KI-Pipeline)

> Ich kenne den genauen Funktionsumfang eurer Cantina-Version nicht. Der Ablauf ist deshalb so gebaut, dass er mit jedem KI-Tool funktioniert, das Figuren-Referenzen, Bild-zu-Video und Stimmen kann. Wo Cantina etwas nicht kann, ergänzt ihr es mit dem genannten Zusatz-Tool.

## 4.1 Die goldene Regel: Konsistenz schlägt alles
Der Hauptgrund, warum KI-Kinderserien floppen: **Die Figur sieht in jeder Szene anders aus.** Kinder merken das sofort, YouTube stuft es als „Low Quality“ ein. Deshalb:

1. **Zuerst die Figuren festnageln**, dann erst Szenen.
2. **Immer mit Referenzbildern arbeiten** (Bild → Video), nie nur mit Text-Prompts.
3. **Wenige feste Orte** (5 Sets) wiederverwenden.
4. **Feste Bausteine** (Intro, Ruf, Verwandlung, Wetter-Ende) nur einmal produzieren.

## 4.2 Schritt 1 – Style Bible (1 Tag)
Diesen Stil-Block an **jeden** Prompt anhängen:

```
STYLE: soft 3D animated children's series, rounded shapes, no sharp edges,
pastel green meadow, sky blue, warm yellow, red accents, soft global illumination,
gentle depth of field, clean simple backgrounds, toddler-friendly, high contrast
between characters and background, 16:9, smooth slow camera
```

Verbotsliste (Negativ-Prompt, falls das Tool es kann):
```
no scary faces, no sharp teeth, no dark horror lighting, no text, no logos,
no realistic animals, no extra limbs, no deformed hands, no flicker
```

## 4.3 Schritt 2 – Figuren-Referenzblätter (1–2 Tage)
Für jede Figur ein **Model Sheet** erzeugen: Vorderansicht, Seite, Rücken, 3 Gesichtsausdrücke (froh, traurig, wütend). Das beste Ergebnis speichern und **nie wieder ändern**.

**Pina:**
```
Character sheet, Pina, a 4-year-old cute hedgehog girl, round light-brown face,
big dark shiny eyes, soft rounded quills like a fluffy round hairstyle (not spiky),
small pink nose, yellow simple dress, bright red rubber boots,
front view, side view, back view, happy / sad / angry expressions, white background
+ STYLE
```

**Lumo:**
```
Character sheet, Lumo, a small fluffy white cloud the size of a toddler,
two simple black dot eyes, tiny smiling mouth, floats slightly above ground,
soft glowing edges, variations: sunny (golden rays), rainy (light drizzle, blue-grey),
stormy (dark grey with tiny yellow lightning), foggy (semi-transparent), rainbow,
white background + STYLE
```

**Papa Bruno:**
```
Character sheet, Bruno, adult hedgehog father, round glasses, green knitted sweater,
holding a coffee mug, kind tired smile, slightly chubby, soft rounded quills,
front / side / back, white background + STYLE
```

**Fips:**
```
Character sheet, Fips, a 5-year-old cheerful green frog boy, blue overalls,
oversized red-and-white striped beanie, big grin, energetic pose,
front / side / back, white background + STYLE
```

**Mama Hanne:**
```
Character sheet, Hanne, adult hedgehog mother, denim overalls, yellow headband,
tool belt with wrench, confident friendly smile, front / side / back,
white background + STYLE
```

→ In Cantina jede Figur als **festen Charakter** anlegen (falls die Funktion da ist) und diese Blätter als Referenz hinterlegen.

## 4.4 Schritt 3 – Sets (1 Tag)
Je 1 Masterbild für: Pinas Zimmer (Tag + Nacht), Küche/Wohnzimmer, Wiese mit Apfelbaum, Teich, Mamas Werkstatt, Hügel mit Himmelblick.

## 4.5 Schritt 4 – Szenen generieren
**Workflow pro Einstellung:**
1. Standbild erzeugen: Set-Masterbild + Figuren-Referenz + Szenenbeschreibung
2. Standbild prüfen (Figur korrekt? Stiefel rot? Stacheln rund?)
3. Standbild → Video (5–10 Sek.), Bewegung kurz und einfach beschreiben
4. Pro Einstellung 3–4 Varianten, beste nehmen

**Prompt-Vorlage:**
```
[SHOT]: medium shot / close-up / wide shot
[CHARACTERS]: Pina (ref), Lumo (ref, state: stormy)
[SET]: Pina's bedroom, daytime (ref)
[ACTION]: Pina stamps her foot angrily, Lumo turns dark grey and rumbles with tiny lightning
[CAMERA]: static, slight slow push-in
+ STYLE
```

**Tipps aus der Praxis:**
- Eine Aktion pro Clip. Komplexe Handlungen in 2–3 Clips aufteilen.
- Lippensynchron ist der schwierigste Teil → viele Dialoge **aus dem Off** oder in Halbtotalen, Lumo spricht ohnehin nicht (Vorteil des Konzepts).
- Lumos Verwandlung: Startbild „Lumo normal“, Endbild „Lumo als Leiter“ → Tool mit Start-/Endbild-Funktion nutzen.

## 4.6 Schritt 5 – Stimmen
- **Pina:** Kinderstimme. Wichtig: Wer eine echte Kinderstimme aufnimmt, braucht die schriftliche Einwilligung der Eltern und beim Kinderdarsteller-Einsatz die Regeln des Jugendarbeitsschutzes. Alternative: erwachsene Sprecherin mit Kinderstimme (Standard in der Branche) oder lizenzierte KI-Stimme.
- **Lumo:** eigene Aufnahme „Lumo!“ in 6 Varianten (froh, fragend, traurig, ängstlich, verlegen, jubelnd) + „Plopp“ – einmal aufnehmen, für immer nutzen.
- **Papa, Mama, Fips:** Sprecher oder KI-Stimmen (z. B. ElevenLabs) – **gleiche Stimme in allen Folgen**.
- **Synchronisation:** Dialoge pro Sprache neu vertonen. Weil Lumo nicht spricht und Sätze kurz sind, ist das günstig.

## 4.7 Schritt 6 – Musik
- Titelsong + 5 Lieder. Text steht in Teil 2 und 3.
- KI-Musik (z. B. Suno/Udio): **nur mit kostenpflichtigem Plan** erlaubt die kommerzielle Nutzung – Nutzungsbedingungen vor dem Upload prüfen und Screenshot ablegen.
- Besser für die Marke: Melodie von einem echten Musiker einspielen lassen (Fiverr/lokal, 50–300 € pro Lied). Dann gehört sie euch, ist bei GEMA/Spotify sauber verwertbar und rechtlich viel stärker geschützt.
- Tempo: 100–120 BPM, Dur, einfache Melodie, Refrain mindestens 3× wiederholen.

## 4.8 Schritt 7 – Schnitt (CapCut / DaVinci Resolve)
- Tempo: 8–12 Schnitte pro Minute (Zielgruppe 3–6)
- Lautheit: −14 LUFS (YouTube-Standard), Kinderstimmen nicht schrill
- Keine schnellen Blitzlichter (Epilepsie-Schutz)
- Abspann: 5 Sek. Endcard (nächste Folge / Playlist)
- Export: 1080p (besser 4K für Fernseher), 16:9; Shorts separat in 9:16

## 4.9 Aufwand und Kosten (Schätzung)

| Posten | Zeit | Kosten |
|---|---|---|
| Style + Figuren + Sets | 3–4 Tage | inkl. Tool-Abo |
| Pro Folge (4 Min, ~35 Einstellungen à 3–4 Versuche) | 2–4 Tage | 20–80 € Credits je nach Tool |
| Stimmen | 1–2 Tage gesamt | 0–500 € |
| 6 Lieder | 1 Woche | 0–1.800 € |
| Schnitt pro Folge | 0,5–1 Tag | – |
| **Staffel 1 gesamt** | **4–6 Wochen** (1 Person) | **ca. 300–2.500 €** |

## 4.10 Qualitäts-Checkliste vor jedem Upload
- [ ] Pina hat in jeder Szene rote Stiefel und runde Stacheln
- [ ] Lumo hat immer genau 2 Punktaugen
- [ ] Keine verzerrten Hände, keine zusätzlichen Finger
- [ ] Kein Flackern, keine Morph-Artefakte
- [ ] Keine gruseligen Bilder (Folge 2: Schatten nur leicht unheimlich!)
- [ ] Ton gleichmäßig laut, Stimmen verständlich
- [ ] Lernziel ist klar erkennbar
