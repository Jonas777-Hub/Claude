"""Das ganze Haus innen zum Durchlaufen (Blender). Liest den Plan aus daten.js und die Ankleide aus ankleide_bild.py.
Aufruf: python haus_innen.py <texturgroesse> <samples> <ordner>   schreibt haus_{eg,dg,ank}.json und licht_{eg,dg,ank}_{an,abend}.jpg
Mit viertem Wert "nur=eg,dg" werden nur diese Bereiche gerechnet."""
import bpy, json, math, random, sys, os
import shapely
from shapely.geometry import box, Polygon, LineString
from shapely.ops import unary_union
from mathutils import Matrix, Vector
hier=os.path.dirname(os.path.abspath(__file__)); D=json.loads(open(hier+'/daten.js').read().split('=',1)[1].strip().rstrip(';'))
k=D['k']; OPEN,WALLS,DF,DFY,MOEB=D['open'],D['walls'],D['df'],D['dfy'],D['moeb']
X0,X1,Y0,Y1,B,T,AW,H,OK,TAN,KN=[k[a] for a in('X0','X1','Y0','Y1','B','T','AW','H','OK','TAN','KNIE')]; ST=k['ST']; M1=ST['y0']; pi=math.pi
args=sys.argv[1:]; sys.argv=['x','3',args[0],args[1],args[2]]
# Werkzeuge und Inhalt der Ankleide uebernehmen, aber ohne ihren eigenen Raum und ohne ihr Licht
q=open(hier+'/ankleide_bild.py').read(); a,b,c=q.index('# --- Raum'),q.index('# --- Kleidung'),q.index('# --- Licht')
# Jedes Teil bekommt einen Namen aus dinge.py, damit man es im Rundgang antippen kann.
# Kleine Sachen erkennt die Funktion, die sie baut, fuer den Rest gilt der letzte Aufruf von N()
JETZT=['']
FN={'kissen':'kissen','pflanze':'pflanze','vase':'vase','bild':'bild','vorhang':'vorhang','buecher':'buch','stapel':'handtuch','kiste':'kiste','schuh':'schuhe','tasche':'tasche','flakon':'flakon','uhr':'uhr','hemd':'kleidung','hose':'kleidung','brille':'schrank','schraegschrank':'schrank','wandregal':'schrank','lamellen':'schrank','bord':'schrank','schale':'schrank','ring_':'schrank','duft':'flakon','brillentreppe':'schrank','bueste':'schrank','schuh_lehnt':'schuhe','pax':'schrank','vitrine':'vitrine','kallax':'kallax','kallax_liegend':'kallax','schraege_stange':'stange','lichtleiste':'schranklicht','haengeleuchte':'haengeleuchte','deckenlampe':'deckenlampe','lichtband':'led','vouten':'voute','stuhl':'stuhl','buerostuhl':'buerostuhl','teppich':'teppich','wc_':'wc','speicher':'waermepumpe','innen_wp':'waermepumpe','kuehlschrank':'kuehlschrank','auto':'auto','garderobe':'garderobe'}
MF={'Wand':'farbe','Fliese':'bodenfliese','Marmor':'wandfliese','Eiche':'boden','Lack':'sockel'}
def name_von(o):
    f=sys._getframe(2); namen=[]
    while f and len(namen)<9: namen.append(f.f_code.co_name); f=f.f_back
    m=o.data.materials[0]; art,farb=FARBE_.get(m.name,('',(0,0,0))); hell=sum(farb)/3
    if 'regal' in namen and 'rund' in namen: return 'vorrat'
    for n in namen:
        if n=='kissen' and ('vimle' in namen or 'bett' in namen) and (art,tuple(farb)) in GLEICH: return GLEICH[art,tuple(farb)]
        if n=='bett': return 'bettwaesche' if art=='Stoff' else 'bett'
        if n=='hemd' and art in('Buegel','Metall'): return 'buegel'
        if n=='stapel' and ('pax' in namen or JETZT[0]=='ankleide'): return 'kleidung'
        if n in FN: return FN[n]
        if n=='laibung': return {'Lack':'farbe','Holz':'fensterbank','Eiche':'boden'}.get(art,'farbe')
        if n=='raum': return 'wandfliese' if art=='Fliese' and hell>.6 else MF.get(art,'farbe')
    return JETZT[0]
