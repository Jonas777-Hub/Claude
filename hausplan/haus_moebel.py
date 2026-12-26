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
def lichtband(a,b,ri,e,tag=.12,sicht=True,breit=.012,c=None):
    """LED-Band von a nach b, leuchtet in Richtung ri; e = Leistung je Meter am Abend"""
    a,b=Vector(a),Vector(b); l=(b-a).length; X=(b-a)/l; Zz=-(Vector(ri)-X*Vector(ri).dot(X)).normalized(); Yy=Zz.cross(X); m=(a+b)/2
    q=bpy.data.lights.new('l','AREA'); q.shape='RECTANGLE'; q.size=l; q.size_y=breit; q.color=c or (1,.77,.52); o=bpy.data.objects.new('l',q); o.matrix_world=Matrix.Translation(m+Vector((0,0,DZ))-Zz*.004)@Matrix((X,Yy,Zz)).transposed().to_4x4(); sc.collection.objects.link(o); (BUNT.append((o,e*l)),setattr(q,'color',(1,1,1))) if c is BLAUL else LICHT.append((o,e*l*tag if DZ or a.z>1.4 else 0,e*l))
    if sicht: s_=breit/2; obj('led',[tuple(a+X*u*l+Yy*v*s_) for u,v in((0,-1),(1,-1),(1,1),(0,1))],[(0,1,2,3)],LEDB if c is BLAUL else LEDW if c is WEISSL else LEDM)
LEDM=led((1,.80,.56),.4); BLAUL=(.06,.26,1); WEISSL=(.93,.96,1); LEDB=led((.10,.42,1),.4); LEDW=led((.95,.98,1),.4)
def vouten(g):
    """Lichtleisten an der Wand, nach oben offen. Ein Teil des Lichts kommt aus dem Band, der Rest als Widerschein von der Decke"""
    for g_,ax,c,s0,s1,z,n,*fa in D['voute']:
        if g_!=g: continue
        fa=BLAUL if fa else None; hoch=z>2; e=(6.5 if hoch else 5)*(1.5 if fa else 1); tag=0 if fa else .1
        P=lambda u0,u1,z0,z1,m:K(*((s0,min(c+n*u0,c+n*u1),z0,s1,max(c+n*u0,c+n*u1),z1) if ax=='x' else (min(c+n*u0,c+n*u1),s0,z0,max(c+n*u0,c+n*u1),s1,z1)),m,0)
        m_=ANTHR if fa else WEISS; P(.001,.085,z-.015,z,m_); P(.075,.085,z,z+.045,m_); q=c+n*.04; A=(s0+.03,q,z+.012) if ax=='x' else (q,s0+.03,z+.012); E=(s1-.03,q,z+.012) if ax=='x' else (q,s1-.03,z+.012)
        lichtband(A,E,(0,n*.25,1) if ax=='x' else (n*.25,0,1),e*.22,tag,c=fa)
        u=.27; q=c+n*u; zz=H-.01 if hoch else KN+u*TAN-.012; ri=(0,0,-1) if hoch else (0,n*.574,-.819)
        A=(s0+.05,q,zz) if ax=='x' else (q,s0+.05,zz); E=(s1-.05,q,zz) if ax=='x' else (q,s1-.05,zz); lichtband(A,E,ri,e*.62,tag,sicht=False,breit=.34,c=fa)
def kuehlschrank(w,t,h=1.79):
    """Side-by-Side: links gefrieren mit Eisspender, rechts kuehlen"""
    ST_=M('Metall',(.135,.14,.145)); K(0,.06,.02,w,t,h,M('Schwarz',(.05,.052,.055)),0); K(.02,.04,0,w-.02,.08,.05,SCHW,0); m=.40
    for a,b in((.002,m-.002),(m+.002,w-.002)): K(a,0,.05,b,.055,h,ST_,.006)
    for x in(m-.045,m+.03): K(x,-.05,.62,x+.016,-.032,1.52,CHROM,.003); [K(x,-.034,z,x+.016,0,z+.03,CHROM,0) for z in(.64,1.47)]
    G=M('Glanz',(.012,.013,.016)); K(.075,-.004,.98,.30,0,1.42,G,0); K(.10,-.005,1.0,.275,-.003,1.27,M('Schwarz',(.03,.031,.034)),0); K(.10,-.022,.995,.275,-.003,1.01,CHROM,0)        # Eis- und Wasserspender
    for x in(.145,.215): K(x-.018,-.018,1.14,x+.018,-.005,1.24,M('Lack',(.30,.31,.32)),0)
    K(.11,-.0055,1.262,.265,-.0045,1.268,led((.75,.9,1),2),0); K(.13,-.0055,1.35,.245,-.0045,1.356,led((.6,.85,1),1.2),0)
glas_grau=W['glas'](.42); FARBE[glas_grau.name]=('Glas',(.1,.1,.1))
# ================= Erdgeschoss
n0=neu()
for (g,n),p in RAEUME.items():
    if g=='EG': raum(g,p,WANDM,EICHE if n=='essen' else FLIESE,{('y',4.665):AKZENT} if n=='essen' else {('x',5.835):AKZENT,('x',Y1):AKZENT} if n=='wc' else {})
for o in OEFF['EG']: laibung(o,'EG')
for f,w_,a,b,z0,z1,art in OPEN:
    N({'haustuer':'haustuer','schiebe':'terrassentuer'}.get(art,'fenster'))
    if f=='EG': fenster(f,w_,a,b,z0,z1,art)
for q_ in WALLS:
    N('innentuer')
    if q_[0]=='EG': [(N('innentuer' if d[3] else 'schiebetuer'),tuer(q_,d,'EG')) for d in q_[5]]
