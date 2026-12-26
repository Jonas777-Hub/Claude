# Raeume und Moebel fuer haus_innen.py (wird dort ausgefuehrt). Lagen wie MOEB in haus.py.
def laibung(o,g):
    """Leibung einer Oeffnung: Seiten, Sturz und Schwelle oder Bank"""
    ax,(c0,c1),a,b,z0,z1,art,d=o; z=0 if g=='EG' else OK; P=lambda s,c,h:(s,c,h) if ax=='x' else (c,s,h); mi=P((a+b)/2,(c0+c1)/2,(z0+z1)/2); m=WEISS if art!='durch' else WANDM
    for s in(a,b): viereck(P(s,c0,z0),P(s,c1,z0),P(s,c1,z1),P(s,c0,z1),m,mi)
    viereck(P(a,c0,z1),P(b,c0,z1),P(b,c1,z1),P(a,c1,z1),m,mi)
    viereck(P(a,c0,z0),P(b,c0,z0),P(b,c1,z0),P(a,c1,z0),HOLZ if z0-z>.02 else EICHE,mi)
def fenster(g,w,a,b,z0,z1,art):
    z=0 if g=='EG' else OK; z0+=z; z1+=z; t=.06; o0={'S':.12,'N':T-.2,'W':.12,'E':B-.2}[w]; sn=w in'SN'
    k_=lambda u0,v0,u1,v1,m=RAHMEN,d=0:K(u0,o0+d,v0,u1,o0+.08-d,v1,m,0) if sn else K(o0+d,u0,v0,o0+.08-d,u1,v1,m,0)
    if art=='haustuer':
        t=.05; k_(a,z1-t,b,z1); k_(a,z0,a+t,z1); k_(b-t,z0,b,z1)                                    # Fluegel steht offen in die Diele
        x0,y1_=a+t+.01,o0+.02; y0_=y1_-(b-a)+.1; K(x0,y0_,z0+.008,x0+.06,y1_,z1-t-.01,RAHMEN,0)
        for u in(-.004,.056): K(x0+u,y0_+.12,z0+.35,x0+u+.008,y0_+.26,z1-.4,M('Lack',(.75,.85,.9)),0)
        for u in(-.05,.08): K(x0+u,y0_+.06,z0+1.0,x0+u+.03,y0_+.2,z0+1.03,CHROM,0)
        return
    if art=='schiebe':                                                                               # rechter Fluegel ist vor den linken geschoben
        m=(a+b)/2; k_(a,z0,b,z0+.02); k_(a,z1-t,b,z1); k_(a,z0,a+t,z1); k_(b-t,z0,b,z1)
        for u0,u1,v in((a+t,m+.04,.01),(a+t+.05,m+.09,.075)):
            for c in((u0,z0+.02,u0+t,z1-t),(u1-t,z0+.02,u1,z1-t),(u0+t,z0+.02,u1-t,z0+.09),(u0+t,z1-t-.06,u1-t,z1-t)): K(c[0],o0+v,c[1],c[2],o0+v+.05,c[3],RAHMEN,0)
            K(u0+t,o0+v+.02,z0+.09,u1-t,o0+v+.028,z1-t-.06,GLAS,0)
        K(m+.05,o0+.125,z0+.95,m+.07,o0+.15,z0+1.15,CHROM,0); return
    if art=='tuer': return
    k_(a,z0,b,z0+t); k_(a,z1-t,b,z1); k_(a,z0,a+t,z1); k_(b-t,z0,b,z1)
    if b-a>1.2: k_((a+b)/2-t/2,z0,(a+b)/2+t/2,z1)
    k_(a+t,z0+t,b-t,z1-t,GLAS,.037)
    m=(a+b)/2 if b-a>1.2 else b-.03; q=(z0+z1)/2 if z1-z0<2 else z0+1; i=.08 if w in'SW' else 0
    if sn: K(m-.012,o0+i-(.03 if w=='N' else 0),q,m+.012,o0+i+(.03 if w=='S' else 0),q+.12,CHROM,0)
    else: K(o0+i-(.03 if w=='E' else 0),m-.012,q,o0+i+(.03 if w=='W' else 0),m+.012,q+.12,CHROM,0)
def tuer(q,d,g):
    z=0 if g=='EG' else OK; qu=q[3]-q[1]>q[4]-q[2]; c0,c1=(q[2],q[4]) if qu else (q[1],q[3]); a,b,ende,s=d; h=z+2.05
    P=lambda s0,c,z0,s1,c_,z1,m:K(s0,c,z0,s1,c_,z1,m,0) if qu else K(c,s0,z0,c_,s1,z1,m,0)
    for c,e in((c0-.012,c0),(c1,c1+.012)):
        P(a-.06,c,z,a,e,h+.06,WEISS); P(b,c,z,b+.06,e,h+.06,WEISS); P(a,c,h,b,e,h+.06,WEISS)
    if s==0:                                                     # Schiebetuer, steckt offen in der Wand; nur die Kante schaut heraus
        m=(c0+c1)/2; P(b-.05,m-.02,z+.008,b,m+.02,z+2.03,WEISS); P(a,m-.012,z+2.035,b,m+.012,z+2.05,CHROM); P(b-.052,m-.021,z+.98,b-.03,m+.021,z+1.1,CHROM); return
    n=len(ALLE); w=b-a-.02; K(0,-.02,.008,w,.02,2.03,WEISS,0)
    for y in(-.06,.05): K(w-.17,y,1.03,w-.05,y+.012,1.05,CHROM,0)
    for y in(-.055,.02): K(w-.066,y,1.034,w-.052,y+.035,1.046,CHROM,0)
    bpy.context.view_layer.update(); an=(b-.03 if ende else a+.03); w_=(0 if s>0 else pi) if not qu else (pi/2 if s>0 else -pi/2)
    w_+=(.12 if ende else -.12)*(1 if (s>0)==(not qu) else -1); lage=(an,c1+.02 if s>0 else c0-.02) if qu else (c1+.02 if s>0 else c0-.02,an)
    Mx=Matrix.Translation((*lage,z))@Matrix.Rotation(w_,4,'Z')
    for o,_ in ALLE[n:]: o.matrix_world=Mx@o.matrix_world
def schrank(w,t,h=2.1,n=2,m=WEISS,griff=True,sockel=.06):
    K(0,.02,0,w,t,h,m,0)
    for i in range(n):
        a=w*i/n+.002; b=w*(i+1)/n-.002; K(a,0,sockel,b,.018,h-.004,m,0)
        if griff: x=b-.05 if i%2==0 else a+.04; K(x,-.022,h*.45,x+.01,0,h*.45+.18,RAHMEN,0)