class Liste(list):
    def append(s,a): a[0]['ding']=name_von(a[0]); list.append(s,a)
GLEICH={}; FARBE_={}
def N(n): JETZT[0]=n
W={'__name__':'ankleide','Liste':Liste,'N':N}
kopf=q[:a].replace('ALLE=[]; FARBE={}','ALLE=Liste(); FARBE={}'); rest=q[b:c].replace('if nr>=2 and ZWEI:','N("ankleide")\nif nr>=2 and ZWEI:',1).replace("    K(X1-.044,SY","    N('spiegel_gross'); K(X1-.044,SY",1).replace("    K(X1-.022,1.445","    N('spiegel_gross'); K(X1-.022,1.445",1).replace('if nr>=2: K(4.35','N("teppich")\nif nr>=2: K(4.35',1)
exec(compile(kopf,'ankleide_bild.py','exec'),W); FARBE_=W['FARBE']; exec(compile('sued=[]\n'+rest,'ankleide_bild.py','exec'),W)
bpy,sc,ALLE,FARBE,K,loft,rohr,mat,led,obj=[W[n] for n in('bpy','sc','ALLE','FARBE','K','loft','rohr','mat','led','obj')]
stapel,schuh,kiste,tasche,GLAS,SPIEGEL,STAHL=[W[n] for n in('stapel','schuh','kiste','tasche','GLAS','SPIEGEL','STAHL')]
bpy.context.view_layer.update()
for o in sc.collection.objects: o.matrix_world=Matrix.Translation((0,0,OK))@o.matrix_world
SPOTS=[o for o in sc.collection.objects if o.type=='LIGHT']
AN='ank2' if W['ZWEI'] else 'ank'; ZONE={AN:list(ALLE)}; ALLE.clear()
R=random.uniform; random.seed(11)
_m={}
def M(n,c,ro=.6):
    if (n,c) not in _m: _m[n,c]=mat(n,c,ro)
    return _m[n,c]
