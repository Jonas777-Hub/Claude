"""Hausentwurf 9,50 x 7,50 m. Eine Quelle fuer Plaene (PDF, DXF), Webseite und 3D-Modell.
Koordinaten in Metern: x nach Osten, y nach Norden, z nach oben, 0 = Fertigfussboden EG.
Aufruf: python haus.py   (braucht ezdxf, reportlab, shapely)"""
import json, math, os, sys
import material, einrichtung, spaeter, licht, dinge, schrank
from shapely.geometry import box, Polygon
from shapely.ops import unary_union

B, T, AW, IW, TW = 9.50, 7.50, .365, .115, .175       # Breite, Tiefe, Aussen-/Innen-/tragende Wand
X0, X1, Y0, Y1 = AW, B-AW, AW, T-AW
H_EG, OKDG, KNIE, NEIG = 2.50, 2.85, 1.60, 35          # lichte Hoehe, OK Boden DG, Kniestock innen, Neigung
TAN = math.tan(math.radians(NEIG)); DACH = .42; UEB = .5; GEL = -.15
GX, GY0, GH, GW = -3.5, 1.0, 2.75, .175                # Garage
M0, M1 = 4.265, 4.44                                   # tragende Mittelwand
ST = dict(x0=4.595, x1=8.235, y0=M1, y1=M1+.95, n=15)    # Treppe, Antritt Osten, Austritt Westen
TER = (-.75,-4.3,8.3,0); UED = (.72,-4.0,7.78,0)          # Terrasse und Terrassendach 7,06 x 4 m
PLOT = (-3.5, -11.5, 20.5, 13.5)                       # angenommen 24 x 25 m = 600 m2
unter = lambda y: OKDG+KNIE+(min(y, T-y)-AW)*TAN       # Unterkante Dach
ober = lambda y: unter(y)+DACH
FIRST = ober(T/2)

# Oeffnungen: Geschoss, Wand, von, bis, Bruestung, Sturz, Art
OPEN = [
 ('EG','S',1.30,3.70,0,2.25,'schiebe'), ('EG','S',5.00,6.40,.90,2.25,'fenster'), ('EG','S',7.20,8.80,.45,2.25,'fenster'),
 ('EG','N',1.10,1.90,1.30,2.20,'fenster'), ('EG','N',3.50,4.10,1.30,2.20,'fenster'),
 ('EG','N',6.00,7.10,0,2.20,'haustuer'), ('EG','N',7.70,8.50,.90,2.20,'fenster'),
 ('EG','W',4.55,5.43,0,2.10,'tuer'),
 ('DG','W',1.55,2.95,.90,2.20,'fenster'), ('DG','W',5.40,6.20,.90,2.20,'fenster'),
 ('DG','E',1.55,2.95,.90,2.20,'fenster'), ('DG','E',5.80,6.40,.90,2.00,'fenster')]
# Innenwaende: Geschoss, x0,y0,x1,y1, Tueren (von, bis, Anschlag am Ende?, Seite des Aufschlags, 0 = Schiebetuer, laeuft Richtung Ende in die Wand)
WALLS = [  # am Ende optional Durchbrueche ohne Tuer: von, bis, unten, oben
 ('EG',X0,M0,X1,M1,[(8.28,9.04,1,-1)],[(.50,3.00,0,2.25)]),   # tragend, Kuechenoeffnung mit Unterzug
 ('EG',3.065,M1,3.065+IW,Y1,[(4.48,5.24,1,0)]), ('EG',4.48,M1,4.48+IW,Y1,[(5.90,6.66,0,1)]),
 ('EG',3.18,5.72,4.48,5.72+IW,[]),                            # Speisekammer / Gaeste-WC
 ('EG',4.55,2.25,4.55+IW,M0,[],[(2.60,3.60,1.10,2.05)]),      # Raumteiler mit Durchblick
 ('DG',X0,M0,X1,M1,[],[(3.87,4.58,0,2.05)]),                  # offener Durchgang in den Vorraum
 ('DG',3.50,M1,3.50+IW,Y1,[(5.60,6.36,1,1)]),                 # Bad / Flur
 ('DG',2.05,M1,2.15,5.40,[]),('DG',2.20,6.36,2.32,Y1,[]),      # Bad: Dusche / Waschtisch und Wanne / WC
 ('DG',3.72,Y0,3.72+IW,M0,[(1.24,2.00,1,0),(3.42,4.18,1,-1)]), ('DG',6.435,Y0,6.435+IW,2.75+IW,[]),
 ('DG',3.835,2.75,6.435,2.75+IW,[]),                          # Ankleide / Bastelzimmer
 ('DG',4.90,2.75+IW,4.90+IW,M0,[(3.20,3.96,1,1)]),             # Vorraum / Bastelzimmer
 ('DG',7.0,M1+.95,7.0+IW,Y1,[(5.57,6.33,0,-1)]), ('DG',7.0+IW,M1+.95,8.235+IW,M1+.95+IW,[]), ('DG',8.235,M1,8.235+IW,M1+.95,[])]  # Hauswirtschaft