def kommode(w,t,h=.45,n=3,m=WEISS,platte=HOLZ,reihen=1,sockel=.05):
    K(0,.02,sockel,w,t,h-.02,m,0); K(-.004,-.004,h-.02,w+.004,t,h,platte,0); K(.03,.05,0,w-.03,t-.03,sockel,SCHW,0)
    for i in range(n):
        for j in range(reihen): u=(h-.03-sockel)/reihen; K(w*i/n+.003,0,sockel+.004+u*j,w*(i+1)/n-.003,.018,sockel+u*(j+1)-.004,m,0); K(w*(i+.5)/n-.06,-.014,sockel+u*(j+1)-.03,w*(i+.5)/n+.06,0,sockel+u*(j+1)-.02,RAHMEN,0)
def unterschraenke(w,t,teile,h=.92):
    K(0,.05,0,w,t,.1,SCHW,0); K(0,.02,.1,w,t,h-.04,SALBEI,0); x=0; s=w/sum(a for a,_ in teile)
    for a,art in teile:
        b=x+a*s
        if art=='blind': pass
        elif art=='ofen':
            K(x+.003,0,.1,b-.003,.018,.22,SALBEI,0); K(x+.003,-.004,.225,b-.003,.018,h-.045,SCHW,0); K(x+.05,-.007,.3,b-.05,-.003,.66,M('Glanz',(.012,.012,.014)),0); rohr([(x+.05,-.045,.72),(b-.05,-.045,.72)],.009,CHROM)
            for i in range(4): rund(x+.12+i*(b-x-.24)/3,-.012,.785,.815,.016,CHROM)
        else:
            nn=art; hh=(h-.145)/nn
            for j in range(nn): K(x+.002,0,.1+hh*j+.002,b-.002,.018,.1+hh*(j+1)-.002,SALBEI,0); K((x+b)/2-.08,-.02,.1+hh*(j+1)-.05,(x+b)/2+.08,-.004,.1+hh*(j+1)-.04,RAHMEN,0)
        x=b
def oberschraenke(w,t,n,z0=1.45,h=.72):
    K(0,.02,z0,w,t,z0+h,SALBEI,0); K(.02,.06,z0-.012,w-.02,.075,z0-.001,led((1,.84,.62),14),0)
    for i in range(n): K(w*i/n+.002,0,z0-.01,w*(i+1)/n-.002,.018,z0+h,SALBEI,0)
def stuhl(w,t):
    for x,y in((.05,.06),(w-.05,.06),(.07,t-.05),(w-.07,t-.05)): rohr([(x,y,0),(x+(w/2-x)*.2,y+(t/2-y)*.2,.44)],.011,RAHMEN)
    polster(0,0,.43,w,t,.465,WEISSST,.017,.5)
    N=9; ri=[]
    for i in range(N):
        u=-1+2*i/(N-1); x=w/2+u*w*.47; y=t-.01-.05*u*u; ri.append([(x,y,.56),(x,y+.018,.56),(x,y+.05,.70),(x,y+.07,.82-.03*u*u),(x,y+.05,.82-.03*u*u),(x,y+.032,.70)])
    loft(ri,WEISSST,0)
    for x in(.09,w-.09): rohr([(x,t-.06,.44),(x,t+.005,.6)],.009,RAHMEN)
def buerostuhl(x,y,a):
    n=len(ALLE); polster(-.24,-.24,.44,.24,.24,.52,GRAUST,.03,.5); kissen(0,.24,.6,.42,.46,.06,GRAUST,-.12); rohr([(0,0,.08),(0,0,.44)],.025,RAHMEN); rohr([(0,.1,.46),(0,.27,.5),(0,.29,.75)],.014,RAHMEN)
    for i in range(5): q=i*2*pi/5; rohr([(0,0,.09),(.27*math.cos(q),.27*math.sin(q),.05)],.014,RAHMEN); rund(.27*math.cos(q),.27*math.sin(q),0,.05,.024,SCHW)
    bpy.context.view_layer.update(); Mx=Matrix.Translation((x,y,0))@Matrix.Rotation(a,4,'Z')
    for o,_ in ALLE[n:]: o.matrix_world=Mx@o.matrix_world
def tisch(w,t,h=.74,m=HOLZ,lade=0):
    K(0,0,h-.03,w,t,h,m,0)
    for x in(.03,w-.07):
        for y in(.03,t-.07): K(x,y,0,x+.04,y+.04,h-.03,RAHMEN,0)
    K(.05,t-.06,h-.09,w-.05,t-.045,h-.03,RAHMEN,0); K(.05,.045,h-.07,w-.05,.06,h-.03,RAHMEN,0)
    if lade: K(w-.45,.02,h-.55,w-.08,t-.05,h-.03,WEISS,0); [K(w-.447,.004,h-.547+i*.172,w-.083,.02,h-.378+i*.172,WEISS,0) for i in range(3)]
def bett(w,l,decke,m=HOLZ,kiss=2,h=.5):
    """Kopf bei y=l"""
    K(0,0,.08,w,l-.05,.28,m,0); K(0,l-.05,0,w,l,1.0,m,0); K(.08,.1,0,w-.08,l-.1,.08,SCHW,0); polster(.03,.03,.27,w-.03,l-.06,h-.03,WEISSST,.06,.12)
    ri=[]; a,b=.0,l*.72                                       # Decke, haengt seitlich ueber
    for i in range(15):
        y=a+(b-a)*i/14; e=.012*math.sin(y*9); r=[]
        pr=[(-.02,.30),(-.03,.40),(0,h+.0),(.06,h+.045),(w*.25,h+.06+e),(w*.5,h+.05-e),(w*.75,h+.06+e),(w-.06,h+.045),(w,h),(w+.03,.40),(w+.02,.30)]
        r=[(x,y+.012*math.sin(x*7),z) for x,z in pr]+[(min(max(x,.0),w),y,z-.022) for x,z in reversed(pr)]; ri.append(r)
    loft(ri,decke,0); polster(-.03,b-.10,h+.035,w+.03,b+.22,h+.085,WEISSST,.025,.15)
    b_=w/kiss
    for i in range(kiss): kissen(b_*(i+.5),l-.36,h+.0,b_*.84,.42,.15,WEISSST,-.5); 
    if kiss>1:
        for i in range(2): kissen(w*(.33+.34*i),l-.56,h+.03,.42,.38,.13,M('Stoff',(.30,.36,.31)) if i else LEINEN,-.55,.06)
def teppich(x0,y0,x1,y1,c,rand=None):
    K(x0,y0,0,x1,y1,.012,M('Stoff',c),0)
    if rand: [K(a,b,.012,c_,d,.0135,M('Stoff',rand),0) for a,b,c_,d in((x0+.08,y0+.08,x1-.08,y0+.1),(x0+.08,y1-.1,x1-.08,y1-.08),(x0+.08,y0+.1,x0+.1,y1-.1),(x1-.1,y0+.1,x1-.08,y1-.1))]
