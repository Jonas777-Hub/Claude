"""Rechter Schrank in der Ankleide (selbst gebaut): Zuschnitt aus der Zeichnung in ankleide_bild.py, dazu die Kaufliste als PDF.
Masse in cm. Aenderungen an schraegschrank() in ankleide_bild.py hier nachziehen."""
import math,re
W1,W2,W3=80.0,99.6,79.2; D=1.6; TAN=math.tan(math.radians(35)); T=60.0          # Breiten der drei Felder, Plattenstaerke, Tiefe
VORN=round(160+61.2*TAN-4.5-D/math.cos(math.radians(35)),1); HINTEN=round(160+1.2*TAN-4.5-D/math.cos(math.radians(35)),1)  # Seitenwaende unter dem schraegen Deckel
DECKEL=round(T/math.cos(math.radians(35)),1); STREIF=round(DECKEL-T,1); i1,i2,i3=round(W1-2*D,1),round(W2-2*D,1),round(W3-2*D,1)
P=(200.0,60.0); SAEGE=.4
# Platte -> Teile (Name, x, y, Laenge, Breite)
PLATTEN=[
 *[[(f'Seitenwand {n}',0,0,VORN,60.)] for n in('Feld 1 links','Feld 1 rechts','Feld 3 links','Feld 3 rechts')],
 [('Seitenwand Feld 2 links',0,0,98.4,60.),('Seitenwand Feld 2 rechts',98.8,0,98.4,60.)],
 [('Deckel Feld 2',0,0,W2,60.),('Boden unten Feld 2',W2+SAEGE,0,i2,60.)],
 [('Fach Feld 2',0,0,i2,60.),('Deckel Feld 1',i2+SAEGE,0,W1,60.),*[(f'Kleines Bord {n+1}',i2+W1+2*SAEGE,n*13.8,22.,13.4) for n in range(4)]],
 [('Deckel Feld 3',0,0,W3,60.),('Boden unten Feld 1',W3+SAEGE,0,i1,60.),*[(f'Stufe {n+1}',W3+i1+2*SAEGE,n*7.6,37.6,7.2) for n in range(4)],('Rückseite Stufen',W3+i1+2*SAEGE,30.4,37.6,10.8),*[(f'Leiste {n+1}',W3+i1+2*SAEGE,41.6+n*2.4,37.6,2.) for n in range(3)]],
 [('Fach Feld 1',0,0,i1,60.),('Boden unten Feld 3',i1+SAEGE,0,i3,60.)],
 [('Fach Feld 3 unten',0,0,i3,60.),('Fach Feld 3 Mitte',i3+SAEGE,0,i3,60.)],
 [('Fach Feld 3 oben',0,0,i3,60.),('Parfümregal unten',i3+SAEGE,0,89.6,16.2),('Parfümregal oben',i3+SAEGE,16.6,89.6,14.2),('Deckel hinten Feld 1',i3+SAEGE,31.2,W1,STREIF),('Deckel hinten Feld 3',i3+SAEGE,31.6+STREIF,W3,STREIF)],
 [('Sockel Feld 2',0,0,i2,5.),('Sockel Feld 1',i2+SAEGE,0,i1,5.),('Sockel Feld 3',0,5.4,i3,5.)],
]
RUECK=[('Feld 1',79.6,154.0),('Feld 2',99.2,98.0),('Feld 3',78.8,154.0)]; RUECK_M2=round(sum(b*h for _,b,h in RUECK)/1e4,2)
for n,pl in enumerate(PLATTEN):                                # passt alles auf die Platten?
    for a in pl:
        assert a[1]+a[3]<=P[0]+1e-6 and a[2]+a[4]<=P[1]+1e-6,(n+1,a)
        for b in pl: assert a is b or a[1]+a[3]+SAEGE<=b[1]+1e-6 or b[1]+b[3]+SAEGE<=a[1]+1e-6 or a[2]+a[4]+SAEGE<=b[2]+1e-6 or b[2]+b[4]+SAEGE<=a[2]+1e-6,(n+1,a,b)
