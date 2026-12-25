// Rundgang durchs ganze Haus. Netze und Licht kommen fertig aus haus_innen.py, hier: laden, zeigen, gehen.
// Plan (x, y, z) wird zu Szene (x, z, -y).
import * as THREE from 'three';
import {Reflector} from './lib/Reflector.js';
const $=i=>document.getElementById(i),el=$('gang'),V=(x,y,z)=>new THREE.Vector3(x,z,-y),{k:H,walls,open,moeb}=HAUS,ST=H.ST,OK=H.OK;
let bereit,offen=false,abend=false;
const ren=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});ren.toneMapping=THREE.ACESFilmicToneMapping;el.prepend(ren.domElement);
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(66,1,.03,120);cam.rotation.order='YXZ';
// ---------- Gehen. Ebene 0 = unten, 1 = oben, 2 = auf der Treppe
const P={x:8.45,y:6.55,e:0,yaw:2.0,pitch:-.06,fov:66},AUGE=1.62,RA=.2;let weg=[],blick=null,folgen=false;
const kaesten=[[],[]],waende=[[],[]];
{const add=(e,x0,y0,x1,y1,w)=>{(w?waende:kaesten)[e].push([x0,y0,x1,y1])},teile=(a,b,l)=>{let r=[[a,b]];for(const[u,v]of l)r=r.flatMap(([p,q])=>v<=p||u>=q?[[p,q]]:[[p,u],[v,q]]);return r.filter(r=>r[1]-r[0]>.01)};
 walls.forEach(q=>{const e=q[0]==='EG'?0:1,qu=q[3]-q[1]>q[4]-q[2],l=[...q[5],...(q[6]||[]).filter(d=>!d[2])];for(const[a,b]of teile(qu?q[1]:q[2],qu?q[3]:q[4],l))qu?add(e,a,q[2],b,q[4],1):add(e,q[1],a,q[3],b,1)});
 for(const e of[0,1]){add(e,-1,-1,H.B+1,H.Y0+(e?.12:0),1);add(e,-5,H.Y1-(e?.12:0),H.B+1,9,1);add(e,H.X1,0,11,9,1)}
 add(1,-1,0,H.X0,9,1);for(const[a,b]of teile(0,H.T,open.filter(o=>o[1]==='W'&&o[0]==='EG').map(o=>[o[2],o[3]])))add(0,0,a,H.AW,b,1);
 add(0,-5,0,H.GX+H.GW,9,1);add(0,-5,-1,0,H.GY0+H.GW,1);
 moeb.forEach(m=>{const e=m[0]==='EG'?0:1;if(m[6]>.1&&!(m[1]==='technik'&&e===0))add(e,...m.slice(2,6))});add(0,-2.75,1.9,-1.15,5.9);add(0,ST.x0,ST.y0,ST.x1-.4,ST.y1);add(0,ST.x1-.4,ST.y1-.02,ST.x1,ST.y1+.02);
 add(1,ST.x0+.4,ST.y0,ST.x1,ST.y1);add(1,ST.x0,ST.y1-.02,ST.x0+.4,ST.y1+.02);for(const[x,y]of[[.75,.85],[8.93,1.15],[8.85,6.8]])add(0,x-.1,y-.1,x+.1,y+.1);for(const[x,y]of[[3.4,.75],[6.6,6.75],[8.9,3.35]])add(1,x-.1,y-.1,x+.1,y+.1);add(1,H.X0,1.1,H.X0+.38,3.54);add(1,.7,3.93,2,4.265);add(1,3.1,H.Y1-.3,5.5,H.Y1);add(1,7.72,.3,8.95,.72)}
