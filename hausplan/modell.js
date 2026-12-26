// 3D-Modell aus daten.js. Plan (x, y, z) wird zu Szene (x, z, -y).
import * as THREE from 'three';
import {OrbitControls} from './lib/OrbitControls.js';
const {k,open,walls,df,dfy,moeb,blaetter}=HAUS, el=document.getElementById('buehne'), $=i=>document.getElementById(i);
const under=y=>k.OK+k.KNIE+(Math.min(y,k.T-y)-k.AW)*k.TAN, top=y=>under(y)+k.DACH, inn=y=>Math.min(under(y),k.OK+k.H);
try{
const ren=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;ren.toneMapping=THREE.ACESFilmicToneMapping;el.append(ren.domElement);
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(36,1,.1,400),ctl=new OrbitControls(cam,ren.domElement);ctl.maxPolarAngle=1.53;ctl.minDistance=5;ctl.maxDistance=70;ctl.enableZoom=matchMedia('(pointer:fine)').matches;ctl.enableDamping=true;
// Texturen
const tex=(w,h,f,rx,ry)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const ziegel=tex(256,256,(g,w)=>{for(let r=0;r<8;r++)for(let c=-1;c<8;c++){const x=c*32+(r%2)*16,y=r*32,v=52+rnd()*16;g.fillStyle=`rgb(${v},${v+3},${v+7})`;g.fillRect(x,y,32,32);g.fillStyle='rgba(0,0,0,.5)';g.fillRect(x,y+28,32,4);g.fillRect(x,y,2,32)}},.42,.42);
const holz=tex(256,256,(g,w,h)=>{for(let i=0;i<8;i++){const v=rnd()*22;g.fillStyle=`rgb(${168+v},${112+v},${64+v})`;g.fillRect(i*32,0,32,h);for(let j=0;j<10;j++){g.fillStyle='rgba(70,35,10,.12)';g.fillRect(i*32+rnd()*30,0,1,h)}g.fillStyle='rgba(40,20,5,.6)';g.fillRect(i*32,0,2,h)}},1,1);
const diele=tex(256,256,(g,w,h)=>{for(let i=0;i<6;i++){const v=rnd()*18;g.fillStyle=`rgb(${190+v},${152+v},${108+v})`;g.fillRect(0,i*43,w,43);g.fillStyle='rgba(80,50,20,.4)';g.fillRect(0,i*43,w,1.5);g.fillRect(rnd()*w,i*43,1.5,43)}},.8,.8);
const korn=(r,g0,b,s,n)=>tex(256,256,(g,w,h)=>{g.fillStyle=`rgb(${r},${g0},${b})`;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=(rnd()-.5)*s;g.fillStyle=`rgb(${r+v},${g0+v},${b+v})`;g.fillRect(rnd()*w,rnd()*h,2,3)}},.35,.35);
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.85,side:THREE.DoubleSide,...o});
const m={putz:M(0xf3f1ea),innen:M(0xfaf8f3),dach:M(0xffffff,{map:ziegel,roughness:.7}),holz:M(0xffffff,{map:holz}),diele:M(0xffffff,{map:diele,roughness:.6}),fliese:M(0xb9bdbd),beton:M(0xa9aaa7),rahmen:M(0x30363b,{roughness:.5}),
 glas:new THREE.MeshStandardMaterial({color:0x7fa6b8,roughness:.08,metalness:.35,transparent:true,opacity:.55,emissive:0xffb45a,emissiveIntensity:0}),
 gras:M(0xffffff,{map:korn(104,132,70,46,9000)}),pflaster:M(0xffffff,{map:korn(150,148,142,34,6000)}),stoff:M(0x7f8f96),weiss:M(0xf5f5f2,{roughness:.4}),front:M(0x5b6d66),platte:M(0xc79a62),stamm:M(0x6b4d33),laub:M(0x6d8c45,{flatShading:true}),auto:M(0x9b2f2a,{roughness:.3,metalness:.4}),gummi:M(0x1b1d1f)};
