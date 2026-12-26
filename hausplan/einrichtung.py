"""Einrichtung: Raum, Was, Groesse (passend zum Plan), Anzahl, Preis guenstig, Preis mittel, zum Einzug noetig"""
import vergleich
LISTE=[
 ('Wohnen','Ecksofa mit Liege links und zwei Plätzen rechts','252 × 164 cm',1,899,1700,1),('Wohnen','Beistelltisch','45 cm rund',1,13,60,0),('Wohnen','TV-Möbel','170 × 40 cm',1,90,280,0),('Wohnen','Fernseher','75 Zoll',1,799,1450,0),('Wohnen','Wandhalter für den Fernseher','bis 75 Zoll',1,30,90,0),('Wohnen','Polster und Kissen für das Sitzfenster','160 × 50 cm',1,80,220,0),('Wohnen','Teppich','160 × 230 cm',1,70,220,0),('Wohnen','Vorhänge mit Stange','für 2 Fenster',2,45,120,0),
 ('Essen','Esstisch','180 × 90 cm',1,180,600,1),('Essen','Stühle','6 Stück passen an den Tisch',6,40,110,1),('Essen','Vorhang oder Plissee Terrassentür','240 × 225 cm',1,70,230,0),
 ('Küche','Töpfe, Pfannen, Geschirr, Besteck','Grundausstattung',1,200,450,1),('Küche','Wasserkocher, Toaster, Kaffeemaschine','',1,90,300,1),('Küche','Mülleimer mit Trennung','für den Unterschrank',1,35,100,1),
 ('Speisekammer','Regale über zwei Wände','126 und 80 cm breit, 40 cm tief, bis unter die Decke',1,305,420,1),('Speisekammer','Körbe und Vorratsdosen','',1,40,90,0),
 ('Gäste-WC','Spiegel','40 × 60 cm',1,20,70,1),('Gäste-WC','Papierhalter, Bürste, Handtuchhaken','',1,25,70,1),
 ('Diele','Garderobenschrank','bis 130 cm breit, 40 cm tief',1,180,480,1),('Diele','Schuhschrank, schmal','18 bis 25 cm tief',1,60,150,0),('Diele','Spiegel','40 × 140 cm',1,30,90,0),('Diele','Fußmatte','innen und außen',2,15,35,1),
 ('Schlafzimmer','Doppelbett mit Lattenrost','Matratze 180 × 200 cm',1,250,750,1),('Schlafzimmer','Matratzen','90 × 200 cm',2,150,380,1),('Schlafzimmer','Decken, Kissen, Bettwäsche','für 2 Personen',2,70,170,1),('Schlafzimmer','Nachttische','40 cm breit',2,30,90,0),('Schlafzimmer','Fernseher','43 Zoll, an der Wand gegenüber vom Bett',1,349,550,0),('Schlafzimmer','Wandhalter für den Fernseher','schwenkbar',1,30,70,0),('Schlafzimmer','Rollo oder Vorhang','140 × 130 cm',1,40,110,1),
 ('Ankleide','Kleiderschrank','beide Seiten: 250 cm für sie, 259 cm für ihn unter der Schräge',1,350,1400,1),('Ankleide','Kisten oben im Schrank','bis 44 cm breit, 24 cm hoch',5,12,25,0),
 ('Bastelzimmer','Werkbank','159 cm breit, unter dem Fenster',1,75,240,1),('Bastelzimmer','Stuhl','',1,45,150,0),('Bastelzimmer','Regal für Werkzeug und Material','bis 120 cm breit, 27 cm tief',1,26,120,0),
 ('Bad','Waschtisch mit Schubladen, weiß','120 cm breit',1,419,770,1),('Bad','Spiegel mit Lichtrahmen','120 × 60 cm',1,129,343,1),('Bad','Handtücher, Badematte, Halter','',1,80,190,1),('Bad','Sichtschutz am Fenster','80 × 130 cm',1,20,70,1),
 ('Flur mit Arbeitsplatz','Schreibtisch','bis 160 × 60 cm',1,90,300,0),('Flur mit Arbeitsplatz','Bürostuhl','',1,80,240,0),('Flur mit Arbeitsplatz','Regal','niedrig, unter der Schräge',1,50,150,0),
 ('Hauswirtschaft, Technik','Waschmaschine','60 × 60 cm',1,380,650,1),('Hauswirtschaft, Technik','Wärmepumpentrockner','60 × 60 cm, neben der Waschmaschine',1,420,700,0),('Hauswirtschaft, Technik','Arbeitsplatte über den Geräten und Wäschekorb','',1,50,90,0),
 ('Dachfenster','Verdunkelung innen','78 × 118 cm, 3 Schlafräume',3,60,110,0),
 ('Terrasse und Garage','Gartentisch mit 6 Stühlen','200 × 75 cm',1,643,1100,0),('Terrasse und Garage','Außenküche mit Gasgrill','292 × 61 cm',1,1000,2500,0),('Terrasse und Garage','Lounge-Ecke mit Tisch','',1,630,1250,0),('Terrasse und Garage','Feuerschale','80 cm',1,65,190,0),('Terrasse und Garage','Gartenbank','150 cm',1,180,250,0),('Terrasse und Garage','Garagenregal','',1,60,150,0),
 ('Fürs ganze Haus','Staubsauger, Putzsachen, Wäscheständer','',1,180,400,1),('Fürs ganze Haus','Kleinteile, Schrauben, Lieferung','rund 5 % der Möbel',1,300,700,1)]
LISTE=vergleich.einr(LISTE)