const stoss=(l,x,y,r)=>l.some(q=>x>q[0]-r&&x<q[2]+r&&y>q[1]-r&&y<q[3]+r),frei=(e,x,y)=>e===2?x>=ST.x0&&x<=ST.x1&&y>ST.y0+RA&&y<ST.y1-RA:!stoss(waende[e],x,y,RA)&&!stoss(kaesten[e],x,y,RA-.04);
// Uebergang: unten im Osten auf die Treppe, oben im Westen herunter
const ebene=(e,x,y)=>{const t=y>ST.y0+RA&&y<ST.y1-RA;if(e===2)return x>ST.x1?0:x<ST.x0?1:2;if(t&&e===0&&x<=ST.x1&&x>ST.x1-.4)return 2;if(t&&e===1&&x>=ST.x0&&x<ST.x0+.4)return 2;return e};
const hoehe=()=>P.e===2?OK*(ST.x1-P.x)/(ST.x1-ST.x0):P.e?OK:P.x<0?-.1:0;
const schritt=(x,y)=>{const e=ebene(P.e,x,y);if(e!==P.e){if(e===2||frei(e,x,y)){P.e=e;P.x=x;P.y=y;return true}return false}if(!frei(e,x,y))return false;P.x=x;P.y=y;return true};
const gehe=(dx,dy)=>schritt(P.x+dx,P.y+dy)||schritt(P.x+dx,P.y)|schritt(P.x,P.y+dy);
// Wegsuche auf einem Raster von 10 cm ueber alle Ebenen
const RX=-3.4,NX=127,NY=76,ID=(e,i,j)=>(e*NY+j)*NX+i,XY=n=>{const e=Math.floor(n/NX/NY),r=n-e*NX*NY;return[e,RX+(r%NX)*.1,Math.floor(r/NX)*.1]};
const nach=(e,x,y,t={})=>{const start=ID(P.e,Math.round((P.x-RX)*10),Math.round(P.y*10)),vor=new Map([[start,-1]]),D=new Map([[start,0]]);let off=[start],best=-1,bd=1e9;
 for(let g=0;off.length;g++){const nx=[];for(const n of off){const[a,ax,ay]=XY(n);if(a===e){const d=Math.hypot(ax-x,ay-y);if(d<bd-1e-6){bd=d;best=n}}
  for(const[i,j]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const bx=ax+i*.1,by=ay+j*.1,b=ebene(a,bx,by),m=ID(b,Math.round((bx-RX)*10),Math.round(by*10));if(bx<RX||by<0||by>7.5||vor.has(m)||!frei(b,bx,by)||(i&&j&&(!frei(a,bx,ay)||!frei(a,ax,by))))continue;vor.set(m,n);nx.push(m)}}off=nx}
 if(best<0)return;const l=[];for(let n=best;n!==-1;n=vor.get(n))l.unshift(XY(n));
 // gerade ziehen
 const gerade=(a,b)=>{if(a[0]!==b[0])return false;const d=Math.hypot(b[1]-a[1],b[2]-a[2]),n=Math.ceil(d/.05);for(let i=0;i<=n;i++){const x=a[1]+(b[1]-a[1])*i/n,y=a[2]+(b[2]-a[2])*i/n;if(!frei(a[0],x,y)||ebene(a[0],x,y)!==a[0])return false}return true};
 const w=[];let i=0;while(i<l.length-1){let j=l.length-1;while(j>i+1&&!gerade(l[i],l[j]))j--;w.push([l[j][1],l[j][2]]);i=j}weg=w;blick=t.blick||null;folgen=!!t.folgen};