const G={};for(const n of['plan','eg','dg','dach','aussen','garage','gdach','mEG','mDG'])sc.add(G[n]=new THREE.Group());
const add=(g,geo,mat)=>{const o=new THREE.Mesh(geo,mat);o.castShadow=o.receiveShadow=true;g.add(o);return o};
const kasten=(g,x0,y0,z0,x1,y1,z1,mat)=>{const o=add(g,new THREE.BoxGeometry(x1-x0,z1-z0,y1-y0),mat);o.position.set((x0+x1)/2,(z0+z1)/2,-(y0+y1)/2);return o};
const loch=(s,a,z0,b,z1)=>{const h=new THREE.Path();h.moveTo(a,z0);h.lineTo(b,z0);h.lineTo(b,z1);h.lineTo(a,z1);h.closePath();s.holes.push(h)};
// Wand: Profil in Laengsrichtung, extrudiert um die Dicke. dir 'x' laeuft nach Osten bei y=pos, 'y' nach Norden bei x=pos
const wand=(g,dir,pos,d,prof,holes,mat)=>{const s=new THREE.Shape(prof.map(p=>new THREE.Vector2(dir==='x'?p[0]:-p[0],p[1])));
 for(const h of holes)dir==='x'?loch(s,h[0],h[2],h[1],h[3]):loch(s,-h[1],h[2],-h[0],h[3]);
 const geo=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false});
 if(dir==='x')geo.translate(0,0,-(pos+d));else{geo.rotateY(-Math.PI/2);geo.scale(1,1,1);geo.translate(pos+d,0,0)}
 return add(g,geo,mat)};
// rotateY(-90): (x,y,z)->(-z,y,x): Laengsachse wird z = -y, Dicke waechst nach Westen
const e=.012;
for(const f of['EG','DG']){const g=G[f.toLowerCase()],z=f==='EG'?0:k.OK,L=w=>open.filter(o=>o[0]===f&&o[1]===w).map(o=>[o[2],o[3],z+o[4]+(o[4]?0:e),z+o[5]]);
 const zu=f==='EG'?-.25:k.OK,ob=f==='EG'?()=>k.OK:under;
 for(const[w,p]of[['S',0],['N',k.T-k.AW]])wand(g,'x',p,k.AW,[[0,zu],[k.B,zu],[k.B,f==='EG'?k.OK:under(0)],[0,f==='EG'?k.OK:under(0)]],L(w),m.putz);
 for(const[w,p]of[['W',0],['E',k.B-k.AW]]){const pr=[[k.Y0,zu],[k.Y1,zu],[k.Y1,ob(k.Y1)]];if(f==='DG')pr.push([k.T/2,under(k.T/2)]);pr.push([k.Y0,ob(k.Y0)]);wand(g,'y',p,k.AW,pr,L(w),m.putz)}
 for(const q of walls.filter(q=>q[0]===f)){const[,x0,y0,x1,y1,t]=q,h=t.map(d=>[d[0],d[1],z+e,z+2.05]).concat((q[6]||[]).map(d=>[d[0],d[1],z+d[2]+(d[2]?0:e),z+d[3]]));
  if(x1-x0>y1-y0)wand(g,'x',y0,y1-y0,[[x0,z],[x1,z],[x1,z+k.H],[x0,z+k.H]],h,m.innen);
  else{const pr=[[y0,z],[y1,z]];if(f==='EG')pr.push([y1,k.H],[y0,k.H]);else{const n=12;for(let i=n;i>=0;i--){const y=y0+(y1-y0)*i/n;pr.push([y,inn(y)])}}wand(g,'y',x0,x1-x0,pr,h,m.innen)}
  for(const d of t){const b=x1-x0>y1-y0,w=d[1]-d[0],end=d[2],s=d[3];if(!s)continue;/* Tuerblatt offen */
   if(b){const c=end?d[1]-.04:d[0],y=s>0?y1:y0-w;kasten(g,c,y,z+e,c+.04,y+w,z+2.02,m.weiss)}else{const c=end?d[1]-.04:d[0],x=s>0?x1:x0-w;kasten(g,x,c,z+e,x+w,c+.04,z+2.02,m.weiss)}}}
 // Fenster
 for(const[ff,w,a,b,z0,z1,art]of open){if(ff!==f)continue;const t=.07,sn=w==='S'||w==='N',o0=w==='S'?.12:w==='N'?k.T-.2:w==='W'?.12:k.B-.2,Z0=z+z0,Z1=z+z1;
  const K=(u0,v0,u1,v1,mat,d=0)=>sn?kasten(g,u0,o0+d,v0,u1,o0+.08-d,v1,mat):kasten(g,o0+d,u0,v0,o0+.08-d,u1,v1,mat);
  if(art==='haustuer'||art==='tuer'){K(a,Z0,b,Z1,art==='tuer'?m.weiss:m.front);if(art==='haustuer'){K(b-.3,Z0+.35,b-.16,Z1-.3,m.glas,-.01);kasten(g,a+.12,k.T-.12,Z0+.7,a+.16,k.T-.07,Z0+1.6,m.beton)}continue}
  K(a,Z0,b,Z0+t,m.rahmen);K(a,Z1-t,b,Z1,m.rahmen);K(a,Z0,a+t,Z1,m.rahmen);K(b-t,Z0,b,Z1,m.rahmen);if(b-a>1.2)K((a+b)/2-t/2,Z0,(a+b)/2+t/2,Z1,m.rahmen);
  K(a+t,Z0+t,b-t,Z1-t,m.glas,.03).castShadow=false;
  if(z0>0){sn?kasten(g,a-.04,w==='S'?-.05:k.T-.12,Z0-.04,b+.04,w==='S'?.12:k.T+.05,Z0,m.beton):kasten(g,w==='W'?-.05:k.B-.12,a-.04,Z0-.04,w==='W'?.12:k.B+.05,b+.04,Z0,m.beton)}}}
