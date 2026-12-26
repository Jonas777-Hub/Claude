"""Indirektes Licht im ganzen Haus. VOUTE: Lichtleiste an der Wand, leuchtet nach oben an die Decke.
Geschoss, Richtung der Wand, Lage der Wand, von, bis, Hoehe ueber Boden, Seite zum Raum, dazu 'blau' fuer das farbige Licht im Bad"""
X0,X1,Y0,Y1,M0,M1=.365,9.135,.365,7.135,4.265,4.44; O,K=2.36,1.48           # oben unter der Decke, Kniestock unter der Schraege
VOUTE=[
 ('EG','x',M0,4.665,X1,O,-1),('EG','y',X1,Y0,M0,O,-1),('EG','y',4.665,2.25,M0,O,1),                     # Wohnen
 ('EG','x',M0,X0,4.55,O,-1),('EG','y',X0,Y0,M0,O,1),('EG','y',4.55,2.25,M0,O,-1),                       # Essen
 ('EG','y',X0,M1,Y1,O,1),('EG','x',Y1,X0,2.765,O,-1),('EG','y',2.765,M1,Y1,O,-1),                       # Kueche
 ('EG','x',M1,2.88,4.18,O,1),('EG','x',Y1,2.88,4.18,O,-1),('EG','y',2.88,5.835,Y1,O,1),                 # Speis, WC
 ('EG','x',Y1,4.295,X1,O,-1),('EG','y',X1,M1,Y1,O,-1),('EG','y',4.295,M1,Y1,O,1),                       # Diele
 ('DG','x',Y0,X0,3.72,K,1),('DG','x',M0,X0,3.72,O,-1),('DG','x',Y0,6.55,X1,K,1),('DG','x',M0,5.015,X1,O,-1),  # Schlafen, Basteln
 ('DG','x',Y1,X0,2.2,K,-1,'blau'),('DG','y',3.5,4.93,5.55,O,-1,'blau'),('DG','x',Y1,3.615,7.0,K,-1),('DG','x',M1,4.6,6.9,O,1),('DG','y',3.835,2.865,M0,O,1)]  # Bad, Flur, Vorraum
STREIFEN=[('Treppe, unter jeder Stufe',13.3),('Küche, unter den Schränken und am Sockel',5.0),('Speisekammer, an den Regalen',4.4),('Wohnen, hinter Fernseher und TV-Möbel',6.7),('Schlafzimmer, unter dem Bett',5.8),('Bad, Dusche, Wanne, Waschtisch, WC',10.0),('Terrasse, Dach und Stufe',21.0),('Hütte',6.0)]
M_VOUTE=sum(v[4]-v[3] for v in VOUTE); M_STREIFEN=sum(s[1] for s in STREIFEN); METER=M_VOUTE+M_STREIFEN