# Tuer Kueche zur Garage, offen in die Garage
N('garagentuer'); tuer(['EG',0,0,AW,T],[4.55,5.43,1,-1],'EG')
# Kueche: U-Form
N('kueche')
ort((X0,5.5,X0+.6,Y1),'E',lambda w,t:unterschraenke(w,t,[(.6,3),(.6,'ofen'),(.435,'blind')]))
ort((X0+.6,Y1-.6,2.465,Y1),'S',lambda w,t:unterschraenke(w,t,[(.3,2),(.6,1),(.6,1)]))
ort((2.465,5.32,3.064,Y1),'W',lambda w,t:unterschraenke(w,t,[(.615,'blind'),(.6,3),(.6,3)]))
ort((2.715,5.32,3.064,Y1),'W',lambda w,t:oberschraenke(w,t,3))
# Kuehlschrank und Hochschrank neben dem Durchgang, Front zum Esstisch
M0=4.265
ort((3.04,M0-.73,3.95,M0-.001),'S',kuehlschrank); ort((3.04,M0-.6,3.95,M0-.001),'S',lambda w,t:oberschraenke(w,t,2,1.86,.44)); K(3.012,M0-.6,0,3.036,M0-.001,2.30,SALBEI,0)
def hochschrank(w,t):
    K(0,.05,0,w,t,.1,SCHW,0); K(0,.02,.1,w,t,2.30,SALBEI,0)
    for a,b in((.102,1.198),(1.202,2.298)): K(.002,0,a,w-.002,.018,b,SALBEI,0)
    K(.05,-.02,1.0,.06,-.004,1.16,RAHMEN,0); K(.05,-.02,1.24,.06,-.004,1.40,RAHMEN,0)
ort((3.955,M0-.6,4.545,M0-.001),'S',hochschrank)
N('arbeitsplatte')
for a in((X0,5.49,X0+.62,Y1),(X0+.62,Y1-.62,3.064,Y1),(2.445,5.31,3.064,Y1-.62)): K(a[0],a[1],.88,a[2],a[3],.92,HOLZ,0)
N('kueche'); ort((X0,5.5,X0+.35,Y1),'E',lambda w,t:oberschraenke(w,t,3))
N('kuechenfliese'); K(X0+.001,5.5,.92,X0+.012,Y1,1.45,BADFL,0); K(X0+.012,Y1-.012,.92,3.064,Y1-.001,1.29,BADFL,0); K(3.052,5.32,.92,3.064,Y1-.012,1.45,BADFL,0)
N('backofen'); K(X0+.05,6.11,.921,X0+.56,6.69,.926,M('Glanz',(.012,.012,.014)),0)                 # Kochfeld
N('topf'); rund(X0+.2,6.26,.927,1.06,.1,M('Metall',(.45,.46,.47))); rund(X0+.2,6.26,1.06,1.067,.103,M('Metall',(.45,.46,.47))); rund(X0+.2,6.26,1.067,1.09,.014,SCHW); N('pfanne'); rund(X0+.4,6.52,.927,.985,.13,SCHW,.14); K(X0+.52,6.505,.968,X0+.72,6.53,.982,SCHW,0)
N('spuele'); K(1.22,Y1-.51,.915,1.78,Y1-.12,.922,CHROM,0); K(1.25,Y1-.48,.917,1.75,Y1-.17,.9235,M('Metall',(.12,.12,.13)),0); N('kuechenarmatur'); rohr([(1.5,Y1-.075,.92),(1.5,Y1-.075,1.2),(1.5,Y1-.1,1.245),(1.5,Y1-.2,1.25),(1.5,Y1-.25,1.23),(1.5,Y1-.26,1.18)],.012,CHROM)
N('wasserkocher'); rund(2.62,6.93,.92,1.1,1,M('Metall',(.5,.5,.5)),profil=[(0,.075),(.1,.078),(.8,.055),(1,.05)]); rohr([(2.54,6.93,.98),(2.50,6.93,1.0),(2.50,6.93,1.08),(2.56,6.93,1.1)],.008,SCHW)
N('schneidebrett'); K(.52,5.55,.92,.86,5.75,.94,M('Holz',(.42,.25,.12)),0); N('obst'); rund(.72,5.65,.94,1.0,.05,M('Obst',(.55,.24,.08)),.04)
N('schale'); rund(2.78,5.66,.92,.99,1,M('Keramik',(.7,.68,.62)),profil=[(0,.05),(.5,.12),(1,.15)])
N('obst')
for i,(x,y,c) in enumerate(((2.74,5.63,(.55,.07,.04)),(2.83,5.66,(.25,.4,.06)),(2.78,5.72,(.65,.35,.04)),(2.78,5.66,(.55,.07,.04)))): rund(x,y,.965+(.04 if i==3 else 0),1.04+(.04 if i==3 else 0),1,M('Obst',c),profil=[(0,.012),(.2,.032),(.5,.04),(.8,.032),(1,.01)],n=12)
pflanze(.62,6.95,.92,.32,.07,14); pflanze(1.2,7.2,1.30,.2,.045,12)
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
N('speisregal'); ort((4.08,4.445,4.478,5.718),'W',lambda w,t:regal(w,t,2.28,7)); ort((3.185,5.32,4.075,5.718),'S',lambda w,t:regal(w,t,2.28,7))
for a,b in(((4.075,5.27,.1),(4.075,5.27,2.25)),((4.075,4.47,.1),(4.075,4.47,2.25))): lichtband(a,b,(1,-.2 if a[1]<5 else .2,0),2.2)
vouten('EG')
lichtband((X0+.55,5.55,.085),(X0+.55,6.5,.085),(1,0,-.3),3); lichtband((1.0,Y1-.545,.085),(2.44,Y1-.545,.085),(0,-1,-.3),4); lichtband((2.52,5.36,.085),(2.52,6.5,.085),(-1,0,-.3),3); lichtband((2.9,5.36,1.43),(2.9,7.1,1.43),(.3,0,-1),5); lichtband((X0+.2,5.53,1.43),(X0+.2,7.1,1.43),(-.3,0,-1),5)
# Gaeste-WC
ort((3.181,6.6,3.75,6.98),'E',wc_); N('handwaschbecken'); ort((3.3,5.836,3.7,6.1),'N',lambda w,t:waschtisch(w,t,.85,False,.4)); N('spiegel'); ort((3.28,5.836,3.72,5.856),'N',lambda w,t:spiegel_(w,.75),1.15)
N('handtuch'); K(3.92,Y1-.05,1.0,4.2,Y1-.03,1.02,CHROM,0); K(3.96,Y1-.055,.62,4.16,Y1-.025,1.02,M('Stoff',(.62,.26,.12)),0); N('papierhalter'); rund(3.47,Y1-.06,.62,.72,.05,WEISSST)
# Essen
N('esstisch'); ort((1.6,1.40,3.4,2.30),'S',lambda w,t:tisch(w,t,.75))
for x in(1.7,2.29,2.88): ort((x,.92,x+.42,1.34),'N',stuhl); ort((x,2.36,x+.42,2.78),'S',stuhl)
for x in(2.05,2.95): haengeleuchte(x,1.85,1.45,H,.19,e=18)
N('schale'); rund(2.5,1.85,.75,.79,1,M('Keramik',(.30,.36,.31)),profil=[(0,.07),(.6,.15),(1,.18)]); vase(2.92,1.93,.75,.24,(.75,.72,.66))
N('trockenblumen')
for i in range(7): rohr([(2.92,1.93,.95),(2.92+.05*math.cos(i*.9),1.93+.05*math.sin(i*.9),1.12),(2.92+.14*math.cos(i*.9),1.93+.14*math.sin(i*.9),1.27+.03*(i%3))],.0025,GRUEN); rund(2.92+.14*math.cos(i*.9),1.93+.14*math.sin(i*.9),1.25+.03*(i%3),1.31+.03*(i%3),1,M('Blatt',(.62,.52,.30)),profil=[(0,.004),(.4,.02),(1,.003)],n=8)
vorhang(.85,1.28,Y0+.1,.02,2.38,LEINEN,7); vorhang(3.72,4.15,Y0+.1,.02,2.38,LEINEN,7); N('vorhang'); rohr([(.75,Y0+.1,2.39),(4.25,Y0+.1,2.39)],.011,RAHMEN)
pflanze(.75,.85,0,1.35,.17,22); ort((X0,2.05,X0+.02,2.75),'E',lambda w,t:bild(w,.95,KUNST),1.2); ort((X0,2.9,X0+.02,3.6),'E',lambda w,t:bild(w,.95,KUNST2),1.2)
# Wohnen
teppich(5.35,1.25,7.65,3.05,(.62,.57,.49),(.30,.36,.31))
# Sofa VIMLE in der Ecke am Raumteiler: links die Liege 95 x 164, rechts zwei Plaetze mit Armlehne, zusammen 252 breit
SOFA=M('Stoff',(.150,.156,.166)); SOFAH=M('Stoff',(.178,.184,.194)); GLEICH.update({('Stoff',(.150,.156,.166)):'sofa',('Stoff',(.178,.184,.194)):'sofa',('Stoff',(.78,.77,.74)):'bettwaesche'})
def vimle(x0,y0,y1):
    """Ruecken an der Wand x0, Liege bei y1, Sitze bei y0"""
    m=y1-.95; xl,xs=x0+1.64,x0+.98; al=y0+.16; h_=(al+m)/2
    for x in(x0+.08,xs-.16): K(x,y0+.06,0,x+.05,y0+.11,.05,SCHW,0)
    for x in(x0+.08,xl-.14): K(x,y1-.12,0,x+.05,y1-.07,.05,SCHW,0)
    K(xl-.14,m+.07,0,xl-.09,m+.12,.05,SCHW,0)
    polster(x0,m+.004,.045,xl,y1,.27,SOFA,.03,.10); polster(x0,y0,.045,xs,m-.004,.27,SOFA,.03,.10)            # Kaesten
    polster(x0+.20,m+.006,.262,xl+.012,y1-.004,.475,SOFAH,.07,.14)                                              # dicke Sitzkissen
    for a,b in((al+.004,h_-.004),(h_+.004,m-.006)): polster(x0+.20,a,.262,xs+.012,b,.475,SOFAH,.07,.16)
    polster(x0+.03,y0-.004,.20,xs-.02,al,.66,SOFA,.06,.18)                                                       # Armlehne
    for a,b in((y0+.01,h_-.004),(h_+.004,m-.005),(m+.005,y1-.003)): polster(x0,a,.20,x0+.21,b,.70,SOFA,.05,.12) # Ruecken
    for a,b in((al+.01,h_-.008),(h_+.008,m-.012),(m+.012,y1-.02)): kissen(x0+.335,(a+b)/2,.46,b-a,.42,.25,SOFAH,-.20,pi/2)  # Rueckenkissen
    for y,c,w,q,x in((y1-.27,(.50,.24,.13),pi/2-.28,.48,.56),(y1-.68,(.55,.50,.42),pi/2+.10,.44,.58),(al+.25,(.30,.36,.31),pi/2+.22,.46,.57),(al+.62,(.50,.24,.13),pi/2-.12,.40,.60)): kissen(x0+x,y,.475,q,q-.03,.15,M('Stoff',c),-.32,w)