DFENSTER = [('S',1.6,2.4),('S',4.75,5.5),('S',7.2,8.0),('N',1.0,1.8),('N',5.8,6.6)]
DFY = (.60, 1.55)
ROOMS = [  # Geschoss, Name, x0,y0,x1,y1, Beschriftung x,y
 ('EG','Küche',X0,M1,3.065,Y1,1.9,5.6), ('EG','Speisekammer',3.18,M1,4.48,5.72,3.62,4.92), ('EG','Essen',X0,Y0,4.55,M0,2.5,3.45),
 ('EG','Wohnen',4.55,Y0,X1,M0,8.0,2.45), ('EG','Gäste-WC',3.18,5.835,4.48,Y1,4.1,6.4), ('EG','Diele',4.595,M1,X1,Y1,7.75,6.25),
 ('DG','Schlafzimmer',X0,Y0,3.72,M0,1.75,3.6), ('DG','Ankleide',3.835,Y0,6.435,2.75,5.1,1.92),
 ('DG','Bastelzimmer, später Kinderzimmer',6.55,Y0,X1,M0,7.9,2.9,[(5.015,2.865,6.55,M0)]),
 ('DG','Bad',X0,M1,3.50,Y1,2.3,5.85), ('DG','Hauswirtschaft, Technik',7.115,5.505,X1,Y1,8.25,6.15,[(8.35,M1,X1,5.505)]),
 ('DG','Flur mit Arbeitsplatz',3.615,M1,7.0,Y1,4.8,6.2), ('DG','Vorraum',3.835,2.865,4.90,M0,4.37,3.25)]
SHORT = {'Bastelzimmer, später Kinderzimmer':'Bastelzimmer', 'Gäste-WC':'WC', 'Speisekammer':'Speis', 'Hauswirtschaft, Technik':'Technik','Flur mit Arbeitsplatz':'Flur'}
# Moebel: Geschoss, Art, x0,y0,x1,y1, Hoehe
MOEB = [
 ('EG','kueche',X0,5.5,X0+.6,Y1,.92),('EG','kueche',X0+.6,Y1-.6,3.065,Y1,.92),('EG','kueche',2.465,5.32,3.065,Y1-.6,.92),('EG','kuehl',3.04,M0-.73,3.95,M0,1.79),('EG','schrank',3.955,M0-.6,4.545,M0,2.3),
 ('EG','tisch',1.6,1.40,3.4,2.30,.75),*[('EG','stuhl',x,y,x+.42,y+.42,.45) for x in (1.7,2.29,2.88) for y in (.92,2.36)],
 ('EG','sofa',4.70,3.28,6.34,4.23,.7),('EG','sofa',4.70,1.71,5.68,3.28,.7),('EG','hocker',6.055,2.395,6.505,2.845,.53),('EG','schrank',8.72,1.5,X1,3.2,.45),('EG','bank',7.2,.12,8.8,.8,.45),
 ('EG','schrank',4.08,M1+.02,4.475,5.715,2.1),('EG','schrank',3.19,5.32,4.075,5.715,2.1),
 ('EG','sanitaer',3.2,6.6,3.75,6.98,.42),('EG','sanitaer',3.3,5.85,3.7,6.1,.85),('EG','schrank',4.62,6.7,5.92,Y1-.02,2.0),
 ('EG','technik',4.62,M1+.02,5.5,5.36,1.6),
 ('DG','tv',3.66,2.36,3.72,3.33,.6),('DG','bett',X0+.03,1.3,X0+2.08,3.1,.5),('DG','schrank',3.86,2.155,4.86,2.735,2.36),('DG','schrank',4.862,2.155,5.862,2.735,2.36),('DG','schrank',5.864,2.155,6.364,2.735,2.36),('DG','schrank',3.84,Y0+.01,4.642,Y0+.61,1.47),('DG','schrank',4.642,Y0+.01,5.638,Y0+.61,1.0),('DG','schrank',5.638,Y0+.01,6.43,Y0+.61,1.47),
 ('DG','technik',8.50,4.46,9.12,5.07,1.8),('DG','technik',8.48,5.09,X1-.01,5.74,1.9),('DG','technik',7.14,6.48,7.74,Y1-.02,.85),('DG','technik',7.76,6.48,8.36,Y1-.02,.85),
 ('DG','tisch',X1-.72,1.45,X1-.02,3.04,.85),('DG','stuhl',7.75,2.0,8.17,2.42,.45),('DG','schrank',5.20,2.88,6.42,3.15,1.4),
 ('DG','wanne',X0,6.36,2.2,Y1,.56),('DG','dusche',X0,M1,2.05,5.40,.05),
 ('DG','sanitaer',2.20,M1+.02,3.40,M1+.48,.85),('DG','sanitaer',2.72,6.56,3.10,Y1-.02,.42),
 ('DG','tisch',5.35,6.5,6.95,Y1-.02,.74),('DG','schrank',3.64,Y1-.29,4.86,Y1-.02,.74)]

AUSSEN = [(-.68,-3.6,-.07,-.68),(1.2,-3.2,3.2,-2.4),*[(x,y,x+.42,y+.42) for x in (1.3,1.99,2.68) for y in (-3.66,-2.36)],(5.0,-1.15,7.5,-.4),(6.75,-3.0,7.5,-1.15),(5.2,-2.5,6.4,-1.8)]  # Aussenkueche, Tisch, Lounge
BUDGET = 400000
def rechtecke(r): return [tuple(r[2:6]),*(r[8] if len(r)>8 else [])]
def flaeche(r):
    g,n=r[:2]; a=0
    for x0,y0,x1,y1 in rechtecke(r):
        a+=(x1-x0)*(y1-y0); q=(2-KNIE)/TAN
        if g=='DG': a-=(x1-x0)*(max(0,Y0+q-y0)+max(0,y1-(Y1-q)))/2                       # WoFlV: 1 bis 2 m Hoehe zaehlt halb
    if n.startswith('Diele'): a-=(ST['x1']-ST['x0'])*(ST['y1']-ST['y0'])
    if n.startswith('Flur'): a-=(r[4]-ST['x0'])*(ST['y1']-ST['y0'])
    return round(a-(.115*(M0-2.25) if n=='Wohnen' else 0),1)