def wc_(w,t):
    """Rueckwand bei y=t"""
    K(-.12,t-.14,0,w+.12,t,1.12,WEISS,0); K(-.13,t-.15,1.12,w+.13,t,1.14,HOLZ,0); K(w/2-.12,t-.148,.92,w/2+.12,t-.14,1.06,CHROM,0)
    c=w/2; L=t-.14; ri=[]
    for z,f in((.14,.55),(.2,.78),(.3,.95),(.37,1),(.41,1)): ri.append([(c+.18*f*math.copysign(abs(math.cos(a))**.8,math.cos(a)),L-(L/2)*(1 if f>.9 else .9)+L/2*f*math.copysign(abs(math.sin(a))**(.45 if math.sin(a)>0 else 1),math.sin(a)),z) for a in[2*pi*i/24 for i in range(24)]])
    loft(ri,KERAMIK,0); loft([[(c+(x-c)*1.01,L/2+(y-L/2)*1.0,z) for x,y,_ in ri[-1]] for z in(.412,.432)],KERAMIK,0)
def waschtisch(w,t,h=.85,schr=True,becken=.42):
    if schr:
        K(0,.02,.28,w,t,h-.12,HOLZ,0)
        for j in(0,1): K(.003,0,.283+j*.225,w-.003,.018,.5+j*.225,HOLZ,0); K(w/2-.1,-.016,.47+j*.225,w/2+.1,0,.48+j*.225,RAHMEN,0)
        K(-.005,-.01,h-.12,w+.005,t,h-.09,KERAMIK,0)
    z0=h-.09 if schr else h-.14; c=w/2; b=min(becken,w)/2; q=[2*pi*i/28 for i in range(28)]; f=lambda v:math.copysign(abs(v)**.5,v); R_=lambda s,z,dy=0:[(c+b*s*f(math.cos(a)),(t-.05)/2+dy+(t-.07)/2*s*f(math.sin(a)),z) for a in q]
    loft([R_(.86,z0),R_(1,z0+.05),R_(1,h+.03),R_(.93,h+.03),R_(.86,h-.02),R_(.4,h-.06)],KERAMIK,0)
    rohr([(c,t-.035,h-.09),(c,t-.035,h+.16),(c,t-.06,h+.185),(c,t-.15,h+.175),(c,t-.155,h+.15)],.010,CHROM); K(c-.008,t-.045,h+.185,c+.008,t+.0,h+.195,CHROM,0)
def spiegel_(w,h,rahmen=RAHMEN,licht=False):
    K(0,0,0,w,.02,h,rahmen,0); K(.015,-.004,.015,w-.015,-.001,h-.015,SPIEGEL,0)
    if licht: K(.02,-.03,h+.0,w-.02,.02,h+.035,led((1,.93,.82),16),0)
def haengeleuchte(x,y,z,zo,r=.17,m=RAHMEN,e=26):
    rohr([(x,y,z+.17),(x,y,zo)],.003,SCHW); rund(x,y,zo-.02,zo,.05,m); rund(x,y,z,z+.18,1,m,profil=[(0,r),(.25,r*.93),(.6,r*.62),(.88,r*.25),(1,.02)],n=24); rund(x,y,z+.03,z+.09,.045,LAMPE); punkt((x,y,z-.02),e*.12,e)
def waschmaschine(w,t,h=.85):
    K(0,.02,0,w,t,h,WEISS,0); K(.003,0,.03,w-.003,.02,h-.003,WEISS,0); K(.03,-.002,h-.1,w-.2,0,h-.03,M('Lack',(.6,.6,.6)),0); c=w/2
    for r,y,m in((.17,-.03,CHROM),(.135,-.034,M('Glanz',(.02,.025,.03)))): loft([[(c+r*math.cos(2*pi*i/28),e,h*.46+r*math.sin(2*pi*i/28)) for i in range(28)] for e in(0,y)],m,0)
    loft([[(w-.12+.026*math.cos(2*pi*i/16),e,h-.065+.026*math.sin(2*pi*i/16)) for i in range(16)] for e in(0,-.02)],CHROM,0)
# ================= Erdgeschoss
n0=neu()
for (g,n),p in RAEUME.items():
    if g=='EG': raum(g,p,WANDM,EICHE if n=='essen' else FLIESE,{('y',4.665):AKZENT} if n=='essen' else {('x',5.835):AKZENT,('x',Y1):AKZENT} if n=='wc' else {})
for o in OEFF['EG']: laibung(o,'EG')
for f,w_,a,b,z0,z1,art in OPEN:
    if f=='EG': fenster(f,w_,a,b,z0,z1,art)
for q_ in WALLS:
    if q_[0]=='EG': [tuer(q_,d,'EG') for d in q_[5]]