N('sofa'); vimle(4.70,1.71,4.23)
N('decke'); loft([[(5.80+u,y,z+.004*math.sin(y*30+u*9)) for y,z in((3.262,.33),(3.268,.44),(3.31,.474),(3.6,.476),(3.95,.474),(4.14,.472))]+[(5.80+u,y,z+.012+.004*math.sin(y*30+u*9)) for y,z in((4.14,.474),(3.95,.476),(3.6,.478),(3.30,.478),(3.256,.45),(3.25,.33))] for u in(0,.12,.25,.38)],M('Stoff',(.62,.57,.48)),0)
N('beistelltisch'); rund(6.28,2.62,.50,.53,.225,RAHMEN)
for i in range(3): rohr([(6.28+.19*math.cos(i*2.1),2.62+.19*math.sin(i*2.1),0),(6.28+.19*math.cos(i*2.1),2.62+.19*math.sin(i*2.1),.51)],.008,RAHMEN)
N('tasse'); rund(6.22,2.68,.53,.62,.035,KERAMIK); N('buch'); K(6.27,2.5,.53,6.42,2.68,.553,M('Papier',(.62,.26,.12)),0)
N('tvmoebel'); ort((8.72,1.5,X1,3.2),'W',lambda w,t:kommode(w,t,.45,3)); N('tv75'); K(X1-.075,1.51,.66,X1-.03,3.19,1.62,SCHW,0); N('tvhalter'); K(X1-.03,2.1,.95,X1,2.6,1.3,SCHW,0); N('tv75'); K(X1-.078,1.522,.675,X1-.074,3.178,1.608,M('Glanz',(.012,.013,.016)),0)
pflanze(8.93,1.15,0,1.1,.15,20)
for i,(x,z,w_) in enumerate(((6.12,1.35,.5),(6.7,1.35,.5),(7.28,1.35,.5))): ort((x,4.245,x+w_,4.265),'S',lambda w,t,i=i:bild(w,.7,[KUNST,KUNST2,KUNST][i]),z)
N('sitzfenster'); K(7.2,.2,.0,8.8,.82,.40,WEISS,0); K(7.2,.2,.40,8.8,.84,.43,HOLZ,0); polster(7.23,.23,.43,8.77,.80,.51,LEINEN,.03,.1); kissen(7.42,.52,.51,.42,.42,.13,M('Stoff',(.50,.24,.13)),-.25,pi/2+.2); kissen(8.58,.52,.51,.42,.42,.13,M('Stoff',(.30,.36,.31)),-.25,-pi/2)
for i in(0,1,2): K(7.2+i*.533+.004,.822,.02,7.2+(i+1)*.533-.004,.838,.39,WEISS,0)
vorhang(4.72,4.98,Y0+.1,.02,2.38,LEINEN,4); vorhang(6.43,6.72,Y0+.1,.02,2.38,LEINEN,4); N('vorhang'); rohr([(4.68,Y0+.1,2.39),(6.75,Y0+.1,2.39)],.011,RAHMEN)
N('stehlampe'); rund(6.55,4.05,0,.02,.14,RAHMEN); rohr([(6.55,4.05,.02),(6.55,4.05,1.45)],.011,RAHMEN); rund(6.55,4.05,1.38,1.68,.16,led((1,.80,.55),2.2),.12); punkt((6.55,4.05,1.76),2,8); punkt((6.55,4.05,1.3),2,8)
haengeleuchte(6.4,2.35,1.95,H,.24,M('Lack',(.75,.72,.66)),18)
for a,b,r in(((X1-.05,1.53,.68),(X1-.05,3.17,.68),(.4,0,-1)),((X1-.05,1.53,1.60),(X1-.05,3.17,1.60),(.4,0,1)),((X1-.05,1.53,.68),(X1-.05,1.53,1.6),(.4,-1,0)),((X1-.05,3.17,.68),(X1-.05,3.17,1.6),(.4,1,0))): lichtband(a,b,r,5,sicht=False)
lichtband((8.76,1.53,.045),(8.76,3.17,.045),(-1,0,-.3),3)
# Diele und Treppe
def garderobe(w,t):
    schrank(w,t,2.0,3)