WFL = round(sum(flaeche(r) for r in ROOMS),1)

# ---------------------------------------------------------------- Zeichnungen als Primitive
class Blatt:
    def __init__(s,id,name,mst): s.id,s.name,s.mst,s.p=id,name,mst,[]
    def poly(s,l,pts,zu=True,fill=False): s.p.append(dict(l=l,t='poly',p=[[round(a,4),round(b,4)] for a,b in pts],z=zu,f=fill))
    def line(s,l,*q): s.poly(l,[q[:2],q[2:]],False)
    def rect(s,l,a,b,c,d,fill=False): s.poly(l,[(a,b),(c,b),(c,d),(a,d)],True,fill)
    def arc(s,l,cx,cy,r,a0,a1): s.poly(l,[(cx+r*math.cos(math.radians(a0+(a1-a0)*i/16)),cy+r*math.sin(math.radians(a0+(a1-a0)*i/16))) for i in range(17)],False)
    def text(s,x,y,txt,h=.18,l='TEXT',a='m',r=0): s.p.append(dict(l=l,t='text',x=round(x,4),y=round(y,4),s=txt,h=h,a=a,r=r))
    def dim(s,pts,pos,vert=False):
        for a,b in zip(pts,pts[1:]): s.p.append(dict(l='MASS',t='dim',a=round(a,4),b=round(b,4),pos=pos,v=vert))
    def kote(s,x,z,txt):
        s.poly('MASS',[(x,z),(x-.1,z+.16),(x+.1,z+.16)]); s.line('MASS',x-.35,z,x+.35,z); s.text(x+.2,z+.2,txt,.17,'MASS','l')
de=lambda v,n=2: f'{v:.{n}f}'.replace('.',',')

def orect(w,a,b):
    return {'S':(a,0,b,AW),'N':(a,T-AW,b,T),'W':(0,a,AW,b),'E':(B-AW,a,B,b)}[w]
