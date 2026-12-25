"""Fotorealistisches Bild der Ankleide (Blender/Cycles). Aufruf: python ankleide_bild.py <1|2> <breite> <samples> <ziel.png>
Raum in Planmassen (m): x 3.835-6.435, y 0.365-2.75, Boden = 0, Kniestock 1.60, Schraege 35 Grad, Decke 2.50."""
import bpy, bmesh, math, random, sys
from mathutils import Vector
nr,BR,SA,OUT=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
random.seed(7); R=random.uniform; pi=math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
X0,X1,Y0,Y1,H,KN,TAN=3.835,6.435,.365,2.75,2.5,1.6,math.tan(math.radians(35))
def mat(n,col,ro=.5,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=ro
    for a,v in k.get('p',{}).items(): b.inputs[a].default_value=v
    if 'bump' in k:
        s,st=k['bump']; no=t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=s; no.inputs['Detail'].default_value=6
        co=t.nodes.new('ShaderNodeTexCoord'); t.links.new(co.outputs['Object'],no.inputs['Vector'])
        bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=st; bu.inputs['Distance'].default_value=.004; t.links.new(no.outputs['Fac'],bu.inputs['Height']); t.links.new(bu.outputs[0],b.inputs['Normal'])
    return m
WAND=mat('Wand',(.80,.78,.74),.9,bump=(120,.15)); WEISS=mat('Weiss',(.86,.86,.85),.32); LEISTE=mat('Leiste',(.82,.82,.81),.4)
METALL=mat('Metall',(.75,.75,.76),.25,p={'Metallic':1}); BUEGEL=mat('Buegel',(.45,.27,.14),.45); GUMMI=mat('Sohle',(.85,.84,.80),.6); SPIEGEL=mat('Spiegel',(.95,.95,.95),.01,p={'Metallic':1}); SCHWARZ=mat('Schwarz',(.02,.02,.02),.4)
def stoff(c,ro=.9): return mat('Stoff',c,ro,bump=(260,.5),p={'Sheen Weight':.25})
def led(c,s):
    m=bpy.data.materials.new('led'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=s; return m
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
def obj(n,v,f,m,smooth=False,bev=0,sub=0):
    me=bpy.data.meshes.new(n); me.from_pydata(v,[],f); me.update(); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(n,me); sc.collection.objects.link(o); me.materials.append(m)
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=3
    if sub: q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=sub
    if smooth or bev:
        for p in me.polygons: p.use_smooth=smooth
    return o
def K(x0,y0,z0,x1,y1,z1,m,bev=.0012,n='k'):
    v=[(x,y,z) for z in(z0,z1) for y in(y0,y1) for x in(x0,x1)]
    return obj(n,v,[(0,1,3,2),(4,5,7,6),(0,1,5,4),(2,3,7,6),(0,2,6,4),(1,3,7,5)],m,bev=bev)
def rohr(p,r,m,cyc=False):
    c=bpy.data.curves.new('r','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4; s=c.splines.new('POLY'); s.points.add(len(p)-1); s.use_cyclic_u=cyc
    for q,a in zip(s.points,p): q.co=(*a,1)
    c.materials.append(m); o=bpy.data.objects.new('r',c); sc.collection.objects.link(o); return o
def loft(ringe,m,sub=1,n='loft'):
    k=len(ringe[0]); v=[p for r in ringe for p in r]; f=[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(len(ringe)-1) for j in range(k)]; f+=[tuple(range(k)),tuple(range((len(ringe)-1)*k,len(ringe)*k))]
    return obj(n,v,f,m,True,sub=sub)
dach=lambda y:min(H,KN+(y-Y0)*TAN)
# --- Raum
K(X0-.2,Y0-3,-.1,X1+.2,Y1+.2,0,holz(),0)
K(X0-.2,Y1,0,X1+.2,Y1+.1,H+.1,WAND,0); K(X1,Y0-.3,0,X1+.1,Y1,H+.1,WAND,0)
TY0,TY1,TH=1.85,2.61,2.01                                             # Tuer in der Westwand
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
for x0,y0,x1,y1 in[(X0,Y1-.014,4.68,Y1),(X1-.014,Y0,X1,2.15),(X0,Y0,X0+.014,TY0-.07),(X0,TY1+.07,X0+.014,Y1)]: K(x0,y0,0,x1,y1,.07,LEISTE,.002)
sued.append(K(X0,Y0,0,X1,Y0+.014,.07,LEISTE,.002))
for a in[(TY0-.06,TY0+.012,0,TH+.06),(TY1-.012,TY1+.06,0,TH+.06),(TY0-.03,TY1+.03,TH-.012,TH+.058)]: K(X0-.13,a[0],a[2],X0+.015,a[1],a[3],LEISTE,.002)
# Tuerblatt, offen vor der Rueckwand
if nr==1: K(X0+.02,TY1-.054,.01,X0+.75,TY1-.014,1.99,WEISS,.002); rohr([(X0+.68,TY1-.054,1.05),(X0+.68,TY1-.099,1.05),(X0+.57,TY1-.099,1.05)],.009,METALL); K(X0+.655,TY1-.06,.93,X0+.705,TY1-.054,1.1,METALL,.002)
# --- Kleidung
def hemd(x,yc,zt,l,m,dick=.035,hw=.215,arm=.5,dreh=0):
    ph,ph2=R(0,6),R(0,6); ri=[]; N=28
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
                ri.append([(x+(e*1.0*math.cos(2*pi*j/14)+.004*math.sin(t*22+ph))+.006*math.sin(t*6+ph2)-yy*math.sin(dreh),yc+yy*math.cos(dreh)+e*1.35*math.sin(2*pi*j/14),zz) for j in range(14)])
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
            for i in range(13):
                u=-1+i/6; xx=x+dx+W/2*u; e=(1-abs(u)**7)**.4 if abs(u)<1 else .12; r=[]
                for j in range(20):
                    a=2*pi*j/20; cc,q=math.cos(a),math.sin(a); r.append((xx,y+dy+t/2*(.96+.04*e)*math.copysign(abs(cc)**.35,cc)+.003*math.sin(xx*30+ph),z0+hh/2+hh*.52*e*math.copysign(abs(q)**.6,q)+.0018*math.sin(xx*23+ph+k)))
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
def pax(x0,w,facher,stange,laden=0):
    y0,y1,d=2.155,2.735,.018; h=2.364; x1=x0+w
    K(x0,y0,0,x0+d,y1,h,WEISS); K(x1-d,y0,0,x1,y1,h,WEISS); K(x0+d,y0,h-d,x1-d,y1,h,WEISS); K(x0+d,y0+.02,.05,x1-d,y1,.05+d,WEISS); K(x0+d,y0+.03,0,x1-d,y0+.045,.05,WEISS); K(x0+d,y1-.006,.05,x1-d,y1,h,WEISS,0)
    for z in facher: K(x0+d,y0+.02,z-d,x1-d,y1-.006,z,WEISS)
    rohr([(x0+d,y0+.28,stange),(x1-d,y0+.28,stange)],.0125,METALL)
    K(x0+.05,y0+.05,facher[0]-d-.007,x1-.05,y0+.062,facher[0]-d-.001,led((1,.82,.62),9),0)
    for i in range(laden):
        z=.078+i*.172; K(x0+d+.003,y0+.022,z,x1-d-.003,y0+.04,z+.150,WEISS,.0015); K(x0+d+.02,y0+.04,z,x1-d-.02,y1-.05,z+.12,WEISS,0)
A,B,C_=4.68,5.68,6.43
pax(A,1.0,[2.0,.62],1.93,3); pax(B,.75,[2.0,.55,.31],1.93)
creme,beige,sand,grau,dgrau,blau,hblau,oliv,rost,weiss,schw=(.80,.75,.66),(.55,.43,.30),(.68,.57,.44),(.42,.42,.42),(.12,.12,.13),(.045,.075,.15),(.36,.47,.60),(.16,.18,.10),(.36,.12,.06),(.84,.84,.82),(.025,.025,.028)
hem=[(.74,weiss,.03,.52),(.76,weiss,.03,.52),(.75,hblau,.03,.52),(.74,creme,.032,.52),(.73,sand,.036,.5),(.75,hblau,.03,.52),(.72,grau,.04,.5),(.76,weiss,.03,.52),(.74,oliv,.036,.5),(.75,beige,.036,.5),(.77,blau,.038,.52),(.74,blau,.04,.52),(.72,dgrau,.045,.54),(.74,schw,.045,.54)]
reihe(A+.05,B-.09,2.44,1.93,hem)
reihe(B+.05,C_-.05,2.44,1.93,[(1.12,beige,.06,.58),(1.08,dgrau,.06,.58),(1.16,creme,.04,0),(1.12,rost,.04,0),(1.05,oliv,.045,.5),(1.18,blau,.045,0),(1.1,schw,.055,.58)])
yv=2.36
for x,f in((A+.19,[grau,dgrau,blau,hblau]),(A+.5,[creme,sand,beige,creme]),(A+.81,[weiss,weiss,grau])): stapel(x,yv,.621,.265,.33,f)
kiste(A+.05,2.2,2.001,A+.48,2.6,2.24,sand); kiste(A+.52,2.2,2.001,A+.95,2.6,2.24,sand); kiste(B+.05,2.2,2.001,B+.37,2.6,2.2,grau); stapel(B+.55,yv,2.001,.27,.33,[creme,grau,sand,weiss])
for z,ff in((.07,[(weiss,1),(schw,1.05),(beige,1.1)]),(.311,[(blau,1),(weiss,1),(rost,1.05)])):
    for i,(c,g) in enumerate(ff):
        for s in(-1,1): schuh(B+.135+i*.24+s*.052,2.335+R(-.006,.006),z,c,g,s*.03)
stapel(B+.2,yv,.551,.27,.33,[blau,hblau]); K(B+.42,2.24,.551,B+.68,2.5,.60,mat('Karton',(.42,.31,.2),.7),.004)
# --- Regal 147 x 147 x 39 unter der Schraege, Spiegel, Teppich
def kallax(x0):
    v=[]; a=.38; y0,y1=Y0+.016,Y0+.016+.39; b=.038; s=.016; f=(1.47-2*b-3*s)/4
    v+=[K(x0,y0,0,x0+1.47,y1,b,WEISS),K(x0,y0,1.47-b,x0+1.47,y1,1.47,WEISS),K(x0,y0,b,x0+b,y1,1.47-b,WEISS),K(x0+1.47-b,y0,b,x0+1.47,y1,1.47-b,WEISS)]
    for i in range(1,4):
        q=b+i*f+(i-1)*s; v+=[K(x0+q,y0,b,x0+q+s,y1,1.47-b,WEISS),K(x0+b,y0,q,x0+1.47-b,y1,q+s,WEISS)]
    return [(x0+b+i*(f+s),y0,b+j*(f+s),f) for j in range(4) for i in range(4)]
if nr==2:
    for k,(x,y,z,f) in enumerate(kallax(4.95)):
        if k in(0,1,2,3,5,10): kiste(x+.012,y+.03,z+.002,x+f-.012,y+.375,z+f-.02,sand if k!=5 else grau,False)
        elif k in(4,6,9,11,12,15): stapel(x+f/2,y+.21,z+.001,.27,.32,random.sample([creme,sand,beige,grau,blau,hblau,weiss,oliv,dgrau],random.choice([3,4,5])))
        else:
            c0=random.choice([schw,beige,weiss])
            for s in(-1,1): schuh(x+f/2+s*.058,y+.2,z+.001,c0,1,pi+s*.03)
    K(4.0,Y0+.05,.40,4.85,Y0+.42,.46,stoff(sand),.02)
    for x in(4.05,4.8):
        for y in(Y0+.09,Y0+.38): rohr([(x,y,0),(x,y,.4)],.014,BUEGEL)
    K(X1-.022,1.0,.12,X1-.018,1.5,1.72,SPIEGEL,0)
    for a in[(.98,1.0,.1,1.74),(1.5,1.52,.1,1.74),(1.0,1.5,.1,.12),(1.0,1.5,1.72,1.74)]: K(X1-.03,a[0],a[2],X1-.001,a[1],a[3],BUEGEL,.002)

if nr==2: K(4.6,1.0,.0,5.95,1.8,.012,stoff((.62,.58,.52)),.005)
if nr==1:
    for o in sued: o.hide_render=True
# --- Licht
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.72,.84,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.75 if nr==1 else 3
def flaeche(p,ziel,g,e,c=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=g; l.color=c; o=bpy.data.objects.new('a',l); o.location=p; o.rotation_euler=(Vector(ziel)-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); o.visible_camera=False; o.visible_glossy=False; return o
flaeche((5.13,.45,2.75),(5.2,1.9,.6),.75,62,(1,.96,.9))
flaeche((3.0,1.6,2.45),(2.8,1.8,0),.7,14,(1,.95,.88))
flaeche((5.1,1.95,2.48),(5.1,1.95,0),.5,10,(1,.88,.72))
if nr==1: flaeche((4.6,-1.2,1.5),(5.3,2.2,1.1),1.6,15,(1,.97,.93))
else:
    flaeche((3.0,2.2,1.6),(5,1.2,1),.8,10); s=bpy.data.lights.new('s','SUN'); s.energy=3.2; s.angle=.02; s.color=(1,.9,.76); o=bpy.data.objects.new('s',s); o.rotation_euler=(math.radians(-34),math.radians(-14),0); sc.collection.objects.link(o)
c=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',c); sc.collection.objects.link(cam); sc.camera=cam; c.clip_start=.01
if nr==1: cam.location=(4.98,.02,1.22); ziel=(5.08,2.2,1.17); c.lens=23; F=.86
else: cam.location=(3.98,2.1,1.42); ziel=(5.38,.62,1.12); c.lens=17; F=.8
cam.rotation_euler=(Vector(ziel)-cam.location).to_track_quat('-Z','Y').to_euler()
r=sc.render; r.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=SA; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.02; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=8; cy.sample_clamp_indirect=6
r.resolution_x=BR; r.resolution_y=int(BR*F); sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.5
r.filepath=OUT; r.image_settings.file_format='JPEG' if OUT.endswith('jpg') else 'PNG'; r.image_settings.quality=90; bpy.ops.render.render(write_still=True)