ort((4.62,6.715,5.92,Y1),'S',garderobe)
N('treppe'); dx=(ST['x1']-ST['x0'])/14; dh=OK/15; y0,y1=ST['y0'],ST['y1']
for i in range(14):
    xa,xb,zt=ST['x1']-(i+1)*dx,ST['x1']-i*dx,(i+1)*dh; K(xa-.0,y0+.001,zt-.04,xb+.025,y1+.02,zt,HOLZ,0); viereck((xb,y0,zt-dh),(xb,y1,zt-dh),(xb,y1,zt-.04),(xb,y0,zt-.04),WEISS,(xb+5,y0,zt))
for i in range(14): xb,zt=ST['x1']-i*dx,(i+1)*dh; lichtband((xb+.012,y0+.03,zt-.043),(xb+.012,y1-.03,zt-.043),(.45,0,-1),1.6)
N('treppe'); viereck((ST['x0'],y0,14*dh),(ST['x0'],y1,14*dh),(ST['x0'],y1,OK),(ST['x0'],y0,OK),WEISS,(20,y0,OK))
w_=Polygon([(ST['x0'],0),(ST['x1'],0)]+[p for i in range(14) for p in((ST['x1']-i*dx,(i+1)*dh-.04),(ST['x1']-(i+1)*dx,(i+1)*dh-.04))]).buffer(0)&box(0,0,99,H)
flach([[(x,y1,z) for x,z in t] for t in dreiecke(w_)],WEISS,(6,20,1)); pass
N('treppenstauraum')
for a,b,c,d in((4.72,.04,4.73,1.72),(5.52,.04,5.53,1.72),(4.72,1.71,5.53,1.72)): K(a,y1,b,c,y1+.004,d,RAHMEN,0)
K(5.42,y1,.95,5.45,y1+.03,1.05,CHROM,0)
N('farbe')
for a,b,n_ in(((ST['x0'],y0),(ST['x1'],y0),(6,20,2.7)),((ST['x0'],y1),(ST['x1'],y1),(6,-20,2.7)),((ST['x1'],y0),(ST['x1'],y1),(-9,5,2.7)),((ST['x0'],y0),(ST['x0'],y1),(20,5,2.7))): viereck((*a,H),(*b,H),(*b,OK),(*a,OK),DECKE,n_)
N('gelaender')
for i in range(14):
    for u in(.25,.75):
        x=ST['x1']-(i+u)*dx; z=(i+1)*dh; zo=z+.92+(u-.5)*dh
        if zo<H+.4: rohr([(x,y1-.02,z),(x,y1-.02,zo)],.008,RAHMEN)
rohr([(ST['x1']+.06,y1-.02,.98),(ST['x0']+.0,y1-.02,.98+OK*(ST['x1']+.06-ST['x0'])/(ST['x1']-ST['x0'])-.02)],.022,HOLZ); K(ST['x1']+.03,y1-.05,0,ST['x1']+.09,y1+.01,1.02,HOLZ,0)
N('fussmatte'); K(6.05,6.35,0,7.05,6.95,.012,M('Stoff',(.10,.10,.11)),0); N('schuhbank'); ort((7.72,Y1-.3,8.48,Y1),'S',lambda w,t:kommode(w,t,.5,2,WEISS,HOLZ)); polster(7.74,Y1-.29,.5,8.46,Y1-.02,.56,GRAUST,.025,.12)
N('spiegel'); ort((X1-.02,5.75,X1,6.35),'W',lambda w,t:spiegel_(w,1.6),.35); schuh(8.88,5.3,0,(.55,.38,.22),1,1.5); schuh(8.88,5.2,0,(.55,.38,.22),1,1.5)
pflanze(8.85,6.8,0,1.2,.15,20)
ort((4.595,5.44,4.615,5.84),'E',lambda w,t:bild(w,.57,KUNST2),1.4)
# Garage, Boden 10 cm tiefer
N('garage'); gx,gy=k['GX']+k['GW'],k['GY0']+k['GW']; gr=box(gx,gy,0,T-k['GW']); GW_=M('Wand',(.62,.62,.60)); gz=-.1; gh=k['GH']-.1
waag(gr,gz,BETON,True); waag(gr,gh,GW_,False); mi=(-1.6,4,1)
flach([[(0,y,z) for y,z in t] for t in dreiecke(box(gy,gz,T-k['GW'],gh)-box(4.55,0,5.43,2.05))],GW_,mi); viereck((gx,gy,gz),(gx,T-k['GW'],gz),(gx,T-k['GW'],gh),(gx,gy,gh),GW_,mi)
for y in(gy,T-k['GW']): viereck((gx,y,gz),(0,y,gz),(0,y,gh),(gx,y,gh),GW_,mi)
N('garagentor')
for i in range(5): K(k['GX']+.4,T-k['GW']-.03,gz+.02+i*.43,k['GX']+2.9,T-k['GW']-.002,gz+i*.43+.44,M('Lack',(.45,.46,.47)),0)
N('nebentuer'); K(k['GX']+.6,gy+.002,gz,k['GX']+1.5,gy+.03,2.0,RAHMEN,0); K(k['GX']+1.38,gy+.03,.95,k['GX']+1.48,gy+.06,.97,CHROM,0); K(-.38,4.6,-.1,-.01,5.38,-.045,BETON,0)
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
N('metallregal'); ort((-1.35,gy,-.05,gy+.4),'N',lambda w,t:regal(w,t,2.0,5,M('Metall',(.35,.36,.37))),gz); leuchte((-1.7,4.2,gh-.04),14,60,.9,(1,.95,.88)); N('garagenlicht'); K(-2.4,4.1,gh-.05,-1.0,4.25,gh-.001,led((1,.97,.92),9),0)
bpy.context.view_layer.update(); EGN={o.name for o,_ in ALLE}
# ================= Dachgeschoss
for (g,n),p in RAEUME.items():
    if g=='DG': raum(g,p,{'ank':GREIGE,'bad':BETONFL}.get(n,WANDM),DUNKELFL if n=='bad' else FLIESE if n=='technik' else EICHE,{'schlaf':{('y',X0):LEHM},'bad':{('y',X0):ANTHR,('y',3.5):ANTHR}}.get(n,{}))