// ---------- Bilder fuer Boden, Fliesen, Holz
const malen=(w,f)=>{const c=document.createElement('canvas');c.width=c.height=w;let s=5;const r=()=>(s=s*16807%2147483647)/2147483647;f(c.getContext('2d'),r);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const maser=(g,r,x,y,w,h,n)=>{g.save();g.beginPath();g.rect(x,y,w,h);g.clip();for(let k=0;k<n;k++){const u=y+r()*h,d=r()<.5;g.strokeStyle=d?`rgba(105,66,34,${.05+r()*.13})`:`rgba(235,205,165,${.05+r()*.1})`;g.lineWidth=.6+r()*3;g.beginPath();const a=r()*5,f=r()*6;g.moveTo(x,u);for(let q=0;q<=w;q+=40)g.lineTo(x+q,u+Math.sin(q/170+f)*a);g.stroke()}g.restore()};
const diele=()=>malen(1024,(g,r)=>{for(let i=0;i<8;i++){let y=i*128,x=-r()*600;while(x<1024){const w=560+r()*300,v=r()*26-13;g.fillStyle=`rgb(${188+v},${150+v},${108+v})`;g.fillRect(x,y,w,128);maser(g,r,x,y,w,128,46);g.fillStyle='rgba(50,28,12,.75)';g.fillRect(x,y,1.6,128);x+=w}g.fillRect(0,y,1024,1.6)}});
const brett=()=>malen(512,(g,r)=>{g.fillStyle='rgb(186,146,102)';g.fillRect(0,0,512,512);maser(g,r,0,0,512,512,190)});
const fliese=()=>malen(512,(g,r)=>{g.fillStyle='#fff';g.fillRect(0,0,512,512);for(let i=0;i<900;i++){const v=225+r()*30;g.fillStyle=`rgba(${v},${v},${v},.35)`;g.fillRect(r()*512,r()*512,6+r()*30,3+r()*9)}g.fillStyle='rgb(168,167,163)';g.fillRect(0,0,512,3);g.fillRect(0,0,3,512)});
const sp=[],netze={},env={},himmel=['#cfe3f2','#0a101d'].map(c=>new THREE.Color(c));let draussen;
// ---------- Garten vor den Fenstern
const garten=()=>{const g=new THREE.Group(),m=c=>new THREE.MeshBasicMaterial({color:c}),k=(x0,y0,z0,x1,y1,z1,q)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,z1-z0,y1-y0),q);o.position.copy(V((x0+x1)/2,(y0+y1)/2,(z0+z1)/2));g.add(o)};let s=7;const r=()=>(s=s*16807%2147483647)/2147483647;
 const gr=malen(512,(c,r)=>{c.fillStyle='rgb(112,140,72)';c.fillRect(0,0,512,512);for(let i=0;i<9000;i++){const v=r()*46-23;c.fillStyle=`rgba(${108+v},${138+v},${66+v},.6)`;c.fillRect(r()*512,r()*512,2,5)}});gr.repeat.set(30,30);const ra=new THREE.Mesh(new THREE.PlaneGeometry(90,90),new THREE.MeshBasicMaterial({map:gr}));ra.rotation.x=-Math.PI/2;ra.position.set(4,-.16,2);g.add(ra);
 const hz=brett();hz.repeat.set(1,1);k(.6,-2.6,-.25,5.6,0,-.03,new THREE.MeshBasicMaterial({map:hz,color:0xd8cbb8}));k(5.6,H.T,-.25,7.5,H.T+1.2,-.03,m(0xb5b5b0));k(5.8,H.T+1.2,-.25,7.3,13.5,-.12,m(0xa8a59d));k(H.GX+.2,H.T,-.25,H.GX+3.2,13.5,-.12,m(0xa8a59d));k(-30,15.5,-.2,40,21,-.14,m(0x6d6f72));
 k(2.2,-2.1,.65,3.8,-1.2,.7,m(0xb98f5e));for(const x of[2.3,3.6])for(const y of[-2,-1.35])k(x,y,-.03,x+.07,y+.07,.65,m(0x2f3438));
 const laub=[0x64843f,0x557538,0x76964b].map(m),ku=(x,y,z,q)=>{const o=new THREE.Mesh(new THREE.IcosahedronGeometry(q,2),laub[Math.floor(r()*3)]);o.position.copy(V(x,y,z));o.scale.y=.85+r()*.3;g.add(o)},baum=(x,y,h)=>{k(x-.12,y-.12,-.2,x+.12,y+.12,h*.5,m(0x6b4d33));for(let i=0;i<9;i++)ku(x+(r()-.5)*h*.42,y+(r()-.5)*h*.42,h*(.5+r()*.36),h*(.13+r()*.07))};
 baum(17,8.5,5);baum(3,-14.5,5.2);baum(-1.2,-8.5,4.4);baum(20,1.5,4);baum(10,-10,3.8);baum(-9,4,5);baum(8.3,19,5);for(let x=-4;x<=21;x+=.9)ku(x,-18,.35,.75);for(let y=-18;y<14;y+=.9)ku(21.3,y,.35,.75);for(let y=-18;y<1;y+=.9)ku(-4.2,y,.35,.75);
 for(const[x,y,b]of[[-8,24,11],[9,27,12],[24,23,10]]){k(x,y,-.2,x+b,y+8,4.4,m(0xe6e0d3));const d=new THREE.Mesh(new THREE.CylinderGeometry(.1,6,3.6,4,1),m(0x7d4636));d.rotation.y=Math.PI/4;d.position.copy(V(x+b/2,y+4,6.1));d.scale.set(b/8.2,1,1.05);g.add(d)}
 g.traverse(o=>{if(o.material)o.userData.c=o.material.color.clone()});sc.add(g);return g};