# Tuer Kueche zur Garage, offen in die Garage
tuer(['EG',0,0,AW,T],[4.55,5.43,1,-1],'EG')
# Kueche: U-Form
ort((X0,5.5,X0+.6,Y1),'E',lambda w,t:unterschraenke(w,t,[(.6,3),(.6,'ofen'),(.435,'blind')]))
ort((X0+.6,Y1-.6,2.165,Y1),'S',lambda w,t:unterschraenke(w,t,[(.6,1),(.6,1)]))
ort((2.165,5.45,2.765,Y1),'W',lambda w,t:unterschraenke(w,t,[(.6,'blind'),(.485,3),(.6,1)]))
for a in((X0,5.49,X0+.62,Y1),(X0+.62,Y1-.62,2.145,Y1),(2.145,5.44,2.765,Y1)): K(a[0],a[1],.88,a[2],a[3],.92,HOLZ,0)
ort((X0,5.5,X0+.35,Y1),'E',lambda w,t:oberschraenke(w,t,3)); ort((2.415,5.45,2.765,Y1),'W',lambda w,t:oberschraenke(w,t,3))
K(X0+.001,5.5,.92,X0+.012,Y1,1.45,BADFL,0); K(2.753,5.45,.92,2.764,Y1,1.45,BADFL,0); K(X0+.012,Y1-.012,.92,2.753,Y1-.001,1.29,BADFL,0)
K(X0+.05,6.11,.921,X0+.56,6.69,.926,M('Glanz',(.012,.012,.014)),0)                 # Kochfeld
rund(X0+.2,6.26,.927,1.06,.1,M('Metall',(.45,.46,.47))); rund(X0+.2,6.26,1.06,1.067,.103,M('Metall',(.45,.46,.47))); rund(X0+.2,6.26,1.067,1.09,.014,SCHW); rund(X0+.4,6.52,.927,.985,.13,SCHW,.14); K(X0+.52,6.505,.968,X0+.72,6.53,.982,SCHW,0)
K(1.22,Y1-.51,.915,1.78,Y1-.12,.922,CHROM,0); K(1.25,Y1-.48,.917,1.75,Y1-.17,.9235,M('Metall',(.12,.12,.13)),0); rohr([(1.5,Y1-.075,.92),(1.5,Y1-.075,1.2),(1.5,Y1-.1,1.245),(1.5,Y1-.2,1.25),(1.5,Y1-.25,1.23),(1.5,Y1-.26,1.18)],.012,CHROM)
rund(2.5,5.65,.92,1.1,1,M('Metall',(.5,.5,.5)),profil=[(0,.075),(.1,.078),(.8,.055),(1,.05)]); rohr([(2.42,5.65,.98),(2.38,5.65,1.0),(2.38,5.65,1.08),(2.44,5.65,1.1)],.008,SCHW)
K(2.3,6.05,.92,2.62,6.3,.94,M('Holz',(.42,.25,.12)),0); rund(2.46,6.2,.94,1.0,.05,M('Obst',(.55,.24,.08)),.04)
rund(2.5,6.62,.92,.99,1,M('Keramik',(.7,.68,.62)),profil=[(0,.05),(.5,.12),(1,.15)])
for i,(x,y,c) in enumerate(((2.46,6.59,(.55,.07,.04)),(2.55,6.62,(.25,.4,.06)),(2.5,6.68,(.65,.35,.04)),(2.5,6.62,(.55,.07,.04)))): rund(x,y,.965+(.04 if i==3 else 0),1.04+(.04 if i==3 else 0),1,M('Obst',c),profil=[(0,.012),(.2,.032),(.5,.04),(.8,.032),(1,.01)],n=12)
pflanze(.62,6.95,.92,.32,.07,14); pflanze(1.2,7.2,1.30,.2,.045,12)
deckenlampe(1.56,5.55,H,.19,42)
# Speisekammer
def regal(w,t,h=2.1,boeden=6,m=WEISS,voll='vorrat'):
    for x in(0,w-.02): K(x,0,0,x+.02,t,h,m,0)
    for i in range(boeden):
        z=.06+i*(h-.08)/(boeden-1); K(.02,0,z-.02,w-.02,t,z,m,0)
        if i==boeden-1: break
        x=.05
        while x<w-.2:
            q=random.random()
            if voll=='buch': b=R(.2,.34); buecher(x,min(w-.04,x+b),.03,z,.25,.2); x+=b+.06; continue
            if q<.3 or i==0: b=min(.34,w-x-.04); kiste(x,.03,z,x+b,t-.03,z+.2,random.choice([(.45,.32,.18),(.20,.18,.16),(.62,.56,.46)])); x+=b+.03
            elif q<.7:
                for u in(0,1): rund(x+.05,.1+u*.14,z,z+.17,.045,M('Glas_',random.choice([(.65,.50,.28),(.55,.22,.10),(.70,.66,.55),(.32,.17,.08)]))); rund(x+.05,.1+u*.14,z+.17,z+.19,.047,M('Metall',(.6,.5,.3)))
                x+=.11
            else:
                for u in(0,1): rund(x+.04,.1+u*.12,z,z+R(.1,.13),.037,M('Metall',random.choice([(.5,.08,.06),(.12,.26,.38),(.6,.58,.5)])))
                x+=.09
ort((3.8,4.46,4.16,5.7),'W',regal)
deckenlampe(3.3,5.1,H,.13,18)
# Gaeste-WC
ort((2.881,6.6,3.45,6.98),'E',wc_); ort((3.0,5.836,3.4,6.1),'N',lambda w,t:waschtisch(w,t,.85,False,.4)); ort((2.98,5.836,3.42,5.856),'N',lambda w,t:spiegel_(w,.75),1.15)
K(3.62,Y1-.05,1.0,3.9,Y1-.03,1.02,CHROM,0); K(3.66,Y1-.055,.62,3.86,Y1-.025,1.02,M('Stoff',(.62,.26,.12)),0); rund(3.17,Y1-.06,.62,.72,.05,WEISSST); deckenlampe(3.6,6.45,H,.13,18)
# Essen
ort((2.55,2.5,4.35,3.4),'S',lambda w,t:tisch(w,t,.75))
for x in(2.68,3.24,3.80): ort((x,2.02,x+.42,2.44),'N',stuhl); ort((x,3.46,x+.42,3.88),'S',stuhl)
for x in(1.88,3.0,3.9): haengeleuchte(x,2.95,1.6 if x<2 else 1.45,H,.17 if x<2 else .19,e=26)
rund(3.35,2.95,.75,.79,1,M('Keramik',(.30,.36,.31)),profil=[(0,.07),(.6,.15),(1,.18)]); vase(3.87,3.03,.75,.24,(.75,.72,.66))
for i in range(7): rohr([(3.87,3.03,.95),(3.87+.05*math.cos(i*.9),3.03+.05*math.sin(i*.9),1.12),(3.87+.14*math.cos(i*.9),3.03+.14*math.sin(i*.9),1.27+.03*(i%3))],.0025,GRUEN); rund(3.87+.14*math.cos(i*.9),3.03+.14*math.sin(i*.9),1.25+.03*(i%3),1.31+.03*(i%3),1,M('Blatt',(.62,.52,.30)),profil=[(0,.004),(.4,.02),(1,.003)],n=8)
# Kuecheninsel, schwarz mit Eiche: Schubladen zur Kueche, Platz fuer zwei Hocker zum Essbereich
def insel(w,t,h=.9):
    K(0,0,h-.04,w,t,h,HOLZ,0)
    for x in(.02,w-.07):
        for y in(.02,t-.07): K(x,y,0,x+.05,y+.05,h-.04,RAHMEN,0)
    T_=.5; K(.03,.03,h-.27,w-.03,T_,h-.04,RAHMEN,0); K(.03,T_-.015,.12,w-.03,T_,h-.04,RAHMEN,0)
    for i in(0,1): u=.035+i*(w-.07)/2; K(u,.012,h-.262,u+(w-.07)/2-.006,.03,h-.05,RAHMEN,0); K(u+.2,-.012,h-.165,u+(w-.07)/2-.2,.012,h-.15,CHROM,0)
    for z in(.12,.4): K(.03,.03,z-.03,w-.03,T_,z,HOLZ,0)
    kiste(.12,.08,.12,.5,.42,.34,(.45,.32,.18)); kiste(.6,.08,.12,.98,.42,.34,(.20,.18,.16)); rund(.3,.25,.4,.52,1,M('Keramik',(.7,.68,.62)),profil=[(0,.07),(.6,.14),(1,.16)]); rund(.8,.25,.4,.55,.11,M('Metall',(.5,.5,.5)))
ort((1.25,2.55,2.51,3.34),'N',insel)
K(1.4,3.0,.9,1.8,3.24,.92,M('Holz',(.42,.25,.12)),0); rund(2.2,2.95,.9,.98,1,M('Keramik',(.30,.36,.31)),profil=[(0,.06),(.5,.13),(1,.16)])
for x,y,c in((2.16,2.92,(.55,.07,.04)),(2.25,2.94,(.25,.4,.06)),(2.2,3.02,(.65,.35,.04))): rund(x,y,.93,1.01,1,M('Obst',c),profil=[(0,.012),(.2,.032),(.5,.04),(.8,.032),(1,.01)],n=12)
def hocker(w,t):
    for x in(.03,w-.03):
        for y in(.03,t-.03): rohr([(x,y,0),(x+(w/2-x)*.25,y+(t/2-y)*.25,.61)],.011,RAHMEN)
    rohr([(.05,.05,.22),(w-.05,.05,.22),(w-.05,t-.05,.22),(.05,t-.05,.22),(.05,.05,.22)],.009,RAHMEN); polster(.02,.02,.6,w-.02,t-.02,.635,SCHW,.015,.5)
    for x in(.08,w-.08): rohr([(x,t-.06,.62),(x,t-.01,.86)],.009,RAHMEN)
    K(.05,t-.022,.8,w-.05,t-.002,.88,SCHW,0)