// Boeden und Decke mit Treppenloch
kasten(G.eg,k.X0,k.Y0,-.25,k.X1,k.Y1,0,m.diele);kasten(G.eg,k.X0,4.44,-.01,k.X1,k.Y1,.006,m.fliese);
const S=k.ST;for(const[x0,y0,x1,y1]of[[k.X0,k.Y0,k.X1,S.y0],[k.X0,S.y1,k.X1,k.Y1],[k.X0,S.y0,S.x0,S.y1],[S.x1,S.y0,k.X1,S.y1]])kasten(G.dg,x0,y0,k.H,x1,y1,k.OK,m.diele);
kasten(G.dg,k.X0,4.44,k.OK,3.5,k.Y1,k.OK+.006,m.fliese);kasten(G.dg,7.115,5.505,k.OK,k.X1,k.Y1,k.OK+.006,m.fliese);kasten(G.dg,8.35,4.44,k.OK,k.X1,5.505,k.OK+.006,m.fliese);
const n=S.n-1,dx=(S.x1-S.x0)/n,dh=k.OK/S.n;for(let i=0;i<n;i++)kasten(G.eg,S.x1-(i+1)*dx,S.y0,(i+1)*dh-.2,S.x1-i*dx+.03,S.y1,(i+1)*dh,m.platte);
for(let x=S.x0+.1;x<=7;x+=.2)kasten(G.dg,x-.012,S.y1+.02,k.OK,x+.012,S.y1+.045,k.OK+.95,m.rahmen);kasten(G.dg,S.x0,S.y1+.01,k.OK+.95,7,S.y1+.055,k.OK+1,m.platte);
// Dach
for(const s of['S','N']){const Y=y=>s==='S'?y:k.T-y,sh=new THREE.Shape([[-k.UEB,top(-k.UEB)-k.DACH],[k.T/2,under(k.T/2)],[k.T/2,top(k.T/2)-.06],[-k.UEB,top(-k.UEB)-.06]].map(p=>new THREE.Vector2(-Y(p[0]),p[1])));
 const g=new THREE.ExtrudeGeometry(sh,{depth:k.B+.6,bevelEnabled:false});g.rotateY(-Math.PI/2);g.translate(k.B+.3,0,0);add(G.dach,g,m.weiss);
 const l=(k.T/2+k.UEB+.06)/Math.cos(Math.atan(k.TAN)),p=add(G.dach,new THREE.BoxGeometry(k.B+.7,.07,l),m.dach),uv=p.geometry.attributes.uv,ps=p.geometry.attributes.position;
 for(let i=0;i<uv.count;i++)uv.setXY(i,ps.getX(i),s==='S'?-ps.getZ(i):ps.getZ(i));
 const ym=(k.T/2-k.UEB-.06)/2;p.position.set(k.B/2,top(ym)-.02,-Y(ym));p.rotation.x=(s==='S'?1:-1)*Math.atan(k.TAN);
 for(const[w,a,b]of df){if(w!==s)continue;const y=(dfy[0]+dfy[1])/2,L=(dfy[1]-dfy[0])/Math.cos(Math.atan(k.TAN));for(const[u,h,mat]of[[0,.16,m.rahmen],[.07,.18,m.glas]]){const o=add(G.dach,new THREE.BoxGeometry(b-a-2*u,h,L-2*u),mat);o.position.set((a+b)/2,top(y)+.01,-Y(y));o.rotation.x=p.rotation.x}}
 const r=add(G.dach,new THREE.CylinderGeometry(.07,.07,k.B+.7,12),m.rahmen);r.rotation.z=Math.PI/2;r.position.set(k.B/2,top(-k.UEB)-.12,-Y(-k.UEB-.09));
 const f=add(G.dach,new THREE.CylinderGeometry(.045,.045,top(0)-.2,10),m.rahmen);f.position.set(k.B-.12,(top(0)-.2)/2-.15,-Y(-.08))}
{const r=add(G.dach,new THREE.CylinderGeometry(.13,.13,k.B+.72,12),m.dach);r.rotation.z=Math.PI/2;r.position.set(k.B/2,k.FIRST-.02,-k.T/2)}
// Garage
{const g=G.garage,w=k.GW;kasten(g,k.GX,k.GY0,-.25,k.GX+w,k.T,k.GH,m.putz);wand(g,'x',k.GY0,w,[[k.GX+w,-.25],[0,-.25],[0,k.GH],[k.GX+w,k.GH]],[[k.GX+.6,k.GX+1.5,-.13,2]],m.putz);wand(g,'x',k.T-w,w,[[k.GX+w,-.25],[0,-.25],[0,k.GH],[k.GX+w,k.GH]],[[k.GX+.4,k.GX+2.9,-.14,2.1]],m.putz);
kasten(g,k.GX+.6,k.GY0+.05,-.13,k.GX+1.5,k.GY0+.1,2,m.front);for(let i=0;i<5;i++)kasten(g,k.GX+.4,k.T-.12,-.14+i*.448,k.GX+2.9,k.T-.07,-.15+(i+1)*.448,m.holz);kasten(g,k.GX+w,k.GY0+w,-.25,0,k.T-w,-.1,m.beton);
kasten(G.gdach,k.GX-.08,k.GY0-.08,k.GH-.1,-.001,k.T+.08,k.GH+.12,m.rahmen);kasten(G.gdach,k.GX+.05,k.GY0+.05,k.GH+.1,-.05,k.T-.05,k.GH+.14,m.pflaster);
const c=G.mEG;kasten(c,-2.65,1.75,.12,-.95+.0,6.2,.72,m.auto);kasten(c,-2.5,2.4,.72,-1.1,5,1.32,m.rahmen);for(const x of[-2.6,-1.0])for(const y of[2.6,5.3]){const r=add(c,new THREE.CylinderGeometry(.32,.32,.2,20),m.gummi);r.rotation.z=Math.PI/2;r.position.set(x,.22,-y)}}
// Holzverkleidung und Vordach am Eingang
for(const[a,b,z0,z1]of[[5.7,6,-.1,2.55],[7.1,7.7,-.1,2.55],[7.7,8.5,-.1,.86],[8.5,8.8,-.1,2.55],[6,7.1,2.2,2.55],[7.7,8.5,2.2,2.55]])kasten(G.eg,a,k.T,z0,b,k.T+.03,z1,m.holz);
kasten(G.dach,5.6,k.T,2.55,8.9,k.T+1.15,2.67,m.rahmen);
// Moebel
for(const[f,art,x0,y0,x1,y1,h]of moeb){const g=G['m'+f],z=f==='EG'?.007:k.OK+.007,K=(a,b,c,d,e2,f2,mt)=>kasten(g,a,b,z+c,d,e2,z+f2,mt);
 if(art==='kueche'){K(x0,y0,0,x1,y1,h-.04,m.front);K(x0,y0,h-.04,x1,y1,h,m.platte)}
 else if(art==='tisch'){K(x0,y0,h-.04,x1,y1,h,m.platte);for(const x of[x0+.03,x1-.08])for(const y of[y0+.03,y1-.08])K(x,y,0,x+.05,y+.05,h-.04,m.rahmen)}
 else if(art==='stuhl'){K(x0,y0,h-.05,x1,y1,h,m.stoff);const s=y0>2?y1-.04:y0;K(x0,s,h,x1,s+.04,.85,m.stoff);K(x0+.17,y0+.17,0,x1-.17,y1-.17,h-.05,m.rahmen)}
 else if(art==='sofa'){K(x0,y0,.05,x1,y1-.01,.27,m.sofa);K(x0+.2,y0+(x1-x0<1.2?.23:0),.27,x1,y1-.01,.46,m.sofa);K(x0,y0,.27,x0+.21,y1,h,m.sofa);if(x1-x0<1.2)K(x0,y0,.27,x1,y0+.22,.58,m.sofa)}
 else if(art==='kuehl'){K(x0,y0,0,x1,y1,h,m.rahmen);K(x0+.01,y0-.012,.03,(x0+x1)/2-.005,y0,h-.01,m.glas2);K((x0+x1)/2+.005,y0-.012,.03,x1-.01,y0,h-.01,m.glas2)}
 else if(art==='bett'){K(x0,y0,0,x1,y1,.25,m.platte);K(x0+.04,y0+.04,.25,x1-.04,y1-.04,h,m.weiss);if(x1-x0>y1-y0){K(x0+.6,y0,.3,x1+.02,y1,h+.04,m.stoff);K(x0,y0,0,x0+.05,y1,1,m.platte)}else K(x0,y0,.3,x1,y1-.6,h+.04,m.stoff)}
 else if(art==='schrank'||art==='technik')K(x0,y0,0,x1,y1,h,m.weiss);
 else if(art==='tv')K(x0,y0,1.15,x1,y1,1.71,m.gummi);
 else if(art==='bank'){K(x0,y0,.0,x1,y1,h-.06,m.weiss);K(x0,y0,h-.06,x1,y1,h,m.platte);K(x0+.03,y0+.12,h,x1-.03,y1-.03,h+.07,m.stoff)}
 else if(art==='wanne'){K(x0,y0,0,x1,y1,h-.03,m.dunkel);K(x0,y0,h-.03,x0+1.7,y1,h,m.weiss);K(x0+.09,y0+.09,h,x0+1.6,y1-.09,h+.004,m.stoff)}
 else if(art==='hocker')K(x0,y0,.05,x1,y1,h,x1-x0>1?m.stoff:m.rahmen);
 else if(art==='dusche'){K(x0,y0,0,x1,y1,.015,m.dunkel);const o=K(x0,y1-.01,0,x1-.72,y1,2.05,m.glas);o.castShadow=false;K(1.02,y0+.2,2.25,1.29,y0+.76,2.27,m.rahmen)}
 else K(x0,y0,0,x1,y1,h,m.weiss)}
{const o=kasten(G.mEG,k.X1-.06,1.5,.66,k.X1-.02,3.17,1.6,m.gummi)}
// Aussen
{const[a,b,c,d]=k.PLOT,g=G.aussen;kasten(g,a,b,k.GEL-.5,c,d,k.GEL,m.gras);kasten(g,k.GX+.2,k.T,k.GEL-.1,k.GX+3.2,d,k.GEL+.03,m.pflaster);kasten(g,5.8,k.T,k.GEL-.1,7.3,d,k.GEL+.03,m.pflaster);kasten(g,5.6,k.T,k.GEL,7.5,k.T+1.2,-.03,m.beton);{const[a,b,c]=HAUS.ter;kasten(g,a,b,k.GEL-.1,c,0,-.03,m.holz);const[u,v,w]=HAUS.ued;kasten(g,u,-.1,2.78,w,-.001,2.9,m.rahmen);kasten(g,u,v,2.3,w,v+.12,2.45,m.rahmen);for(const x of[u,4.2,w-.1])kasten(g,x,v,-.03,x+.1,v+.1,2.3,m.rahmen);
for(const[h,y,q]of[...[0,1,2,3,4,5,6,7].map(i=>[.07,u+(w-u-.06)*i/7,m.rahmen]),[.02,0,m.glas]]){const o=add(g,new THREE.BoxGeometry(q===m.glas?w-u:.06,h,Math.hypot(4,.42)),q);o.position.set(q===m.glas?(u+w)/2:y+.03,q===m.glas?2.66:2.61,2);o.rotation.x=Math.atan(.42/4)}
kasten(g,-.68,-3.6,-.03,-.07,-.68,.9,m.rahmen);kasten(g,5,-1.15,-.03,7.5,-.4,.4,m.weiss);kasten(g,6.75,-3,-.03,7.5,-1.15,.4,m.weiss);kasten(g,5,-.6,.4,7.5,-.4,.72,m.weiss);kasten(g,5.2,-2.5,.36,6.4,-1.8,.4,m.platte)}
kasten(g,k.B+.35,6.4,k.GEL,k.B+.75,7.4,.75,m.weiss);const v=add(g,new THREE.CylinderGeometry(.32,.32,.03,28),m.rahmen);v.rotation.z=Math.PI/2;v.position.set(k.B+.76,.3,-6.9);
kasten(g,1.2,-3.2,.65,3.2,-2.4,.7,m.platte);for(const x of[1.3,3.0])kasten(g,x,-2.85,-.03,x+.08,-2.75,.65,m.rahmen);
const baum=(x,y,h)=>{const s=add(g,new THREE.CylinderGeometry(.09,.14,h*.5,8),m.stamm);s.position.set(x,k.GEL+h*.25,-y);for(let i=0;i<6;i++){const o=add(g,new THREE.IcosahedronGeometry(h*(.17+rnd()*.07),1),m.laub);o.position.set(x+(rnd()-.5)*h*.36,k.GEL+h*(.5+rnd()*.32),-(y+(rnd()-.5)*h*.36))}};
baum(17.2,9.4,5);baum(-1.3,-8.7,4.6);baum(18.9,-.6,4.4);
for(let y=b+.7;y<13;y+=.9){const o=add(g,new THREE.IcosahedronGeometry(.62,1),m.laub);o.position.set(c-.6,k.GEL+.45,-y);o.rotation.y=rnd()*6}
for(let x=a+.6;x<c-.6;x+=.9){const o=add(g,new THREE.IcosahedronGeometry(.62,1),m.laub);o.position.set(x,k.GEL+.45,-b-.6);o.rotation.y=rnd()*6}}
// Weg zur Huette und Zaun mit Tor
{const g=G.aussen,s=HAUS.sp,[a,b,c,d]=k.PLOT;for(const w of[s.weg,s.weg2])for(let i=1;i<w.length;i++){const[x,y]=w[i-1],[X,Y]=w[i],o=add(g,new THREE.BoxGeometry(Math.hypot(X-x,Y-y)+.25,.06,s.wegb),m.pflaster);o.position.set((x+X)/2,k.GEL+.01+i*.0006,-(y+Y)/2);o.rotation.y=Math.atan2(Y-y,X-x)}
const z=(x0,y0,x1,y1)=>{const l=Math.hypot(x1-x0,y1-y0),n=Math.round(l/2)||1,q=x0!==x1,t=.015;for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,y=y0+(y1-y0)*i/n;kasten(g,x-.03,y-.03,k.GEL,x+.03,y+.03,k.GEL+s.zaunh+.05,m.rahmen)}for(let i=0;i<5;i++){const h=k.GEL+.06+i*.18;q?kasten(g,x0,y0-t,h,x1,y0+t,h+.025,m.rahmen):kasten(g,x0-t,y0,h,x0+t,y1,h+.025,m.rahmen)}},e=.05;
z(a+e,b+e,c-e,b+e);z(c-e,b+e,c-e,d-e);z(a+e,b+e,a+e,k.GY0-.1);z(a+e,k.T+.1,a+e,d-e);z(s.zufahrt[1]+.1,d-e,s.tor[0],d-e);z(s.tor[0],d-e,s.tor[1],d-e);z(s.tor[1],d-e,c-e,d-e)}
// Ideen in Klammern, mit eigenem Knopf
G.spaeter=new THREE.Group();G.spaeter.visible=false;sc.add(G.spaeter);{const g=G.spaeter,s=HAUS.sp,gb=k.GEL,[a,b,c,d]=s.deck,[p,q,r,t]=s.pool,R=(t-q)/2,oval=o=>{const f=new THREE.Shape();f.absarc(r-R,-(q+R),R+o,-Math.PI/2,Math.PI/2);f.absarc(p+R,-(q+R),R+o,Math.PI/2,Math.PI*1.5);return f};
kasten(g,a,b,gb,c,d,-.02,m.holz);for(const[o,h,f]of[[.18,.0,0xe6e3da],[0,.09,0x3fb4cf]]){const e=add(g,new THREE.ShapeGeometry(oval(o),24),new THREE.MeshStandardMaterial({color:f,roughness:.3}));e.rotation.x=Math.PI/2;e.material.side=THREE.DoubleSide;e.position.y=h}
{const g=G.aussen,[a,b,c,d]=s.schuppen;kasten(g,a,b,gb,c,d,2.05,m.holz);kasten(g,a-.3,b-.15,2.05,c+.15,d+.15,2.18,m.rahmen);kasten(g,a-.02,s.stuer[0],gb+.05,a,s.stuer[1],1.88,m.rahmen)}
{const g=G.aussen,[a,b,c,d]=s.huette;kasten(g,a,b,gb,c,d,2.15,m.holz);kasten(g,a-.2,b-.2,2.15,c+.2,d+.35,2.3,m.rahmen);kasten(g,a+.35,d,0,a+1.95,d+.02,2,m.rahmen);kasten(g,a+.42,d+.01,.08,a+1.88,d+.03,1.93,m.glas);kasten(g,a+2.45,d,.95,c-.35,d+.03,2,m.glas)}
const[A,B_,C,D]=s.anbau,o=new THREE.Mesh(new THREE.BoxGeometry(C-A,3.1,D-B_),new THREE.MeshBasicMaterial({color:0x35d6dd,transparent:true,opacity:.22,depthWrite:false}));o.position.set((A+C)/2+.01,gb+1.55,-(B_+D)/2);g.add(o);const l=new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry),new THREE.LineBasicMaterial({color:0x0c6f75}));l.position.copy(o.position);g.add(l)}
// Planlinien am Boden
{const F={WAND:0xe9eef0,FENSTER:0x35d6dd,TUER:0xf0dc4a,MOEBEL:0x71828d,TREPPE:0xff9d3d,MASS:0x4fd05a,HILFS:0x8fa1ac},by={};
for(const p of blaetter[0].p){if(p.l==='TEXT')continue;const a=by[p.l]??=[];if(p.t==='poly'){const q=p.z?[...p.p,p.p[0]]:p.p;for(let i=1;i<q.length;i++)a.push(q[i-1][0],.02,-q[i-1][1],q[i][0],.02,-q[i][1])}else if(p.t==='dim')p.v?a.push(p.pos,.02,-p.a,p.pos,.02,-p.b,p.pos-.12,.02,-p.a,p.pos+.12,.02,-p.a,p.pos-.12,.02,-p.b,p.pos+.12,.02,-p.b):a.push(p.a,.02,-p.pos,p.b,.02,-p.pos,p.a,.02,-p.pos+.12,p.a,.02,-p.pos-.12,p.b,.02,-p.pos+.12,p.b,.02,-p.pos-.12)}
for(const l in by){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(by[l],3));const o=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:F[l]??0xffffff}));o.userData.n=by[l].length/3;G.plan.add(o)}}
// Licht
const sun=new THREE.DirectionalLight(0xfff0d8,3.1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,far:80});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.target.position.set(5,0,0);
const hemi=new THREE.HemisphereLight(0xdcebf5,0x7d8468,1.7);sc.add(sun,sun.target,hemi);
const lampen=[[2.5,2.2,2.2],[6.5,2.2,2.2],[6.5,6,2.2],[2,2.2,5],[7.6,2.2,5],[6.5,8.1,2.3]].map(([x,y,z])=>{const l=new THREE.PointLight(0xffb866,0,9,1.6);l.position.set(x,z,-y);sc.add(l);return l});
// Aufbau: Baufortschritt t von 0 bis 100
const st={t:100,dach:false,og:false,abend:false,seite:0},ease=x=>1-(1-Math.min(1,Math.max(0,x)))**3,teil=(a,b)=>ease((st.t-a)/(b-a));
const hoch=(g,a,b,z=-.25)=>{const s=teil(a,b);g.visible=st.t>a;g.scale.y=Math.max(s,.001);g.position.y=z*(1-s)};
const NAMEN=[[18,'Grundriss zeichnen'],[36,'Erdgeschoss'],[46,'Garage'],[64,'Decke und Dachgeschoss'],[82,'Dach'],[99.9,'Garten und Einrichtung'],[101,'Fertiges Haus']];
const grau=new THREE.Color(0xe4e6e6);const TM=[m.dach,m.holz,m.diele,m.gras,m.pflaster];
const bau=()=>{const p=st.t/18;G.plan.visible=st.t<84;G.plan.children.forEach((o,i)=>{const f=Math.min(1,Math.max(0,p*1.6-i*.08));o.geometry.setDrawRange(0,2*Math.floor(o.userData.n*f/2))});
 hoch(G.eg,18,36);hoch(G.garage,36,44);G.gdach.visible=st.t>44&&!st.og;G.gdach.position.y=4*(1-teil(44,50));hoch(G.dg,48,64,k.H);const d=teil(66,82);G.dach.visible=st.t>66&&!st.dach&&!st.og;G.dach.position.y=9*(1-d);
 if(st.og)G.dg.visible=false;G.aussen.visible=st.t>84;G.spaeter.visible=st.t>99&&!!st.sp;G.mEG.visible=st.t>84;G.mDG.visible=st.t>84&&!st.og;const f=teil(84,96);G.aussen.position.y=-2*(1-f)-.0;
 const ab=st.abend&&st.t>90;sun.intensity=ab?.35:3.1;sun.color.set(ab?0x8fb0ff:0xfff0d8);hemi.intensity=ab?.5:1.7;lampen.forEach(l=>l.intensity=ab?14:0);m.glas.emissiveIntensity=ab?.9:0;
 const c=new THREE.Color(ab?0x131c2b:0x1b252d);if(!ab)c.lerp(new THREE.Color(0xbfd4df),f);sc.background=c;ren.toneMappingExposure=ab?1:.82;
 $('stand').textContent=NAMEN.find(q=>st.t<q[0])[1];$('stand').style.color=f>.5&&!ab?'#0c3a40':'';$('zeit').value=st.t;dirty=true};