FLAECHE=sum(t[3]*t[4] for p in PLATTEN for t in p)/1e4
# Hoehen ab Boden: (Art, Hoehe Oberkante oder Stange)
LINKS=[('PAX 100',100,[('Boden',200),('Stange',193),('Boden',107.5),('Stange',100)],[]),('PAX 100',100,[('Boden',200),('Boden',163),('Boden',128),('Ausziehboden',81.5)],[59.4,42.2,25,7.8]),('PAX 50',50,[('Glasboden',200),('Stange',193),('Glasboden',55),('Glasboden',30)],[])]
RECHTS=[('Feld 3',W3,[('Stange',166),('Fach',86),('Fach',58),('Fach',32)],[]),('Feld 2',W2,[('Parfüm oben',142),('Parfüm unten',121.5),('Ablage',100),('Fach',80)],[59.4,42.2,25,7.8]),('Feld 1',W1,[('Stange',166),('Fach',94),('Stange',87)],[])]
def shop(u):
    for a,b in(('ikea.','IKEA'),('obi.','OBI'),('hornbach.','Hornbach'),('bauhaus.','Bauhaus'),('kaufland.','Kaufland'),('plusled.','PlusLED'),('voelkner.','voelkner')):
        if a in u: return b
    return 'Geschätzt'
def artikel(u):
    m=re.search(r'-(s?)(\d{8})/?$',u) if 'ikea.' in u else re.search(r'/(?:p|products|product)/(?:[^/]*/)?(\d{5,})|/(\d{6,})/',u)
    if not m: return ''
    if 'ikea.' in u: z=m[2]; return f'{z[:3]}.{z[3:6]}.{z[6:]}'
    return m[1] or m[2]
