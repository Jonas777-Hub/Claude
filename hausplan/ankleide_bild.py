"""Fotorealistisches Bild der Ankleide (Blender/Cycles). Aufruf: python ankleide_bild.py <1|2> <breite> <samples> <ziel.png>
Nummer 3 ist nur fuer haus_innen.py: gleiche Moebel, aber sparsame Netze fuer den Rundgang.
Raum in Planmassen (m): x 3.835-6.435, y 0.365-2.75, Boden = 0, Kniestock 1.60, Schraege 35 Grad, Decke 2.50."""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector
nr,BR,SA,OUT=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
EXP=nr==3; ZWEI=os.environ.get('SCHRANK')=='2'; ECK=os.environ.get('ECK','2');             # SCHRANK=2: zweiter Vorschlag, Mix aus Haengen, Schubladen und Faechern
ALLE=[]; FARBE={}; random.seed(7); R=random.uniform; pi=math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
X0,X1,Y0,Y1,H,KN,TAN=3.835,6.435,.365,2.75,2.5,1.6,math.tan(math.radians(35))
def mat(n,col,ro=.5,**k):
    FARBE_=col; m=bpy.data.materials.new(n); FARBE[m.name]=(n,col); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=ro
    for a,v in ({} if EXP else k.get('p',{})).items(): b.inputs[a].default_value=v
    if 'bump' in k and not EXP:
        s,st=k['bump']; no=t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=s; no.inputs['Detail'].default_value=6
        co=t.nodes.new('ShaderNodeTexCoord'); t.links.new(co.outputs['Object'],no.inputs['Vector'])
        bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=st; bu.inputs['Distance'].default_value=.004; t.links.new(no.outputs['Fac'],bu.inputs['Height']); t.links.new(bu.outputs[0],b.inputs['Normal'])
    return m
