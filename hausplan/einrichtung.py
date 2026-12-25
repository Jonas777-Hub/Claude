"""Einrichtung: Raum, Was, Groesse (passend zum Plan), Anzahl, Preis guenstig, Preis mittel, zum Einzug noetig"""
import vergleich
LISTE=[
 ('Wohnen','Sofa, 2 bis 3 Sitze','höchstens 195 cm breit, 90 cm tief',1,450,1100,1),('Wohnen','Couchtisch','80 × 60 cm',1,50,160,0),('Wohnen','TV-Möbel','170 × 40 cm',1,90,280,0),('Wohnen','Fernseher','55 Zoll',1,380,750,0),('Wohnen','Sideboard an der Wand','bis 190 cm breit, 32 cm tief',1,130,380,0),('Wohnen','Polster und Kissen für das Sitzfenster','160 × 50 cm',1,80,220,0),('Wohnen','Teppich','160 × 230 cm',1,70,220,0),('Wohnen','Vorhänge mit Stange','für 2 Fenster',2,45,120,0),
 ('Essen','Esstisch','180 × 90 cm',1,180,600,1),('Essen','Stühle','6 Stück passen an den Tisch',6,40,110,1),('Essen','Vorhang oder Plissee Terrassentür','240 × 225 cm',1,70,230,0),
 ('Küche','Töpfe, Pfannen, Geschirr, Besteck','Grundausstattung',1,200,450,1),('Küche','Wasserkocher, Toaster, Kaffeemaschine','',1,90,300,1),('Küche','Mülleimer mit Trennung','für den Unterschrank',1,35,100,1),
 ('Speisekammer','Regal über die ganze Wand','125 cm breit, 36 cm tief, 210 cm hoch',1,60,160,1),('Speisekammer','Körbe und Vorratsdosen','',1,40,90,0),
 ('Gäste-WC','Spiegel','40 × 60 cm',1,20,70,1),('Gäste-WC','Papierhalter, Bürste, Handtuchhaken','',1,25,70,1),
 ('Diele','Garderobenschrank','bis 148 cm breit, 40 cm tief',1,180,480,1),('Diele','Schuhschrank, schmal','18 bis 25 cm tief',1,60,150,0),('Diele','Spiegel','40 × 140 cm',1,30,90,0),('Diele','Fußmatte','innen und außen',2,15,35,1),
 ('Schlafzimmer','Doppelbett mit Lattenrost','Matratze 180 × 200 cm',1,250,750,1),('Schlafzimmer','Matratzen','90 × 200 cm',2,150,380,1),('Schlafzimmer','Decken, Kissen, Bettwäsche','für 2 Personen',2,70,170,1),('Schlafzimmer','Nachttische','40 cm breit',2,30,90,0),('Schlafzimmer','Rollo oder Vorhang','140 × 130 cm',1,40,110,1),
 ('Ankleide','Kleiderschrank','250 cm breit, 60 cm tief, 236 cm hoch',1,350,1400,1),('Ankleide','Kisten oben im Schrank','bis 44 cm breit, 24 cm hoch',5,12,25,0),('Ankleide','Niedriges Regal unter der Schräge','190 cm breit, 39 cm tief, höchstens 150 cm hoch',1,150,480,0),('Ankleide','Spiegel, groß','65 × 150 cm',1,40,120,0),
 ('Kinder-/Gästezimmer','Bett mit Lattenrost und Matratze','90 × 200 cm',1,250,550,1),('Kinder-/Gästezimmer','Decke, Kissen, Bettwäsche','',1,60,140,1),('Kinder-/Gästezimmer','Kleiderschrank','bis 118 cm breit, 60 cm tief',1,160,420,1),('Kinder-/Gästezimmer','Schreibtisch','130 × 60 cm',1,70,240,0),('Kinder-/Gästezimmer','Stuhl','',1,45,150,0),('Kinder-/Gästezimmer','Rollo oder Vorhang','140 × 130 cm',1,40,110,1),
 ('Bad','Waschtisch-Unterschrank','bis 95 cm breit, 46 cm tief',1,120,350,0),('Bad','Spiegelschrank mit Licht','80 cm breit',1,90,260,1),('Bad','Handtücher, Badematte, Halter','',1,80,190,1),('Bad','Sichtschutz am Fenster','80 × 130 cm',1,20,70,1),
 ('Flur mit Arbeitsplatz','Schreibtisch','bis 160 × 60 cm',1,90,300,0),('Flur mit Arbeitsplatz','Bürostuhl','',1,80,240,0),('Flur mit Arbeitsplatz','Regal','niedrig, unter der Schräge',1,50,150,0),
 ('Technik, Waschmaschine','Waschmaschine','60 × 60 cm',1,380,650,1),('Technik, Waschmaschine','Wärmepumpentrockner','60 × 60 cm, auf die Waschmaschine',1,420,700,0),('Technik, Waschmaschine','Verbindungsrahmen und Wäschekorb','',1,50,90,0),
 ('Dachfenster','Verdunkelung innen','78 × 118 cm, 3 Schlafräume',3,60,110,0),
 ('Terrasse und Garage','Gartentisch mit 4 Stühlen','',1,220,650,0),('Terrasse und Garage','Garagenregal','',1,60,150,0),
 ('Fürs ganze Haus','Staubsauger, Putzsachen, Wäscheständer','',1,180,400,1),('Fürs ganze Haus','Kleinteile, Schrauben, Lieferung','rund 5 % der Möbel',1,300,700,1)]
LISTE=vergleich.einr(LISTE)
