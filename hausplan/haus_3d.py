"""Macht aus der Blender-Szene die Dateien fuer den Rundgang: je Bereich ein Netz (JSON, Zahlen base64) und zwei Lichtkarten.
Aufbau der Zahlen: Position uint16 x3 + Klasse, Lichtkoordinate uint16 x2, Farbe uint8 x4, Normale int8 x4, Dreiecke uint32."""
import base64, json, math, os
import numpy as np
from mathutils import Vector
from shapely.geometry import Point
# Klassen in raum.js: 0 matt, 1 Leuchte, 2 glaenzend, 3 Eichenboden, 4 Fliese, 5 Holz an Moebeln, 6 grosse Fliese in Betonoptik, 7 Stoff, 8 Wandputz
KLASSE={'led':1,'PAX dunkelgrau':2,'Stahl schwarz':2,'Buegel':2,'Schwarz':2,'Metall':2,'Messing':2,'Flakon':2,'Leder':2,'Glanz':2,'Glas_':2,'Keramik':2,'Front':2,'Eiche':3,'Fliese':4,'Holz':5,'Marmor':6,'Stoff':7,'Wand':8}
MAX=dict(an=6,abend=5,farbe=5)
DICHTE={'Stoff':.8,'Leder':.75,'Eiche':1.2,'Wand':1.0,'Lack':.8,'Beton':.6,'led':.3,'Blatt':.5,'Schwarz':.6,'Metall':.5,'Papier':.4}
def karten(o,k):
    """zerlegt ein Objekt in Rechtecke der Lichtkarte: (Breite, Hoehe, {Ecke: (u,v)}) in Metern"""
    me=o.data; P=[o.matrix_world@v.co for v in me.vertices]; out=[]; n=len(P)
    if k==-1:                                                     # alles in einer Ebene: eine zusammenhaengende Karte
        N=me.polygons[0].normal; u=Vector((1,0,0)) if abs(N.z)>.5 else Vector((0,0,1)).cross(N).normalized(); v=N.cross(u); A=[(p.dot(u),p.dot(v)) for p in P]
        a,b=min(p[0] for p in A),min(p[1] for p in A); w,h=max(p[0] for p in A)-a,max(p[1] for p in A)-b
        return [(w,h,{l.index:((A[l.vertex_index][0]-a)/w,(A[l.vertex_index][1]-b)/h) for l in me.loops})]
    if k:
        rn=n//k; L=[0]; W=[0]
        for i in range(1,rn): L.append(L[-1]+max((P[i*k+j]-P[(i-1)*k+j]).length for j in range(0,k,max(1,k//6))))
        mitte=max(range(rn),key=lambda i:sum((P[i*k+j]-P[i*k+(j+1)%k]).length for j in range(k)))
        for j in range(k): W.append(W[-1]+(P[mitte*k+j]-P[mitte*k+(j+1)%k]).length)
        uv={}; caps=[]
        for p in me.polygons:
            if len(p.vertices)>4 or len({v//k for v in p.vertices})==1: caps.append(p); continue
            rand=any(v%k==k-1 for v in p.vertices)
            for l in p.loop_indices:
                v=me.loops[l].vertex_index; j=v%k; j=k if rand and j==0 else j; uv[l]=(W[j]/max(W[-1],1e-6),L[v//k]/max(L[-1],1e-6))
        out.append((W[-1],L[-1],uv))
        for p in caps:                                            # Deckel: in ihrer Ebene abgewickelt
            N=p.normal; u=N.orthogonal().normalized(); v=N.cross(u); A={l:(P[me.loops[l].vertex_index].dot(u),P[me.loops[l].vertex_index].dot(v)) for l in p.loop_indices}
            a,b=min(q[0] for q in A.values()),min(q[1] for q in A.values()); w,h=max(q[0] for q in A.values())-a or 1e-3,max(q[1] for q in A.values())-b or 1e-3
            out.append((w,h,{l:((x-a)/w,(y-b)/h) for l,(x,y) in A.items()}))
        return out
    for p in me.polygons:
        q=[P[v] for v in p.vertices]; out.append(((q[1]-q[0]).length,(q[-1]-q[0]).length,dict(zip(p.loop_indices,[(0,0),(1,0),(1,1),(0,1)]))))
    return out
def packen(R,N,d):
    g=[(max(2,math.ceil(h*d))+4,max(2,math.ceil(w*d))+4,i) for i,(w,h) in enumerate(R)]; g.sort(reverse=True); x=y=z=0; pos=[None]*len(R)
    for h,w,i in g:
        if w>N: return None
        if x+w>N: x=0; y+=z; z=0
        if y+h>N: return None
        z=max(z,h); pos[i]=(x,y,w,h); x+=w
    return pos
def netz(bpy,F,liste,N,name,ziel,extra):
    dn=sorted({o.get('ding','') for o,_ in liste}); extra=dict(extra,dinge=dn)
    R=[]; zu=[]
    for o,k in liste:
        f=DICHTE.get(F[o.data.materials[0].name][0],1)
        for w,h,uv in karten(o,k): R.append((max(w,h)*f,min(w,h)*f)); zu.append((o,uv,w<h))
    lo,hi=5,900
    for _ in range(16):
        d=(lo+hi)/2
        if packen(R,N,d): lo=d
        else: hi=d
    pos=packen(R,N,lo); assert pos,(name,'Karte zu klein')
    for o,k in liste:
        if not o.data.uv_layers: o.data.uv_layers.new(name='licht')
        a=o.data.attributes.new('klasse','INT','FACE'); a.data.foreach_set('value',[KLASSE.get(F[o.data.materials[0].name][0],0)]*len(o.data.polygons))
        a=o.data.attributes.new('ding','INT','FACE'); a.data.foreach_set('value',[dn.index(o.get('ding',''))]*len(o.data.polygons))
    for (o,uv,dreh),(x,y,w,h) in zip(zu,pos):
        d_=o.data.uv_layers[0].data
        for l,(u,v) in uv.items():
            if dreh: u,v=v,u
            d_[l].uv=((x+2.5+u*(w-5))/N,(y+2.5+v*(h-5))/N)
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o,_ in liste: o.select_set(True)
    ob=liste[0][0]; bpy.context.view_layer.objects.active=ob; bpy.ops.object.join(); me=ob.data; me.transform(ob.matrix_world.copy()); ob.matrix_world.identity(); me.calc_loop_triangles(); bpy.context.view_layer.update()
    nl=len(me.loops); G=lambda s,a,n,t='f':(lambda z:(s.foreach_get(a,z),z)[1])(np.zeros(n,t))
    vi=G(me.loops,'vertex_index',nl,'i'); P=G(me.vertices,'co',len(me.vertices)*3).reshape(-1,3)[vi]; uv=G(me.uv_layers[0].data,'uv',nl*2).reshape(-1,2); T=G(me.loop_triangles,'loops',len(me.loop_triangles)*3,'i')
    dv=G(me.attributes['ding'].data,'value',len(me.polygons),'i')[G(me.loop_triangles,'polygon_index',len(me.loop_triangles),'i')]; gz=np.flatnonzero(np.r_[True,dv[1:]!=dv[:-1]]); extra['ding']=[int(v) for q in zip(np.diff(np.r_[gz,len(dv)]),dv[gz]) for v in q]
    np_=len(me.polygons); mi=G(me.polygons,'material_index',np_,'i'); kl=G(me.attributes['klasse'].data,'value',np_,'i'); pl=np.repeat(np.arange(np_),G(me.polygons,'loop_total',np_,'i')); farb=np.array([[*F[m.name][1],1] for m in me.materials])[mi][pl]; nr=G(me.corner_normals,'vector',nl*3).reshape(-1,3)
    lo_,gr=P.min(0),np.ptp(P,axis=0); S=np.column_stack([np.round((P-lo_)/gr*65535),kl[pl]]).astype('<u2'); U=np.round(uv*65535).astype('<u2'); C=np.round(np.clip(farb,0,1)**(1/2.2)*255).astype('u1'); Q=np.column_stack([np.round(nr*127),np.zeros(nl)]).astype('i1')
    e,inv=np.unique(np.column_stack([S.view('<u4'),U.view('<u4'),C.view('<u4'),Q.view('<u4')]),axis=0,return_inverse=True); T=inv.reshape(-1)[T].astype('<u4'); b=e[:,:2].tobytes()+e[:,2:3].tobytes()+e[:,3:4].tobytes()+e[:,4:5].tobytes()+T.tobytes()
    json.dump(dict(n=len(e),d=len(T),lo=[float(v) for v in lo_],gr=[float(v) for v in gr],max=MAX,**extra,daten=base64.b64encode(b).decode()),open(f'{ziel}/haus_{name}.json','w'))
    print(name,'Karten',len(R),'Pixel je m',round(lo),'Ecken',len(e),'Dreiecke',len(T)//3,len(b)//1024,'KB',flush=True); return ob
def schreiben(bpy,sc,F,ZONE,N0,SA,ziel,modus,nur,RAEUME,OK,TEIL={}):
    gross=lambda n:int(N0*TEIL.get(n,1))                          # Kantenlaenge der Lichtkarte
    os.makedirs(ziel,exist_ok=True); bpy.context.view_layer.update(); obs={}
    for name,liste in ZONE.items():
        art=lambda o:F[o.data.materials[0].name][0]
        def kasten(o): c=np.array([o.matrix_world@v.co for v in o.data.vertices]); return [round(float(v),4) for v in (*c.min(0),*c.max(0))]
        gl=[kasten(o)+[o.get('ding',''),int(F[o.data.materials[0].name][1][0]<.5)] for o,_ in liste if art(o)=='Glas']; sp=[]
        for o,_ in liste:
            if art(o)!='Spiegel': continue
            q=kasten(o); ax=0 if q[3]-q[0]<q[4]-q[1] else 1; g='DG' if q[2]>OK else 'EG'; m=[(q[0]+q[3])/2,(q[1]+q[4])/2]
            for s in(-1,1):
                p=list(m); p[ax]+=s*.3; r=next((n for (gg,n),pp in RAEUME.items() if gg==g and pp.contains(Point(p))),None)
                hinten=list(m); hinten[ax]-=s*.3
                if r and not RAEUME[g,r].contains(Point(hinten)): sp.append(q+[ax,s,r,o.get('ding','')])
        obs[name]=netz(bpy,F,[a for a in liste if art(a[0]) not in('Glas','Spiegel')],gross(name),name,ziel,dict(glas=gl,spiegel=sp))
    r=sc.render; r.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=SA; cy.max_bounces=7; cy.diffuse_bounces=6; cy.sample_clamp_indirect=.8; cy.use_denoising=False; cy.use_adaptive_sampling=False
    for name in nur:
        ob=obs[name]; N=gross(name)
        for o in bpy.context.view_layer.objects: o.select_set(o==ob)
        bpy.context.view_layer.objects.active=ob
        for art in(('abend',) if os.environ.get('NURABEND') else ('an','abend'))+(('farbe',) if name=='dg' else ()):
            img=bpy.data.images.new('L',N,N,float_buffer=True,is_data=True); modus(art)
            for m in ob.data.materials:
                t=m.node_tree; q=t.nodes.get('ziel') or t.nodes.new('ShaderNodeTexImage'); q.name='ziel'; q.image=img; t.nodes.active=q; q.select=True
            bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=3,margin_type='EXTEND',use_clear=True)
            a=np.empty(N*N*4,'f'); img.pixels.foreach_get(a); x=a.reshape(N,N,4)[::-1,:,:3].copy(); np.save(f'{ziel}/{name}_{art}.npy',x); glaetten(x,f'{ziel}/licht_{name}_{art}.jpg',MAX[art]); bpy.data.images.remove(img); print(name,art,'fertig',flush=True)
def glaetten(x,datei,mx):
    import pyoidn; from PIL import Image; from scipy import ndimage
    leer=x.sum(2)<1e-6; i=ndimage.distance_transform_edt(leer,return_distances=False,return_indices=True); x=np.ascontiguousarray(x[tuple(i)].astype('f')); y=np.zeros_like(x)
    d=pyoidn.Device(); d.commit(); f=pyoidn.Filter(d,'RTLightmap'); h,w=x.shape[:2]
    f.set_image('color',x,pyoidn.OIDN_FORMAT_FLOAT3,w,h); f.set_image('output',y,pyoidn.OIDN_FORMAT_FLOAT3,w,h); f.commit(); f.execute()
    if d.get_error(): raise RuntimeError(d.get_error())
    print(datei.split('/')[-1],'Mittel',round(float(y.mean()),3),'99 %',round(float(np.quantile(y,.99)),2)); y=y.mean(2,keepdims=True).repeat(3,2) if '_farbe' in datei else y; Image.fromarray((np.clip(y/mx,0,1)**(1/2.2)*255+.5).astype('u1')).save(datei,quality=86,subsampling=0)