WAND=mat('Wand',(.50,.47,.43),.9,bump=(120,.15)); WEISS=mat('Weiss',(.86,.86,.85),.32); LEISTE=mat('Leiste',(.82,.82,.81),.4)
METALL=mat('Metall',(.75,.75,.76),.25,p={'Metallic':1}); BUEGEL=mat('Buegel',(.03,.03,.03),.35); DUNKEL=mat('PAX dunkelgrau',(.030,.031,.034),.42); STAHL=mat('Stahl schwarz',(.018,.018,.02),.35); GUMMI=mat('Sohle',(.85,.84,.80),.6); SPIEGEL=mat('Spiegel',(.95,.95,.95),.01,p={'Metallic':1}); SCHWARZ=mat('Schwarz',(.02,.02,.02),.4)
def stoff(c,ro=.9): return mat('Stoff',c,ro,bump=(260,.5),p={'Sheen Weight':.25})
def led(c,s):
    m=bpy.data.materials.new('led'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=s; FARBE[m.name]=('led',c); return m
def glas(t=.93):
    m=bpy.data.materials.new('Glas'); m.use_nodes=True; n=m.node_tree; L=n.links; N=n.nodes; N.clear(); o=N.new('ShaderNodeOutputMaterial'); mi=N.new('ShaderNodeMixShader'); tr=N.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=(t,t*1.005,t,1); g=N.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.02; f=N.new('ShaderNodeFresnel'); f.inputs[0].default_value=1.45
    L.new(f.outputs[0],mi.inputs[0]); L.new(tr.outputs[0],mi.inputs[1]); L.new(g.outputs[0],mi.inputs[2]); L.new(mi.outputs[0],o.inputs[0]); FARBE[m.name]=('Glas',(1,1,1)); return m
GLAS=glas(); RAUCH=glas(.55)
def holz():
    m=mat('Eiche',(.5,.35,.2),.42); t=m.node_tree; L=t.links; N=t.nodes; b=N['Principled BSDF']
    g=N.new('ShaderNodeNewGeometry'); mp=N.new('ShaderNodeMapping'); L.new(g.outputs['Position'],mp.inputs[0]); mp.inputs['Rotation'].default_value[2]=pi/2
    br=N.new('ShaderNodeTexBrick'); br.offset=.37; br.inputs['Scale'].default_value=1; br.inputs['Brick Width'].default_value=1.3; br.inputs['Row Height'].default_value=.18; br.inputs['Mortar Size'].default_value=.0012; br.inputs['Color1'].default_value=(0,0,0,1); br.inputs['Color2'].default_value=(1,1,1,1); br.inputs['Mortar'].default_value=(.5,.5,.5,1); L.new(mp.outputs[0],br.inputs['Vector'])
    st=N.new('ShaderNodeMapping'); st.inputs['Scale'].default_value=(1.6,26,1); L.new(mp.outputs[0],st.inputs[0]); ad=N.new('ShaderNodeVectorMath'); L.new(st.outputs[0],ad.inputs[0]); sc_=N.new('ShaderNodeVectorMath'); sc_.operation='SCALE'; sc_.inputs['Scale'].default_value=9; L.new(br.outputs['Color'],sc_.inputs[0]); L.new(sc_.outputs[0],ad.inputs[1])
    no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=1.6; no.inputs['Detail'].default_value=9; no.inputs['Distortion'].default_value=.6; L.new(ad.outputs[0],no.inputs['Vector'])
    r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[0].color=(.33,.20,.10,1); r.color_ramp.elements[1].position=.72; r.color_ramp.elements[1].color=(.60,.43,.26,1); L.new(no.outputs['Fac'],r.inputs[0])
    hs=N.new('ShaderNodeHueSaturation'); ma=N.new('ShaderNodeMapRange'); ma.inputs['To Min'].default_value=.82; ma.inputs['To Max'].default_value=1.12; L.new(br.outputs['Color'],ma.inputs[0]); L.new(ma.outputs[0],hs.inputs['Value']); L.new(r.outputs[0],hs.inputs['Color'])
    mi=N.new('ShaderNodeMix'); mi.data_type='RGBA'; L.new(br.outputs['Fac'],mi.inputs[0]); L.new(hs.outputs[0],mi.inputs[6]); mi.inputs[7].default_value=(.10,.06,.03,1); L.new(mi.outputs[2],b.inputs['Base Color'])
    bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.12; bu.inputs['Distance'].default_value=.002; L.new(no.outputs['Fac'],bu.inputs['Height']); L.new(bu.outputs[0],b.inputs['Normal']); return m
def obj(n,v,f,m,smooth=False,bev=0,sub=0,k=0):
    if EXP: bev=sub=0
    me=bpy.data.meshes.new(n); me.from_pydata(v,[],f); me.update(); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(n,me); sc.collection.objects.link(o); me.materials.append(m)
    if EXP: ALLE.append((o,k))
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=3
    if sub: q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=sub
    if smooth or bev:
        for p in me.polygons: p.use_smooth=smooth
    return o
def K(x0,y0,z0,x1,y1,z1,m,bev=.0012,n='k'):
    v=[(x,y,z) for z in(z0,z1) for y in(y0,y1) for x in(x0,x1)]
    return obj(n,v,[(0,1,3,2),(4,5,7,6),(0,1,5,4),(2,3,7,6),(0,2,6,4),(1,3,7,5)],m,bev=bev)
def rohr(p,r,m,cyc=False):
    if EXP:
        p=[Vector(q) for q in p]; ri=[]; n=None
        for i,q in enumerate(p):
            t=(p[min(i+1,len(p)-1)]-p[max(i-1,0)]); t=t.normalized() if t.length>1e-6 else Vector((0,0,1)); n=(n-t*n.dot(t)) if n else t.orthogonal(); n.normalize(); b=t.cross(n); k=12 if r>.01 else 6
            ri.append([tuple(q+n*r*math.cos(2*pi*j/k)+b*r*math.sin(2*pi*j/k)) for j in range(k)])
        return loft(ri,m,0,'r')
    c=bpy.data.curves.new('r','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4; s=c.splines.new('POLY'); s.points.add(len(p)-1); s.use_cyclic_u=cyc
    for q,a in zip(s.points,p): q.co=(*a,1)
    c.materials.append(m); o=bpy.data.objects.new('r',c); sc.collection.objects.link(o); return o
def loft(ringe,m,sub=1,n='loft'):
    k=len(ringe[0]); v=[p for r in ringe for p in r]; f=[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(len(ringe)-1) for j in range(k)]; f+=[tuple(range(k)),tuple(range((len(ringe)-1)*k,len(ringe)*k))]
    return obj(n,v,f,m,True,sub=sub,k=k)
dach=lambda y:min(H,KN+(y-Y0)*TAN)
# --- Raum
K(X0-.2,Y0-(.2 if EXP else 3),-.1,X1+.2,Y1+.2,0,holz(),0)
K(X0-.2,Y1,0,X1+.2,Y1+.1,H+.1,WAND,0); K(X1,Y0-.3,0,X1+.1,Y1,H+.1,WAND,0)
TY0,TY1,TH=1.24,2.00,2.01                                             # Tuer in der Westwand
for a in[(Y0-.3,TY0,0,H+.1),(TY1,Y1,0,H+.1),(TY0,TY1,TH,H+.1)]: K(X0-.115,a[0],a[2],X0,a[1],a[3],WAND,0)
K(X0-2.2,TY0-1.2,0,X0-2.1,TY1+.8,2.6,WAND,0); K(X0-2.2,Y1,0,X0-.115,Y1+.1,2.6,WAND,0); K(X0-2.2,TY0-1.2,2.5,X0-.115,Y1,2.6,WAND,0); K(X0-2.2,TY0-1.3,-.1,X0-.2,Y1,0,holz(),0)
sued=[K(X0-.1,Y0-.2,0,X1+.1,Y0,KN+.1,WAND,0,'sued')]
yk=Y0+(H-KN)/TAN; K(X0-.1,yk-.02,H,X1+.1,Y1,H+.1,WAND,0)
FX0,FX1,FY0,FY1=4.75,5.53,.60,1.55
def platte(x0,x1,y0,y1,m=WAND,d=.32):
    z=lambda y:KN+(y-Y0)*TAN; v=[(x,y,z(y)+e) for e in(0,d) for y in(y0,y1) for x in(x0,x1)]
    return obj('dach',v,[(0,1,3,2),(4,5,7,6),(0,1,5,4),(2,3,7,6),(0,2,6,4),(1,3,7,5)],m)
platte(X0-.1,FX0,Y0-.1,yk+.02); platte(FX1,X1+.1,Y0-.1,yk+.02); platte(FX0,FX1,Y0-.1,FY0); platte(FX0,FX1,FY1,yk+.02)
z=lambda y:KN+(y-Y0)*TAN+.24
for a,b,c,d in[(FX0,FX0+.06,FY0,FY1),(FX1-.06,FX1,FY0,FY1),(FX0,FX1,FY0,FY0+.05),(FX0,FX1,FY1-.05,FY1)]:
    o=platte(a,b,c,d,WEISS,.05); o.location.z=.22
for x0,y0,x1,y1 in[(X1-.014,Y0,X1,2.15),(X0,Y0,X0+.014,TY0-.07),(X0,TY1+.07,X0+.014,2.15)]: K(x0,y0,0,x1,y1,.07,LEISTE,.002)
sued.append(K(X0,Y0,0,X1,Y0+.014,.07,LEISTE,.002))
for a in[(TY0-.06,TY0+.012,0,TH+.06),(TY1-.012,TY1+.06,0,TH+.06),(TY0+.012,TY1-.012,TH-.012,TH+.06)]: K(X0-.13,a[0],a[2],X0+.015,a[1],a[3],LEISTE,.002)
# --- Kleidung
def hemd(x,yc,zt,l,m,dick=.035,hw=.215,arm=.5,dreh=0):
    ph,ph2=R(0,6),R(0,6); ri=[]; N=20 if EXP else 28
    for t in [0,.012,.03,.06,.1,.16,.25,.4,.55,.7,.85,.97,.994,1]:
        zz=zt-t*l; s=min(1,(t*l)/.13); w=.055+(hw-.055)*s**.8; w*=1+.05*t; d=(dick*.55+dick*.45*s)*1; r=[]
        for j in range(N):
            a=2*pi*j/N; c,q=math.cos(a),math.sin(a); yy=w*math.copysign(abs(c)**.75,c); xx=d*.5*math.copysign(abs(q)**.8,q)
            f=t**.6*dick*.5; xx+=f*(math.sin(yy*38+ph+t*1.5)*.55+math.sin(yy*17+ph2)*.45); yy+=.012*t*math.sin(t*5+ph)
            r.append((x+xx*math.cos(dreh)-yy*math.sin(dreh),yc+yy*math.cos(dreh)+xx*math.sin(dreh),zz+.01*t*math.sin(yy*20+ph)))
        ri.append(r)
    loft(ri,m)
    if arm:
        for sg in(-1,1):
            ri=[]
            for t in[0,.05,.15,.3,.5,.7,.9,.97,1]:
                yy=sg*(hw-.035+.035*min(1,t*5)+.012*math.sin(t*4+ph)); zz=zt-.085-t*arm; e=(.024 if t else .012)*(1-.25*t)
                ri.append([(x+(e*1.0*math.cos(2*pi*j/(10 if EXP else 14))+.004*math.sin(t*22+ph))+.006*math.sin(t*6+ph2)-yy*math.sin(dreh),yc+yy*math.cos(dreh)+e*1.35*math.sin(2*pi*j/(10 if EXP else 14)),zz) for j in range(10 if EXP else 14)])
            loft(ri,m)
    rohr([(x,yc-.19,zt-.065),(x,yc-.1,zt-.02),(x,yc,zt+.012),(x,yc+.1,zt-.02),(x,yc+.19,zt-.065)],.006,BUEGEL)
    rohr([(x,yc,zt+.01),(x,yc,zt+.045)]+[(x,yc+.018*math.sin(a),zt+.063-.018*math.cos(a)) for a in[.3+i*.4 for i in range(11)]],.0016,METALL)
def reihe(xa,xb,yc,zs,teile):
    s=(xb-xa)/len(teile)
    for i,(l,c,d,arm) in enumerate(teile): hemd(xa+s*(i+.5)+R(-.004,.004),yc+R(-.012,.012),zs-.078,l*R(.97,1.03),stoff(c),d,R(.2,.22),arm,R(-.09,.09))
def stapel(x,y,z0,w,t,farben):
    for c in farben:
        h=R(.032,.046); dx,dy=R(-.007,.007),R(-.008,.008); m=stoff(c); ph=R(0,6)
        for k in range(2):                                      # jedes Teil doppelt gefaltet, Bruchkante vorn
            hh=h/2; ri=[]; W=w*R(.98,1.01)
            for u in((-1,-.975,-.9,-.5,0,.5,.9,.975,1) if EXP else [-1+i/6 for i in range(13)]):
                xx=x+dx+W/2*u; e=(1-abs(u)**7)**.4 if abs(u)<1 else .12; r=[]
                for j in range(12 if EXP else 20):
                    a=2*pi*j/(12 if EXP else 20); cc,q=math.cos(a),math.sin(a); r.append((xx,y+dy+t/2*(.96+.04*e)*math.copysign(abs(cc)**.35,cc)+.003*math.sin(xx*30+ph),z0+hh/2+hh*.52*e*math.copysign(abs(q)**.6,q)+.0018*math.sin(xx*23+ph+k)))
                ri.append(r)
            loft(ri,m,1); z0+=hh
def schuh(x,y,z0,c,g=1,dreh=0):
    m=mat('Leder',c,.45,bump=(90,.2)); T=[(-.5,.55,.085),(-.44,.8,.095),(-.3,.86,.098),(-.12,.84,.092),(.05,.88,.07),(.2,1,.055),(.35,.98,.046),(.45,.75,.04),(.5,.35,.03)]
    def pt(yy,xx,zz): return(x+xx*math.cos(dreh)-yy*math.sin(dreh),y+xx*math.sin(dreh)+yy*math.cos(dreh),z0+zz)
    for mm,lo,hi,br in((GUMMI,0,.024,.05),(m,.02,None,.046)):
        ri=[]
        for u,b,h in T:
            hh=(hi if hi else h*g); r=[]
            for j in range(16):
                a=2*pi*j/16; c_,q=math.cos(a),math.sin(a); top=.62 if (hi is None and q>0) else 1
                r.append(pt(-u*.285,b*br*math.copysign(abs(c_)**.6,c_)*(1-(1-top)*max(0,q)),lo+(hh-lo)*(.5+.5*math.copysign(abs(q)**.6,q))))
            ri.append(r)
        loft(ri,mm,1)
    loft([[pt(.075+.045*math.cos(2*pi*j/14),.026*math.sin(2*pi*j/14),.088*g+e) for j in range(14)] for e in(.004,.0105)],SCHWARZ,1)
def kiste(x0,y0,z0,x1,y1,z1,c,griff=True):
    K(x0,y0,z0,x1,y1,z1,stoff(c),.012); xm=(x0+x1)/2; 
    if griff is None: return
    s=1 if griff else -1; yy=y0-.002 if griff else y1+.002; K(xm-.045,min(yy,yy+s*.004),z1-.085,xm+.045,max(yy,yy+s*.004),z1-.06,SCHWARZ,.004)
def lichtleiste(x0,x1,z,e=32):
    K(x0,2.20,z-.012,x1,2.222,z-.001,STAHL,.001); K(x0+.01,2.204,z-.014,x1-.01,2.218,z-.0118,led((1,.80,.58),e),0)
def pax(x0,w,facher,stangen,laden=0,glasb=()):
    y0,y1,d=2.155,2.735,.018; h=2.364; x1=x0+w; M=DUNKEL
    K(x0,y0,0,x0+d,y1,h,M); K(x1-d,y0,0,x1,y1,h,M); K(x0+d,y0,h-d,x1-d,y1,h,M); K(x0+d,y0+.02,.05,x1-d,y1,.05+d,M); K(x0+d,y0+.03,0,x1-d,y0+.045,.05,M); K(x0+d,y1-.006,.05,x1-d,y1,h,M,0)
    for z in facher: K(x0+d,y0+.02,z-d,x1-d,y1-.006,z,M)
    for z in glasb: K(x0+d,y0+.03,z-.008,x1-d,y1-.01,z,GLAS,0); K(x0+d,y0+.022,z-.012,x1-d,y0+.03,z+.002,M,.001)
    for z in stangen: rohr([(x0+d,y0+.28,z),(x1-d,y0+.28,z)],.0125,STAHL)
    for i in range(laden):                                     # Schublade mit gerahmter Glasfront
        z=.078+i*.172; a,b,c,e=x0+d+.003,x1-d-.003,y0+.022,y0+.038; t=.022
        for r in[(a,z,b,z+t),(a,z+.150-t,b,z+.150),(a,z+t,a+t,z+.150-t),(b-t,z+t,b,z+.150-t)]: K(r[0],c,r[1],r[2],e,r[3],M,.001)
        K(a+t,c+.006,z+t,b-t,c+.010,z+.150-t,GLAS,0); K(a,e,z,b,y1-.05,z+.012,M,0)
        n=int((w-.1)/.15)
        for k in range(n): stapel(a+.04+(b-a-.08)*(k+.5)/n,y0+.2,z+.013,(b-a-.1)/n-.012,.24,random.sample([creme,beige,grau,weiss,blau,schw],2))
creme,beige,sand,grau,dgrau,blau,hblau,oliv,rost,weiss,schw=(.80,.75,.66),(.55,.38,.22),(.68,.57,.44),(.42,.42,.42),(.09,.09,.10),(.045,.075,.15),(.36,.47,.60),(.16,.18,.10),(.36,.12,.06),(.84,.84,.82),(.03,.03,.034)
def tasche(x,y,z,b,h,t,c,griff=.09):
    m=mat('Leder',c,.38,bump=(140,.25)); ri=[]
    for k,(u,f) in enumerate([(0,.9),(.04,1),(.5,1),(.85,.95),(1,.86)]):
        ri.append([(x+b/2*f*math.copysign(abs(math.cos(a))**.3,math.cos(a)),y+t/2*(1.05-.35*u)*math.copysign(abs(math.sin(a))**.4,math.sin(a)),z+h*u) for a in[2*pi*i/24 for i in range(24)]])
    loft(ri,m,1); K(x-b*.42,y-t*.42-.004,z+h*.55,x+b*.42,y-t*.42+.004,z+h*.97,m,.004); K(x-.012,y-t*.44-.008,z+h*.52,x+.012,y-t*.44,z+h*.62,GOLD,.002)
    rohr([(x+b*.28*math.cos(a),y,z+h*.96+griff*math.sin(a)) for a in[pi*i/16 for i in range(17)]],.005,m)
def flakon(x,y,z,c,h=.07):
    K(x-.022,y-.012,z,x+.022,y+.012,z+h,mat('Flakon',c,.08,p={'Transmission Weight':.6}),.004); K(x-.009,y-.009,z+h,x+.009,y+.009,z+h+.022,GOLD,.002)
def uhr(x,y,z,c,v=1):                                      # v=-1: Zifferblatt nach Norden
    K(x-.045,y-.04,z,x+.045,y+.04,z+.05,mat('Kissen',(.05,.05,.05),.8),.02); o=rohr([(x+.0,y-v*.045,z+.03)]*2,.001,GOLD)
    ri=[[(x+.019*k*math.cos(2*pi*j/24),y-v*(.041+e),z+.03+.019*k*math.sin(2*pi*j/24)) for j in range(24)] for k,e in((1,0),(1,.008),(.9,.0095))]; loft(ri,GOLD,0); loft([[(x+.0155*math.cos(2*pi*j/24),y-v*(.0506+e),z+.03+.0155*math.sin(2*pi*j/24)) for j in range(24)] for e in(0,.0006)],mat('Ziffer',c,.3),0)
def vitrine(x0,z0=0):                                          # MILSBO 73 x 42 x 175, zwei Glastueren
    w,t,h=.73,.42,1.75; y0=2.155; y1=y0+t; x1=x0+w; s_=.02; xm=(x0+x1)/2
    for x in(x0,x1-s_):
        for y in(y0,y1-s_): K(x,y,0,x+s_,y+s_,h,STAHL,.001)
    for z in(.06,h-s_): K(x0,y0,z,x1,y1,z+(.012 if z<1 else s_),STAHL,.001)
    for x in(x0+.004,x1-.008): K(x,y0+s_,.07,x+.004,y1-s_,h-s_,GLAS,0)
    K(x0+s_,y1-.006,.07,x1-s_,y1,h-s_,STAHL,0)
    for a,b in((x0+.002,xm-.002),(xm+.002,x1-.002)):
        r=.018
        for q_ in[(a,.075,b,.075+r),(a,h-r,b,h),(a,.075+r,a+r,h-r),(b-r,.075+r,b,h-r)]: K(q_[0],y0-.016,q_[1],q_[2],y0-.001,q_[3],STAHL,.001)
        K(a+r,y0-.011,.075+r,b-r,y0-.007,h-r,GLAS,0)
    for x in(xm-.028,xm+.02): K(x,y0-.034,.86,x+.008,y0-.026,1.02,GOLD,.002)
    bo=[.40,.73,1.06,1.39]
    for z in bo: K(x0+s_,y0+.02,z,x1-s_,y1-.01,z+.006,GLAS,0)
    for x in(x0+.18,x1-.18):
        rohr([(x,y0+.19,h-s_),(x,y0+.19,h-s_-.012)],.03,STAHL)
        l=bpy.data.lights.new('sp','SPOT'); l.energy=48; l.color=(1,.84,.64); l.spot_size=1.5; l.spot_blend=.7; l.shadow_soft_size=.012; o=bpy.data.objects.new('sp',l); o.location=(x,y0+.17,h-.04); sc.collection.objects.link(o)
    y=y0+.21
    tasche(x0+.2,y,.073,.27,.19,.11,(.30,.13,.05)); tasche(x0+.53,y,.073,.24,.17,.1,(.03,.03,.03))
    for i,c in enumerate((weiss,schw)):
        for s2 in(-1,1): schuh(x0+.2+i*.33+s2*.05,y,.407,c,1,s2*.04)
    tasche(x0+.2,y,.737,.24,.16,.09,(.62,.52,.40)); 
    for i,c in enumerate(((.8,.45,.2),(.5,.6,.7),(.75,.3,.35))): flakon(x0+.43+i*.075,y-.05+.03*(i%2),.737,c,.07+.015*(i%2))
    for i,c in enumerate(((.9,.9,.88),(.02,.02,.03),(.03,.08,.18),(.9,.9,.88))): uhr(x0+.12+i*.163,y-.05,1.067,c)
    stapel(x0+.2,y,1.397,.22,.24,[rost,sand,grau]); tasche(x0+.52,y,1.397,.22,.14,.08,(.33,.05,.04),.07)
def hose(x,yc,zs,l,m):                                         # Hose, quer ueber den Buegel gelegt
    ph=R(0,6); ri=[]
    for t in(0,.02,.06,.2,.5,.8,.97,1):
        d=.026+.010*min(1,t*4)-.006*(t>.9); w=.125-.006*t; e=[]
        for j in range(20):
            a=2*pi*j/20; c,q=math.cos(a),math.sin(a); yy=w*math.copysign(abs(c)**.3,c); e.append((x+(.55 if t==0 else 1)*d/2*math.copysign(abs(q)**.6,q)+.004*t*math.sin(yy*30+ph),yc+yy,zs-.11-t*l+.004*math.sin(yy*25+ph)*t))
        ri.append(e)
    loft(ri,m); rohr([(x,yc-.15,zs-.108),(x,yc-.13,zs-.085),(x,yc,zs-.045),(x,yc+.13,zs-.085),(x,yc+.15,zs-.108),(x,yc-.15,zs-.108)],.004,BUEGEL)
    rohr([(x,yc,zs-.045),(x,yc,zs-.012)]+[(x,yc+.018*math.sin(a),zs+.006-.018*math.cos(a)) for a in[.3+i*.4 for i in range(11)]],.0016,METALL)
def brille(x,y,z,c,gl,v=1,zu=False):                                        # Sonnenbrille, Front nach Sueden
    G_=mat('Flakon',c,.15); L_=mat('Flakon',gl,.05)
    for s in(-1,1):
        o=[(x+s*.033+.027*math.copysign(abs(math.cos(a))**.7,math.cos(a)),y,z+.024+.021*math.copysign(abs(math.sin(a))**.7,math.sin(a))) for a in[2*pi*i/18 for i in range(18)]]
        rohr(o+[o[0]],.0028,G_); loft([[(p[0],y+e,p[2]) for p in o] for e in(-.001,.001)],L_,0); rohr([(x+s*.06,y,z+.036),(x+s*.058,y+v*.010,z+.030),(x-s*.035,y+v*(.012+.004*s),z+.016)] if zu else [(x+s*.06,y,z+.036),(x+s*.063,y+v*.07,z+.034),(x+s*.060,y+v*.12,z+.012)],.0024,G_)
    rohr([(x-.008,y,z+.030),(x,y,z+.033),(x+.008,y,z+.030)],.0026,G_)
def schraegschrank(x0,x1,niedrig=None,boeden=(),stangen=(),laden=0,licht=()):   # selbst gebaut aus schwarzen Platten, oben schraeg wie das Dach
    d,M,ya,yb=.016,DUNKEL,Y0+.012,Y0+.612; h=lambda y:niedrig or KN+(y-Y0)*TAN-.045
    for x in(x0,x1-d): obj('wange',[(q,y,z) for q in(x,x+d) for y,z in((ya,0),(yb,0),(yb,h(yb)),(ya,h(ya)))],[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],M,bev=.001)
    obj('deckel',[(q,y,h(y)-e) for q in(x0,x1) for y,e in((ya,0),(yb,0),(yb,d),(ya,d))],[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],M,bev=.001)
    K(x0+d,ya,0,x1-d,ya+.004,(niedrig or h(ya))-d,M,0); K(x0+d,ya,.05,x1-d,yb-.01,.05+d,M); K(x0+d,yb-.045,0,x1-d,yb-.03,.05,M)
    for z in boeden: K(x0+d,ya,z-d,x1-d,yb-.01,z,M)
    for z in stangen: rohr([(x0+d,.66,z),(x1-d,.66,z)],.0125,STAHL)
    for z in licht: K(x0+.02,yb-.05,z-.012,x1-.02,yb-.028,z-.001,STAHL,.001); K(x0+.03,yb-.046,z-.014,x1-.03,yb-.032,z-.0118,led((1,.80,.58),30),0)
    for i in range(laden):
        z=.078+i*.172; a,b,c,e=x0+d+.003,x1-d-.003,yb-.018,yb-.002; q=.022
        for s in[(a,z,b,z+q),(a,z+.150-q,b,z+.150),(a,z+q,a+q,z+.150-q),(b-q,z+q,b,z+.150-q)]: K(s[0],c,s[1],s[2],e,s[3],M,.001)
        K(a+q,c+.006,z+q,b-q,c+.010,z+.150-q,GLAS,0); K(a,ya+.05,z,b,c,z+.012,M,0)
        for k in range(6): stapel(a+.04+(b-a-.08)*(k+.5)/6,yb-.17,z+.013,(b-a-.1)/6-.012,.24,random.sample([dgrau,grau,weiss,blau,schw,oliv],2))
def lamellen(a0,a1,z0,z1,wand):                              # schwarze Lamellen auf schwarzem Filz; wand 'O' = Ostwand, 'S' = Suedwand
    H_=mat('Schwarz',(.030,.029,.028),.38,bump=(60,.12)); n=max(1,round((a1-a0)/.042)); s=(a1-a0)/n
    zk=lambda q:min(z1,KN+(q-Y0)*TAN-.02) if wand=='O' else z1
    if wand=='S': K(a0,Y0+.012,z0,a1,Y0+.020,z1,DUNKEL,0)
    else: obj('filz',[(x,y,z) for x in(X1-.010,X1-.001) for y,z in((a0,z0),(a1,z0),(a1,zk(a1)),(a0,zk(a0)))],[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],DUNKEL)
    for i in range(n):
        q=a0+s*(i+.5)
        if wand=='S': K(q-.014,Y0+.020,z0,q+.014,Y0+.038,z1,H_,.001)
        else: K(X1-.028,q-.014,z0,X1-.010,q+.014,zk(q-.014),H_,.001)
def bord(x0,y0,x1,y1,z,seite):                                 # schwebendes Bord, Licht hinten an der Wand nach unten
    K(x0,y0,z-.024,x1,y1,z,STAHL,.002); L_=led((1,.78,.55),34)
    if seite=='S': K(x0+.02,y0+.004,z-.030,x1-.02,y0+.016,z-.0245,L_,0); K(x0,y1-.003,z+.010,x1,y1,z+.014,GOLD,0)
    else: K(x1-.016,y0+.02,z-.030,x1-.004,y1-.02,z-.0245,L_,0)
def schale(x,y,z,a,b,h,m,rand=True):                          # flache Schale oder Tablett (a, b = halbe Breite, Tiefe), Goldrand
    P=lambda k,d,zz:[(x+(a*k-d)*math.copysign(abs(math.cos(w))**.8,math.cos(w)),y+(b*k-d)*math.copysign(abs(math.sin(w))**.8,math.sin(w)),z+zz) for w in[2*pi*i/32 for i in range(32)]]
    loft([P(.72,0,0),P(.86,0,h*.3),P(1,0,h),P(1,.004,h),P(.86,.005,h*.3+.005),P(.70,.005,.006)],m,0)
    if rand: q=P(1,.002,h); rohr(q+[q[0]],.0022,GOLD)
def schuh_lehnt(x,y,z,c):                                      # Schuh lehnt mit der Spitze nach oben an der Ostwand
    from mathutils import Matrix
    vor={o.name for o in sc.collection.objects}; schuh(0,0,0,c,1,pi/2); M_=Matrix.Translation((x,y,z+.140))@Matrix.Rotation(math.radians(-74),4,'Y')
    for o in list(sc.collection.objects):
        if o.name not in vor: o.data.transform(M_)
def brillentreppe(x0,x1,y0,z,n=4,t=.072,h=.036):               # Stufen, vorn (Norden) niedrig, hinten hoch
    m=mat('Schwarz',(.022,.022,.024),.3)
    for i in range(n): K(x0,y0+(n-1-i)*t,z,x1,y0+(n-i)*t-.0005,z+.012+i*h,m,.002); K(x0,y0+(n-i)*t-.003,z+.010+i*h,x1,y0+(n-i)*t+.0005,z+.0135+i*h,GOLD,0)
    return [(y0+(n-i)*t-.022,z+.012+i*h) for i in range(n)]
def bueste(x,y,z):                                             # Schmuckbueste aus schwarzem Samt mit zwei Ketten, Front nach Norden
    m=stoff((.035,.033,.034)); E=[(0,.050,.040),(.012,.052,.042),(.016,.030,.026),(.045,.045,.034),(.080,.066,.044),(.108,.072,.042),(.128,.060,.036),(.142,.036,.030),(.158,.028,.027),(.200,.026,.025),(.206,.018,.018)]
    loft([[(x+a*math.cos(w),y+b*math.sin(w),z+h) for w in[2*pi*i/28 for i in range(28)]] for h,a,b in E],m,1)
    for tief,br,me in((.062,.034,GOLD),(.092,.044,METALL)):
        P=[]
        for i in range(41):
            w=2*pi*i/40; f=max(0,math.sin(w)); hz=.158-tief*f**1.6; k=0
            while k<len(E)-2 and E[k+1][0]<hz: k+=1
            u=(hz-E[k][0])/(E[k+1][0]-E[k][0]); a=E[k][1]+u*(E[k+1][1]-E[k][1]); b=E[k][2]+u*(E[k+1][2]-E[k][2]); xx=math.cos(w)*(.031+(br-.031)*f**.5*(1 if f<.95 else .9)); xx=max(-a,min(a,xx)); P.append((x+xx,y+(b+.002)*math.copysign(math.sqrt(max(0,1-(xx/(a+.001))**2)),math.sin(w) if abs(math.sin(w))>1e-6 else 1),z+hz))
        rohr(P,.0013,me); q=P[10]; loft([[(q[0]+.007*k*math.cos(w),q[1]+e,q[2]-.008+.009*k*math.sin(w)) for w in[2*pi*i/12 for i in range(12)]] for e,k in((-.001,1),(.003,1),(.005,.5))],me,0)
def ring_(x,y,z,c=None): q=[(x+.010*math.cos(w),y+.010*math.sin(w),z) for w in[2*pi*i/16 for i in range(17)]]; rohr(q,.0018,c or GOLD)
def duft(x,y,z,c,b,h,art=0):                                   # Parfuemflaschen: eckig, rund oder hoch, mit Kappe
    m=mat('Flakon',c,.06,p={'Transmission Weight':.55}); kp=GOLD if art!=1 else SCHWARZ
    if art==1: loft([[(x+b*k*math.cos(2*pi*j/20),y+b*k*math.sin(2*pi*j/20),z+u*h) for j in range(20)] for u,k in((0,.86),(.05,1),(.7,1),(.86,.8),(1,.35))],m,0)
    else: K(x-b,y-b*.6,z,x+b,y+b*.6,z+h,m,.004)
    rohr([(x,y,z+h),(x,y,z+h+.012)],.007,GOLD); rohr([(x,y,z+h+.012),(x,y,z+h+.040)],.012 if art!=2 else .015,kp)
def wandregal(x1,y0,y1,h=1.98,t=.28):                          # Eckregal, schliesst buendig an seinen Schrank an
    d=.018; x0=x1-t
    for y in(y0,y1-d): K(x0,y,0,x1,y+d,h,DUNKEL)
    K(x1-.006,y0+d,0,x1,y1-d,h,DUNKEL,0)
    for z in(.06,.39,.72,1.05,1.38,1.71,h): K(x0,y0+d,z-d,x1,y1-d,z,DUNKEL)
    for z in(.39,1.05,1.71,h): K(x0+.02,y0+.03,z-d-.010,x0+.034,y1-.03,z-d-.001,led((1,.80,.58),26),0)
GOLD=mat('Messing',(.72,.50,.24),.22,p={'Metallic':1})
A,B,C=3.86,4.862,5.864                                         # PAX 100, 100, 50 lueckenlos an der Nordwand
pax(A,1.0,[2.0,1.075],[1.93,1.0])
if ZWEI: pax(B,1.0,[2.0,1.63,1.28,.815],[],4); pax(C,.5,[],[1.93],0,[.30,.55,2.0])
else: pax(B,1.0,[2.0,.605],[1.93],3); pax(C,.5,[],[],0,[.30,.55,.80,1.08,1.38,1.68,2.0])
for a,b,z in((A+.02,A+.98,1.98),(A+.02,A+.98,1.055),(B+.02,B+.98,1.98),*([(B+.02,B+.98,1.61),(B+.02,B+.98,1.26)] if ZWEI else [(C+.02,C+.48,1.065)]),(C+.02,C+.48,1.985)): lichtleiste(a,b,z)
# Vitrine und Spiegel an der Ostwand
def drehen(vorher,vx):                                        # Front von Sueden nach Westen drehen, rechte Kante bei y=.62
    from mathutils import Matrix
    M_=Matrix.Translation((6.0,1.35,0))@Matrix.Rotation(-pi/2,4,'Z')@Matrix.Translation((-vx,-2.155,0))
    for o in list(sc.collection.objects):
        if o.name not in vorher: o.matrix_world=M_@o.matrix_world
bpy.context.view_layer.update(); vor={o.name for o in sc.collection.objects}
if not ZWEI: vitrine(5.0); bpy.context.view_layer.update(); drehen(vor,5.0)
hem=[(.74,weiss,.03,.52),(.76,weiss,.03,.52),(.75,creme,.032,.52),(.74,sand,.036,.5),(.75,beige,.036,.5),(.73,rost,.036,.5),(.74,grau,.04,.5),(.75,hblau,.03,.52),(.76,hblau,.03,.52),(.74,blau,.04,.52),(.75,oliv,.036,.5),(.74,schw,.045,.54)]
reihe(A+.05,A+.95,2.44,1.93,hem)
reihe(A+.05,A+.95,2.44,1.0,[(.72,blau,.036,.5),(.7,hblau,.03,.5),(.72,weiss,.03,.5),(.71,grau,.036,.5),(.7,dgrau,.04,.5),(.72,schw,.04,.5),(.7,oliv,.036,.5),(.71,beige,.036,.5),(.72,rost,.036,.5),(.7,sand,.036,.5),(.71,creme,.032,.5),(.7,weiss,.03,.5)])
MAENTEL=[(1.12,beige,.055,.58),(1.08,dgrau,.055,.58),(1.13,creme,.04,0),(1.05,oliv,.045,.5),(1.14,blau,.045,0),(1.1,schw,.055,.58)]
if ZWEI:
    reihe(C+.05,C+.45,2.44,1.93,MAENTEL)
    for z,ff in((1.281,[[creme,sand,beige,creme],[grau,dgrau,grau],[blau,hblau,blau,hblau],[weiss,weiss,creme]]),(1.631,[[oliv,sand,oliv],[rost,beige,rost],[schw,dgrau,schw,dgrau],[hblau,weiss,hblau]])):
        for i,f in enumerate(ff): stapel(B+.135+i*.243,2.36,z,.21,.33,f)
    FILZ=mat('Kissen',(.10,.095,.09),.9); K(B+.05,2.20,.816,B+.60,2.58,.822,FILZ,.002)     # Einsatz fuer Uhren und Schmuck, daneben Tasche
    for a in[(B+.05,2.195,B+.60,2.207),(B+.05,2.575,B+.60,2.587),(B+.05,2.195,B+.062,2.587),(B+.588,2.195,B+.60,2.587),(B+.32,2.195,B+.332,2.587)]: K(a[0],a[1],.816,a[2],a[3],.852,DUNKEL,.001)
    for i,c in enumerate(((.9,.9,.88),(.02,.02,.03))): uhr(B+.125+i*.125,2.30,.823,c)
    for i,c in enumerate(((.8,.45,.2),(.5,.6,.7),(.75,.3,.35))): flakon(B+.39+i*.075,2.32+.05*(i%2),.823,c,.08+.02*(i%2))
    tasche(B+.79,2.40,.816,.29,.2,.12,(.45,.26,.12),.1)
else: reihe(B+.05,B+.95,2.44,1.93,[(1.12,beige,.055,.58),(1.08,dgrau,.055,.58),(1.13,creme,.04,0),(1.12,rost,.04,0),(1.05,oliv,.045,.5),(1.14,blau,.045,0),(1.1,schw,.055,.58),(1.12,weiss,.04,0),(1.08,sand,.045,.55),(1.13,hblau,.04,0),(1.1,grau,.05,.56)])
KI=(.20,.18,.16)
for a,b,z in((A+.04,A+.49,2.24),(A+.51,A+.96,2.24),(B+.04,B+.49,2.24),(B+.51,B+.96,2.24),(C+.04,C+.46,2.2)): kiste(a,2.2,2.001,b,2.6,z,KI)
for z,ff in((.07,[(schw,1.1),(beige,1.1)]),(.301,[(blau,1),(weiss,1)]),(.551,[(rost,1.05),(schw,1)]),(.801,[(weiss,1),(sand,1.05)]))[:3 if ZWEI else 4]:
    for i,(c,g) in enumerate(ff):
        for s_ in(-1,1): schuh(C+.14+i*.22+s_*.05,2.335,z,c,g*.9,s_*.03)
for z,f1,f2 in() if ZWEI else((1.081,[grau,dgrau,blau,hblau],[creme,sand,beige]),(1.381,[weiss,weiss,grau],[rost,beige,creme,sand])): stapel(C+.135,2.36,z,.2,.33,f1); stapel(C+.365,2.36,z,.2,.33,f2)
if not ZWEI: tasche(C+.25,2.36,1.681,.27,.17,.12,(.45,.26,.12),.07)
# --- Regal 147 x 147 x 39 unter der Schraege, Spiegel, Teppich
def kallax(x0,sp=4):
    B_=1.47 if sp==4 else .42; v=[]; a=.38; y0,y1=Y0+.016,Y0+.016+.39; b=.038; s=.016; f=(1.47-2*b-3*s)/4
    v+=[K(x0,y0,0,x0+B_,y1,b,DUNKEL),K(x0,y0,1.47-b,x0+B_,y1,1.47,DUNKEL),K(x0,y0,b,x0+b,y1,1.47-b,DUNKEL),K(x0+B_-b,y0,b,x0+B_,y1,1.47-b,DUNKEL),K(x0+b,y0,b,x0+B_-b,y0+.004,1.47-b,WAND,0)][:4]
    for i in range(1,4):
        q=b+i*f+(i-1)*s; v+=[K(x0+b,y0,q,x0+B_-b,y1,q+s,DUNKEL)]
        if sp==4: v+=[K(x0+q,y0,b,x0+q+s,y1,1.47-b,DUNKEL)]
    return [(x0+b+i*(f+s),y0,b+j*(f+s),f) for j in range(4) for i in range(sp)]
def kallax_liegend(x0):
    y0,y1,b,s=Y0+.016,Y0+.406,.038,.016; f=(1.47-2*b-3*s)/4; h=.42
    K(x0,y0,0,x0+1.47,y1,b,DUNKEL); K(x0,y0,h-b,x0+1.47,y1,h,DUNKEL)
    for i in range(5): u=x0+(0 if i==0 else 1.47-b if i==4 else b+i*f+(i-1)*s); K(u,y0,b,u+(b if i in(0,4) else s),y1,h-b,DUNKEL)
    return [(x0+b+i*(f+s),y0,b,f) for i in range(4)]
def schraege_stange(xa,xb,y,z):                                # Stange zwischen Wand und hohem Regal, dahinter ein LED-Band
    rohr([(xa,y,z),(xb,y,z)],.0125,STAHL)
    for x in(xa,xb): rohr([(x-.002,y,z),(x+.008 if x==xa else x-.008,y,z)],.03,STAHL)
    K(xa+.02,Y0+.016,z+.075,xb-.02,Y0+.03,z+.09,STAHL,0); K(xa+.03,Y0+.03,z+.078,xb-.03,Y0+.032,z+.087,led((1,.80,.58),26),0)
if nr>=2 and ZWEI:                                             # rechte Seite: sein Schrank, dazu Regal am Platz vom Spiegel
    P0,P1,P2,P3=3.842,4.642,5.638,6.430
    schraegschrank(P0,P1,None,[.94],[1.66,.87],0,[.922]); schraegschrank(P1,P2,1.0,[.80],[],4,[.982]); schraegschrank(P2,P3,None,[.32,.58,.86],[1.66],0,[.842,.562,.302])
    reihe(P0+.05,P1-.05,.66,1.66,[(.62,weiss,.03,.46),(.63,hblau,.03,.46),(.62,weiss,.03,.46),(.62,grau,.036,.45),(.63,blau,.036,.46),(.62,dgrau,.04,.46),(.62,oliv,.036,.45),(.63,schw,.04,.46),(.62,hblau,.03,.46),(.62,sand,.036,.45)])
    HO=[blau,dgrau,beige,schw,grau,hblau,oliv,blau,schw,sand,dgrau,blau,creme,schw]
    for i,c in enumerate(HO): hose(P0+.06+i*(P1-P0-.12)/(len(HO)-1),.66+R(-.008,.008),.87,R(.56,.60),stoff(c))
    reihe(P2+.05,P3-.05,.66,1.66,[(.70,schw,.055,.54),(.70,dgrau,.05,.54),(.71,blau,.05,.54),(.70,grau,.05,.54),(.70,beige,.055,.54),(.71,oliv,.05,.54),(.70,schw,.05,.54),(.70,rost,.045,.5)])
    for z,ff in((.066,[[blau,blau,hblau],[dgrau,schw,schw]]),(.321,[[beige,sand,creme],[grau,dgrau,grau]]),(.581,[[oliv,dgrau,oliv],[weiss,creme,weiss]])):
        for i,f in enumerate(ff): stapel(P2+.21+i*.37,.74,z,.31,.36,f)
    BRI=[((.02,.02,.02),(.01,.01,.012)),((.20,.09,.03),(.09,.045,.02)),((.03,.03,.05),(.02,.04,.09))]
    SM=mat('Schwarz',(.022,.022,.024),.25)                     # Schalen auf der Ablage: Uhren einzeln, Brillen auf dem Tablett, Kleinkram
    schale(P1+.255,.875,1.0005,.225,.075,.030,SM)              # grosses Uhrentablett
    for i,c in enumerate(((.02,.02,.03),(.9,.9,.88),(.03,.08,.18),(.10,.20,.16))): uhr(P1+.12+i*.092,.875,1.008,c,-1)
    schale(P1+.12,.68,1.0005,.070,.070,.032,GOLD,False)        # Ringschale
    for i in range(5): ring_(P1+.09+i*.015,.67+.018*(i%2),1.012+.002*i,None if i%2 else METALL)
    bueste(P1+.32,.69,1.0005)
    BRI+=[((.55,.40,.18),(.03,.05,.04)),((.6,.58,.55),(.06,.05,.05)),((.30,.05,.04),(.03,.02,.02)),((.02,.02,.02),(.05,.03,.02)),((.10,.12,.05),(.02,.03,.02))]
    for i,(yy,zz) in enumerate(brillentreppe(P1+.56,P2-.06,.625,1.0005)):
        for j in(0,1): brille(P1+.655+j*.175,yy,zz+.001,*BRI[(i*2+j)%8],-1,True)
    for x,f in((P1+.18,[weiss,weiss]),(P1+.50,[schw,dgrau]),(P1+.82,[grau,blau])): stapel(x,.74,.801,.27,.34,f)
    lamellen(P1+.001,P2-.001,1.0,1.578,'S')                  # Parfuemregal ueber der Ablage
    for z in(1.215,1.42): bord(P1+.05,Y0+.038,P2-.05,Y0+.20 if z<1.3 else Y0+.18,z,'S')
    FL=[((.80,.45,.20),.026,.085,0),((.05,.05,.06),.024,.105,2),((.55,.65,.75),.028,.075,1),((.75,.32,.36),.022,.095,0),((.86,.80,.62),.026,.080,1),((.10,.20,.16),.024,.100,0),((.45,.25,.12),.022,.115,2),((.70,.72,.74),.027,.080,0)]
    for i,(c,b,h,a_) in enumerate(FL): duft(P1+.13+i*.105,Y0+.12+.02*(i%2),1.215,c,b,h,a_)
    for i,k in enumerate((3,6,0,2,5)): c,b,h,a_=FL[k]; duft(P1+.15+i*.085,Y0+.11,1.42,c,b,h*.9,a_)
    schale(P1+.77,Y0+.11,1.42,.115,.060,.022,SM)
    for i in(0,1): uhr(P1+.72+i*.10,Y0+.11,1.428,((.9,.9,.88),(.03,.08,.18))[i],-1)
    SB=(.14,.49,.84,1.19,1.54)
    if ECK=='1': wandregal(X1-.002,Y0+.612,1.50)
    else:                                                      # Vorschlag 2: schwebende Borde vor Lamellen, kein Kasten
        lamellen(1.652,2.153,0,1.98,'O')
        for z in SB: bord(X1-.150,1.67,X1-.028,2.14,z,'O')
    if ECK=='1':
        for z,c in((.061,schw),(.391,weiss),(.721,beige)):
            for s in(-1,1): schuh(X1-.15,1.24+s*.09,z,c,1,-pi/2)
        kiste(X1-.26,1.03,1.051,X1-.02,1.45,1.27,(.20,.18,.16),None); flakon(X1-.16,1.10,1.381,(.5,.6,.7),.09); flakon(X1-.13,1.18,1.381,(.05,.05,.06),.11); flakon(X1-.17,1.26,1.381,(.8,.45,.2),.08)
        kiste(X1-.26,1.03,1.711,X1-.02,1.45,1.90,(.20,.18,.16),None)
    else:
        for k,z in enumerate(SB):
            for j in(0,1):
                for s in(-1,1): schuh_lehnt(X1-.078,1.79+j*.232+s*.052,z,((schw,weiss),(beige,dgrau),(weiss,rost),(blau,schw),(sand,weiss))[k][j])
elif nr>=2:
    for k,(x,y,z,f) in enumerate(kallax(3.87)+kallax(5.35,1)):
        if k in(0,1,2,3,5,7,10,16,17,19): kiste(x+.012,y+.03,z+.002,x+f-.012,y+.375,z+f-.02,(.20,.18,.16) if k!=5 else sand,False)
        elif k in(4,6,9,11,12,15,18): stapel(x+f/2,y+.21,z+.001,.27,.32,random.sample([creme,sand,beige,grau,blau,hblau,weiss,oliv,dgrau],random.choice([3,4,5])))
        else:
            c0=random.choice([schw,beige,weiss])
            for s in(-1,1): schuh(x+f/2+s*.058,y+.2,z+.001,c0,1,pi+s*.03)
if nr>=2 and ZWEI:                                             # Spiegel 65 x 150 vor schwarzer Platte, flach neben seinem Schrank
    SY=1.50 if ECK=='1' else .985
    K(X1-.022,SY+.02,.32,X1-.018,SY+.635,1.78,SPIEGEL,0)
    for a in[(.002,.02,.30,1.80),(.635,.653,.30,1.80),(.02,.635,.30,.32),(.02,.635,1.78,1.80)]: K(X1-.034,SY+a[0],a[2],X1-.016,SY+a[1],a[3],STAHL,.002)
    K(X1-.016,SY,0,X1-.001,SY+.655,1.98,DUNKEL,0); K(X1-.10,SY,1.962,X1-.001,SY+.653,1.98,DUNKEL); K(X1-.085,SY+.02,1.952,X1-.071,SY+.635,1.9615,led((1,.80,.58),30),0)
elif nr>=2:
    K(X1-.022,1.445,.12,X1-.018,2.05,1.58,SPIEGEL,0)
    for a in[(1.425,1.445,.1,1.6),(2.05,2.07,.1,1.6),(1.445,2.05,.1,.12),(1.445,2.05,1.58,1.6)]: K(X1-.03,a[0],a[2],X1-.001,a[1],a[3],STAHL,.002)

if nr>=2: K(4.35,1.05 if ZWEI else .95,.0,5.75,1.95 if ZWEI else 1.8,.012,stoff((.62,.58,.52)),.005)
if nr==1:
    for o in sued: o.hide_render=True
# --- Licht
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.72,.84,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.35 if nr==1 else 2.2
def flaeche(p,ziel,g,e,c=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=g; l.color=c; o=bpy.data.objects.new('a',l); o.location=p; o.rotation_euler=(Vector(ziel)-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); o.visible_camera=False; o.visible_glossy=False; return o
flaeche((5.13,.45,2.75),(5.2,1.9,.6),.75,34 if nr==1 else 50,(1,.95,.88))
flaeche((3.0,1.6,2.45),(2.8,1.8,0),.7,14,(1,.95,.88))
flaeche((5.1,1.95,2.48),(5.1,1.95,0),.5,10,(1,.88,.72))
if nr==1: flaeche((4.6,-1.2,1.5),(5.3,2.2,1.1),1.6,9,(1,.96,.9))
else:
    flaeche((3.0,2.2,1.6),(5,1.2,1),.8,10); s=bpy.data.lights.new('s','SUN'); s.energy=3.2; s.angle=.02; s.color=(1,.9,.76); o=bpy.data.objects.new('s',s); o.rotation_euler=(math.radians(-34),math.radians(-14),0); sc.collection.objects.link(o)
c=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',c); sc.collection.objects.link(cam); sc.camera=cam; c.clip_start=.01
if nr==1: cam.location=(5.09,-.06,1.2); ziel=(5.12,2.2,1.17); c.lens=24.5; F=.88
elif nr==4: cam.location=(5.14,1.55,1.38); ziel=(5.14,.4,1.2); c.lens=30; F=.75     # Nahaufnahme Parfuemregal
elif ZWEI: cam.location=(4.0,2.12,1.5); ziel=(5.42,.75,.93); c.lens=14; F=.8
else: cam.location=(3.92,2.08,1.5); ziel=(5.55,.75,1.0); c.lens=15.5; F=.8
cam.rotation_euler=(Vector(ziel)-cam.location).to_track_quat('-Z','Y').to_euler()
r=sc.render; r.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=SA; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.02; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=8; cy.sample_clamp_indirect=6
r.resolution_x=BR; r.resolution_y=int(BR*F); sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.75
r.filepath=OUT; r.image_settings.file_format='JPEG' if OUT.endswith('jpg') else 'PNG'; r.image_settings.quality=90; bpy.ops.render.render(write_still=True)