WEISS=M('Lack',(.80,.80,.78)); HELL=(.78,.755,.71); RAHMEN=M('Schwarz',(.035,.04,.045)); HOLZ=M('Holz',(.50,.33,.18)); EICHE=M('Eiche',(.50,.35,.21)); FLIESE=M('Fliese',(.50,.50,.48)); BADFL=M('Fliese',(.72,.72,.70)); CHROM=M('Metall',(.55,.56,.57)); KERAMIK=M('Keramik',(.86,.86,.85)); BETONFL=M('Marmor',(.115,.122,.130)); DUNKELFL=M('Fliese',(.085,.09,.096)); ANTHR=M('Wand',(.17,.18,.19)); SALBEI=M('Front',(.115,.165,.140)); BETON=M('Beton',(.36,.36,.35)); SCHW=M('Schwarz',(.02,.02,.022)); GRAUST=M('Stoff',(.24,.26,.27)); LAMPE=led((1,.86,.68),9); GRUEN=M('Blatt',(.07,.17,.05)); GRUEN2=M('Blatt',(.12,.24,.08)); TON=M('Ton',(.50,.24,.13)); LEINEN=M('Stoff',(.68,.63,.55)); WEISSST=M('Stoff',(.78,.77,.74)); DIELE_SCHW=M('Schwarz',(.03,.03,.03))
# --- Flaechen mit genau einer Lichtkarte: Dreiecke in einer Ebene, Vorderseite zum Raum
def flach(tris,m,nach):
    v=[];f=[]
    for t in tris:
        t=[Vector(p) for p in t]; n=(t[1]-t[0]).cross(t[2]-t[0])
        if n.length<1e-9: continue
        if n.dot(Vector(nach)-t[0])<0: t=[t[0],t[2],t[1]]
        f.append(tuple(range(len(v),len(v)+3))); v+=[tuple(p) for p in t]
    me=bpy.data.meshes.new('fl'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('fl',me); sc.collection.objects.link(o); me.materials.append(m); ALLE.append((o,-1)); return o
def dreiecke(p):
    out=[]
    for g in (p.geoms if hasattr(p,'geoms') else [p]):
        if g.geom_type!='Polygon' or g.area<1e-6: continue
        for t in shapely.constrained_delaunay_triangles(g).geoms: out.append(list(t.exterior.coords)[:3])
    return out
def waag(p,z,m,oben):
    """waagrechte oder geneigte Flaeche; z ist Zahl oder Funktion von y"""
    zf=z if callable(z) else (lambda y:z); T_=[[(x,y,zf(y)) for x,y in t] for t in dreiecke(p)]
    if not T_: return
    c=p.centroid; return flach(T_,m,(c.x,c.y,zf(c.y)+(50 if oben else -50)))
def viereck(a,b,c,d,m,nach): return flach([(a,b,c),(a,c,d)],m,nach)
unter=lambda y:OK+KN+(min(y,T-y)-AW)*TAN
decke=lambda y:min(unter(y),OK+H); yk=AW+(H-KN)/TAN
haus=box(X0,Y0,X1,Y1); loch=box(ST['x0'],ST['y0'],ST['x1'],ST['y1'])
OEFF={}                                                       # je Geschoss: Richtung, Lage beider Wandseiten, von, bis, z0, z1
for g in('EG','DG'):
    z=0 if g=='EG' else OK; L=[]
    for q in WALLS:
        if q[0]!=g: continue
        qu=q[3]-q[1]>q[4]-q[2]; s=(q[2],q[4]) if qu else (q[1],q[3])
        for d in q[5]: L.append(('x' if qu else 'y',s,d[0],d[1],z,z+2.05,'tuer',d))
        for d in (q[6] if len(q)>6 else []): L.append(('x' if qu else 'y',s,d[0],d[1],z+d[2],z+d[3],'durch',d))
    for o in OPEN:
        if o[0]==g: L.append(('x' if o[1] in'SN' else 'y',{'S':(0,Y0),'N':(Y1,T),'W':(0,X0),'E':(X1,B)}[o[1]],o[2],o[3],z+o[4],z+o[5],o[6],o[1]))
    OEFF[g]=L
def raum(g,p,wand,boden,sonder={},DECKE=None):
    DECKE=DECKE or globals()['DECKE']
    z=0 if g=='EG' else OK; pts=list(p.exterior.coords)[:-1]; ccw=p.exterior.is_ccw
    for i,a in enumerate(pts):
        b=pts[(i+1)%len(pts)]; ax=0 if abs(a[1]-b[1])<1e-6 else 1; c=a[1-ax]; s0,s1=sorted((a[ax],b[ax]))
        if s1-s0<1e-4: continue
        top=[(s1,z+H),(s0,z+H)] if g=='EG' or ax==0 else [(s,decke(s)) for s in sorted({s1,s0,*[t for t in(yk,T-yk) if s0<t<s1]},reverse=True)]
        if g=='DG' and ax==0: top=[(s1,decke(c)),(s0,decke(c))]
        w=Polygon([(s0,z),(s1,z)]+top); li=[(s0,s1)]
        for o in OEFF[g]:
            if o[0]=='xy'[ax] and min(abs(o[1][0]-c),abs(o[1][1]-c))<1e-4 and o[2]<s1 and o[3]>s0:
                w=w.difference(box(o[2],o[4],o[3],o[5]))
                if o[4]-z<.02: li=[t for l in li for t in((l[0],min(l[1],o[2]-.06)),(max(l[0],o[3]+.06),l[1])) if t[1]-t[0]>.02]
        d=(b[0]-a[0],b[1]-a[1]); n=(-d[1],d[0]) if ccw else (d[1],-d[0]); l_=math.hypot(*n); n=(n[0]/l_,n[1]/l_); mi=((a[0]+b[0])/2+n[0]*9,(a[1]+b[1])/2+n[1]*9,z+1.2)
        m=next((m for (ax_,c_),m in sonder.items() if ax_=='xy'[ax] and abs(c_-c)<.02),wand)
        flach([[(s,c,h) if ax==0 else (c,s,h) for s,h in t] for t in dreiecke(w)],m,mi)
        if boden is EICHE:
            for u,v in li:
                e=.013; q=(u,c,u and v,c+n[1]*e) if ax==0 else None
                if ax==0: K(u,min(c,c+n[1]*e),z,v,max(c,c+n[1]*e),z+.065,WEISS,0)
                else: K(min(c,c+n[0]*e),u,z,max(c,c+n[0]*e),v,z+.065,WEISS,0)
    waag(p.difference(loch) if g=='DG' else p,z,boden,True)
    if g=='EG': waag(p.difference(loch),H,DECKE,False)
    else:
        fen=unary_union([box(a,DFY[0],b,DFY[1]) if w=='S' else box(a,T-DFY[1],b,T-DFY[0]) for w,a,b in DF])
        for u,v,zf in((0,yk,unter),(yk,T-yk,OK+H),(T-yk,T,unter)): waag((p&box(-9,u,99,v)).difference(fen),zf,DECKE,False)
DECKE=M('Wand',(.80,.79,.77)); WANDM=M('Wand',HELL); GREIGE=M('Wand',(.50,.47,.43)); AKZENT=M('Wand',(.30,.36,.31)); LEHM=M('Wand',(.56,.42,.34)); BLAU=M('Wand',(.46,.56,.60))
RAEUME={}
for g in('EG','DG'):
    p=haus-unary_union([box(*q[1:5]) for q in WALLS if q[0]==g])
    for r in p.geoms: RAEUME[g,next(n for gg,n,x,y in[('EG','kueche',1.5,6),('EG','speis',3.6,5),('EG','essen',2.5,3.4),('EG','wc',3.8,6.4),('EG','diele',6.5,6.5),('DG','schlaf',2,3.5),('DG','ank',5,1.5),('DG','technik',8.7,6),('DG','bastel',8,3),('DG','vor',4.3,3.5),('DG','bad',1.7,5.6),('DG','flur',4,6)] if gg==g and r.contains(shapely.Point(x,y)))]=r
def neu(): return len(ALLE)
def geschoss(g,start):
    """Moebel im DG werden mit z=0 gebaut und danach angehoben"""
    if g=='DG':
        bpy.context.view_layer.update()
        for o,_ in ALLE[start:]: o.matrix_world=Matrix.Translation((0,0,OK))@o.matrix_world
def ort(r,seite,fn,z=0,**kw):
    """fn baut in lokalen Massen (Breite, Tiefe), Front bei y=0; seite = wohin die Front zeigt"""
    x0,y0,x1,y1=r; n=len(ALLE); q=seite in'SN'; fn(x1-x0 if q else y1-y0,y1-y0 if q else x1-x0,**kw); bpy.context.view_layer.update()
    w,p={'S':(0,(x0,y0)),'N':(pi,(x1,y1)),'E':(pi/2,(x1,y0)),'W':(-pi/2,(x0,y1))}[seite]; Mx=Matrix.Translation((*p,z))@Matrix.Rotation(w,4,'Z')
    for o,_ in ALLE[n:]: o.matrix_world=Mx@o.matrix_world
def rund(x,y,z0,z1,r,m,r2=None,n=20,profil=None):
    pr=profil or [(0,r),(1,r2 if r2 is not None else r)]; return loft([[(x+q*math.cos(2*pi*i/n),y+q*math.sin(2*pi*i/n),z0+(z1-z0)*t) for i in range(n)] for t,q in pr],m,0)
def polster(x0,y0,z0,x1,y1,z1,m,r=.05,e=.35):
    """weiches Kissen: Superellipse in der Flaeche, oben und unten gerundet"""
    cx,cy,a,b=(x0+x1)/2,(y0+y1)/2,(x1-x0)/2,(y1-y0)/2; ri=[]; h=z1-z0; r=min(r,h/2,a*.9,b*.9)
    for t in[0,.35,.75,1]: q=t*pi/2; ri.append((r*(1-math.sin(q)),z0+r*(1-math.cos(q))))
    ri+=[(s,z0+z1-z) for s,z in reversed(ri)]; f=lambda v:math.copysign(abs(v)**e,v)
    return loft([[(cx+(a-s)*f(math.cos(2*pi*i/28)),cy+(b-s)*f(math.sin(2*pi*i/28)),z) for i in range(28)] for s,z in ri],m,0)
def kissen(x,y,z,w,h,t,m,kipp=0,dreh=0):
    n=len(ALLE); polster(-w/2,-t/2,0,w/2,t/2,h,m,.06,.5); bpy.context.view_layer.update(); Mx=Matrix.Translation((x,y,z))@Matrix.Rotation(dreh,4,'Z')@Matrix.Rotation(kipp,4,'X')
    for o,_ in ALLE[n:]: o.matrix_world=Mx@o.matrix_world
def pflanze(x,y,z,h,topf=.14,n=16,m=None):
    rund(x,y,z,z+topf*1.7,topf*.72,M('Ton',(.70,.68,.64)),topf); rund(x,y,z+topf*1.5,z+topf*1.55,topf*.9,SCHW)
    for i in range(n):
        a=i*2.4; l=h*R(.45,.62); st=R(.35,1.05); b=.05+h*.055; pt=[]
        for t in(0,.3,.62,.85,1):
            r_=l*t*math.sin(st*(.35+.65*t)); zz=z+topf*1.5+h*.38*(i/n)+l*t*math.cos(st*(.35+t*.95)); br=b*math.sin(pi*min(1,.06+t*.94))**.8+.002; pt.append([(x+r_*math.cos(a)-s*br*math.sin(a),y+r_*math.sin(a)+s*br*math.cos(a),zz-(.0 if s else .012)) for s in(-1,1)])
        v=[p for q in pt for p in q]; obj('blatt',v,[(2*j,2*j+1,2*j+3,2*j+2) for j in range(4)],GRUEN2 if i%3==0 else GRUEN)
def bild(w,h,farben,m=RAHMEN):
    """haengt mit der Unterkante bei z=0, Front y=0"""
    K(0,0,0,w,.02,h,m,0); K(.02,-.003,.02,w-.02,0,h-.02,M('Papier',(.80,.78,.73)),0)
    for i,(a,b,c,d,f) in enumerate(farben): K(w*a,-.005-.001*i,h*b,w*c,-.003,h*d,M('Papier',f),0)
KUNST=[(.15,.12,.6,.62,(.42,.18,.10)),(.4,.35,.85,.88,(.10,.17,.17)),(.25,.55,.5,.75,(.62,.42,.18))]; KUNST2=[(.12,.1,.88,.42,(.20,.27,.22)),(.12,.42,.88,.55,(.52,.44,.32)),(.55,.65,.75,.8,(.62,.26,.12))]
def vorhang(x0,x1,y,z0,z1,m,n=9):
    N=n*8; f=lambda i:y+.028*math.sin(i/N*n*2*pi); r=[(x0+(x1-x0)*i/N,f(i)) for i in range(N+1)]; ring=[(a,b-.006) for a,b in r]+[(a,b+.006) for a,b in reversed(r)]; loft([[(a,b,z) for a,b in ring] for z in(z0,z1)],m,0)
def buecher(x0,x1,y,z,h=.24,t=.17):
    x=x0
    while x<x1-.02:
        b=R(.018,.045); K(x,y,z,x+b-.001,y+t*R(.85,1),z+h*R(.75,1),M('Papier',random.choice([(.45,.16,.09),(.10,.16,.20),(.70,.66,.58),(.16,.22,.15),(.55,.40,.18),(.08,.08,.09),(.60,.58,.55)])),0); x+=b
def vase(x,y,z,h,c): rund(x,y,z,z+h,1,M('Keramik',c),profil=[(0,h*.2),(.25,h*.3),(.55,h*.26),(.8,h*.12),(1,h*.15)])
DZ=0; BUNT=[]; LICHT=[]                                                       # (Objekt, Tag, Abend)
def leuchte(p,e_tag,e_abend,g=.3,c=(1,.82,.60),ziel=None):
    l=bpy.data.lights.new('l','AREA'); l.shape='DISK'; l.size=g; l.color=c; o=bpy.data.objects.new('l',l); o.location=p
    if ziel: o.rotation_euler=(Vector(ziel)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    sc.collection.objects.link(o); LICHT.append((o,e_tag,e_abend))
def punkt(p,e_tag,e_abend,c=(1,.76,.5),r=.06):
    l=bpy.data.lights.new('l','POINT'); l.shadow_soft_size=r; l.color=c; o=bpy.data.objects.new('l',l); o.location=p; sc.collection.objects.link(o); LICHT.append((o,e_tag,e_abend))
def deckenlampe(x,y,z,r=.2,e=45):
    rund(x,y,z-.05,z,r,WEISS); rund(x,y,z-.056,z-.05,r*.93,LAMPE); leuchte((x,y,z-.07+DZ),e*.3,e,r*1.8)
exec(open(hier+'/haus_moebel.py').read())
# Erdgeschoss: eine Lichtkarte je Raum (Flaeche, Anteil der Kartengroesse). Jedes Teil kommt zum naechsten Raum
EG_={'eg_kueche':((.365,4.44,3.065,7.135),.5),'eg_speis':((3.18,4.44,4.48,5.72),.375),'eg_wc':((3.18,5.835,4.48,7.135),.3125),'eg_essen':((.365,.365,4.55,4.265),.5),'eg_wohnen':((4.55,.365,9.135,4.265),.625),'eg_diele':((4.595,4.44,9.135,7.135),.5)}
for n_ in EG_: ZONE[n_]=[]
bpy.context.view_layer.update()
for a_ in ALLE:
    if a_[0].name not in EGN: continue
    p_=[a_[0].matrix_world@v.co for v in a_[0].data.vertices]; x_,y_=[(min(q[i] for q in p_)+max(q[i] for q in p_))/2 for i in(0,1)]
    ZONE[min(EG_,key=lambda n:math.hypot(max(EG_[n][0][0]-x_,0,x_-EG_[n][0][2]),max(EG_[n][0][1]-y_,0,y_-EG_[n][0][3])))].append(a_)
ZONE['dg']=[a for a in ALLE if a[0].name not in EGN]
# --- Umgebung nur fuer das Licht: Rasen, Himmel, Sonne
me=bpy.data.meshes.new('rasen'); me.from_pydata([(-40,-40,-.16),(50,-40,-.16),(50,50,-.16),(-40,50,-.16)],[],[(0,1,2,3)]); ra=bpy.data.objects.new('rasen',me); me.materials.append(mat('Rasen',(.16,.22,.09),1)); sc.collection.objects.link(ra)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; BG=w.node_tree.nodes['Background']; BG.inputs[0].default_value=(.62,.78,1,1)
s=bpy.data.lights.new('s','SUN'); s.energy=1; s.angle=.012; s.color=(1,.90,.74); o=bpy.data.objects.new('s',s); o.rotation_euler=(Vector((-.42,.75,-.62))).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); SONNE=o; LICHT.append((o,9,0))
def himmel(p,ziel,b,h,e):
    l=bpy.data.lights.new('h','AREA'); l.shape='RECTANGLE'; l.size=b; l.size_y=h; l.color=(.80,.90,1); o=bpy.data.objects.new('h',l); o.location=p; o.rotation_euler=(Vector(ziel)-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); LICHT.append((o,e*b*h,0))
for f,w_,a,b,z0,z1,art in OPEN:
    if art in('tuer',): continue
    z=OK if f=='DG' else 0; m_=((a+b)/2,z+(z0+z1)/2); q=1; e_=42*q
    e_*=1.2; P,Z={'S':((m_[0],-.02,m_[1]),(m_[0],3,m_[1]-.6)),'N':((m_[0],T+.02,m_[1]),(m_[0],T-3,m_[1]-.6)),'W':((-.02,m_[0],m_[1]),(3,m_[0],m_[1]-.6)),'E':((B+.02,m_[0],m_[1]),(B-3,m_[0],m_[1]-.6))}[w_]; himmel(P,Z,(b-a)*(.3 if q<1 else 1),z1-z0,e_)
for w_,a,b in DF:
    y=sum(DFY)/2; y=y if w_=='S' else T-y; himmel(((a+b)/2,y,unter(y)+.5),((a+b)/2,y+(.5 if w_=='S' else -.5),OK),b-a,.95,60)
def modus(art):
    """an = Tag, abend = Abend ohne das bunte Licht, farbe = nur das bunte Licht im Bad, in Weiss gerechnet"""
    for o,t,a in LICHT: v={'an':t,'abend':a,'farbe':0}[art]; o.data.energy=v; o.hide_render=v<=0
    for o,e in BUNT: o.data.energy=e if art=='farbe' else 0; o.hide_render=art!='farbe'
    for m in bpy.data.materials:                               # im Lauf fuer das bunte Licht leuchtet sonst nichts
        if m.name in FARBE and FARBE[m.name][0]=='led':
            s=m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']; m['staerke']=m.get('staerke',s.default_value); s.default_value=0 if art=='farbe' else m['staerke']
    BG.inputs[1].default_value={'an':.25,'abend':.03,'farbe':0}[art]
sys.path.insert(0,hier); import haus_3d
nur=[x[4:].split(',') for x in args if x.startswith('nur=')]
haus_3d.schreiben(bpy,sc,FARBE,ZONE,int(args[0]),int(args[1]),args[2],modus,[n for n in ZONE if any(n==x or n.startswith(x+'_') for x in nur[0])] if nur else list(ZONE),RAEUME,OK,{n:v[1] for n,v in EG_.items()})