// ---------- Laden
const licht0=(n,a)=>new THREE.TextureLoader().loadAsync(`licht_${n}_${a}.jpg`).then(t=>{t.colorSpace=THREE.SRGBColorSpace;t.channel=1;t.anisotropy=4;return t});
let holz5;
async function bereich(n,fort){
 const[d,L]=await Promise.all([fetch(`haus_${n}.json`).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}),licht0(n,'an')]);fort();
 const s=atob(d.daten),b8=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b8[i]=s.charCodeAt(i);const b=b8.buffer,c=d.n;
 const q=new Uint16Array(b,0,c*4),uv=new Uint16Array(b,c*8,c*2),f=new Uint8Array(b,c*12,c*4),nn=new Int8Array(b,c*16,c*4),ix=new Uint32Array(b,c*20,d.d),pos=new Float32Array(c*3),no=new Float32Array(c*3),col=new Float32Array(c*3),u=new Float32Array(c*2),bo=new Float32Array(c*2);
 for(let i=0;i<c;i++){const p=[0,1,2].map(j=>d.lo[j]+q[i*4+j]/65535*d.gr[j]),[a,e,g]=[0,1,2].map(j=>Math.abs(nn[i*4+j]));pos.set([p[0],p[2],-p[1]],i*3);no.set([nn[i*4]/127,nn[i*4+2]/127,-nn[i*4+1]/127],i*3);u.set([uv[i*2]/65535,uv[i*2+1]/65535],i*2);bo.set(g>=a&&g>=e?[p[0],p[1]]:a>e?[p[1],p[2]]:[p[0],p[2]],i*2);for(let j=0;j<3;j++)col[i*3+j]=(f[i*4+j]/255)**2.2}
 const G=new THREE.BufferGeometry(),A=(a,m)=>new THREE.BufferAttribute(a,m);G.setAttribute('position',A(pos,3));G.setAttribute('normal',A(no,3));G.setAttribute('color',A(col,3));G.setAttribute('uv',A(bo,2));G.setAttribute('uv1',A(u,2));
 const T=[[],[],[],[],[],[]];for(let i=0;i<d.d;i+=3)T[q[ix[i]*4+3]].push(ix[i],ix[i+1],ix[i+2]);
 holz5??=[diele(),fliese(),brett()];holz5[0].repeat.set(1/1.44,1/1.44);holz5[1].repeat.set(1/.6,1/.6);holz5[2].repeat.set(1/1.1,1/1.1);
 const S=o=>new THREE.MeshStandardMaterial(o),m=[new THREE.MeshBasicMaterial({vertexColors:true}),new THREE.MeshBasicMaterial({vertexColors:true}),S({vertexColors:true,roughness:.32,envMapIntensity:.4}),S({map:holz5[0],roughness:.36,envMapIntensity:.25}),S({map:holz5[1],vertexColors:true,roughness:.22,envMapIntensity:.35}),S({map:holz5[2],roughness:.5,envMapIntensity:.2})],gr=new THREE.Group();
 T.forEach((t,i)=>{if(!t.length)return;const g=new THREE.BufferGeometry();for(const a in G.attributes)g.setAttribute(a,G.attributes[a]);g.setIndex(t);m[i].side=THREE.DoubleSide;gr.add(new THREE.Mesh(g,m[i]))});
 const gl=new THREE.MeshStandardMaterial({color:0x9fb4b8,roughness:.03,metalness:.2,transparent:true,opacity:.09,envMapIntensity:1.3,depthWrite:false});m.push(gl);
 for(const[x0,y0,z0,x1,y1,z1]of d.glas){const o=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,z1-z0,y1-y0),gl);o.position.copy(V((x0+x1)/2,(y0+y1)/2,(z0+z1)/2));gr.add(o)}
 for(const[x0,y0,z0,x1,y1,z1,ax,s,r]of d.spiegel){const w=ax?x1-x0:y1-y0,h=z1-z0,o=new Reflector(new THREE.PlaneGeometry(w,h),{textureWidth:Math.round(512*Math.min(1,w/h)*1.5),textureHeight:Math.round(512*Math.min(1,h/w)*1.5),color:0xf2f4f4,clipBias:.002});o.position.copy(ax?V((x0+x1)/2,s>0?y1+.002:y0-.002,(z0+z1)/2):V(s>0?x1+.002:x0-.002,(y0+y1)/2,(z0+z1)/2));o.rotation.y=ax?(s>0?Math.PI:0):s*Math.PI/2;o.userData={x:(x0+x1)/2,y:(y0+y1)/2,e:z0>OK?1:0};sp.push(o);sc.add(o)}
 sc.add(gr);netze[n]={gr,m,max:d.max,L:{an:L}}}
