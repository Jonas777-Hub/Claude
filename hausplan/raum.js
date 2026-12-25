// Begehbare Ankleide. Netz und Licht kommen fertig aus ankleide_3d.py, hier: laden, zeigen, gehen.
// Plan (x, y, z) wird zu Szene (x, z, -y).
import * as THREE from 'three';
import {Reflector} from './lib/Reflector.js';
const $=i=>document.getElementById(i),el=$('gang'),V=(x,y,z)=>new THREE.Vector3(x,z,-y);
let bereit,offen=false,abend=false;
const ren=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});ren.toneMapping=THREE.ACESFilmicToneMapping;el.prepend(ren.domElement);
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(66,1,.03,30);cam.rotation.order='YXZ';
// Standort: x, y im Plan, Blick: Drehung und Neigung
const P={x:3.8,y:1.68,yaw:-1.3,pitch:-.05,fov:66},AUGE=1.62;let ziel=null,blick=null;
// Wo man stehen kann: Abstand zu Schrank, Regal, Vitrine und Wand
const frei=(x,y)=>x<4.08?[Math.max(x,3.15),Math.min(Math.max(y,1.46),1.78)]:(y=Math.min(Math.max(y,.98),1.9),[Math.min(x,y<1.56?5.74:6.18),y]);
const gehe=(dx,dy)=>{const a=frei(P.x+dx,P.y);P.x=a[0];const b=frei(P.x,P.y+dy);P.x=b[0];P.y=b[1]};
const holz=()=>{let s=5;const r=()=>(s=s*16807%2147483647)/2147483647,c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');
 for(let i=0;i<8;i++){let y=i*128,x=-r()*600;while(x<1024){const w=560+r()*300,v=r()*26-13;g.fillStyle=`rgb(${188+v},${150+v},${108+v})`;g.fillRect(x,y,w,128);
  g.save();g.beginPath();g.rect(x,y,w,128);g.clip();for(let k=0;k<46;k++){const h=y+r()*128,d=r()<.5;g.strokeStyle=d?`rgba(105,66,34,${.05+r()*.13})`:`rgba(235,205,165,${.05+r()*.1})`;g.lineWidth=.6+r()*3;g.beginPath();const a=r()*5,f=r()*6;g.moveTo(x,h);for(let q=0;q<=w;q+=40)g.lineTo(x+q,h+Math.sin(q/170+f)*a);g.stroke()}g.restore();
  g.fillStyle='rgba(50,28,12,.75)';g.fillRect(x,y,1.6,128);x+=w}g.fillRect(0,y,1024,1.6)}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
async function laden(){
 const [k,b]=await Promise.all([fetch('raum.json').then(r=>r.json()),fetch('raum.bin').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})]),n=k.n;
 const L=await Promise.all(['an','abend'].map(a=>new THREE.TextureLoader().loadAsync(`licht_${a}.jpg`)));L.forEach(t=>{t.colorSpace=THREE.SRGBColorSpace;t.channel=1;t.anisotropy=4});
 const q=new Uint16Array(b,0,n*4),uv=new Uint16Array(b,n*8,n*2),f=new Uint8Array(b,n*12,n*4),nn=new Int8Array(b,n*16,n*4),ix=new Uint32Array(b,n*20,k.d);
 const pos=new Float32Array(n*3),no=new Float32Array(n*3),col=new Float32Array(n*3),u=new Float32Array(n*2),bo=new Float32Array(n*2);
 for(let i=0;i<n;i++){const[x,y,z]=[0,1,2].map(j=>k.lo[j]+q[i*4+j]/65535*k.gr[j]);pos.set([x,z,-y],i*3);no.set([nn[i*4]/127,nn[i*4+2]/127,-nn[i*4+1]/127],i*3);u.set([uv[i*2]/65535,uv[i*2+1]/65535],i*2);bo.set([x/1.44,y/1.44],i*2);for(let j=0;j<3;j++)col[i*3+j]=(f[i*4+j]/255)**2.2}
 const G=new THREE.BufferGeometry(),A=(a,m)=>new THREE.BufferAttribute(a,m);G.setAttribute('position',A(pos,3));G.setAttribute('normal',A(no,3));G.setAttribute('color',A(col,3));G.setAttribute('uv',A(bo,2));G.setAttribute('uv1',A(u,2));
 const T=[[],[],[],[]];for(let i=0;i<k.d;i+=3)T[q[ix[i]*4+3]].push(ix[i],ix[i+1],ix[i+2]);
 const m=[new THREE.MeshBasicMaterial({vertexColors:true}),new THREE.MeshBasicMaterial({color:new THREE.Color(5,4.1,3)}),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,envMapIntensity:.22}),new THREE.MeshStandardMaterial({map:holz(),roughness:.36,envMapIntensity:.18})];
 T.forEach((t,i)=>{const g=G.clone();for(const a in G.attributes)g.setAttribute(a,G.attributes[a]);g.setIndex(t);m[i].side=THREE.DoubleSide;sc.add(new THREE.Mesh(g,m[i]))});
 // Glas: Vitrine, Schubladen, Boeden im schmalen Schrank
 const gl=new THREE.MeshStandardMaterial({color:0x9fb4b8,roughness:.03,metalness:.2,transparent:true,opacity:.1,envMapIntensity:1.6,depthWrite:false}),kasten=(x0,y0,z0,x1,y1,z1)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,z1-z0,y1-y0),gl);o.position.copy(V((x0+x1)/2,(y0+y1)/2,(z0+z1)/2));sc.add(o)};
 for(const[a,c]of[[.64,.967],[1.003,1.33]])kasten(5.988,a,.095,5.992,c,1.73);for(const y of[.624,1.342])kasten(6.02,y,.07,6.4,y+.004,1.73);for(const z of[.4,.73,1.06,1.39])kasten(6.02,.64,z,6.41,1.33,z+.006);
 for(const z of[.3,.55,.8,1.08,1.38,1.68,2])kasten(5.882,2.19,z-.008,6.346,2.72,z);for(let i=0;i<3;i++)kasten(4.905,2.183,.1+i*.172,5.819,2.187,.206+i*.172);
 // Spiegel
 const sp=new Reflector(new THREE.PlaneGeometry(.605,1.46),{textureWidth:768,textureHeight:1536,color:0xf2f4f4,clipBias:.002});sp.position.copy(V(6.41,1.7475,.85));sp.rotation.y=-Math.PI/2;sc.add(sp);
 const himmel=['#dfeaf3','#0c1322'].map(c=>new THREE.Color(c)),pm=new THREE.PMREMGenerator(ren),env=[];
 const licht=()=>{const a=+abend;m.forEach((x,i)=>{if(i===1)return;x.lightMap=L[a];x.lightMapIntensity=k.max[a?'abend':'an']*Math.PI;x.needsUpdate=true});sc.background=himmel[a];ren.toneMappingExposure=a?3.2:1.25;m[1].color.setRGB(5,4.1,3).multiplyScalar(a?.5:1);
  if(!env[a]){sc.environment=null;sp.visible=false;const w=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType}),c=new THREE.CubeCamera(.05,20,w);c.position.copy(V(5,1.4,1.35));c.update(ren,sc);env[a]=pm.fromCubemap(w.texture).texture;sp.visible=true}sc.environment=env[a]};
 licht();return licht}