for x in(1.42,1.95): ort((x,2.17,x+.4,2.56),'N',hocker)
vorhang(.85,1.28,Y0+.1,.02,2.38,LEINEN,7); vorhang(3.72,4.15,Y0+.1,.02,2.38,LEINEN,7); rohr([(.75,Y0+.1,2.39),(4.25,Y0+.1,2.39)],.011,RAHMEN)
pflanze(.75,.85,0,1.35,.17,22); ort((X0,2.05,X0+.02,2.75),'E',lambda w,t:bild(w,.95,KUNST),1.2); ort((X0,2.9,X0+.02,3.6),'E',lambda w,t:bild(w,.95,KUNST2),1.2)
# Wohnen
teppich(5.4,1.3,8.0,3.25,(.62,.57,.49),(.30,.36,.31))
SOFA=M('Stoff',(.20,.255,.26))
# grosses Ecksofa 257 x 297 cm: ein Schenkel am Raumteiler, einer an der Wand zur Treppe
def ecksofa(x0,y0,x1,y1,t=.95):
    for x,y in((x0+.05,y0+.05),(x0+t-.1,y0+.05),(x1-.1,y1-t+.05),(x1-.1,y1-.1),(x0+.05,y1-.1)): K(x,y,0,x+.05,y+.05,.09,SCHW,0)
    polster(x0,y0,.08,x0+t,y1,.30,SOFA,.03,.1); polster(x0+t-.1,y1-t,.08,x1,y1,.30,SOFA,.03,.1)
    polster(x0,y0,.12,x0+.25,y1,.68,SOFA,.05,.1); polster(x0,y1-.25,.12,x1,y1,.68,SOFA,.05,.1)
    polster(x0,y0,.12,x0+t,y0+.22,.54,SOFA,.05,.15); polster(x1-.22,y1-t,.12,x1,y1,.54,SOFA,.05,.15)
    q=(y1-t-y0-.22)/2
    for j in(0,1): polster(x0+.24,y0+.225+j*q,.29,x0+t+.01,y0+.215+(j+1)*q,.45,SOFA,.05,.18); kissen(x0+.36,y0+.22+(j+.5)*q,.42,q-.03,.4,.18,SOFA,-.16,pi/2)
    polster(x0+.24,y1-t-.0,.29,x0+t,y1-.24,.45,SOFA,.05,.18); q=(x1-.22-x0-t)/2
    for j in(0,1): polster(x0+t+.005+j*q,y1-t-.01,.29,x0+t-.005+(j+1)*q,y1-.24,.45,SOFA,.05,.18); kissen(x0+t+(j+.5)*q,y1-.36,.42,q-.03,.4,.18,SOFA,-.16)
    kissen(x0+.62,y1-.36,.42,.6,.4,.18,SOFA,-.16)
    for x,y,c,w in((x0+.56,y0+.5,(.50,.24,.13),pi/2),(x0+.55,y1-.6,(.62,.57,.49),pi/4),(x1-.5,y1-.55,(.50,.24,.13),-.1),(x1-.95,y1-.56,(.30,.36,.31),.1)): kissen(x,y,.45,.45,.43,.13,M('Stoff',c),-.3,w)
ecksofa(4.69,1.69,7.66,4.25)
ort((6.25,1.95,6.8,2.85),'E',lambda w,t:tisch(w,t,.4)); K(6.38,2.4,.4,6.58,2.66,.43,M('Papier',(.62,.26,.12)),0); K(6.4,2.42,.43,6.57,2.63,.45,M('Papier',(.75,.72,.65)),0); vase(6.52,2.15,.4,.16,(.08,.09,.09))
ort((8.72,1.5,X1,3.2),'W',lambda w,t:kommode(w,t,.45,3)); K(X1-.075,1.51,.66,X1-.03,3.19,1.62,SCHW,0); K(X1-.03,2.1,.95,X1,2.6,1.3,SCHW,0); K(X1-.078,1.522,.675,X1-.074,3.178,1.608,M('Glanz',(.012,.013,.016)),0)
pflanze(8.93,1.15,0,1.1,.15,20)
for i,(x,z,w_) in enumerate(((6.12,1.35,.5),(6.7,1.35,.5),(7.28,1.35,.5))): ort((x,4.245,x+w_,4.265),'S',lambda w,t,i=i:bild(w,.7,[KUNST,KUNST2,KUNST][i]),z)
K(7.2,.2,.0,8.8,.82,.40,WEISS,0); K(7.2,.2,.40,8.8,.84,.43,HOLZ,0); polster(7.23,.23,.43,8.77,.80,.51,LEINEN,.03,.1); kissen(7.42,.52,.51,.42,.42,.13,M('Stoff',(.50,.24,.13)),-.25,pi/2+.2); kissen(8.58,.52,.51,.42,.42,.13,M('Stoff',(.30,.36,.31)),-.25,-pi/2)
for i in(0,1,2): K(7.2+i*.533+.004,.822,.02,7.2+(i+1)*.533-.004,.838,.39,WEISS,0)
vorhang(4.72,4.98,Y0+.1,.02,2.38,LEINEN,4); vorhang(6.43,6.72,Y0+.1,.02,2.38,LEINEN,4); rohr([(4.68,Y0+.1,2.39),(6.75,Y0+.1,2.39)],.011,RAHMEN)
rund(4.9,1.42,0,.02,.14,RAHMEN); rohr([(4.9,1.42,.02),(4.9,1.42,1.45)],.011,RAHMEN); rund(4.9,1.42,1.38,1.68,.19,led((1,.80,.55),2.2),.14); punkt((4.9,1.42,1.76),2,16); punkt((4.9,1.42,1.3),2,16)
haengeleuchte(6.5,2.4,1.95,H,.24,M('Lack',(.75,.72,.66)),50)
# Diele und Treppe
def garderobe(w,t):
    schrank(w,t,2.0,3)
ort((4.32,6.715,5.8,Y1),'S',garderobe)
dx=(ST['x1']-ST['x0'])/14; dh=OK/15; y0,y1=ST['y0'],ST['y1']
for i in range(14):
    xa,xb,zt=ST['x1']-(i+1)*dx,ST['x1']-i*dx,(i+1)*dh; K(xa-.0,y0+.001,zt-.04,xb+.025,y1+.02,zt,HOLZ,0); viereck((xb,y0,zt-dh),(xb,y1,zt-dh),(xb,y1,zt-.04),(xb,y0,zt-.04),WEISS,(xb+5,y0,zt))