const ORTE={eg:[6.2,2.2,1.5],dg:[5,5.9,OK+1.5],ank:[5,1.4,OK+1.35]};
async function beleuchten(){const a=abend?'abend':'an';await Promise.all(Object.entries(netze).map(async([n,z])=>{z.L[a]??=await licht0(n,a)}));sc.background=himmel[+abend];ren.toneMappingExposure=abend?.95:1.0;
 draussen.traverse(o=>{if(o.userData.c)o.material.color.copy(o.userData.c).multiplyScalar(abend?.035:1.15)});
 for(const z of Object.values(netze)){z.m.forEach((x,i)=>{if(i===1)x.color.setScalar(abend?3.2:2.2);else if(i<6){x.lightMap=z.L[a];x.lightMapIntensity=z.max[a]*Math.PI;x.needsUpdate=true}})}
 for(const[n,o]of Object.entries(ORTE)){const s=n+a;if(!env[s]){sc.environment=null;sp.forEach(o=>o.visible=false);for(const z of Object.values(netze))z.gr.visible=true;const w=new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType}),c=new THREE.CubeCamera(.05,60,w);c.position.copy(V(...o));c.update(ren,sc);const pm=new THREE.PMREMGenerator(ren);env[s]=pm.fromCubemap(w.texture).texture;pm.dispose();w.dispose()}netze[n]?.m.forEach(x=>{if(x.isMeshStandardMaterial){x.envMap=env[s];x.needsUpdate=true}})}}
async function laden(){let n=0;const f=()=>$('warten').textContent=`Haus wird geladen, ${Math.round(++n/3*100)} %`;await Promise.all(['eg','dg','ank'].map(z=>bereich(z,f)));draussen=garten();await beleuchten()}
const mass=()=>{const w=el.clientWidth,h=el.clientHeight;ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();knoepfe()};
// ---------- Raeume: Ebene, Standort, Drehung, Neigung, Flaeche fuer die Anzeige
const RAUM=[['Diele',0,8.45,6.55,2.0,-.08,[4.295,4.44,9.135,7.135]],['Küche',0,1.55,4.75,-.02,-.2,[.365,4.44,2.765,7.135]],['Speis',0,3.05,4.9,-1.35,-.15,[2.88,4.44,4.18,5.72]],['Essen',0,3.95,3.6,2.35,-.2,[.365,.365,4.55,4.265]],['Wohnen',0,8.2,1.35,.95,-.14,[4.55,.365,9.135,4.265]],['WC',0,3.98,6.3,1.6,-.5,[2.88,5.835,4.18,7.135]],['Garage',0,-.55,2.1,.42,-.14,[-3.4,1,0,7.4]],
 ['Flur',1,3.4,5.6,-1.45,-.12,[2.815,4.44,9.135,7.135]],['Schlafen',1,3.3,2.95,1.75,-.2,[.365,.365,3.72,4.265]],['Ankleide',1,4.25,1.75,-1.3,-.08,[3.835,.365,6.435,2.75]],['Bad',1,2.4,5.95,1.75,-.28,[.365,4.44,2.7,7.135]],['Kind',1,8.3,3.6,2.8,-.22,[6.55,.365,9.135,4.265]],['Technik',1,4.25,4.0,-2.45,-.2,[3.835,2.865,6.435,4.265]]];