const mass=()=>{const w=el.clientWidth,h=el.clientHeight;ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()};
// Bedienung: Tasten, Steuerkreuz, Ziehen, Tippen auf den Boden, Zwei-Finger-Zoom
const tasten=new Set(),stick=[0,0],pt=new Map();let weg=0;
const TK={KeyW:'v',ArrowUp:'v',KeyS:'z',ArrowDown:'z',KeyA:'l',KeyD:'r',ArrowLeft:'dl',ArrowRight:'dr'};
addEventListener('keydown',e=>{if(!offen)return;if(e.code==='Escape')return zu();if(TK[e.code]){tasten.add(TK[e.code]);ziel=blick=null;e.preventDefault()}});addEventListener('keyup',e=>tasten.delete(TK[e.code]));addEventListener('blur',()=>tasten.clear());
const C=ren.domElement;C.onpointerdown=e=>{pt.set(e.pointerId,[e.clientX,e.clientY]);try{C.setPointerCapture(e.pointerId)}catch{}if(pt.size===1)weg=0;else weg=99};
C.onpointermove=e=>{const a=pt.get(e.pointerId);if(!a)return;const dx=e.clientX-a[0],dy=e.clientY-a[1];
 if(pt.size>1){const b=[...pt].find(q=>q[0]!==e.pointerId)[1],h=(x,y)=>Math.hypot(x-b[0],y-b[1]);P.fov*=h(a[0],a[1])/Math.max(20,h(e.clientX,e.clientY))}
 else{weg+=Math.abs(dx)+Math.abs(dy);if(weg>5){blick=null;const s=P.fov/57.3/el.clientHeight*1.25;P.yaw+=dx*s;P.pitch+=dy*s}}pt.set(e.pointerId,[e.clientX,e.clientY])};