for o in OEFF['DG']: laibung(o,'DG')
for f,w_,a,b,z0,z1,art in OPEN:
    N('fenster')
    if f=='DG': fenster(f,w_,a,b,z0,z1,art)
for q_ in WALLS:
    if q_[0]=='DG': [(N('innentuer' if d[3] else 'schiebetuer'),tuer(q_,d,'DG')) for d in q_[5]]
N('dachfenster')
for w_,a,b in DF:
    ya,yb=DFY if w_=='S' else (T-DFY[1],T-DFY[0]); mi=((a+b)/2,(ya+yb)/2,unter((ya+yb)/2)+.1); e=.30
    for x in(a,b): viereck((x,ya,unter(ya)),(x,yb,unter(yb)),(x,yb,unter(yb)+e),(x,ya,unter(ya)+e),WEISS,mi)
    for y in(ya,yb): viereck((a,y,unter(y)),(b,y,unter(y)),(b,y,unter(y)+e),(a,y,unter(y)+e),WEISS,mi)
    def pl(x0,x1,u0,u1,m,h=.05):
        z=lambda y:unter(y)+e-.06; v=[(x,y,z(y)+q) for q in(0,h) for y in(u0,u1) for x in(x0,x1)]; return obj('df',v,[(0,1,3,2),(4,5,7,6),(0,1,5,4),(2,3,7,6),(0,2,6,4),(1,3,7,5)],m)
    for c in((a,a+.055,ya,yb),(b-.055,b,ya,yb),(a+.055,b-.055,ya,ya+.05),(a+.055,b-.055,yb-.05,yb)): pl(*c,WEISS)
s0=neu()
# Gelaender am Treppenloch
N('gelaender'); GE=7.0                                                       # dort beginnt die Wand des Hauswirtschaftsraums
for i in range(int((GE-ST['x0'])/.11)+1): x=ST['x0']+i*.11; K(x-.006,y1+.02,0,x+.006,y1+.032,.95,RAHMEN,0)
K(ST['x0']-.03,y1+.004,.95,GE,y1+.048,.99,HOLZ,0); K(ST['x0']-.04,y1,0,ST['x0']+.02,y1+.05,1.0,HOLZ,0)
DZ=OK; vouten('DG')
for a,b,r in(((X0+.1,1.36,.075),(X0+2.0,1.36,.075),(0,-1,-.3)),((X0+.1,3.04,.075),(X0+2.0,3.04,.075),(0,1,-.3)),((X0+2.02,1.4,.075),(X0+2.02,3.0,.075),(1,0,-.3))): lichtband(a,b,r,3)
DZ=0
# Schlafzimmer
ort((X0+.0,1.3,X0+2.08,3.1),'E',lambda w,t:bett(w,t,M('Stoff',(.60,.56,.49)))); teppich(1.5,.95,2.95,3.45,(.70,.67,.61))
for a in(.86,3.12): N('nachttisch'); ort((X0,a,X0+.38,a+.42),'E',lambda w,t:kommode(w,t,.46,1,WEISS,HOLZ,2)); y=a+.21; N('tischlampe'); rund(X0+.17,y,.46,.62,.05,M('Keramik',(.62,.58,.50)),.03); rund(X0+.17,y,.62,.80,.11,led((1,.78,.52),2.6),.075); punkt((X0+.17,y,OK+.86),2,9); punkt((X0+.17,y,OK+.58),1,5)
N('buch'); K(X0+.3,.95,.46,X0+.37,1.1,.485,M('Papier',(.62,.26,.12)),0)
for a,b in((1.18,1.5),(3.0,3.32)): n=len(ALLE); vorhang(a,b,0,.02,2.32,LEINEN,5); bpy.context.view_layer.update(); [setattr(o,'matrix_world',Matrix.Translation((X0+.07,0,0))@Matrix(((0,-1,0,0),(1,0,0,0),(0,0,1,0),(0,0,0,1)))@o.matrix_world) for o,_ in ALLE[n:]]
N('vorhang'); rohr([(X0+.07,1.12,2.33),(X0+.07,3.38,2.33)],.011,RAHMEN)
pflanze(3.4,.75,0,1.05,.15,20); ort((3.70,.6,3.72,1.1),'W',lambda w,t:bild(w,.6,KUNST),1.2)
N('tvhalter'); K(3.68,2.88,1.3,3.72,3.06,1.56,SCHW,0); N('tv43'); K(3.645,2.36,1.15,3.68,3.32,1.71,SCHW,0); K(3.642,2.372,1.165,3.646,3.308,1.698,M('Glanz',(.012,.013,.016)),0)      # Fernseher 43 Zoll
ort((.7,4.245,1.9,4.265),'S',lambda w,t:bild(w,.75,KUNST2),1.25)
N('kommode'); ort((.7,3.93,2.0,4.265),'S',lambda w,t:kommode(w,t,.78,3,WEISS,HOLZ,2,.1)); vase(.95,4.1,.78,.22,(.62,.26,.12))
# Ankleide: Teppich, Spiegel und Schrank kommen aus ankleide_bild.py
# Technik
def speicher(w,t,h=1.8):
    c=w/2; rund(c,t/2,.06,h-.04,w/2-.01,WEISS,n=28); rund(c,t/2,h-.04,h,w/2-.01,WEISS,w/2-.06,n=28)
    for z in(.35,1.0,1.5): rohr([(c,t/2-w/2+.02,z),(c,-.03,z),(c,-.03,1.98),(c,t+.0,1.98)],.012,CHROM)