def grundriss(g):
    s=Blatt(g.lower(),{'EG':'Erdgeschoss','DG':'Dachgeschoss'}[g],75 if g=='EG' else 50)
    ring=box(0,0,B,T)-box(X0,Y0,X1,Y1); w=[ring]+[box(*q[1:5]) for q in WALLS if q[0]==g]; cut=[]
    if g=='EG':
        w.append(box(GX,GY0,0,T)-box(GX+GW,GY0+GW,0,T-GW)); cut+=[box(GX+.4,T-GW,GX+2.9,T),box(GX+.6,GY0,GX+1.5,GY0+GW)]
    for o in OPEN:
        if o[0]==g: cut.append(box(*orect(*o[1:4])))
    for q in WALLS:
        if q[0]!=g: continue
        for d in [*q[5],*[d for d in (q[6] if len(q)>6 else []) if d[2]==0]]: cut.append(box(d[0],q[2],d[1],q[4]) if q[3]-q[1]>q[4]-q[2] else box(q[1],d[0],q[3],d[1]))
    u=unary_union(w)-unary_union(cut)
    for q in (u.geoms if hasattr(u,'geoms') else [u]):
        # Loecher aufschneiden, damit jede Flaeche ein einfaches Polygon ist
        teile=[q] if not q.interiors else [c for c in (q&box(-9,-9,B/2,99),q&box(B/2,-9,99,99))]
        for t in teile:
            for k in (t.geoms if hasattr(t,'geoms') else [t]): s.poly('WAND',list(k.exterior.coords)[:-1],True,True)
    for o in OPEN:
        if o[0]!=g: continue
        x0,y0,x1,y1=orect(*o[1:4]); hor=o[1] in 'SN'; art=o[6]
        if art in('fenster','schiebe'):
            s.rect('FENSTER',x0,y0,x1,y1)
            for f in((.45,.55) if art=='fenster' else (.35,.5,.65)):
                s.line('FENSTER',*((x0,y0+AW*f,x1,y0+AW*f) if hor else (x0+AW*f,y0,x0+AW*f,y1)))
        elif art=='haustuer': s.line('TUER',x0,Y1,x0,Y1-(x1-x0)); s.arc('TUER',x0,Y1,x1-x0,-90,0)
        else: s.line('TUER',0,y0,-(y1-y0),y0); s.arc('TUER',0,y0,y1-y0,90,180)
    for q in WALLS:
        if q[0]!=g: continue
        for a,b,ende,seite in q[5]:
            r=b-a; c=b if ende else a
            if seite==0:                                        # Schiebetuer in der Wand: Blatt halb offen, Tasche gestrichelt
                m=(q[1]+q[3])/2; s.rect('TUER',m-.02,a+r*.45,m+.02,b+r*.45); s.rect('HILFS',m-.035,b,m+.035,b+r+.04); continue
            if q[3]-q[1]>q[4]-q[2]:
                y=q[4] if seite>0 else q[2]; s.line('TUER',c,y,c,y+seite*r)
                s.arc('TUER',c,y,r,seite*90,180 if ende and seite>0 else (-180 if ende else 0))
            else:
                x=q[3] if seite>0 else q[1]; s.line('TUER',x,c,x+seite*r,c)
                s.arc('TUER',x,c,r,0 if seite>0 else 180,(-90 if ende else 90) if seite>0 else (270 if ende else 90))
    for m in MOEB:
        if m[0]!=g: continue
        a,b,c,d=m[2:6]
        if 1: s.rect('MOEBEL',a,b,c,d)
        if m[1]=='bett':
            if c-a>d-b: s.rect('MOEBEL',a+.08,b+.1,a+.5,(b+d)/2-.05); s.rect('MOEBEL',a+.08,(b+d)/2+.05,a+.5,d-.1)
            else: s.rect('MOEBEL',a+.1,d-.5,c-.1,d-.08)
        if m[1]=='dusche': s.line('MOEBEL',a,b,c,d); s.line('MOEBEL',a,d,c,b)
        if m[1]=='sofa': s.line('MOEBEL',a+.25,b,a+.25,d)
        if m[1]=='wanne': [s.poly('MOEBEL',[((a+c)/2+((c-a)/2-e)*math.cos(i*math.pi/14),(b+d)/2+((d-b)/2-e)*math.sin(i*math.pi/14)) for i in range(28)]) for e in (0,.07)]
        if m[1]=='schrank' and m[6]>1.5: s.line('MOEBEL',a,b,c,d)
    n=ST['n']-1; dx=(ST['x1']-ST['x0'])/n
    s.rect('TREPPE',ST['x0'],ST['y0'],ST['x1'],ST['y1'])
    for i in range(1,n): s.line('TREPPE',ST['x0']+i*dx,ST['y0'],ST['x0']+i*dx,ST['y1'])
    ym=(ST['y0']+ST['y1'])/2; s.line('TREPPE',ST['x1']-.1,ym,ST['x0']+.1,ym); s.poly('TREPPE',[(ST['x0']+.35,ym+.12),(ST['x0']+.1,ym),(ST['x0']+.35,ym-.12)],False)
    for r in ROOMS:
        if r[0]==g:
            nm=SHORT.get(r[1],r[1])
            s.text(r[6],r[7],nm,.17); s.text(r[6],r[7]-.24,de(flaeche(r),1)+' m²',.15)
    if g=='EG':
        s.text(8.0,.9,'Sitzfenster',.13); s.rect('HILFS',B-AW,spaeter.TUER[0],B,spaeter.TUER[1]); s.text(8.1,5.62,'(Tür zum Anbau)',.09); s.dim([Y0,2.25,M0],4.47,True); s.text(6.35,5.47,'Hausanschluss unter der Treppe',.1)
        s.line('HILFS',.5,M0,3.0,M0); s.line('HILFS',.5,M1,3.0,M1)
        s.text(GX/2-.1,4.0,'Garage',.17); s.text(GX/2-.1,3.76,de((-GX-GW)*(T-GY0-2*GW),1)+' m²',.15)
        s.line('TUER',GX+.4,T-GW/2,GX+2.9,T-GW/2); s.rect('MOEBEL',GX+.75,1.75,GX+2.55,6.2)
        s.line('TUER',GX+.6,GY0,GX+.6,GY0-.9); s.arc('TUER',GX+.6,GY0,.9,-90,0)
        s.rect('HILFS',*TER[:3],-.02); s.rect('HILFS',*UED[:3],-.02); s.text(4.1,-1.0,'Terrasse',.17); s.text(4.1,-1.26,'Dach 7,06 × 4,00 m',.13); [s.rect('MOEBEL',*q) for q in AUSSEN]; s.rect('HILFS',5.8,T+.02,7.3,T+1.0); s.text(6.55,T+.45,'Eingang',.15)
    else:
        for y in (Y0+(2-KNIE)/TAN, Y1-(2-KNIE)/TAN): s.line('HILFS',X0,y,X1,y)
        s.text(8.6,Y0+(2-KNIE)/TAN+.06,'2,00 m Höhe',.1,'HILFS')
        for w,a,b in DFENSTER:
            y0,y1=DFY if w=='S' else (T-DFY[1],T-DFY[0]); s.rect('FENSTER',a,y0,b,y1); s.line('FENSTER',a,y0,b,y1)
    fx=lambda w: sorted({0,B,*[v for o in OPEN if o[0]==g and o[1]==w for v in o[2:4]]})
    fy=lambda w: sorted({0,T,*[v for o in OPEN if o[0]==g and o[1]==w for v in o[2:4]]})
    lo=GX if g=='EG' else 0; so=-4.75 if g=='EG' else -.6
    if g=='EG': s.dim(fx('S'),so)
    s.dim([lo,0,B] if lo else [0,B],so-.55)
    if g=='EG': s.dim(fx('N'),T+1.2)
    xs=[0,X0]
    for q in sorted([q for q in WALLS if q[0]==g and q[4]-q[2]>1 and ((q[2]>4)==(g=='EG'))],key=lambda q:q[1]): xs+=[q[1],q[3]]
    s.dim(xs+[X1,B],T+(1.65 if g=='EG' else .6))
    s.dim([0,Y0,M0,M1,Y1,T],B+.6,True); s.dim([0,T],B+1.2,True)
    if g=='EG': s.dim([GY0,T],GX-.6,True)
    else: s.dim(fy('W'),-.6,True); s.dim(fy('E'),B+1.8,True)
    # Schnittlinie, Nordpfeil
    nx,ny=B+2.6,T-.3; s.poly('TEXT',[(nx-.2,ny-.5),(nx,ny+.3),(nx+.2,ny-.5),(nx,ny-.3)]); s.text(nx,ny+.42,'N',.22)
    return s

def wegrand(m,b):
    l,r=[],[]
    for i,(x,y) in enumerate(m):
        p,q=m[max(i-1,0)],m[min(i+1,len(m)-1)]; d=math.hypot(q[0]-p[0],q[1]-p[1]); n=(-(q[1]-p[1])/d*b/2,(q[0]-p[0])/d*b/2); l.append((x+n[0],y+n[1])); r.append((x-n[0],y-n[1]))
    return l,r