const NAH=[['Schrank',5.1,1.0,0,-.12],['Vitrine',5.1,1.12,-1.62,-.32],['Regal',4.85,1.7,-3.05,-.42],['Spiegel',4.75,1.72,-1.57,-.12]];
const naechst=a=>{let d=a-P.yaw;return P.yaw+d-Math.round(d/2/Math.PI)*2*Math.PI},zeige=(e,x,y,a,p)=>nach(e,x,y,{blick:[a,p],folgen:true});
const hier=()=>{const e=P.e===2?(hoehe()>OK/2?1:0):P.e;return RAUM.find(r=>r[1]===e&&P.x>r[6][0]&&P.x<r[6][2]&&P.y>r[6][1]&&P.y<r[6][3])||RAUM[e?7:0]};
let stock=-1,raum='';const knoepfe=()=>{const r=hier();if(stock===r[1]&&raum===r[0])return;stock=r[1];raum=r[0];$('wo').textContent=raum;const o=$('orte');o.replaceChildren();
 const b=(t,f,an)=>{const q=document.createElement('button');q.textContent=t;q.onclick=f;if(an)q.setAttribute('aria-pressed','true');o.append(q)};
 b(stock?'Nach unten':'Nach oben',()=>{const z=RAUM[stock?0:7];zeige(...z.slice(1,6))});if(raum==='Ankleide')NAH.forEach(n=>b(n[0],()=>zeige(1,...n.slice(1))));RAUM.filter(q=>q[1]===stock).forEach(q=>b(q[0],()=>zeige(...q.slice(1,6)),q[0]===raum));o.scrollLeft=0};
// ---------- Karte
const ka=$('karte'),kg=ka.getContext('2d'),KM=[-3.7,-.2,9.8,7.7];const karte=()=>{const w=ka.width=ka.clientWidth*2,s=w/(KM[2]-KM[0]);ka.height=(KM[3]-KM[1])*s;const X=x=>(x-KM[0])*s,Y=y=>(KM[3]-y)*s,e=hier()[1],r=hier()[6],re=(q,c)=>{kg.fillStyle=c;kg.fillRect(X(q[0]),Y(q[3]),(q[2]-q[0])*s,(q[3]-q[1])*s)};
 if(!e)re([H.GX,H.GY0,0,H.T],'#e9eef0');re([0,0,H.B,H.T],'#e9eef0');if(!e)re([H.GX+H.GW,H.GY0+H.GW,0,H.T-H.GW],'#33434d');re([H.X0,H.Y0,H.X1,H.Y1],'#33434d');re([Math.max(r[0],-3.32),Math.max(r[1],e||r[0]>0?.365:1.175),r[2],Math.min(r[3],7.135)],'#2a8f97');for(const q of waende[e])if(q[0]>=0&&q[2]<=H.B&&q[1]>=0)re([q[0],q[1],q[2],Math.min(q[3],H.T)],'#e9eef0');if(!e)re([0,4.55,.365,5.43],'#33434d');
 kg.strokeStyle='#9fb0b8';kg.lineWidth=1.5;for(let i=0;i<=14;i+=2){const x=X(ST.x0+(ST.x1-ST.x0)*i/14);kg.beginPath();kg.moveTo(x,Y(ST.y0));kg.lineTo(x,Y(ST.y1));kg.stroke()}
 kg.save();kg.translate(X(P.x),Y(P.y));kg.rotate(-P.yaw);kg.fillStyle='#fff';kg.beginPath();kg.moveTo(0,-15);kg.lineTo(10,11);kg.lineTo(0,5);kg.lineTo(-10,11);kg.fill();kg.restore()};