C.onpointerup=e=>{const n=pt.size;pt.delete(e.pointerId);if(weg>5||n>1)return;const r=C.getBoundingClientRect(),c=new THREE.Raycaster();c.setFromCamera(new THREE.Vector2((e.clientX-r.x)/r.width*2-1,1-(e.clientY-r.y)/r.height*2),cam);
 const d=c.ray.direction,o=c.ray.origin;let t=d.y<-.05?-o.y/d.y:3;t=Math.min(t,4);ziel=frei(o.x+d.x*t,-(o.z+d.z*t))};C.onpointercancel=e=>pt.delete(e.pointerId);
C.addEventListener('wheel',e=>{e.preventDefault();P.fov*=e.deltaY>0?1.06:.94},{passive:false});
const S=$('stick'),kn=S.firstElementChild,st=e=>{const r=S.getBoundingClientRect();let x=(e.clientX-r.x)/r.width*2-1,y=(e.clientY-r.y)/r.height*2-1;const l=Math.max(1,Math.hypot(x,y));stick[0]=x/l;stick[1]=y/l;kn.style.transform=`translate(${stick[0]*34}px,${stick[1]*34}px)`;ziel=blick=null};
S.onpointerdown=e=>{try{S.setPointerCapture(e.pointerId)}catch{}S.dataset.a=1;st(e)};S.onpointermove=e=>S.dataset.a&&st(e);S.onpointerup=S.onpointercancel=()=>{delete S.dataset.a;stick[0]=stick[1]=0;kn.style.transform=''};
// Standpunkte: x, y, Drehung, Neigung
const ORT={tuer:[3.8,1.68,-1.3,-.08],schrank:[5.1,1.0,0,-.12],hemden:[4.45,1.62,.1,-.18],vitrine:[5.1,1.12,-1.62,-.32],regal:[4.85,1.88,-3.05,-.42],spiegel:[4.75,1.72,-1.57,-.12]};
document.querySelectorAll('#orte button').forEach(b=>b.onclick=()=>{const o=ORT[b.dataset.o];ziel=[o[0],o[1]];let d=o[2]-P.yaw;d-=Math.round(d/2/Math.PI)*2*Math.PI;blick=[P.yaw+d,o[3]];P.fov=innerWidth<innerHeight?78:66});
let alt=0;const bild=t=>{if(!offen)return;requestAnimationFrame(bild);const dt=Math.min(.05,(t-alt)/1000||0);alt=t;
 const h=k=>+tasten.has(k),v=h('v')-h('z')-stick[1],s=h('r')-h('l')+stick[0],g=1.35*dt;P.yaw+=(h('dl')-h('dr'))*1.7*dt;
 if(v||s)gehe((-Math.sin(P.yaw)*v+Math.cos(P.yaw)*s)*g,(Math.cos(P.yaw)*v+Math.sin(P.yaw)*s)*g);
 const ruhig=matchMedia('(prefers-reduced-motion:reduce)').matches;
 if(ziel){const dx=ziel[0]-P.x,dy=ziel[1]-P.y,l=Math.hypot(dx,dy),w=ruhig?l:Math.min(l,1.6*dt);if(l<.01)ziel=null;else{const x=P.x,y=P.y;gehe(dx/l*w,dy/l*w);if(Math.hypot(P.x-x,P.y-y)<1e-5)ziel=null}}
 if(blick){const q=ruhig?1:1-Math.exp(-4.5*dt);P.yaw+=(blick[0]-P.yaw)*q;P.pitch+=(blick[1]-P.pitch)*q;if(Math.abs(blick[0]-P.yaw)<.002&&Math.abs(blick[1]-P.pitch)<.002)blick=null}
 P.pitch=Math.max(-1.3,Math.min(1.2,P.pitch));P.fov=Math.max(32,Math.min(88,P.fov));cam.fov=P.fov;cam.updateProjectionMatrix();cam.position.copy(V(P.x,P.y,AUGE));cam.rotation.set(P.pitch,P.yaw,0);ren.render(sc,cam)};
const zu=()=>{offen=false;el.hidden=true;document.documentElement.style.overflow='';if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});$('betreten').focus()};$('raus').onclick=zu;
$('licht').onclick=async()=>{const l=await bereit;abend=!abend;$('licht').setAttribute('aria-pressed',abend);l()};
addEventListener('resize',()=>offen&&mass());
export async function auf(){offen=true;el.hidden=false;document.documentElement.style.overflow='hidden';if(innerWidth<innerHeight)P.fov=78;mass();$('raus').focus();el.requestFullscreen?.().catch(()=>{});
 try{bereit??=laden();await bereit;$('warten').hidden=true;if(offen)requestAnimationFrame(bild);setTimeout(()=>$('hilfe').style.opacity=0,7000)}catch(e){bereit=null;$('warten').textContent='Der Raum konnte nicht geladen werden. Bitte schließen und noch einmal versuchen.';console.error(e)}}
export const stand=P;