def innen_wp(w,t,h=1.9): K(0,.0,.03,w,t,h,WEISS,0); K(.002,-.004,h-.42,w-.002,0,h-.04,M('Glanz',(.02,.022,.025)),0); K(w/2-.08,-.008,h-.3,w/2+.08,-.004,h-.18,led((.5,.8,1),1.2),0); K(.002,-.003,.05,w-.002,0,h-.44,WEISS,0)
ort((8.50,4.46,X1-.01,5.07),'W',speicher); ort((8.48,5.09,X1,5.74),'W',innen_wp)
for a in(7.14,7.76): N('waschmaschine' if a<7.5 else 'trockner'); ort((a,6.48,a+.6,Y1),'S',waschmaschine)
N('arbeitsplatte'); K(7.118,6.45,.86,8.38,Y1-.001,.89,HOLZ,0); kiste(7.2,6.62,.89,7.6,6.95,1.13,(.62,.56,.46)); stapel(7.95,6.8,.89,.3,.3,[(.7,.68,.62),(.3,.36,.31),(.62,.26,.12)])
# Bastelzimmer, wird spaeter Kinderzimmer: nur Werkbank, Stuhl, Regal
def werkbank(w,t,h=.85):
    K(0,0,h-.03,w,t,h,HOLZ,0); K(.05,.05,.16,w-.05,t-.05,.18,HOLZ,0)
    for x in(.03,w-.1):
        for y in(.03,t-.1): K(x,y,0,x+.07,y+.07,h-.03,HOLZ,0)
    for y in(.045,t-.065): K(.1,y,h-.13,w-.1,y+.02,h-.03,HOLZ,0)
    N('werkzeug'); K(.12,.12,.18,.52,.44,.42,M('Lack',(.40,.09,.05)),0); K(.28,.26,.42,.36,.3,.45,SCHW,0); K(.7,.14,.18,1.05,.42,.36,M('Holz',(.42,.25,.12)),0)
    N('schraubstock'); K(w-.2,-.02,h,w-.08,.16,h+.05,M('Metall',(.10,.20,.30)),0); K(w-.19,-.06,h+.03,w-.09,-.03,h+.12,M('Metall',(.10,.20,.30)),0); K(w-.19,.0,h+.03,w-.09,.05,h+.12,M('Metall',(.10,.20,.30)),0); rohr([(w-.14,-.1,h+.06),(w-.14,.12,h+.06)],.01,CHROM); rohr([(w-.21,-.1,h+.06),(w-.07,-.1,h+.06)],.006,CHROM)
    N('werkzeug'); K(.55,.2,h,.95,.42,h+.012,M('Papier',(.70,.66,.58)),0); K(.62,.26,h+.012,.64,.44,h+.02,M('Holzklotz',(.65,.45,.08)),0); rund(.22,.42,h,h+.11,.045,M('Metall',(.5,.5,.5)))
    for i,c in enumerate(((.62,.15,.08),(.10,.30,.45),(.65,.45,.08),(.20,.38,.15))): rohr([(.20+.013*i,.42,h+.02),(.17+.03*i,.41+.01*(i%2),h+.2)],.004,M('Holzklotz',c))
N('werkbank'); ort((X1-.58,1.45,X1,3.04),'W',werkbank); ort((7.95,2.03,8.37,2.45),'E',stuhl)
N('metallregal'); ort((5.20,2.866,6.42,3.15),'N',lambda w,t:regal(w,t,1.4,4,M('Metall',(.55,.56,.57))))
# Bad: dunkle Fliesen in Betonoptik, blaues Licht aus der Deckenfuge, Dusche, Wanne und WC je in einer eigenen Nische
def wanne(x0,y0,x1,y1,h=.56):
    """eingebaut: gefliester Sockel, ringsum an der Wand, Rand aus Acryl"""
    N('wandfliese'); K(x0,y0+.02,.08,x1,y0+.035,h-.03,BETONFL,0); K(x0,y0+.09,0,x1,y1,.08,SCHW,0); N('wanne')
    xe=x0+1.70; K(xe,y0+.0,h-.03,x1,y1,h+.002,M('Lack',(.10,.105,.11)),0)
    cx,cy,a,b=(x0+xe)/2,(y0+y1)/2,(xe-x0)/2,(y1-y0)/2; f=lambda v,e:math.copysign(abs(v)**e,v); q=[2*pi*i/56 for i in range(56)]
    E_=lambda s,u,z,e:[(cx+s*f(math.cos(t),e),cy+u*f(math.sin(t),e),z) for t in q]
    loft([E_(a-.05,b-.05,.10,.12),E_(a-.05,b-.05,h-.032,.12),E_(a-.002,b-.002,h-.028,.10),E_(a-.002,b-.002,h,.10),E_(a-.012,b-.012,h+.008,.11),E_(a-.07,b-.07,h+.006,.22),E_(a-.085,b-.08,h-.02,.24),E_(a-.13,b-.10,.32,.28),E_(a-.21,b-.14,.17,.34),E_(a-.38,b-.25,.13,.5)],KERAMIK,0)