ka.onclick=ev=>{const b=ka.getBoundingClientRect(),x=KM[0]+(ev.clientX-b.x)/b.width*(KM[2]-KM[0]),y=KM[3]-(ev.clientY-b.y)/b.height*(KM[3]-KM[1]),e=hier()[1],r=RAUM.find(r=>r[1]===e&&x>r[6][0]&&x<r[6][2]&&y>r[6][1]&&y<r[6][3]);if(r)zeige(...r.slice(1,6))};
// ---------- Bedienung: Tasten, Steuerkreis, Ziehen, Tippen auf den Boden, Zwei-Finger-Zoom
const tasten=new Set(),stick=[0,0],pt=new Map();let zug=0;const halt=()=>{weg=[];blick=null;folgen=false};
const TK={KeyW:'v',ArrowUp:'v',KeyS:'z',ArrowDown:'z',KeyA:'l',KeyD:'r',ArrowLeft:'dl',ArrowRight:'dr'};
addEventListener('keydown',e=>{if(!offen)return;if(e.code==='Escape')return zu();if(TK[e.code]){tasten.add(TK[e.code]);halt();e.preventDefault()}});addEventListener('keyup',e=>tasten.delete(TK[e.code]));addEventListener('blur',()=>tasten.clear());
const C=ren.domElement;C.onpointerdown=e=>{pt.set(e.pointerId,[e.clientX,e.clientY]);try{C.setPointerCapture(e.pointerId)}catch{}zug=pt.size===1?0:99};
C.onpointermove=e=>{const a=pt.get(e.pointerId);if(!a)return;const dx=e.clientX-a[0],dy=e.clientY-a[1];
 if(pt.size>1){const b=[...pt].find(q=>q[0]!==e.pointerId)[1],h=(x,y)=>Math.hypot(x-b[0],y-b[1]);P.fov*=h(a[0],a[1])/Math.max(20,h(e.clientX,e.clientY))}
 else{zug+=Math.abs(dx)+Math.abs(dy);if(zug>5){blick=null;folgen=false;const s=P.fov/57.3/el.clientHeight*1.25;P.yaw+=dx*s;P.pitch+=dy*s}}pt.set(e.pointerId,[e.clientX,e.clientY])};
C.onpointerup=e=>{const n=pt.size;pt.delete(e.pointerId);if(zug>5||n>1)return;const r=C.getBoundingClientRect(),c=new THREE.Raycaster();setzen();cam.updateMatrixWorld();c.setFromCamera(new THREE.Vector2((e.clientX-r.x)/r.width*2-1,1-(e.clientY-r.y)/r.height*2),cam);
 const d=c.ray.direction,o=c.ray.origin,l=Math.hypot(d.x,d.z)||1;let t=d.y<-.03?(o.y-hoehe())/-d.y*l:5;t=Math.min(t,7);const eb=P.e===2?(hoehe()>OK/2?1:0):P.e;let x=P.x,y=P.y;for(let s=0;s<t;s+=.05){const a=P.x+d.x/l*s,b=P.y-d.z/l*s;if(stoss(waende[eb],a,b,.02))break;x=a;y=b}
 if(x>ST.x0&&x<ST.x1&&y>ST.y0&&y<ST.y1)return zeige(...RAUM[eb?0:7].slice(1,6));nach(eb,x,y)};C.onpointercancel=e=>pt.delete(e.pointerId);
C.addEventListener('wheel',e=>{e.preventDefault();P.fov*=e.deltaY>0?1.06:.94},{passive:false});
const S=$('stick'),kn=S.firstElementChild,st=e=>{const r=S.getBoundingClientRect();let x=(e.clientX-r.x)/r.width*2-1,y=(e.clientY-r.y)/r.height*2-1;const l=Math.max(1,Math.hypot(x,y));stick[0]=x/l;stick[1]=y/l;kn.style.transform=`translate(${stick[0]*34}px,${stick[1]*34}px)`;halt()};
S.onpointerdown=e=>{try{S.setPointerCapture(e.pointerId)}catch{}S.dataset.a=1;st(e)};S.onpointermove=e=>S.dataset.a&&st(e);S.onpointerup=S.onpointercancel=()=>{delete S.dataset.a;stick[0]=stick[1]=0;kn.style.transform=''};
const setzen=()=>{P.pitch=Math.max(-1.3,Math.min(1.2,P.pitch));P.fov=Math.max(32,Math.min(88,P.fov));cam.fov=P.fov;cam.updateProjectionMatrix();cam.position.copy(V(P.x,P.y,zh+AUGE));cam.rotation.set(P.pitch,P.yaw,0);
 const e=P.e===2?2:P.e;for(const o of sp)o.visible=(e===2||o.userData.e===e)&&Math.hypot(o.userData.x-P.x,o.userData.y-P.y)<4.2;if(netze.ank)netze.ank.gr.visible=P.e===1&&P.x<7;if(netze.dg)netze.dg.gr.visible=P.e!==0||P.y>4.2||P.x>7.5;if(netze.eg)netze.eg.gr.visible=P.e!==1||P.y>4.2};
