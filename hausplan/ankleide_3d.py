"""Schreibt den begehbaren Raum aus ankleide_bild.py: ein Netz mit fertig gerechnetem Licht (Lightmap).
raum.bin: Positionen uint16 x4 (Ecke, Klasse), Lichtkoordinaten uint16 x2, Farbe uint8 x4, Dreiecke uint32."""
import bpy, math, json, os
import numpy as np
from scipy import ndimage
from mathutils import Vector
KLASSE={'led':1,'Weiss':0,'PAX dunkelgrau':2,'Stahl schwarz':2,'Buegel':2,'Schwarz':2,'Metall':2,'Messing':2,'Flakon':2,'Leder':2,'Eiche':3}
def rechtecke(o,k):
    """je Flaeche: (Breite, Hoehe, {Loop: (u,v)}) in Metern"""
    me=o.data; M=o.matrix_world; P=[M@v.co for v in me.vertices]; out=[]; n=len(P)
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
        for p in caps: out.append((W[-1]/math.pi,W[-1]/math.pi,{l:(.5+.5*math.cos(2*math.pi*(me.loops[l].vertex_index%k)/k),.5+.5*math.sin(2*math.pi*(me.loops[l].vertex_index%k)/k)) for l in p.loop_indices}))
        return out
    for p in me.polygons:
        q=[P[v] for v in p.vertices]; a=(q[1]-q[0]); b=(q[-1]-q[0]); la,lb=a.length,b.length; m=sum(q,Vector())/len(q)
        f=1 if 3.80<m.x<6.45 and .33<m.y<2.76 and -.02<m.z<2.52 else .2
        out.append((la*f,lb*f,dict(zip(p.loop_indices,[(0,0),(1,0),(1,1),(0,1)]))))
    return out
def packen(R,N,d):
    """Regalpackung; Rand 2 Pixel"""
    g=[(max(2,math.ceil(h*d))+4,max(2,math.ceil(w*d))+4,i) for i,(w,h) in enumerate(R)]; g.sort(reverse=True); x=y=z=0; pos=[None]*len(R)
    for h,w,i in g:
        if w>N: return None
        if x+w>N: x=0; y+=z; z=0
        if y+h>N: return None
        z=max(z,h); pos[i]=(x,y,w,h); x+=w
    return pos