wanne(X0,6.36,2.2,Y1)
N('wandfliese'); K(X0+.001,6.36,0,X0+.012,Y1,1.6,BETONFL,0)
N('wannenarmatur'); K(1.03,Y1-.07,.74,1.27,Y1-.02,.785,CHROM,0); rohr([(1.15,Y1-.045,.75),(1.15,Y1-.12,.735),(1.15,Y1-.2,.72),(1.15,Y1-.21,.69)],.014,CHROM)
for x in(1.06,1.24): rohr([(x,Y1-.03,.765),(x,Y1,.765)],.016,CHROM)
rohr([(1.45,Y1-.02,1.12),(1.45,Y1-.06,1.12)],.014,CHROM); rohr([(1.45,Y1-.07,.98),(1.45,Y1-.06,1.18)],.013,CHROM); rohr([(1.25,Y1-.05,.76),(1.34,Y1-.05,.62),(1.45,Y1-.06,.72),(1.45,Y1-.07,.98)],.007,CHROM)
N('wannenbrett'); K(.62,6.37,.57,.80,7.1,.588,HOLZ,0); N('kerze'); rund(.71,6.55,.588,.68,.035,M('Keramik',(.03,.03,.032))); N('buch'); K(.64,6.8,.588,.78,7.0,.615,M('Papier',(.75,.72,.65)),0)
pflanze(2.13,6.98,.562,.3,.05,12); N('kerze'); rund(2.13,6.62,.562,.66,.035,M('Keramik',(.03,.03,.032)))
# Dusche: Vorwand mit beleuchteter Nische, abgehaengte Decke mit Lichtfuge, grosse flache Kopfbrause
DX,DY,DG_=2.05,5.40,X0+.12; N('wandfliese'); K(X0+.001,M1+.001,0,DG_,DY,1.08,BETONFL,0); K(X0+.001,M1+.001,1.42,DG_,DY,2.499,BETONFL,0); K(X0+.001,M1+.001,1.08,X0+.014,DY,1.42,BETONFL,0)
K(X0,DY,0,DG_+.001,DY+.006,2.499,BETONFL,0)
N('duschdecke'); K(DG_+.06,M1+.06,2.405,DX-.06,DY-.05,2.43,M('Lack',(.13,.135,.14)),0)
N('duschgel'); K(X0+.035,4.72,1.081,X0+.075,4.79,1.25,M('Lack',(.80,.82,.80)),0); K(X0+.045,4.735,1.25,X0+.065,4.775,1.275,M('Lack',(.05,.20,.42)),0); K(X0+.04,4.84,1.081,X0+.072,4.89,1.235,M('Glanz',(.45,.03,.03)),0)
N('kopfbrause'); K(1.02,M1+.20,2.25,1.29,M1+.76,2.268,CHROM,0); K(1.03,M1+.21,2.246,1.28,M1+.75,2.25,M('Schwarz',(.10,.105,.11)),0)
for y in(M1+.36,M1+.60): rohr([(1.155,y,2.268),(1.155,y,2.41)],.014,CHROM)
for i in range(6):
    for j in range(13): K(1.055+i*.04-.003,M1+.235+j*.04-.003,2.2445,1.055+i*.04+.003,M1+.235+j*.04+.003,2.246,SCHW,0)
N('duschthermostat'); K(1.28,M1+.001,1.02,1.86,M1+.05,1.10,M('Glanz',(.03,.032,.036)),0); K(1.27,M1+.001,1.10,1.87,M1+.10,1.106,CHROM,0)
for x in(1.62,1.78): loft([[(x+.026*math.cos(2*pi*i/18),y,1.06+.026*math.sin(2*pi*i/18)) for i in range(18)] for y in(M1+.05,M1+.095)],CHROM,0)
rohr([(1.33,M1+.075,1.04),(1.33,M1+.075,1.30)],.012,CHROM); loft([[(1.33+r*math.cos(2*pi*i/22),M1+.075+y,1.35+r*math.sin(2*pi*i/22)+y*.3) for i in range(22)] for r,y in((.030,-.02),(.058,0),(.058,.014),(.05,.016))],CHROM,0); rohr([(1.33,M1+.075,1.04),(1.34,M1+.08,.60),(1.40,M1+.07,.50),(1.46,M1+.06,.70),(1.46,M1+.04,1.02)],.007,CHROM)
N('duschrinne'); K(DG_+.10,M1+.04,.0005,DX-.10,M1+.10,.003,M('Metall',(.40,.41,.42)),0)
N('duschwand'); GG=glas_grau; K(DG_+.02,DY-.03,.01,1.32,DY-.022,2.06,GG,0)
for a_ in((DG_,DY-.036,0,DG_+.02,DY-.016,2.08),(1.31,DY-.036,0,1.33,DY-.016,2.08),(DG_,DY-.036,2.06,1.33,DY-.016,2.08),(DG_,DY-.036,0,1.33,DY-.016,.012)): K(*a_,SCHW,0)
rohr([(1.32,DY-.026,2.07),(DX,DY-.026,2.07)],.009,SCHW)
# Waschplatz
def waschplatz(w,t):
    N('badwaschtisch'); W_=M('Glanz',(.80,.80,.79)); K(0,.02,.30,w,t,.76,W_,0)
    for j in(0,1): K(.003,0,.303+j*.230,w-.003,.018,.520+j*.226,W_,0); K(.003,.004,.522+j*.226,w-.003,.016,.531+j*.226,SCHW,0)
    q=lambda x0,y0,x1,y1,z:[(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)]                                          # breites eckiges Becken aus einem Guss
    v=q(0,-.005,w,t,.76)+q(0,-.005,w,t,.80)+q(.22,.055,w-.22,t-.12,.80)+q(.24,.075,w-.24,t-.14,.695); fl=[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,9,8),(5,6,10,9),(6,7,11,10),(7,4,8,11),(8,9,13,12),(9,10,14,13),(10,11,15,14),(11,8,12,15),(12,13,14,15)]
    for i,(a,b,c,d) in enumerate(fl): viereck(v[a],v[b],v[c],v[d],KERAMIK,(w/2,-3 if i==0 else t/2,.72 if i>=8 and i<12 else (.4 if i<4 and i else 9)))
    rund(w/2,t/2-.03,.696,.699,.024,CHROM)
    N('waschtischarmatur'); y=t
    for x in(w/2,w/2-.13): loft([[(x+.032*math.cos(2*pi*i/20),e,1.0+.032*math.sin(2*pi*i/20)) for i in range(20)] for e in(y,y-.014)],CHROM,0)
    rohr([(w/2,y,1.0),(w/2,y-.17,1.0),(w/2,y-.20,.985),(w/2,y-.205,.955)],.012,CHROM); loft([[(w/2-.13+.02*math.cos(2*pi*i/16),e,1.0+.02*math.sin(2*pi*i/16)) for i in range(16)] for e in(y-.014,y-.05)],CHROM,0); rohr([(w/2-.13,y-.042,1.0),(w/2-.13,y-.05,.90)],.005,CHROM)
    N('becher'); K(w-.20,t-.12,.80,w-.13,t-.05,.90,M('Keramik',(.03,.032,.034)),0); rohr([(w-.17,t-.08,.89),(w-.15,t-.075,.97)],.004,M('Lack',(.1,.3,.6)))
