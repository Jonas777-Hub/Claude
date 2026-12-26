"""Ideen in Klammern: gezeichnet, aber nicht im Hauspreis. Lage in Metern wie in haus.py.
Zeile: Gruppe, Was, Preis zusammen, Produkt, [(Shop, Preis, Link, Hinweis)]"""
POOL=(10.2,-6.7,17.2,-3.2); DECK=(9.5,-7.3,17.9,-2.3); HUETTE=(15.4,-10.5,19.4,-7.5); EIS=(14.45,-8.7,.5); ANBAU=(9.5,0,14.5,5.6); TUER=(4.6,5.5)
WFL_ANBAU=24
WHIRL=(HUETTE[0]+.1,HUETTE[1]+.1,HUETTE[0]+1.5,HUETTE[1]+2.0)               # Huette mit Sauna und Whirlpool ist im Budget
LAGE=dict(whirl=WHIRL,pool=POOL,deck=DECK,huette=HUETTE,eis=EIS,anbau=ANBAU,tuer=TUER)
LISTE=[
 ('Kältebecken','Holzbecken mit Deckel und Treppe, rund 1 m',799,'Fichte, 400 bis 600 Liter',[('KonradSpa24',799,'https://konradspa24.de/produkt/fichtenholz-tauchbecken-tauchfass-saunabecken-kaltwasserbecken-eisbad/','ab 779 €'),('Mato, Thermoholz',1749,'https://www.shop-mato.de/produkt/tauchbecken-thermoholz/','hält länger')]),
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