viereck((ST['x0'],y0,14*dh),(ST['x0'],y1,14*dh),(ST['x0'],y1,OK),(ST['x0'],y0,OK),WEISS,(20,y0,OK))
w_=Polygon([(ST['x0'],0),(ST['x1'],0)]+[p for i in range(14) for p in((ST['x1']-i*dx,(i+1)*dh-.04),(ST['x1']-(i+1)*dx,(i+1)*dh-.04))]).buffer(0)&box(0,0,99,H)
flach([[(x,y1,z) for x,z in t] for t in dreiecke(w_)],WEISS,(6,20,1)); viereck((ST['x0'],y0,0),(ST['x0'],y1,0),(ST['x0'],y1,H),(ST['x0'],y0,H),WEISS,(-9,5,1))
for a,b,c,d in((4.72,.04,4.73,1.72),(5.52,.04,5.53,1.72),(4.72,1.71,5.53,1.72)): K(a,y1,b,c,y1+.004,d,RAHMEN,0)
K(5.42,y1,.95,5.45,y1+.03,1.05,CHROM,0)
for a,b,n_ in(((ST['x0'],y0),(ST['x1'],y0),(6,20,2.7)),((ST['x0'],y1),(ST['x1'],y1),(6,-20,2.7)),((ST['x1'],y0),(ST['x1'],y1),(-9,5,2.7)),((ST['x0'],y0),(ST['x0'],y1),(20,5,2.7))): viereck((*a,H),(*b,H),(*b,OK),(*a,OK),DECKE,n_)
for i in range(14):
    for u in(.25,.75):
        x=ST['x1']-(i+u)*dx; z=(i+1)*dh; zo=z+.92+(u-.5)*dh
        if zo<H+.4: rohr([(x,y1-.02,z),(x,y1-.02,zo)],.008,RAHMEN)
rohr([(ST['x1']+.06,y1-.02,.98),(ST['x0']+.0,y1-.02,.98+OK*(ST['x1']+.06-ST['x0'])/(ST['x1']-ST['x0'])-.02)],.022,HOLZ); K(ST['x1']+.03,y1-.05,0,ST['x1']+.09,y1+.01,1.02,HOLZ,0)
teppich(6.05,6.35,7.05,6.95,(.10,.10,.11)); ort((7.72,Y1-.3,8.48,Y1),'S',lambda w,t:kommode(w,t,.5,2,WEISS,HOLZ)); polster(7.74,Y1-.29,.5,8.46,Y1-.02,.56,GRAUST,.025,.12)
ort((X1-.02,5.75,X1,6.35),'W',lambda w,t:spiegel_(w,1.6),.35); schuh(8.88,5.3,0,(.55,.38,.22),1,1.5); schuh(8.88,5.2,0,(.55,.38,.22),1,1.5)
pflanze(8.85,6.8,0,1.2,.15,20); deckenlampe(5.6,6.05,H,.17,40); deckenlampe(8.1,6.05,H,.17,40)
ort((4.295,5.02,4.315,5.62),'E',lambda w,t:bild(w,.85,KUNST2),1.25)
# Garage, Boden 10 cm tiefer
gx,gy=k['GX']+k['GW'],k['GY0']+k['GW']; gr=box(gx,gy,0,T-k['GW']); GW_=M('Wand',(.62,.62,.60)); gz=-.1; gh=k['GH']-.1
waag(gr,gz,BETON,True); waag(gr,gh,GW_,False); mi=(-1.6,4,1)
flach([[(0,y,z) for y,z in t] for t in dreiecke(box(gy,gz,T-k['GW'],gh)-box(4.55,0,5.43,2.05))],GW_,mi); viereck((gx,gy,gz),(gx,T-k['GW'],gz),(gx,T-k['GW'],gh),(gx,gy,gh),GW_,mi)
for y in(gy,T-k['GW']): viereck((gx,y,gz),(0,y,gz),(0,y,gh),(gx,y,gh),GW_,mi)
for i in range(5): K(k['GX']+.4,T-k['GW']-.03,gz+.02+i*.43,k['GX']+2.9,T-k['GW']-.002,gz+i*.43+.44,M('Lack',(.45,.46,.47)),0)
K(k['GX']+.6,gy+.002,gz,k['GX']+1.5,gy+.03,2.0,RAHMEN,0); K(k['GX']+1.38,gy+.03,.95,k['GX']+1.48,gy+.06,.97,CHROM,0); K(-.38,4.6,-.1,-.01,5.38,-.045,BETON,0)
def auto(x,y,L,b,c):
    kontur=[(0,.30,.52,.86),(.03,.24,.62,.92),(.10,.2,.70,.97),(.24,.18,.80,1),(.3,.18,.84,1),(.5,.18,.88,1),(.72,.18,.90,1),(.88,.2,.90,.98),(.96,.24,.86,.94),(1,.32,.74,.88)]; m=M('Glanz',c)
    f=lambda v,e:math.copysign(abs(v)**e,v); ri=[[(x+b/2*w_*f(math.cos(a),.35),y+L*t,(u+o)/2+(o-u)/2*f(math.sin(a),.45)) for a in[2*pi*i/28 for i in range(28)]] for t,u,o,w_ in kontur]; loft(ri,m,0)
    ka=[(.22,.80,.02,.80),(.36,.80,.46,.80),(.42,.80,.52,.80),(.66,.80,.54,.80),(.80,.80,.50,.79),(.93,.80,.06,.76)]; loft([[(x+b/2*w_*(1-.18*(max(0,math.sin(a)))*min(1,h*2))*f(math.cos(a),.35),y+L*t,z+h*max(0,f(math.sin(a),.4))-.03) for a in[2*pi*i/28 for i in range(28)]] for t,z,h,w_ in ka],M('Glanz',(.015,.018,.022)),0)
    ri=[]                                                         # Dach in Wagenfarbe, folgt der Scheibenlinie
    for t,h,w_ in((.385,1.262,.30),(.42,1.302,.315),(.52,1.326,.32),(.66,1.326,.32),(.78,1.298,.315),(.83,1.225,.30)):
        q=[-1+i/5 for i in range(11)]; ri.append([(x+u*w_*b,y+L*t,h-.05*u**4) for u in q]+[(x+u*w_*b,y+L*t,h-.05*u**4-.03) for u in reversed(q)])
    loft(ri,m,0)
    for sx in(-1,1):
        for t in(.17,.80):
            for r,d,mm in((.31,.02,SCHW),(.20,.032,CHROM)): loft([[(x+sx*(b/2-.16+q),y+L*t+r*math.cos(2*pi*i/26),.21+r*math.sin(2*pi*i/26)) for i in range(26)] for q in(0,.15+d)],mm,0)
        K(x+sx*b*.36-.14,y+L-.05,.58,x+sx*b*.36+.14,y+L+.012,.68,M('Lack',(.8,.82,.85)),0); K(x+sx*b*.36-.12,y-.012,.5,x+sx*b*.36+.12,y+.04,.62,M('Lack',(.5,.03,.02)),0); xs=sorted((x+sx*(b/2-.05),x+sx*(b/2+.11))); polster(xs[0],y+L*.33,.86,xs[1],y+L*.36,.97,SCHW,.03,.5)