ort((2.20,4.441,3.40,4.92),'N',waschplatz)
bpy.context.view_layer.update(); stapel(2.40,4.60,.801,.24,.20,[(.62,.63,.64),(.45,.46,.48)])
def lichtspiegel(w,t):
    N('badspiegel'); K(.02,.03,.02,w-.02,t,.68,M('Lack',(.75,.76,.77)),0); K(.026,.002,.026,w-.026,.03,.674,SPIEGEL,0)
    L_=led((.95,.98,1),9)
    for a_ in((0,0,0,w,.031,.026),(0,0,.674,w,.031,.70),(0,0,.026,.026,.031,.674),(w-.026,0,.026,w,.031,.674)): K(*a_,L_,0)
ort((2.20,4.441,3.40,4.50),'N',lichtspiegel,1.20)
DZ=OK
for a_,b_,r_ in(((2.21,4.51,1.205),(3.39,4.51,1.205),(0,.55,-1)),((2.21,4.515,1.895),(3.39,4.515,1.895),(0,1,.1)),((2.205,4.515,1.21),(2.205,4.515,1.89),(-.2,1,0)),((3.395,4.515,1.21),(3.395,4.515,1.89),(.2,1,0))): lichtband(a_,b_,r_,6.5,.45,sicht=False,breit=.03,c=WEISSL)
lichtband((X0+.05,M1+.03,1.415),(X0+.05,DY-.03,1.415),(0,0,-1),4.5,.35,breit=.02,c=WEISSL)                           # Nische
for a_,b_ in(((DG_+.03,M1+.05,2.45),(DG_+.03,DY-.05,2.45)),((DX-.03,M1+.05,2.45),(DX-.03,DY-.05,2.45)),((DG_+.08,M1+.03,2.45),(DX-.08,M1+.03,2.45))): lichtband(a_,b_,(0,0,-1),13,0,breit=.04,c=BLAUL)
lichtband((X0,6.40,.075),(2.17,6.40,.075),(0,-1,-.35),4,0,c=BLAUL); lichtband((2.22,4.87,.295),(3.38,4.87,.295),(0,.5,-1),3,.1,c=BLAUL)
lichtband((2.36,Y1-.10,1.165),(3.46,Y1-.10,1.165),(0,-.35,1),5,0,sicht=False,breit=.03,c=BLAUL)
DZ=0
# WC-Nische: dunkle Vorwand ueber die ganze Breite, oben Ablage
N('wandfliese'); K(2.32,Y1-.15,0,3.499,Y1-.001,1.14,BETONFL,0); K(2.32,Y1-.16,1.14,3.499,Y1-.001,1.155,M('Lack',(.06,.062,.066)),0)
wcn=len(ALLE); ort((2.72,6.56,3.10,Y1),'S',wc_); 
for o,_ in ALLE[wcn:wcn+3]: bpy.data.objects.remove(o)
del ALLE[wcn:wcn+3]
N('druckplatte'); K(2.79,Y1-.158,.90,3.03,Y1-.15,1.06,M('Lack',(.80,.81,.82)),0); K(2.80,Y1-.161,.91,2.905,Y1-.158,1.05,WEISS,0); K(2.912,Y1-.161,.91,3.02,Y1-.158,1.05,WEISS,0)
stapel(2.60,Y1-.075,1.156,.26,.13,[(.05,.052,.056),(.30,.31,.32)]); N('duftstaebchen'); rund(3.28,Y1-.075,1.156,1.24,.03,M('Keramik',(.03,.03,.032)),.022); [rohr([(3.28,Y1-.075,1.23),(3.28+.02*i,Y1-.075+.01*i,1.42)],.0018,M('Holzklotz',(.35,.24,.14))) for i in(-1,0,1,2)]
N('papierhalter'); rohr([(3.499,6.62,.72),(3.42,6.62,.72)],.007,CHROM); loft([[(e,6.62+.052*math.cos(2*pi*i/20),.72+.052*math.sin(2*pi*i/20)) for i in range(20)] for e in(3.375,3.475)],WEISSST,0); rohr([(3.47,6.62,.72),(3.36,6.62,.72)],.007,CHROM)
N('buerste'); rund(2.44,6.92,0,.34,.045,M('Metall',(.10,.105,.11)))
N('badheizkoerper')
for z in[.5+i*.10 for i in range(13)]: rohr([(3.465,4.99,z),(3.465,5.47,z)],.011,SCHW)
for y in(4.99,5.47): rohr([(3.47,y,.45),(3.47,y,1.75)],.014,SCHW)
N('handtuch'); K(3.435,5.04,.92,3.49,5.42,1.42,M('Stoff',(.42,.43,.45)),0)
teppich(1.1,5.68,2.1,6.22,(.20,.21,.22)); N('hocker'); rund(.62,5.75,0,.42,.16,HOLZ); stapel(.62,5.75,.42,.24,.22,[(.42,.43,.45),(.05,.052,.056)])
# Flur mit Arbeitsplatz
N('schreibtisch'); ort((5.35,6.5,6.95,Y1),'S',lambda w,t:tisch(w,t,.74)); buerostuhl(6.1,6.25,.25+pi); N('laptop'); K(5.87,6.72,.74,6.25,6.94,.755,M('Metall',(.4,.41,.42)),0); K(5.87,6.94,.755,6.25,6.952,1.0,M('Glanz',(.02,.022,.026)),0); buecher(6.55,6.85,6.85,.74,.22); N('tischlampe'); rund(5.55,6.9,.74,.76,.07,RAHMEN); rohr([(5.55,6.9,.76),(5.53,6.9,1.05),(5.65,6.8,1.16)],.007,RAHMEN); rund(5.67,6.79,1.09,1.17,.07,RAHMEN,.02); punkt((5.67,6.78,OK+1.06),1,7)
N('buecherregal'); ort((3.64,Y1-.29,4.86,Y1),'S',lambda w,t:regal(w,t,.74,3,WEISS,'buch')); pflanze(4.6,6.98,.74,.42,.08,14); vase(3.85,6.98,.74,.2,(.62,.26,.12))
teppich(3.95,5.7,6.7,6.22,(.50,.24,.13),(.70,.64,.54)); pflanze(5.1,6.88,0,.95,.13,18)
ort((5.0,4.44,5.7,4.46),'N',lambda w,t:bild(w,.9,KUNST),1.15); ort((6.0,4.44,6.7,4.46),'N',lambda w,t:bild(w,.9,KUNST2),1.15)
DZ=OK
for x,y,r_,e in((8.4,5.9,.15,28),(5.05,1.85,.13,14)): deckenlampe(x,y,H,r_,e)
geschoss('DG',s0)
