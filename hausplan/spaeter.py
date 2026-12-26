"""Ideen in Klammern: gezeichnet, aber nicht im Hauspreis. Lage in Metern wie in haus.py.
Zeile: Gruppe, Was, Preis zusammen, Produkt, [(Shop, Preis, Link, Hinweis)]"""
POOL=(10.2,-6.7,17.2,-3.2); DECK=(9.5,-7.3,17.9,-2.3); HUETTE=(15.4,-10.5,19.4,-7.5); ANBAU=(9.5,0,14.5,5.6); TUER=(4.6,5.5)
WFL_ANBAU=24
# Weg von der Terrasse zur Huette: Mittellinie, 1,20 m breit, laeuft suedlich am Platz fuer den Pool vorbei. Zaun: ganze Grenze ohne Garage, Zufahrt offen, Tor am Hausweg
WEG=[(6.9,-4.25),(7.55,-5.15),(8.75,-6.35),(10.3,-7.45),(12.2,-8.0),(13.6,-7.85),(14.7,-7.32),(15.6,-6.92),(16.55,-6.9)]; WEGB=1.2
TOR=(6.05,7.05); ZUFAHRT=(-3.3,-.3); ZAUNH=.8
# Geraetehuette links neben dem Haus (von der Strasse gesehen), hinter der Hausfront. Pflasterweg vom Gartentor, Klappe fuer den Maehroboter zum Rasen
SCHUPPEN=(16.0,4.4,18.5,7.4); STUER=(5.1,6.69); KLAPPE=(4.75,5.35)
WEG2=[(7.2,10.0),(9.2,9.7),(11.2,8.9),(13.2,7.5),(14.7,6.5),(15.4,6.0)]
WHIRL=(HUETTE[0]+.1,HUETTE[1]+.1,HUETTE[0]+1.5,HUETTE[1]+2.0)               # Huette mit Sauna und Whirlpool ist im Budget
LAGE=dict(weg2=WEG2,schuppen=SCHUPPEN,stuer=STUER,klappe=KLAPPE,whirl=WHIRL,weg=WEG,wegb=WEGB,tor=TOR,zufahrt=ZUFAHRT,zaunh=ZAUNH,pool=POOL,deck=DECK,huette=HUETTE,anbau=ANBAU,tuer=TUER)
LISTE=[
 ('Pool','Becken 7 × 3,5 m, 1,50 m tief, mit Filter',2399,'Stahlwand, zum Einlassen in den Boden',[('Planet Pool',2399,'https://www.planet-pool.de/stahlwandpool-oval-exklusiv-700x350x150-cm-stahl-0-8-mm-weiss-folie-0-6-mm-blau-einhaengebiese/501010248VS',''),('OBI, Summer Fun Florida',3399,'https://www.obi.de/p/6712970/summer-fun-stahlwand-pool-set-florida-einbaubecken-ovalf-700x350x150cm','zuletzt für 2.529 €')]),
 ('Pool','Grube, Betonboden und Stützwände',4500,'geschätzt, mit viel Eigenleistung',[]),
 ('Pool','Holzdeck rundherum, 20 m²',1100,'geschätzt, 55 € je m² wie bei der Terrasse',[]),
 ('Pool','Abdeckung, Leitungen und Strom',900,'geschätzt',[]),
 ('Anbau vorbereiten','Sturz über der späteren Tür, Leerrohre und Heizkreis',900,'geschätzt, das muss gleich beim Bau mit rein',[]),
 ('Anbau','Ein Raum mit 24 m², Flachdach, 5,00 × 5,60 m außen',WFL_ANBAU*3000,'geschätzt mit 3.000 € je m², üblich sind 2.300 bis 4.100 €',[('Plan7Architekt, Ratgeber',3000,'https://plan7architekt.com/i/einfamilienhaus-anbau-kosten-im-ueberblick-ai55-tz5/','Preis je m², Mittelwert der Spanne grob gerundet')])]
def summen():
    s={}
    for r in LISTE: s[r[0]]=s.get(r[0],0)+r[2]
    return s