def ansicht(s,w,ox,oz):
    """w = Blickseite; Ansicht mit linkem Rand ox, Gelaende bei oz"""
    m={'S':lambda x,y:x,'N':lambda x,y:B-x,'W':lambda x,y:T-y,'E':lambda x,y:y}[w]
    P=lambda h,z:(ox+h,oz+z-GEL); R=lambda l,a,z0,b,z1,f=False: s.rect(l,*P(a,z0),*P(b,z1),f)
    if w in 'SN':
        zt=ober(-UEB); R('WAND',0,GEL,B,zt-.25); R('DACH',-.3,zt,B+.3,FIRST); R('DACH',-.3,zt-.25,B+.3,zt)
        i=.35
        while zt+i<FIRST: s.line('DACHZ',*P(-.3,zt+i),*P(B+.3,zt+i)); i+=.35
        a,b=sorted((m(GX,0),m(0,0))); R('WAND',a,GEL,b,GH)
        if w=='N':
            c,d=sorted((m(GX+.4,0),m(GX+2.9,0))); R('TUER',c,GEL,d,2.1)
            for k in range(1,5): s.line('TUER',*P(c,GEL+k*.45),*P(d,GEL+k*.45))
        else: R('TUER',GX+.6,GEL,GX+1.5,2.0)
        if w=='S':                                               # Terrassendach
            R('DACH',UED[0],2.35,UED[2],2.85)
            for x in (UED[0],4.2,UED[2]-.1): R('DACH',x,GEL,x+.1,2.35)
        for q,a,b in DFENSTER:
            if q==w: a,b=sorted((m(a,0),m(b,0))); R('FENSTER',a,ober(DFY[0]),b,ober(DFY[1]))
    else:
        s.poly('WAND',[P(0,GEL),P(T,GEL),P(T,unter(0)),P(T/2,unter(T/2)),P(0,unter(0))])
        s.poly('DACH',[P(-UEB,ober(-UEB)-DACH),P(-UEB,ober(-UEB)),P(T/2,FIRST),P(T+UEB,ober(-UEB)),P(T+UEB,ober(-UEB)-DACH),P(T/2,unter(T/2))])
        a,b=sorted((m(0,GY0),m(0,T)))
        if w=='W': R('WAND',a,GEL,b,GH)
        s.poly('DACH',[P(m(0,0),2.75),P(m(0,0),2.87),P(m(0,UED[1]),2.45),P(m(0,UED[1]),2.33)]); a,b=sorted((m(0,UED[1]),m(0,UED[1]+.1))); R('DACH',a,GEL,b,2.33)
    for g,q,a,b,z0,z1,art in OPEN:
        if q!=w or art=='tuer': continue
        z=OKDG if g=='DG' else 0
        a,b=sorted((m(a,a),m(b,b))); l='TUER' if art=='haustuer' else 'FENSTER'; R(l,a,z+z0,b,z+z1)
        if art!='haustuer' or 1: R(l,a+.08,z+z0+.08,b-.08,z+z1-.08)
        if b-a>1.2: s.line(l,*P((a+b)/2,z+z0),*P((a+b)/2,z+z1))
    lo,hi=(-3.9 if w=='S' else -.9),(B+3.9 if w=='N' else (B if w in'SN' else T)+.9)
    if w=='W': hi=T+4.6
    if w=='E': lo=-4.6
    s.line('BODEN',*P(lo,GEL),*P(hi,GEL))
    kx=(B if w=='S' else B+3.5 if w=='N' else T+3.7 if w=='W' else T)+1.1
    for z,t in((FIRST,'First +'+de(FIRST)),(0,'±0,00')): s.kote(*P(kx,z),t)
    nm={'S':'Ansicht Süd (Garten)','N':'Ansicht Nord (Straße)','W':'Ansicht West (Garage)','E':'Ansicht Ost'}[w]
    s.text(*P((B if w in 'SN' else T)/2,-1.0),nm,.32)
def ansichten():
    s=Blatt('ansichten','Ansichten',100); ansicht(s,'N',0,10.5); ansicht(s,'S',21.5,10.5); ansicht(s,'W',1,0); ansicht(s,'E',22.5,0); return s
def schnitt():
    s=Blatt('schnitt','Schnitt',50); F=lambda *q:s.rect('WAND',*q,True)
    F(-.0,-.25,T,-.0); s.rect('HILFS',-.2,-.45,T+.2,-.25)
    for y in((0,AW),(Y1,T)): F(y[0],0,y[1],unter(0))
    F(M0,0,M1,2.5); F(M0,OKDG,M1,OKDG+2.5); F(0,2.5,ST['y0'],OKDG); F(ST['y1'],2.5,T,OKDG)
    e=ober(-UEB); s.poly('DACH',[(-UEB,e-DACH),(-UEB,e),(T/2,FIRST),(T+UEB,e),(T+UEB,e-DACH),(T/2,unter(T/2))],True,True)
    k=Y0+(2.5-KNIE)/TAN; s.line('HILFS',k,OKDG+2.5,T-k,OKDG+2.5); s.line('HILFS',k,OKDG+2.62,T-k,OKDG+2.62)
    n=ST['n']; h=OKDG/n
    for i in range(n): s.line('TREPPE',ST['y0'],h*(i+1),ST['y1'],h*(i+1))
    s.line('BODEN',-1.5,GEL,0,GEL); s.line('BODEN',T,GEL,T+1.5,GEL)
    s.text(2.3,1.3,'Wohnen',.17); s.text(6.3,1.3,'Diele',.17); s.text(2.3,OKDG+1.2,'Schlafzimmer',.17); s.text(6.3,OKDG+1.2,'Flur',.17); s.text(T/2,OKDG+3.0,'Spitzboden (Abstellfläche)',.14)
    s.dim([0,H_EG,OKDG,OKDG+KNIE],-1.0,True); s.dim([0,OKDG,FIRST],T+1.0,True); s.dim([0,Y0,M0,M1,Y1,T],-1.1)
    s.kote(T+2.3,0,'±0,00'); s.kote(T+2.3,OKDG,'+'+de(OKDG)); s.kote(T+2.3,FIRST,'+'+de(FIRST)); s.text(T/2,FIRST-1.05,f'{NEIG}°',.16)
    return s