def auto_(y): auto(-1.95,y,4.1,1.7,(.28,.045,.035))
auto_(1.85)
ort((-1.35,gy,-.05,gy+.4),'N',lambda w,t:regal(w,t,2.0,5,M('Metall',(.35,.36,.37))),gz); leuchte((-1.7,4.2,gh-.04),14,60,.9,(1,.95,.88)); K(-2.4,4.1,gh-.05,-1.0,4.25,gh-.001,led((1,.97,.92),9),0)
bpy.context.view_layer.update(); EGN={o.name for o,_ in ALLE}
# ================= Dachgeschoss
for (g,n),p in RAEUME.items():
    if g=='DG': raum(g,p,{'ank':GREIGE,'bad':BADFL}.get(n,WANDM),FLIESE if n in('bad','technik') else EICHE,{'schlaf':{('y',X0):LEHM}}.get(n,{}))
for o in OEFF['DG']: laibung(o,'DG')
for f,w_,a,b,z0,z1,art in OPEN:
    if f=='DG': fenster(f,w_,a,b,z0,z1,art)
for q_ in WALLS:
    if q_[0]=='DG': [tuer(q_,d,'DG') for d in q_[5]]
for w_,a,b in DF:
    ya,yb=DFY if w_=='S' else (T-DFY[1],T-DFY[0]); mi=((a+b)/2,(ya+yb)/2,unter((ya+yb)/2)+.1); e=.30
    for x in(a,b): viereck((x,ya,unter(ya)),(x,yb,unter(yb)),(x,yb,unter(yb)+e),(x,ya,unter(ya)+e),WEISS,mi)
    for y in(ya,yb): viereck((a,y,unter(y)),(b,y,unter(y)),(b,y,unter(y)+e),(a,y,unter(y)+e),WEISS,mi)
    def pl(x0,x1,u0,u1,m,h=.05):
        z=lambda y:unter(y)+e-.06; v=[(x,y,z(y)+q) for q in(0,h) for y in(u0,u1) for x in(x0,x1)]; return obj('df',v,[(0,1,3,2),(4,5,7,6),(0,1,5,4),(2,3,7,6),(0,2,6,4),(1,3,7,5)],m)
    for c in((a,a+.055,ya,yb),(b-.055,b,ya,yb),(a+.055,b-.055,ya,ya+.05),(a+.055,b-.055,yb-.05,yb)): pl(*c,WEISS)
s0=neu()
# Gelaender am Treppenloch
GE=7.0                                                       # dort beginnt die Wand des Hauswirtschaftsraums
for i in range(int((GE-ST['x0'])/.11)+1): x=ST['x0']+i*.11; K(x-.006,y1+.02,0,x+.006,y1+.032,.95,RAHMEN,0)
K(ST['x0']-.03,y1+.004,.95,GE,y1+.048,.99,HOLZ,0); K(ST['x0']-.04,y1,0,ST['x0']+.02,y1+.05,1.0,HOLZ,0)
# Schlafzimmer
ort((X0+.0,1.3,X0+2.08,3.1),'E',lambda w,t:bett(w,t,M('Stoff',(.60,.56,.49)))); teppich(1.5,.95,2.95,3.45,(.70,.67,.61))
for a in(.86,3.12): ort((X0,a,X0+.38,a+.42),'E',lambda w,t:kommode(w,t,.46,1,WEISS,HOLZ,2)); y=a+.21; rund(X0+.17,y,.46,.62,.05,M('Keramik',(.62,.58,.50)),.03); rund(X0+.17,y,.62,.80,.11,led((1,.78,.52),2.6),.075); punkt((X0+.17,y,OK+.86),2,9); punkt((X0+.17,y,OK+.58),1,5)
K(X0+.3,.95,.46,X0+.37,1.1,.485,M('Papier',(.62,.26,.12)),0)
for a,b in((1.18,1.5),(3.0,3.32)): n=len(ALLE); vorhang(a,b,0,.02,2.32,LEINEN,5); bpy.context.view_layer.update(); [setattr(o,'matrix_world',Matrix.Translation((X0+.07,0,0))@Matrix(((0,-1,0,0),(1,0,0,0),(0,0,1,0),(0,0,0,1)))@o.matrix_world) for o,_ in ALLE[n:]]
rohr([(X0+.07,1.12,2.33),(X0+.07,3.38,2.33)],.011,RAHMEN)
pflanze(3.4,.75,0,1.05,.15,20); ort((3.70,.6,3.72,1.1),'W',lambda w,t:bild(w,.6,KUNST),1.2)
K(3.68,2.88,1.3,3.72,3.06,1.56,SCHW,0); K(3.645,2.36,1.15,3.68,3.32,1.71,SCHW,0); K(3.642,2.372,1.165,3.646,3.308,1.698,M('Glanz',(.012,.013,.016)),0)      # Fernseher 43 Zoll
ort((.7,4.245,1.9,4.265),'S',lambda w,t:bild(w,.75,KUNST2),1.25)
ort((.7,3.93,2.0,4.265),'S',lambda w,t:kommode(w,t,.78,3,WEISS,HOLZ,2,.1)); vase(.95,4.1,.78,.22,(.62,.26,.12))
# Ankleide: Teppich, Spiegel und Schrank kommen aus ankleide_bild.py
# Technik
def speicher(w,t,h=1.8):
    c=w/2; rund(c,t/2,.06,h-.04,w/2-.01,WEISS,n=28); rund(c,t/2,h-.04,h,w/2-.01,WEISS,w/2-.06,n=28)
    for z in(.35,1.0,1.5): rohr([(c,t/2-w/2+.02,z),(c,-.03,z),(c,-.03,1.98),(c,t+.0,1.98)],.012,CHROM)