let alt=0,zh=0,takt=0;const bild=t=>{if(!offen)return;requestAnimationFrame(bild);const dt=Math.min(.05,(t-alt)/1000||0);alt=t;const ruhig=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const h=k=>+tasten.has(k),v=h('v')-h('z')-stick[1],s=h('r')-h('l')+stick[0],g=1.7*dt;P.yaw+=(h('dl')-h('dr'))*1.7*dt;
 if(v||s)gehe((-Math.sin(P.yaw)*v+Math.cos(P.yaw)*s)*g,(Math.cos(P.yaw)*v+Math.sin(P.yaw)*s)*g);
 if(ruhig&&weg.length&&folgen){while(weg.length){const[x,y]=weg.shift(),n=Math.ceil(Math.hypot(x-P.x,y-P.y)/.05),x0=P.x,y0=P.y;for(let i=1;i<=n;i++)schritt(x0+(x-x0)*i/n,y0+(y-y0)*i/n)}}
 let rest=(folgen?2.7:1.9)*dt;while(rest>0&&weg.length){const[x,y]=weg[0],l=Math.hypot(x-P.x,y-P.y);if(l<.015){weg.shift();continue}const w=Math.min(l,rest);if(!schritt(P.x+(x-P.x)/l*w,P.y+(y-P.y)/l*w)){if(!gehe((x-P.x)/l*w,(y-P.y)/l*w))weg=[];break}rest-=w}
 // unterwegs in Laufrichtung schauen, am Ziel auf das Motiv
 let zb=null;if(folgen&&weg.length){let l=0,x=P.x,y=P.y,zi=weg[0];for(const w of weg){const d=Math.hypot(w[0]-x,w[1]-y);if(l+d>=.9){const f=(.9-l)/d;zi=[x+(w[0]-x)*f,y+(w[1]-y)*f];l=9;break}l+=d;x=w[0];y=w[1];zi=w}if(l===9)zb=[naechst(Math.atan2(-(zi[0]-P.x),zi[1]-P.y)),P.e===2?(ST.x1-zi[0]>ST.x1-P.x?.12:-.32):-.08];else if(blick)zb=[naechst(blick[0]),blick[1]]}else if(blick&&!weg.length)zb=[naechst(blick[0]),blick[1]];
 if(zb){const q=ruhig?1:1-Math.exp(-4.2*dt);P.yaw+=(zb[0]-P.yaw)*q;P.pitch+=(zb[1]-P.pitch)*q;if(!weg.length&&Math.abs(zb[0]-P.yaw)<.002&&Math.abs(zb[1]-P.pitch)<.002){blick=null;folgen=false}}
 zh+=(hoehe()-zh)*(1-Math.exp(-14*dt));setzen();ren.render(sc,cam);if(takt++%4===0){karte();knoepfe()}};
const zu=()=>{offen=false;el.hidden=true;document.documentElement.style.overflow='';if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});$('betreten').focus()};$('raus').onclick=zu;
$('licht').onclick=async()=>{await bereit;abend=!abend;$('licht').setAttribute('aria-pressed',abend);await beleuchten()};
addEventListener('resize',()=>offen&&mass());
export const stand=P;
export function springe(name){const r=RAUM.find(r=>r[0]===name);halt();[,P.e,P.x,P.y,P.yaw,P.pitch]=r;zh=hoehe()}
export async function auf(name){offen=true;el.hidden=false;document.documentElement.style.overflow='hidden';if(name)springe(name);if(innerWidth<innerHeight)P.fov=78;mass();$('raus').focus();el.requestFullscreen?.().catch(()=>{});
 try{bereit??=laden();await bereit;$('warten').hidden=true;if(offen)requestAnimationFrame(bild);setTimeout(()=>$('hilfe').style.opacity=0,7000)}catch(e){bereit=null;$('warten').textContent='Das Haus konnte nicht geladen werden. Bitte schließen und noch einmal versuchen.';console.error(e)}}
export const pruefen={RAUM,frei,nach,weg:()=>weg};