def lageplan():
    s=Blatt('lageplan','Lageplan',200); a,b,c,d=PLOT
    s.rect('GRENZE',a,b,c,d); s.rect('WAND',0,0,B,T,True); s.rect('WAND',GX,GY0,0,T)
    s.rect('DACH',-.3,-UEB,B+.3,T+UEB); s.line('DACH',-.3,T/2,B+.3,T/2)
    s.rect('HILFS',GX+.2,T,GX+3.2,d); s.rect('HILFS',5.8,T,7.3,d); s.rect('HILFS',*TER)
    s.text(GX+1.7,10.3,'Zufahrt',.55,r=90); s.text(3.1,-2.0,'Terrasse',.55); s.text(3.2,-7.8,'Garten',.8);
    p=spaeter; s.rect('HILFS',*p.DECK); s.rect('WAND',*p.HUETTE); s.rect('WAND',*p.SCHUPPEN); s.line('TUER',p.SCHUPPEN[0],p.STUER[0],p.SCHUPPEN[0],p.STUER[1]); s.text((p.SCHUPPEN[0]+p.SCHUPPEN[2])/2,(p.SCHUPPEN[1]+p.SCHUPPEN[3])/2,'Geräte',.42,r=90); s.rect('HILFS',*p.ANBAU)              # Ideen in Klammern
    x0,y0,x1,y1=p.POOL; r=(y1-y0)/2; s.poly('HILFS',[(x1-r+r*math.cos(math.radians(a-90)),y0+r+r*math.sin(math.radians(a-90))) for a in range(0,181,12)]+[(x0+r+r*math.cos(math.radians(a+90)),y0+r+r*math.sin(math.radians(a+90))) for a in range(0,181,12)])
    l,r=wegrand(p.WEG,p.WEGB); s.poly('WAND',l+r[::-1]); l,r=wegrand(p.WEG2,p.WEGB); s.poly('WAND',l+r[::-1]); s.text(12.2,-8.15,'Weg',.4)
    e=.12; s.line('MOEBEL',a+e,b+e,c-e,b+e); s.line('MOEBEL',c-e,b+e,c-e,d-e); s.line('MOEBEL',a+e,b+e,a+e,GY0); s.line('MOEBEL',a+e,T,a+e,d-e)       # Zaun
    for u,v in ((p.ZUFAHRT[1],p.TOR[0]),(p.TOR[1],c-e)): s.line('MOEBEL',u,d-e,v,d-e)
    s.line('TUER',p.TOR[0],d-e,p.TOR[0]+.5,d-e-.85); s.text(12.5,d-.75,'Zaun 80 cm hoch, mit Tor',.42)
    s.text(13.7,-5.2,'(Pool)',.6); s.text(17.4,-8.75,'Hütte',.55); s.text(17.4,-9.45,'Sauna und',.4); s.text(17.4,-10.0,'Whirlpool',.4); s.text(12,2.9,'(Anbau)',.6); s.text(12,2.1,'(später)',.42); s.text(9,d+1.2,'Straße (Annahme)',.8); s.text(GX/2,3.8,'Garage',.55,r=90)
    s.text(3.2,-9.4,'Grundstück 600 m²',.65); s.text(3.2,-10.5,'Form 24 × 25 m angenommen',.45)
    s.dim([a,c],b-2.6); s.dim([b,d],a-1.6,True); s.dim([GX,0,B,c],b-1.2); s.dim([b,0,T,d],c+1.6,True)
    s.poly('TEXT',[(18.4,9.2),(19,11.4),(19.6,9.2),(19,9.8)]); s.text(19,11.8,'N',.7)
    return s
BLAETTER=[grundriss('EG'),grundriss('DG'),ansichten(),schnitt(),lageplan()]

# ---------------------------------------------------------------- Ausgaben
FARBE={'WAND':7,'FENSTER':4,'TUER':2,'MOEBEL':8,'TREPPE':30,'MASS':3,'TEXT':7,'DACH':1,'DACHZ':8,'HILFS':9,'BODEN':3,'GRENZE':6}
def dxf():
    import ezdxf
    d=ezdxf.new('R2010',setup=True); d.units=6; ms=d.modelspace()
    for k,v in FARBE.items(): d.layers.add(k,color=v)
    ox=0
    for s in BLAETTER:
        xs=[q[0] for p in s.p if p['t']=='poly' for q in p['p']]; ox-=min(xs)-4
        A=lambda l:{'layer':l}
        gr=.18 if s.mst<200 else .55
        for p in s.p:
            if p['t']=='poly':
                pts=[(a+ox,b) for a,b in p['p']]; ms.add_lwpolyline(pts,close=p['z'],dxfattribs=A(p['l']))
                if p['f']: ms.add_hatch(color=8,dxfattribs=A(p['l'])).paths.add_polyline_path(pts,is_closed=True)
            elif p['t']=='text':
                ms.add_text(p['s'],height=p['h'],rotation=p['r'],dxfattribs=A(p['l'])).set_placement((p['x']+ox,p['y']),align=ezdxf.enums.TextEntityAlignment.LEFT if p['a']=='l' else ezdxf.enums.TextEntityAlignment.CENTER)
            else:
                a,b,q=p['a'],p['b'],p['pos']; o={'dimtxt':gr*.75,'dimasz':gr*.5,'dimexe':gr*.5,'dimexo':gr,'dimdec':3,'dimtad':1,'dimtsz':gr*.4,'dimgap':gr*.3,'dimscale':1,'dimlfac':1,'dimdsep':44}
                if p['v']: m=ms.add_linear_dim(base=(q+ox,0),p1=(q+ox,a),p2=(q+ox,b),angle=90,override=o,dxfattribs=A('MASS'))
                else: m=ms.add_linear_dim(base=(0,q),p1=(a+ox,q),p2=(b+ox,q),override=o,dxfattribs=A('MASS'))
                m.render()
        ms.add_text(s.name,height=.5,dxfattribs=A('TEXT')).set_placement((ox,-22))
        ox+=max(xs)+4
    fehler=d.audit().errors; assert not fehler,fehler
    d.saveas('hausplan.dxf')