def innen_wp(w,t,h=1.9): K(0,.0,.03,w,t,h,WEISS,0); K(.002,-.004,h-.42,w-.002,0,h-.04,M('Glanz',(.02,.022,.025)),0); K(w/2-.08,-.008,h-.3,w/2+.08,-.004,h-.18,led((.5,.8,1),1.2),0); K(.002,-.003,.05,w-.002,0,h-.44,WEISS,0)
ort((8.50,4.46,X1-.01,5.07),'W',speicher); ort((8.48,5.09,X1,5.74),'W',innen_wp)
for a in(7.14,7.76): ort((a,6.48,a+.6,Y1),'S',waschmaschine)
K(7.118,6.45,.86,8.38,Y1-.001,.89,HOLZ,0); kiste(7.2,6.62,.89,7.6,6.95,1.13,(.62,.56,.46)); stapel(7.95,6.8,.89,.3,.3,[(.7,.68,.62),(.3,.36,.31),(.62,.26,.12)])
# Bastelzimmer, wird spaeter Kinderzimmer: nur Werkbank, Stuhl, Regal
def werkbank(w,t,h=.85):
    K(0,0,h-.03,w,t,h,HOLZ,0); K(.05,.05,.16,w-.05,t-.05,.18,HOLZ,0)
    for x in(.03,w-.1):
        for y in(.03,t-.1): K(x,y,0,x+.07,y+.07,h-.03,HOLZ,0)
    for y in(.045,t-.065): K(.1,y,h-.13,w-.1,y+.02,h-.03,HOLZ,0)
    K(.12,.12,.18,.52,.44,.42,M('Lack',(.40,.09,.05)),0); K(.28,.26,.42,.36,.3,.45,SCHW,0); K(.7,.14,.18,1.05,.42,.36,M('Holz',(.42,.25,.12)),0)
    K(w-.2,-.02,h,w-.08,.16,h+.05,M('Metall',(.10,.20,.30)),0); K(w-.19,-.06,h+.03,w-.09,-.03,h+.12,M('Metall',(.10,.20,.30)),0); K(w-.19,.0,h+.03,w-.09,.05,h+.12,M('Metall',(.10,.20,.30)),0); rohr([(w-.14,-.1,h+.06),(w-.14,.12,h+.06)],.01,CHROM); rohr([(w-.21,-.1,h+.06),(w-.07,-.1,h+.06)],.006,CHROM)
    K(.55,.2,h,.95,.42,h+.012,M('Papier',(.70,.66,.58)),0); K(.62,.26,h+.012,.64,.44,h+.02,M('Holzklotz',(.65,.45,.08)),0); rund(.22,.42,h,h+.11,.045,M('Metall',(.5,.5,.5)))
    for i,c in enumerate(((.62,.15,.08),(.10,.30,.45),(.65,.45,.08),(.20,.38,.15))): rohr([(.20+.013*i,.42,h+.02),(.17+.03*i,.41+.01*(i%2),h+.2)],.004,M('Holzklotz',c))
ort((X1-.58,1.45,X1,3.04),'W',werkbank); ort((7.95,2.03,8.37,2.45),'E',stuhl)
ort((5.20,2.866,6.42,3.15),'N',lambda w,t:regal(w,t,1.4,4,M('Metall',(.55,.56,.57))))
# Bad
def wanne(w,t,h=.56):
    K(0,0,0,w,.02,h,BADFL,0); K(w-.02,0,0,w,t,h,BADFL,0); f=lambda v,e=.35:math.copysign(abs(v)**e,v); q=[2*pi*i/32 for i in range(32)]; E_=lambda s,sy,z:[(w/2+w/2*s*f(math.cos(a)),t/2+t/2*sy*f(math.sin(a)),z) for a in q]
    loft([E_(.97,.93,.03),E_(.97,.93,h-.01),E_(1,1,h),E_(1,1,h+.02),E_(.93,.86,h+.02),E_(.90,.80,h-.08),E_(.82,.70,.16),E_(.5,.4,.14)],KERAMIK,0); rohr([(w/2,t-.03,h+.02),(w/2,t-.03,h+.16),(w/2,t-.16,h+.15)],.014,CHROM)
ort((X0,6.35,2.085,Y1),'S',wanne); K(1.3,6.38,.585,1.6,6.5,.63,M('Stoff',(.30,.36,.31)),0)
K(X0,4.441,0,1.565,5.39,.04,KERAMIK,0); K(1.55,4.45,.04,1.558,5.38,2.0,GLAS,0); K(1.546,4.45,2.0,1.562,5.39,2.02,CHROM,0)
rohr([(.75,4.46,.95),(.75,4.49,1.0),(.75,4.49,2.12),(.75,4.78,2.14)],.010,CHROM); rund(.75,4.78,2.10,2.125,.12,CHROM); K(.62,4.45,1.05,.88,4.5,1.08,CHROM,0)
ort((1.85,4.441,2.80,4.92),'N',lambda w,t:waschtisch(w,t,.85,True,.55)); ort((1.925,4.441,2.725,4.58),'N',lambda w,t:(K(0,.02,0,w,t,.7,WEISS,0),spiegel_(w,.7,WEISS,True)),1.2); punkt((2.32,4.75,OK+2.0),2,18,(1,.88,.72))
rund(2.0,4.6,.85,.98,.03,M('Keramik',(.30,.36,.31))); rund(2.68,4.62,.85,.95,.035,WEISSST)
ort((2.45,6.56,2.83,Y1),'S',wc_)
teppich(1.15,5.62,2.15,6.2,(.62,.60,.55)); 
for z in[.5+i*.12 for i in range(11)]: rohr([(3.465,4.95,z),(3.465,5.4,z)],.009,WEISS)
for y in(4.95,5.4): rohr([(3.47,y,.45),(3.47,y,1.75)],.013,WEISS)
K(3.44,5.0,1.0,3.49,5.33,1.46,M('Stoff',(.50,.24,.13)),0); pflanze(3.2,4.68,0,.85,.13,16); pflanze(3.25,6.85,0,.6,.11,12)
# Flur mit Arbeitsplatz
ort((5.35,6.5,6.95,Y1),'S',lambda w,t:tisch(w,t,.74)); buerostuhl(6.1,6.25,.25+pi); K(5.87,6.72,.74,6.25,6.94,.755,M('Metall',(.4,.41,.42)),0); K(5.87,6.94,.755,6.25,6.952,1.0,M('Glanz',(.02,.022,.026)),0); buecher(6.55,6.85,6.85,.74,.22); rund(5.55,6.9,.74,.76,.07,RAHMEN); rohr([(5.55,6.9,.76),(5.53,6.9,1.05),(5.65,6.8,1.16)],.007,RAHMEN); rund(5.67,6.79,1.09,1.17,.07,RAHMEN,.02); punkt((5.67,6.78,OK+1.06),1,7)
ort((3.64,Y1-.29,4.86,Y1),'S',lambda w,t:regal(w,t,.74,3,WEISS,'buch')); pflanze(4.6,6.98,.74,.42,.08,14); vase(3.85,6.98,.74,.2,(.62,.26,.12))
teppich(3.95,5.7,6.7,6.22,(.50,.24,.13),(.70,.64,.54)); pflanze(5.1,6.88,0,.95,.13,18)
ort((5.0,4.44,5.7,4.46),'N',lambda w,t:bild(w,.9,KUNST),1.15); ort((6.0,4.44,6.7,4.46),'N',lambda w,t:bild(w,.9,KUNST2),1.15)
DZ=OK
for x,y,r_,e in((1.9,3.1,.2,40),(4.37,3.55,.13,16),(5.75,3.55,.15,20),(7.85,2.6,.2,40),(2.0,5.65,.18,38),(4.05,5.75,.17,28),(5.9,5.85,.17,28),(8.4,5.9,.15,28),(5.05,1.85,.13,14)): deckenlampe(x,y,H,r_,e)
geschoss('DG',s0)