def de(v,n=1): return f'{v:.{n}f}'.replace('.',',')
def eur(v): return f'{v:,.2f}'.replace(',','_').replace('.',',').replace('_','.')+' €'
def pdf(teile):
    from reportlab.pdfgen.canvas import Canvas
    from reportlab.lib.units import mm
    from reportlab.pdfbase.pdfmetrics import stringWidth
    W,H=210*mm,297*mm; c=Canvas('kaufliste_kleiderschrank.pdf',pagesize=(W,H)); c.setTitle('Kaufliste Kleiderschrank'); L,R=16*mm,W-16*mm
    def t(x,y,s,h=9,f='',r=False,g=0,mitte=False): c.setFillGray(g); c.setFont('Helvetica'+f,h); (c.drawRightString if r else c.drawCentredString if mitte else c.drawString)(x,y,s)
    seite=[0]
    def kopf(titel,unter):
        seite[0]+=1; t(L,H-20*mm,titel,18,'-Bold'); t(L,H-26*mm,unter,9,g=.35); t(R,9*mm,f'Seite {seite[0]} von 4',8,r=True,g=.4); t(L,9*mm,'Ankleide, Haus Dirlewang. Preise vom 25. und 26.12.2026, ohne Versand.',8,g=.4)
    kopf('Kaufliste Kleiderschrank','Jede blaue Zeile führt direkt zum Produkt. Anzahl einstellen, in den Warenkorb legen, fertig.'); y=H-35*mm
    G=[]; [G.append(shop(x[3])) for x in teile if shop(x[3]) not in G]
    for g in G:
        l=[x for x in teile if shop(x[3])==g]; t(L,y,g,11.5,'-Bold'); t(R,y,eur(sum(x[1]*x[2] for x in l)),10,'-Bold',True); y-=1.6*mm; c.setStrokeGray(.6); c.setLineWidth(.5); c.line(L,y,R,y); y-=4.1*mm
        for n,k,p,u in l:
            t(L+7*mm,y,f'{k} ×',9,'-Bold',True); f=8.6
            while stringWidth(n,'Helvetica',f)>112*mm: f-=.1
            assert f>6.4,n
            t(L+9*mm,y,n,f); 
            if u: c.setFillColorRGB(.02,.35,.7); c.setFont('Helvetica',f); c.drawString(L+9*mm,y,n); c.linkURL(u,(L,y-1.2*mm,R,y+3*mm))
            t(L+126*mm,y,('Art. '+artikel(u)) if u and artikel(u) else '',7.6,g=.35); t(R,y,eur(k*p),9,r=True); y-=4.55*mm
        y-=2.6*mm
    t(L,y-1*mm,'Zusammen',12,'-Bold'); t(R,y-1*mm,eur(sum(x[1]*x[2] for x in teile)),12,'-Bold',True); assert y>20*mm,y; c.showPage()
    # Ansichten
    kopf('So kommt alles hinein','Alle Höhen in cm ab Fußboden, bei Fächern die Oberkante. Beim PAX immer das nächste Loch nehmen.')
    def ansicht(x0,y0,felder,k,hoehe,rechts):
        x=x0
        for n,b,teile_,laden in felder:
            h=hoehe if not rechts else (100 if n=='Feld 2' else 198.4); c.setStrokeGray(0); c.setLineWidth(1); c.setFillGray(.95); c.rect(x,y0,b*k,h*k,1,1); t(x+b*k/2,y0-5*mm,f'{n}, {de(b)} breit' if rechts else f'{n}',8.5,'-Bold',mitte=True)
            for z in laden: c.setLineWidth(.6); c.setFillGray(.84); c.rect(x+3*k,y0+z*k,(b-6)*k,15*k,1,1); t(x+b*k/2,y0+(z+5)*k,f'Schublade, unten {de(z)}',7,mitte=True)
            for a,z in teile_:
                if a=='Stange': c.setLineWidth(2.2); c.setStrokeGray(.45)
                else: c.setLineWidth(1.6); c.setStrokeGray(0)
                if a!='Ablage': c.line(x+1.6*k,y0+z*k,x+(b-1.6)*k,y0+z*k)
                t(x+b*k/2,y0+z*k+(-3.4*mm if a=='Stange' and any(q!=a and 0<w-z<12 for q,w in teile_) else 1*mm),f'{a} {de(z)}'.replace(',0',''),7.4,mitte=True)
            x+=b*k
    t(L,H-36*mm,'Links: PAX von IKEA, 250 cm breit, 236 cm hoch',11.5,'-Bold'); ansicht(L,H-144*mm,LINKS,.42*mm,236,False)
    x=L+110*mm; y=H-44*mm
    for z in ('Rahmen von links: 100, 100, 50 cm.','Lichtleisten (6 Stück) vorn unter:','Rahmen 1: Boden 200 und Boden 107,5','Rahmen 2: Boden 200, 163 und 128','Rahmen 3: Glasboden 200','(das ist die kurze Leiste mit 46 cm).','','Je ein Treiber für Rahmen 1 und','für Rahmen 2 mit 3.','','Rahmen an der Wand festschrauben,','die Winkel liegen bei.'): t(x,y,z,9); y-=5*mm
    t(L,H-160*mm,'Rechts: selbst gebaut, 258,8 cm breit, 60 cm tief, von vorn gesehen',11.5,'-Bold'); ansicht(L,H-262*mm,RECHTS,.42*mm,0,True)
    x=L+116*mm; y=H-168*mm
    for z in ('Feld 1 und 3 sind vorn 198,4 cm hoch','und hinten 156,4 cm, mit Deckel.','Der Deckel folgt der Dachschräge (35°).','','LED-Band unter jedes Fach, unter die','Borde und hinter den Spiegel (links,','rechts, oben): zusammen 9,6 m.','','Feld 3 steht neben dem Spiegel.','Spiegel: Unterkante 28 cm, mittig','an der Stirnwand. Kleine Borde links und','rechts daneben: 87,5 und 176 cm hoch.'): t(x,y,z,9); y-=5*mm
    c.showPage()
    # Saegeplan
    kopf('Sägeplan für die 12 Platten',f'Jede Platte 200 × 60 × 1,6 cm. Maße in cm, Sägeschnitt 4 mm ist eingerechnet. Vorn immer die fertige Kante nehmen.'); k=.42*mm; bw=200*k; sp=(R-L-2*bw)
    for n,pl in enumerate(PLATTEN):
        x=L+(n%2)*(bw+sp); y=H-65*mm-(n//2)*38*mm; t(x,y+61.5*k+1*mm,f'Platte {n+1}'+(': '+pl[0][0] if n<4 else ''),8.5,'-Bold'); c.setStrokeGray(.5); c.setLineWidth(.5); c.setFillGray(.8); c.rect(x,y,bw,60*k,1,1)
        for a,px,py,l,b in pl:
            c.setStrokeGray(0); c.setLineWidth(.6); c.setFillGray(1)
            if n<4:
                q=c.beginPath(); q.moveTo(x,y); q.lineTo(x+VORN*k,y); q.lineTo(x+HINTEN*k,y+60*k); q.lineTo(x,y+60*k); q.close(); c.drawPath(q,1,1); t(x+70*k,y+30*k,'Unten links, Schräge rechts',7.5,mitte=True); t(x+90*k,y+3*k,f'vorn {de(VORN)}',7.5,mitte=True); t(x+75*k,y+52*k,f'hinten {de(HINTEN)}',7.5,mitte=True); t(x+150*k,y+30*k,'60 tief',7.5,mitte=True)
            else:
                c.rect(x+px*k,y+(60-py-b)*k,l*k,b*k,1,1); s=f'{a} {de(l)} × {de(b)}'; f=7.2
                cx,cy=x+(px+l/2)*k,y+(60-py-b/2)*k
                if b>=30: t(cx,cy+1*mm,a,7.2,mitte=True); t(cx,cy-2.6*mm,f'{de(l)} × {de(b)}',7.2,mitte=True)
                else:
                    if l<60: s={'Kl':'Bord','St':f'Stufe {de(b)}','Rü':f'Rücken {de(b)}','Le':''}[a[:2]]
                    while stringWidth(s,'Helvetica',f)>l*k-1.5*mm: f-=.1
                    if s: t(cx,cy-f*.35,s,min(f,b*k*.75),mitte=True)
    y=H-65*mm-5*38*mm-7*mm
    for s in (f'Kleine Teile auf Platte 7: 4 Borde 22 × 13,4. Auf Platte 8, alles 37,6 lang für die Brillentreppe: 4 Stufen 7,2, Rückseite 10,8, 3 Leisten 2,0.','Rückwände bei Bauhaus so eingeben (Breite × Höhe): '+', '.join(f'{de(b)} × {de(h)}' for _,b,h in RUECK)+'. Bei Feld 1 und 3 liegt oben 0,4 cm Luft.','Kleiderstangen kürzen: 2 × 76,4 cm (Feld 1) und 1 × 75,6 cm (Feld 3). Lamellen: 2 Stücke 57,8 cm hoch, 60 und 39,6 cm breit.'): t(L,y,s,7.6); y-=4.4*mm
    c.showPage()
    kopf('Reihenfolge und was du prüfen musst','Bitte vor dem Bestellen lesen.'); y=H-38*mm
    for a,z in (('Vor dem Bestellen',['Raumbreite nach dem Verputzen messen: Es müssen mindestens 259 cm sein. Der rechte Schrank füllt die Wand fast ganz aus.','Dachschräge nachmessen. Gerechnet ist mit 35° und 160 cm Höhe an der Außenwand.','Raumhöhe mindestens 243 cm, sonst lässt sich der liegende PAX nicht aufstellen. Geplant sind 250 cm.','IKEA verkauft die Schubladen nur für den PAX. Rechts passen sie von der Breite her, weil Feld 2 innen gleich breit ist (96,4 cm).','Halte vor dem Zusägen der Seitenwände eine Schublade dazwischen. Übernimm die Löcher vom PAX als Schablone.']),
      ('Bestellen',['IKEA: Artikelnummern in die Suche eingeben oder die Links in der Liste antippen.','Bauhaus: Rückwände mit den Maßen von Seite 3 zuschneiden lassen.','OBI: 12 Platten. Wer nicht selbst sägen will, nimmt den Plan mit in den Markt und fragt nach Zuschnitt.',f'Ganz fertig zugeschnitten mit Kante gibt es schwarze Platten bei dekorplatte24.de ab 43 € je m². Für {de(FLAECHE)} m² sind das rund {round(FLAECHE*43,-1):.0f} €','statt 249 € bei OBI. Ob der Shop auch die Schrägen sägt, vorher fragen.']),
      ('Aufbauen',['1. PAX links aufstellen, ausrichten, an der Wand festschrauben. Dann Böden, Stangen, Schubladen, Licht.','2. Rechts alle Teile sägen, Schnittkanten mit dem Umleimer bebügeln.','3. Lamellen schwarz streichen, trocknen lassen.','4. Feld 1, 2 und 3 einzeln zusammenschrauben (vorbohren), Rückwand annageln, danach an die Wand stellen und verbinden.','5. Deckel auf Feld 1 und 3: vorn das breite Stück, hinten den schmalen Streifen ansetzen. Dort sieht man ihn nicht.','6. Lamellen über die Ablage, dann das Parfümregal mit den Bolzenträgern durch die Lamellen in die Wand.','7. LED-Band kleben, an das Netzteil anschließen. Das Netzteil hat keinen Stecker und kommt fest an 230 V.','8. Spiegel und kleine Borde an die Stirnwand.'])):
        t(L,y,a,12,'-Bold'); y-=6.5*mm
        for s in z:
            f=9.2
            while stringWidth(s,'Helvetica',f)>R-L: f-=.1
            assert f>7,s
            t(L,y,s,f); y-=5.6*mm
        y-=4*mm
    c.save()
if __name__=='__main__':
    import vergleich; print(VORN,HINTEN,DECKEL,STREIF,FLAECHE,RUECK_M2); pdf(vergleich.PAX2)