def masstext(v): return de(v,2) if abs(v*100-round(v*100))<1e-6 else de(v,3)
def kosten():
    G=[('Bauplatz 600 m²',['Bauplatz'],'deine Angabe'),('Nebenkosten',['Nebenkosten'],'Steuer, Notar, Architekt, Statik, Hausanschlüsse, Versicherungen'),
      ('Rohbau und Dach',['Erdarbeiten','Bodenplatte','Mauerwerk','Decke und Treppe','Dach'],'Erdarbeiten, Bodenplatte, Wände, Decke, Treppe, Dach'),
      ('Fenster, Putz und Innenausbau',['Fenster und Türen','Außenputz','Dämmung und Trockenbau','Innenputz und Estrich','Böden und Fliesen','Malern'],'Dämmung, Böden, Fliesen und Malern machst du selbst'),
      ('Heizung, Sanitär, Elektrik',['Heizung und Sanitär','Elektrik'],'Leitungen, Dosen und Schalter machst du selbst'),
      ('Garage und Garten',['Garage','Außenanlagen'],'Terrasse mit Dach, Pflaster, Weg zur Hütte und Garten machst du selbst'),('Zaun und Licht draußen',['Zaun','Außenlicht'],'Zaun rundherum mit Tor, Lichtbänder und Strahler, alles selbst'),('Küche mit großem Kühlschrank',['Küche'],'selbst aufgebaut'),('Hütte mit Sauna und Whirlpool',['Gartenhütte'],'mit Mini-Kühlschrank, selbst aufgebaut, Strom macht der Elektriker'),('Gerätehütte und Mähroboter',['Gerätehütte'],'für Fahrräder, Schneefräse und Werkzeug, selbst aufgebaut')]
    L=material.liste(sys.modules[__name__]); w=lambda x:x[2]*(x[4]+(0 if x[6] else x[5]))
    assert {x[0] for x in L}=={g for q in G for g in q[1]}
    k=[(n,round(sum(w(x) for x in L if x[0] in gs)),t) for n,gs,t in G]
    return k+[('Reserve',BUDGET-sum(x[1] for x in k),'für Überraschungen, sollte nicht verplant werden')]
