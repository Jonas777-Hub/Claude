"""Materialliste: Mengen aus der Geometrie in haus.py, Preise sind Richtwerte inkl. MwSt.
Zeile: Gewerk, Position, Menge, Einheit, Material je Einheit, Handwerker je Einheit, selbst?, Hinweis"""
import math
def liste(h):
    c=math.ceil; cos=math.cos(math.radians(h.NEIG)); F=h.B*h.T; U=2*(h.B+h.T)
    ring=(F-(h.X1-h.X0)*(h.Y1-h.Y0))/h.AW
    oa=lambda g:sum((o[3]-o[2])*(o[5]-o[4]) for o in h.OPEN if o[0]==g); iy=h.Y1-h.Y0
    giebel=iy*h.KNIE+(iy/2)**2*h.TAN; trauf=h.B*(h.KNIE-h.AW*h.TAN/2)
    aw=ring*h.H_EG-oa('EG')+2*giebel+2*trauf-oa('DG')
    def iw(d):
        a=0
        for q in h.WALLS:
            l=max(q[3]-q[1],q[4]-q[2]); dick=min(q[3]-q[1],q[4]-q[2])
            if abs(dick-d)<.001: a+=l*h.H_EG-sum((t[1]-t[0])*2.05 for t in q[5])-sum((t[1]-t[0])*(t[3]-t[2]) for t in (q[6] if len(q)>6 else []))
        return a
    i17,i11=iw(h.TW),iw(h.IW); st=(h.ST['x1']-h.ST['x0'])*(h.ST['y1']-h.ST['y0'])
    dach=2*(h.T/2+h.UEB)/cos*(h.B+.6); k=(h.H_EG-h.KNIE)/h.TAN; bi=h.X1-h.X0
    gk=(iy-2*k)*bi+2*k/cos*bi; decke=F-st
    innen_aw=2*(bi+iy)*h.H_EG-oa('EG')+2*giebel+2*bi*h.KNIE-oa('DG'); putz=innen_aw+2*(i17+i11)
    roh={r[1]:sum((c_-a_)*(d_-b_) for a_,b_,c_,d_ in h.rechtecke(r))-(st if r[1].startswith('Diele') else st*(r[4]-h.ST['x0'])/(h.ST['x1']-h.ST['x0']) if r[1].startswith('Flur') else 0) for r in h.ROOMS}
    fl=sum(v for n,v in roh.items() if n in('Küche','Speisekammer','Gäste-WC','Diele','Bad','Hauswirtschaft, Technik')); ges=sum(roh.values()); bel=ges-fl
    tueren=sum(d[3]!=0 for q in h.WALLS for d in q[5]); schiebe=sum(d[3]==0 for q in h.WALLS for d in q[5]); gl=h.T-h.GY0; gb=-h.GX; gf=gl*gb; gw=(gl+2*gb)*(h.GH+.1)-2.5*2.2-.9*2.1
    beton=F*.25*1.03; fass=U*h.H_EG+2*(h.T*(h.KNIE+.35)+(h.T/2)**2*h.TAN)+2*h.B*1.6-oa('EG')-oa('DG')
    R=[]
    def a(g,p,m,e,mat,lo,s=False,t=''): R.append([g,p,int(c(m-1e-6)) if e in('Stück','m²','m','kg','Sack') else round(m,1),e,mat,lo,s,t])
    g='Erdarbeiten'; a(g,'Baustelle einrichten, Kran, WC',1,'pauschal',0,4500); a(g,'Aushub mit Bagger',(11.5*9.5+4.5*8)*.6,'m³',0,28,t='60 cm tief, ohne Fels und Grundwasser')
    a(g,'Erde abfahren',45,'m³',0,30); a(g,'Frostschutzkies',(11.5*9.5+4.5*8)*.3,'m³',35,15); a(g,'Abwasserrohre KG 110/125',35,'m',14,35)
    a(g,'Fundamenterder',U+12,'m',6,8); a(g,'Mehrsparten-Hauseinführung',1,'Stück',650,300); a(g,'Regenwasser-Versickerung',1,'pauschal',1800,1800,t='hängt vom Boden ab')
    g='Bodenplatte'; a(g,'Dämmplatten XPS 12 cm',F*1.05,'m²',28,8); a(g,'Folie',F*1.15,'m²',1.5,1.5); a(g,'Beton C25/30, 25 cm',beton,'m³',231,60,t='Listenpreis'); a(g,'Betonstahl, Matten und Stäbe',F*22,'kg',1.7,1,t='endgültig nach Statik'); a(g,'Randschalung',U,'m',12,18); a(g,'Abdichtung Bitumenbahn',F*1.1,'m²',10,12)
    g='Mauerwerk'; a(g,'Porenbeton 36,5 cm, Außenwände',aw*1.05,'m²',75,45,t='5 % Verschnitt'); a(g,'Kalksandstein oder Porenbeton 17,5 cm',i17*1.05,'m²',35,38); a(g,'Porenbeton 11,5 cm',i11*1.05,'m²',24,34); a(g,'Dünnbettmörtel 25 kg',(aw*4.4+i17*2.2+i11*1.5)/25,'Sack',14,0); a(g,'Kimmschicht und Sperrbahn',ring*2+20,'m',8,8)
    a(g,'Stürze über Fenstern und Türen',len(h.OPEN)+tueren+schiebe,'Stück',95,40); a(g,'Träger über der Küchenöffnung',1,'Stück',450,450,t='Größe nach Statik'); a(g,'Ringanker mit Beton und Stahl',U,'m',25,30)
    a(g,'Lieferung der Baustoffe',1,'pauschal',1200,0,t='Shoppreise gelten meist ohne Lieferung')
    g='Decke und Treppe'; a(g,'Fertigteil-Deckenplatten',decke,'m²',62,45); a(g,'Beton C25/30 auf die Decke',decke*.14,'m³',231,60); a(g,'Betonstahl Decke',decke*14,'kg',1.7,1); a(g,f'Holztreppe, {h.ST["n"]} Steigungen mit Geländer',1,'Stück',4500,1500)
    g='Dach'; a(g,'Konstruktionsholz (Sparren, Pfetten)',dach*.05,'m³',650,900); a(g,'Unterdeckbahn',dach*1.1,'m²',4,5); a(g,'Dachlatten und Konterlatten',dach*4.2,'m',1.6,1.6); a(g,'Betondachsteine',dach*1.05,'m²',24,28); a(g,'Firststeine mit Lüftungsband',h.B+.6,'m',35,25); a(g,'Ortgang',4*(h.T/2+h.UEB)/cos,'m',25,20); a(g,'Dachrinne',2*(h.B+.6),'m',22,25); a(g,'Fallrohre',9,'m',20,20); a(g,'Dachfenster 78 × 118 cm mit Eindeckrahmen',len(h.DFENSTER),'Stück',650,400); a(g,'Vordach am Eingang',1,'Stück',900,400); a(g,'Gerüst',U*6.8,'m²',0,11)
    g='Fenster und Türen'
    nm={'S':'Süd','N':'Nord','W':'West','E':'Ost'}
    for o in h.OPEN:
        b,hh=o[3]-o[2],o[5]-o[4]; m=f'{b:.2f} × {hh:.2f} m'.replace('.',','); ort=f'{o[0]} {nm[o[1]]}'
        if o[6]=='fenster': a(g,f'Fenster {m}, {ort}',1,'Stück',round(150+175*b*hh,-1),150,t='3-fach verglast, Kunststoff')
        elif o[6]=='schiebe': a(g,f'Hebe-Schiebetür {m}, {ort}',1,'Stück',3900,900)
        elif o[6]=='haustuer': a(g,f'Haustür {m}',1,'Stück',2600,500)
        else: a(g,'Brandschutztür zur Garage',1,'Stück',750,250)
    a(g,'Fensterbänke innen und außen',sum(o[6]=='fenster' for o in h.OPEN),'Stück',90,60); a(g,'Innentüren mit Zarge',tueren,'Stück',260,130,True); a(g,'Schiebetüren in der Wand, Ankleide und Speisekammer',schiebe,'Stück',500,300,True)
    g='Außenputz'; a(g,'Putz mit Gewebe und Farbe',fass,'m²',14,46); a(g,'Holzverkleidung am Eingang',4,'m²',90,60,True)
    g='Dämmung und Trockenbau'; a(g,'Dämmung zwischen und unter den Sparren',gk*1.1,'m²',26,20,True); a(g,'Dampfbremse mit Klebeband',gk*1.15,'m²',4,8,True,'muss dicht sein, prüfen lassen'); a(g,'Gipsplatten mit Lattung',gk*1.1,'m²',17,38,True)
    g='Innenputz und Estrich'; a(g,'Innenputz',putz,'m²',7,21); a(g,'Bodendämmung mit Trittschall',ges*1.05,'m²',16,8); a(g,'Fußbodenheizung',ges,'m²',28,22); a(g,'Zementestrich',ges,'m²',8,19)
    g='Heizung und Sanitär'; a(g,'Luft-Wasser-Wärmepumpe mit Speicher',1,'Stück',11500,6500,t='Spanne im Netz 13.000 bis 25.000 € mit Einbau'); a(g,'Lüftungsgeräte in der Wand',4,'Stück',450,200,t='nach Lüftungskonzept'); a(g,'Wasser- und Abwasserleitungen im Haus',1,'pauschal',2800,5200); a(g,'WC mit Spülkasten',2,'Stück',420,330); a(g,'Waschbecken mit Armatur',1,'Stück',350,250); a(g,'Dusche: Regenbrause aus der Decke, dunkles Glas, Rinne',1,'Stück',957,900); a(g,'Wandarmatur am Waschtisch, unter Putz',1,'Stück',163,180); a(g,'Handtuchheizkörper dunkel',1,'Stück',69,120); a(g,'Badewanne 170 × 75 cm mit Armatur',1,'Stück',540,450); a(g,'Anschlüsse Küche, Waschmaschine, Garten',3,'Stück',90,150)
    g='Elektrik'; a(g,'Elektrobetrieb: Anschluss, Prüfung, Anmeldung',1,'pauschal',0,3500,t='Pflicht, geht nicht selbst'); a(g,'Zählerschrank mit Sicherungen',1,'Stück',1900,900,t='baut der Elektrobetrieb ein')
    a(g,'Kabel NYM 3 × 1,5',900,'m',.75,1.8,True); a(g,'Kabel NYM 5 × 2,5 (Herd, Wärmepumpe)',80,'m',2.4,2.5,True); a(g,'Leerrohr 25 mm',400,'m',.8,1.5,True); a(g,'Unterputzdosen mit Schlitzen',130,'Stück',.7,14,True); a(g,'Steckdosen',62,'Stück',6,9,True); a(g,'Schalter',22,'Stück',9,10,True); a(g,'Netzwerkkabel Cat 7',250,'m',1.1,1.5,True); a(g,'Netzwerkdosen',12,'Stück',14,20,True); a(g,'Lampen',10,'Stück',35,25,True); a(g,'Rauchmelder',5,'Stück',25,10,True)
    import licht as li
    a(g,'LED-Band warmweiß für indirektes Licht',li.METER,'m',4.26,3,True); a(g,'Lichtleisten an Wand und Decke',li.M_VOUTE,'m',8.95,9,True); a(g,'Alu-Profile für Treppe und Möbel',li.M_STREIFEN,'m',6,4,True); a(g,'LED-Band mit Farben fürs Bad, 5 m',2,'Stück',48,25,True); a(g,'Fernbedienung, Steuerung und abgehängte Decke für das Farblicht',1,'pauschal',100,150,True); a(g,'LED-Netzteile 24 V, 100 W',c(li.METER*10/85),'Stück',28,15,True,'10 W je m, mit etwas Luft'); a(g,'LED-Dimmer, je Raum einer',14,'Stück',25,10,True)
    g='Böden und Fliesen'; a(g,'Vinyl oder Laminat mit Unterlage',bel*1.08,'m²',28,18,True,'8 % Verschnitt'); a(g,'Sockelleisten',95,'m',5,6,True); a(g,'Bodenfliesen',fl*1.1,'m²',30,55,True,'10 % Verschnitt'); a(g,'Wandfliesen Bad, dunkel, 60 × 120 cm',29,'m²',25,60,True,'10 % Verschnitt'); a(g,'Wandfliesen WC und Küche',10.5,'m²',12,60,True); a(g,'Kleber, Fugen, Abdichtung für Fliesen',fl*1.1+38,'m²',14,0,True)
    g='Malern'; a(g,'Spachtel, Grundierung, Farbe (2 Anstriche)',putz+gk+decke-F+bi*iy,'m²',3,10,True)
    g='Garage'; a(g,'Bodenplatte mit Frostschürze',gf,'m²',55,60); a(g,'Mauerwerk 17,5 cm mit Mörtel',gw*1.05,'m²',38,40); a(g,'Flachdach mit Abdichtung und Kies',gf*1.05,'m²',75,55); a(g,'Garagentor 2,50 × 2,20 m',1,'Stück',1100,350); a(g,'Nebentür',1,'Stück',350,150); a(g,'Putz außen',gw,'m²',11,30)
    import licht as li, spaeter as sp
    g='Außenlicht'; a(g,'LED-Band für draußen, wasserdicht',li.M_AUSSEN,'m',8.55,4,True); a(g,'Alu-Profile und Clips für draußen',li.M_AUSSEN,'m',6,4,True); a(g,'LED-Netzteile für draußen, 24 V, 100 W',c(li.M_AUSSEN*9/85),'Stück',28,15,True,'9 W je m, mit etwas Luft'); a(g,'Strahler für Hecke, Bäume und Fassade, 2er-Set',li.STRAHLER/2,'Set',30,30,True); a(g,'Erdkabel, Dosen und Dämmerungsschalter',1,'pauschal',250,300,True)
    zl=2*(h.PLOT[2]-h.PLOT[0]+h.PLOT[3]-h.PLOT[1])-(h.T-h.GY0)-(sp.ZUFAHRT[1]-h.PLOT[0])-1
    g='Zaun'; a(g,'Zaun aus Doppelstabmatten, 80 cm hoch, 30-m-Set',c(zl/30),'Set',800,900,True,f'{zl:.0f} m Zaun, die Garage zählt als Grenze'); a(g,'Gartentor 100 × 80 cm',1,'Stück',193,120,True); a(g,'Beton für die Pfosten',c(zl/2)+3,'Stück',6,6,True)
    g='Außenanlagen'; a(g,'Pflaster für Zufahrt und Weg',3*6+1.5*6,'m²',28,45,True); wl=sum(math.dist(p,q) for p,q in zip(sp.WEG,sp.WEG[1:])); a(g,'Weg von der Terrasse zur Hütte, 1,20 m breit',wl*sp.WEGB,'m²',28,45,True); a(g,'Holzterrasse mit Unterbau',(h.TER[2]-h.TER[0])*(h.TER[3]-h.TER[1]),'m²',75,55,True)
    a(g,'Terrassendach 7,06 × 4 m',1,'Stück',3500,1200,True); a(g,'Fundamente für die Dachstützen',3,'Stück',40,90,True); a(g,'Schneefang über dem Terrassendach, je 3 m',3,'Stück',70,60,t='damit kein Schnee vom Hausdach auf das Terrassendach rutscht')
    a(g,'Sichtschutz neben der Lounge, 180 × 180 cm',1,'Stück',130,60,True); a(g,'Außenlampen und Lichterkette',4,'Stück',20,40,True); a(g,'Strom auf der Terrasse',1,'pauschal',150,200,True)
    a(g,'Rasen',1,'pauschal',600,0,True); a(g,'Heckenpflanzen, 3 je m',(h.PLOT[2]-h.PLOT[0]+h.PLOT[3]-h.PLOT[1]-1+.8-h.PLOT[1]-.8)*3,'Stück',4,3,True); a(g,'Bäume, 150 bis 200 cm',4,'Stück',30,40,True); a(g,'Stauden für die Beete',1,'pauschal',250,0,True); a(g,'Hochbeete 200 × 100 cm mit Erde',2,'Stück',250,80,True); a(g,'Trittplatten',10,'Stück',7,8,True)
    g='Küche'; a(g,'Einbauküche mit Geräten',1,'pauschal',8300,1300,True,'einfache Küche über drei Wände, dazu ein Hochschrank')
    a(g,'Kühlschrank mit Gefrierfach und Eiswürfelspender',1,'Stück',1300,0)
    g='Gartenhütte'; a(g,'Hütte 4 × 3 m mit Boden',1,'Stück',2288,900,True); a(g,'Bodenplatte aus Beton, 15 cm',12,'m²',75,60,True,'der volle Whirlpool wiegt über 1,2 t'); a(g,'Stromkabel vom Haus, Anschluss Sauna und Whirlpool',1,'pauschal',350,450,t='schließt der Elektriker an'); a(g,'Sauna 196 × 196 cm mit 9-kW-Ofen',1,'Stück',2875,500,True); a(g,'Whirlpool 190 × 140 cm',1,'Stück',4199,0); a(g,'Mini-Kühlschrank mit Glastür, 46 Liter',1,'Stück',180,0); a(g,'Hakenleiste für die Bademäntel, 4 Haken',1,'Stück',22,0); a(g,'Bademäntel',2,'Stück',50,0); a(g,'Lüftung und Feuchteschutz in der Hütte',1,'pauschal',300,150,True,'Whirlpool und Sauna machen viel Dampf')
    g='Gerätehütte'; a(g,'Gerätehütte 3 × 2,5 m mit Boden und Doppeltür',1,'Stück',1749,500,True); a(g,'Unterbau aus Schotter und Platten, kleine Rampe',9,'m²',30,35,True,'Holz darf nicht auf der Erde stehen'); a(g,'Weg vom Gartentor zur Gerätehütte, 1,20 m breit',sum(math.dist(p,q) for p,q in zip(sp.WEG2,sp.WEG2[1:]))*sp.WEGB+1.9,'m²',28,45,True); a(g,'Fahrradständer für 4 Räder',1,'Stück',32.9,20,True); a(g,'Halterleiste für Schaufeln und Besen',1,'Stück',39.99,15,True); a(g,'Mähroboter ohne Kabel, bis 500 m²',1,'Stück',799,100,True,'Station steht in der Gerätehütte'); a(g,'Strom und Licht für die Gerätehütte',1,'pauschal',150,250,t='schließt der Elektriker an')
    g='Nebenkosten'
    for p,v,t in [('Grunderwerbsteuer 3,5 %',2800,'vom Bauplatz'),('Notar und Grundbuch',1600,'rund 2 %'),('Architekt oder Planer, Bauantrag',18000,'nur Entwurf, Antrag, Werkplan'),('Statik',4000,''),('Energienachweis',1500,''),('Vermesser',3000,''),('Bodengutachten',1500,''),('Baugenehmigung',1000,''),('Hausanschlüsse Strom, Wasser, Kanal, Internet',12000,'je nach Gemeinde sehr verschieden'),('Baustrom und Bauwasser',2000,''),('Versicherungen für die Bauzeit',1200,'')]: a(g,p,1,'pauschal',0,v,t=t)
    a('Bauplatz','Bauplatz 600 m²',1,'pauschal',80000,0,t='deine Angabe')
    import vergleich; return vergleich.material(R)