def schreiben(g):
    N,SA,ZIEL=g['BR'],g['SA'],g['OUT']; os.makedirs(ZIEL,exist_ok=True); sc=g['sc']; F=g['FARBE']; bpy.context.view_layer.update()
    netz=[]; 
    for o,k in g['ALLE']:
        n=F[o.data.materials[0].name][0]
        if n in('Glas','Spiegel'): continue
        netz.append((o,k,n))
    R=[]; zu=[]
    for o,k,n in netz:
        f={'Stoff':.75,'Leder':.75,'Eiche':1.3}.get(n,1)
        for w,h,uv in rechtecke(o,k): R.append((w*f if w*f>h*f else h*f,min(w,h)*f)); zu.append((o,uv,w<h))
    lo,hi=20,900
    for _ in range(14):
        d=(lo+hi)/2
        if packen(R,N,d): lo=d
        else: hi=d
    pos=packen(R,N,lo); print('Flaechen',len(R),'Pixel je m',round(lo))
    for o,_,_ in netz:
        if not o.data.uv_layers: o.data.uv_layers.new(name='licht')
    for (o,uv,dreh),(x,y,w,h) in zip(zu,pos):
        d_=o.data.uv_layers[0].data
        for l,(u,v) in uv.items():
            if dreh: u,v=v,u
            d_[l].uv=((x+2.5+u*(w-5))/N,(y+2.5+v*(h-5))/N)
    # alles zu einem Netz
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o,_,n in netz:
        a=o.data.attributes.new('klasse','INT','FACE'); a.data.foreach_set('value',[KLASSE.get(n,0)]*len(o.data.polygons)); o.select_set(True)
    ziel=netz[0][0]; bpy.context.view_layer.objects.active=ziel; bpy.ops.object.join(); me=ziel.data
    M=ziel.matrix_world.copy(); me.transform(M); ziel.matrix_world.identity(); me.calc_loop_triangles()
    nl=len(me.loops); co=np.zeros(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',co); vi=np.zeros(nl,'i'); me.loops.foreach_get('vertex_index',vi); P=co.reshape(-1,3)[vi]
    uv=np.zeros(nl*2,'f'); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    T=np.zeros(len(me.loop_triangles)*3,'i'); me.loop_triangles.foreach_get('loops',T); mi=np.zeros(len(me.polygons),'i'); me.polygons.foreach_get('material_index',mi); kl=np.zeros(len(me.polygons),'i'); me.attributes['klasse'].data.foreach_get('value',kl)
    tot=np.zeros(len(me.polygons),'i'); me.polygons.foreach_get('loop_total',tot); pl=np.repeat(np.arange(len(tot)),tot)
    farb=np.array([[*F[m.name][1],1] for m in me.materials])[mi][pl]
    nr=np.zeros(nl*3,'f'); me.corner_normals.foreach_get('vector',nr); nr=nr.reshape(-1,3)
    lo_,gr=P.min(0),np.ptp(P,axis=0); S=np.column_stack([np.round((P-lo_)/gr*65535),kl[pl]]).astype('<u2'); U=np.round(uv*65535).astype('<u2'); C=np.round(np.clip(farb,0,1)**(1/2.2)*255).astype('u1'); Q=np.column_stack([np.round(nr*127),np.zeros(nl)]).astype('i1')
    alles=np.column_stack([S.view('<u4'),U.view('<u4'),C.view('<u4'),Q.view('<u4')]); e,inv=np.unique(alles,axis=0,return_inverse=True); T=inv.reshape(-1)[T].astype('<u4')
    n=len(e); open(ZIEL+'/raum.bin','wb').write(e[:,:2].tobytes()+e[:,2:3].tobytes()+e[:,3:4].tobytes()+e[:,4:5].tobytes()+T.tobytes())
    json.dump(dict(n=n,d=len(T),lo=[float(v) for v in lo_],gr=[float(v) for v in gr],max=dict(an=6,abend=1.5)),open(ZIEL+'/raum.json','w')); print('Ecken',n,'Dreiecke',len(T)//3,os.path.getsize(ZIEL+'/raum.bin')//1024,'KB')
    # Licht rechnen: einmal Tag, einmal nur Schranklicht
    for o in bpy.context.view_layer.objects: o.select_set(o==ziel)
    for mode in('an','abend'):
        img=bpy.data.images.new('L'+mode,N,N,float_buffer=True,is_data=True)
        for m in me.materials:
            t=m.node_tree; q=t.nodes.get('ziel') or t.nodes.new('ShaderNodeTexImage'); q.name='ziel'; q.image=img; t.nodes.active=q; q.select=True
        if mode=='abend':
            for o in sc.objects:
                if o.type=='LIGHT' and o.data.type!='SPOT': o.hide_render=True
            sc.world.node_tree.nodes['Background'].inputs[1].default_value=.02
        sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=SA; cy.max_bounces=6; cy.diffuse_bounces=5; cy.sample_clamp_indirect=4; cy.use_denoising=False; cy.use_adaptive_sampling=False
        bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=3,margin_type='EXTEND',use_clear=True)
        a=np.empty(N*N*4,'f'); img.pixels.foreach_get(a); np.save(f'{ZIEL}/{mode}.npy',a.reshape(N,N,4)[::-1,:,:3].copy()); print('Licht',mode,'fertig',flush=True)
    glaetten(ZIEL,dict(an=6,abend=1.5))
def ausserhalb(ZIEL,N):
    """Bildpunkte auf Wand und Decke, die hinter einer anderen Wand liegen: dort faellt falsches Licht ein."""
    k=json.load(open(ZIEL+'/raum.json')); b=open(ZIEL+'/raum.bin','rb').read(); n=k['n']
    P=np.frombuffer(b,'<u2',n*4).reshape(-1,4)[:,:3]/65535*np.array(k['gr'])+k['lo']; U=np.frombuffer(b,'<u2',n*2,n*8).reshape(-1,2)/65535*N; U[:,1]=N-U[:,1]
    m=np.zeros((N,N),bool)
    for t in np.frombuffer(b,'<u4',k['d'],n*20).reshape(-1,3):
        p,u=P[t],U[t]
        if np.ptp(p,axis=0).max()<.5 or p[:,2].max()<.01: continue
        x0,y0=np.floor(u.min(0)).astype(int); x1,y1=np.ceil(u.max(0)).astype(int); gx,gy=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5)
        A=np.array([u[1]-u[0],u[2]-u[0]]).T
        if abs(np.linalg.det(A))<1e-6: continue
        w=np.linalg.inv(A)@np.stack([gx.ravel()-u[0,0],gy.ravel()-u[0,1]]); drin=(w.min(0)>-.01)&(w.sum(0)<1.01); q=p[0]+w.T@(p[1:]-p[0]); e=.0015
        ok=(q[:,0]>3.835-e)&(q[:,0]<6.435+e)&(q[:,1]>.365-e)&(q[:,1]<2.75+e)&(q[:,2]<np.minimum(2.5,1.6+(q[:,1]-.365)*math.tan(math.radians(35)))+e)&(q[:,2]>-e)
        if (ok&drin).sum()<.05*max(1,drin.sum()): continue
        s=ndimage.binary_dilation((drin&~ok).reshape(gx.shape),np.ones((3,3)),2)&drin.reshape(gx.shape); m[y0:y1,x0:x1]|=s
    return m
def glaetten(ZIEL,arten):
    import pyoidn; from PIL import Image
    for a,mx in arten.items():
        x=np.load(f'{ZIEL}/{a}.npy').astype('f'); wand=ausserhalb(ZIEL,x.shape[0]); leer=(x.sum(2)<1e-6)|wand; i=ndimage.distance_transform_edt(leer,return_distances=False,return_indices=True); g=(~leer).astype('f'); n_=ndimage.gaussian_filter(g,5); weich=np.dstack([ndimage.gaussian_filter(x[...,c]*g,5)/np.maximum(n_,1e-4) for c in range(3)]); x=x[tuple(i)]; nah=wand&(n_>.02); x[nah]=weich[nah]; x=np.ascontiguousarray(x); y=np.zeros_like(x)
        d=pyoidn.Device(); d.commit(); f=pyoidn.Filter(d,'RTLightmap'); h,w=x.shape[:2]
        f.set_image('color',x,pyoidn.OIDN_FORMAT_FLOAT3,w,h); f.set_image('output',y,pyoidn.OIDN_FORMAT_FLOAT3,w,h); f.commit(); f.execute(); y=np.where(wand[...,None],y[tuple(i)],y); print(a,'Fehler',d.get_error(),'Mittel',x.mean(),'99%',np.quantile(y,.99))
        Image.fromarray((np.clip(y/mx,0,1)**(1/2.2)*255+.5).astype('u1')).save(f'{ZIEL}/licht_{a}.jpg',quality=88,subsampling=0)