let dirty=true,sicht=true,fahrt=null;const POS=[[[-7.5,6.2,-23],[4,2.1,-3.8]],[[18.5,6.4,16.5],[4.4,2.2,-3.6]],[[27,15,25],[8.5,.5,1.5]]];
const kamera=(i,x=0)=>{const[p,z]=POS[i],s=Math.max(1,1.5/cam.aspect);cam.position.set(...z).add(new THREE.Vector3(...p).sub(new THREE.Vector3(...z)).multiplyScalar(s));ctl.target.set(...z);sun.position.set(i?16:-9,17,i?14:-19);dirty=true};
const gr=()=>{const w=el.clientWidth,h=el.clientHeight;ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();dirty=true};
gr();kamera(0);bau();const ro=new ResizeObserver(gr);ro.observe(el);const io=new IntersectionObserver(e=>sicht=e[0].isIntersecting);io.observe(el);ctl.addEventListener('change',()=>dirty=true);
let play=false,last=0;const knopf=()=>$('play').textContent=play?'Anhalten':'Aufbau abspielen';
const loop=t=>{requestAnimationFrame(loop);if(!sicht)return;const dt=Math.min(.05,(t-last)/1000);last=t;ctl.update();if(play){st.t=Math.min(100,st.t+dt*100/16);if(st.t>=100){play=false;knopf()}bau()}if(dirty){dirty=false;ren.render(sc,cam)}};requestAnimationFrame(loop);
$('play').onclick=()=>{play=!play;if(play&&st.t>=100)st.t=0;st.dach=st.og=false;$('dach').ariaPressed=$('og').ariaPressed='false';knopf();bau()};
$('zeit').oninput=e=>{play=false;knopf();st.t=+e.target.value;bau()};
const oben=()=>{const z=ctl.target;cam.position.set(z.x-2,Math.max(1,1.5/cam.aspect)*17,z.z+(st.seite?11:-11))};
for(const i of['dach','og','abend'])$(i).onclick=()=>{st[i]=!st[i];if(i==='dach')st.og=false;if(i==='og')st.dach=false;play=false;knopf();if(st.t<100)st.t=100;for(const j of['dach','og','abend'])$(j).ariaPressed=st[j];if(i!=='abend')st[i]?oben():kamera(st.seite);bau()};
$('spaeter').onclick=()=>{st.sp=!st.sp;$('spaeter').ariaPressed=st.sp;if(st.t<100)st.t=100;play=false;knopf();if(!st.dach&&!st.og){if(st.sp){st.seite=1;$('seite').textContent='Straßenseite'}kamera(st.sp?2:st.seite)}bau()};
$('seite').onclick=()=>{st.seite=1-st.seite;$('seite').textContent=st.seite?'Straßenseite':'Gartenseite';kamera(st.seite);if(st.dach||st.og)oben()};
window.HAUS3D={st,bau,bereit:true};
}catch(err){console.error(err);$('stand').textContent='Das 3D-Modell braucht WebGL und kann in diesem Browser nicht gezeigt werden. Die Pläne stehen darunter.'}