def pdf():
    from reportlab.pdfgen.canvas import Canvas
    from reportlab.lib.units import mm
    W,H=420*mm,297*mm; c=Canvas('hausplan.pdf',pagesize=(W,H)); c.setTitle('Hausentwurf Dirlewang')
    ST_={'WAND':(.1,.5),'FENSTER':(.0,.3),'MOEBEL':(.6,.2),'MASS':(.25,.2),'DACHZ':(.75,.15),'HILFS':(.55,.2),'BODEN':(0,.8),'GRENZE':(0,.8)}
    def rahmen(titel,mst,nr):
        c.setStrokeGray(0); c.setFillGray(0); c.setLineWidth(1.2); c.rect(10*mm,10*mm,W-20*mm,H-20*mm); c.setLineWidth(.5)
        c.line(10*mm,26*mm,W-10*mm,26*mm); c.setFont('Helvetica-Bold',13); c.drawString(15*mm,15.5*mm,'Einfamilienhaus mit Garage, Dirlewang')
        c.setFont('Helvetica',11); c.drawString(135*mm,15.5*mm,titel); c.drawString(225*mm,15.5*mm,mst); c.drawString(268*mm,15.5*mm,'Vorentwurf, nicht für Bauantrag oder Ausführung'); c.drawRightString(W-15*mm,15.5*mm,f'Blatt {nr} von 6')
    # Deckblatt
    rahmen('Übersicht','',1); y=H-32*mm; c.setFont('Helvetica-Bold',30); c.drawString(20*mm,y,f'Haus mit {de(WFL,0)} m² und Garage')
    if os.path.exists('haus.jpg'): c.drawImage('haus.jpg',20*mm,112*mm,width=245*mm,height=138*mm)
    x=278*mm; y=H-55*mm; c.setFont('Helvetica-Bold',14); c.drawString(x,y,'Räume'); g0=None
    for r in ROOMS:
        if r[0]!=g0: y-=9*mm; c.setFont('Helvetica-Bold',10.5); c.drawString(x,y,{'EG':'Erdgeschoss','DG':'Dachgeschoss'}[r[0]]); g0=r[0]
        y-=7*mm; c.setFont('Helvetica',10.5); c.drawString(x,y,r[1]); c.drawRightString(W-20*mm,y,de(flaeche(r),1)+' m²')
    y-=9*mm; c.setFont('Helvetica-Bold',11); c.drawString(x,y,'Wohnfläche'); c.drawRightString(W-20*mm,y,de(WFL,1)+' m²')
    y-=14*mm; c.setFont('Helvetica-Bold',11); c.drawString(x,y,'(Ideen für später, nicht im Preis)'); c.setFont('Helvetica',10.5)
    for n_,v in spaeter.summen().items(): y-=6.5*mm; c.drawString(x,y,f'({n_})'); c.drawRightString(W-20*mm,y,f'({v:,.0f} €)'.replace(',','.'))
    y=101*mm; c.setFont('Helvetica-Bold',14); c.drawString(20*mm,y,'Kosten, grob geschätzt')
    for a,b,t in kosten():
        y-=5.6*mm; c.setFont('Helvetica',10.5); c.drawString(20*mm,y,a); c.drawRightString(122*mm,y,f'{b:,.0f} €'.replace(',','.')); c.setFillGray(.35); c.setFont('Helvetica',9.5); c.drawString(128*mm,y,t); c.setFillGray(0)
    y-=7.5*mm; c.setFont('Helvetica-Bold',11); c.drawString(20*mm,y,'Zusammen'); c.drawRightString(122*mm,y,'400.000 €'); c.showPage()
    for i,s in enumerate(BLAETTER):
        k=1000/s.mst*mm; xs,ys=[],[]
        for p in s.p:
            if p['t']=='poly': xs+=[q[0] for q in p['p']]; ys+=[q[1] for q in p['p']]
            elif p['t']=='dim': (ys if p['v'] else xs).extend((p['a'],p['b'])); (xs if p['v'] else ys).append(p['pos'])
        bw,bh=(max(xs)-min(xs))*k,(max(ys)-min(ys))*k
        assert bw<400*mm and bh<258*mm,(s.name,bw/mm,bh/mm)
        ox=W/2-(max(xs)+min(xs))/2*k; oy=156*mm-(max(ys)+min(ys))/2*k; X=lambda v:ox+v*k; Y=lambda v:oy+v*k
        rahmen(s.name,f'Maßstab 1:{s.mst} (A3)',i+2)
        def tx(x,y,t,h,a='m',r=0):
            c.saveState(); c.translate(x,y); c.rotate(r); c.setFont('Helvetica',h); (c.drawString if a=='l' else c.drawCentredString)(0,0,t); c.restoreState()
        for p in s.p:
            gr,lw=ST_.get(p['l'],(.15,.35)); c.setStrokeGray(gr); c.setLineWidth(lw*mm*.7); c.setDash([2*mm,1.2*mm] if p['l']=='HILFS' else [])
            if p['t']=='poly':
                q=c.beginPath(); q.moveTo(X(p['p'][0][0]),Y(p['p'][0][1]))
                for a,b in p['p'][1:]: q.lineTo(X(a),Y(b))
                if p['z']: q.close()
                c.setFillGray(.35); c.drawPath(q,1,1 if p['f'] else 0)
            elif p['t']=='text': c.setFillGray(0); tx(X(p['x']),Y(p['y']),p['s'],max(p['h']*k*1.25,6.5),p['a'],p['r'])
            else:
                a,b,q=p['a'],p['b'],p['pos']; t=1.1*mm; c.setFillGray(0); f=7 if (b-a)*k>8*mm else 5
                if p['v']:
                    x=X(q); c.line(x,Y(a),x,Y(b)); [c.line(x-t,Y(v)-t,x+t,Y(v)+t) for v in(a,b)]; tx(x-1*mm,Y((a+b)/2),masstext(b-a),f,r=90)
                else:
                    y=Y(q); c.line(X(a),y,X(b),y); [c.line(X(v)-t,y-t,X(v)+t,y+t) for v in(a,b)]; tx(X((a+b)/2),y+1*mm,masstext(b-a),f)
        c.setDash([]); c.showPage()
    c.save()
def web():
    k=dict(B=B,T=T,AW=AW,X0=X0,X1=X1,Y0=Y0,Y1=Y1,H=H_EG,OK=OKDG,KNIE=KNIE,TAN=TAN,DACH=DACH,UEB=UEB,GEL=GEL,GX=GX,GY0=GY0,GH=GH,GW=GW,ST=ST,PLOT=PLOT,FIRST=FIRST)
    d=dict(k=k,open=OPEN,walls=WALLS,df=DFENSTER,dfy=DFY,ter=TER,ued=UED,sp=spaeter.LAGE,voute=licht.VOUTE,pax2=[[*x,schrank.shop(x[3]),schrank.artikel(x[3])] for x in einrichtung.vergleich.PAX2],spaeter=spaeter.LISTE,moeb=MOEB,wfl=WFL,rooms=[[r[0],r[1],flaeche(r)] for r in ROOMS],kosten=kosten(),material=material.liste(sys.modules[__name__]),einr=einrichtung.LISTE,pax=einrichtung.vergleich.PAX,dinge=dinge.liste(),
      blaetter=[dict(id=s.id,name=s.name,mst=s.mst,p=s.p) for s in BLAETTER])
    open('daten.js','w').write('window.HAUS='+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';\n')
if __name__=='__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__))); import excel; web(); excel.schreiben(material.liste(sys.modules[__name__]),BUDGET,einrichtung.LISTE); dxf(); pdf(); schrank.pdf(einrichtung.vergleich.PAX2); print('Wohnfläche',WFL,[(r[1],flaeche(r)) for r in ROOMS]); print(kosten(),'First',FIRST)
