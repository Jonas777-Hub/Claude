
import { parsePlanPdf, pdfLines } from './parser.js';
const LS_KEY = 'einsatzplan_v2';
let DAYS = [], CAL = {}, KWS = [];
const BEREICHE = ['Pult','Klemmkasten','Aufbau','Verdrahtung','Support','Büro','Maschinenpark'];
const BCOL = {'Pult':'#6366f1','Klemmkasten':'#06b6d4','Aufbau':'#f59e0b','Verdrahtung':'#ec4899','Support':'#a855f7','Büro':'#84cc16','Maschinenpark':'#0d9488','Eigenes Personal':'#3b6cff'};
let FIRMEN = [];
const FPAL = ['#14b8a6','#3b6cff','#f59e0b','#8b5cf6','#ec4899','#0ea5e9','#84cc16','#ef4444','#a16207','#d946ef','#64748b','#f97316'];
const firmColor = f => { const i=FIRMEN.indexOf(f); return i>=0 ? FPAL[i%FPAL.length] : FPAL[Math.abs([...String(f)].reduce((h,c)=>h*31+c.charCodeAt(0)|0,7))%FPAL.length]; };
const FCOL = new Proxy({}, {get:(_,k)=>firmColor(k)});
const ST = {
  X:{n:'Anwesend / Einsatz',sh:'●'},
  U:{n:'Urlaub',sh:'U'},
  AB:{n:'Abwesend (AB allgemein)',sh:'AB'},
  UU:{n:'Unbezahlter Urlaub (UUZ)',sh:'UU'},
  TZ:{n:'T-ZUG-Urlaub (TFR)',sh:'TZ'},
  ZA:{n:'Zeitausgleich (ZK/FZA)',sh:'ZA'},
  K:{n:'Krank / AU',sh:'K'},
  S:{n:'Schulung',sh:'S'},
};
const ABSENCE = ['U','UU','TZ','AB','ZA','K'];
const FREE = ['U','UU','TZ','AB','ZA'];   // frei ohne krank
const ABS_S = {U:'Urlaub',UU:'unbez. Urlaub',TZ:'T-ZUG',AB:'abwesend',ZA:'Zeitausgl.',K:'krank'};
const WD = ['Mo','Di','Mi','Do','Fr','Sa','So'];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.8,.2,1)';

/* ---------- date helpers ---------- */
const dObj = s => { const [y,m,d]=s.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)); };
const wdIdx = s => (dObj(s).getUTCDay()+6)%7;
function isoWeek(s){ const d=dObj(s); const t=new Date(d); t.setUTCDate(d.getUTCDate()+3-((d.getUTCDay()+6)%7)); const w1=new Date(Date.UTC(t.getUTCFullYear(),0,4)); return 1+Math.round(((t-w1)/864e5-3+((w1.getUTCDay()+6)%7))/7); }
const fmt = s => { const d=dObj(s); return String(d.getUTCDate()).padStart(2,'0')+'.'+String(d.getUTCMonth()+1).padStart(2,'0')+'.'; };
const fmtY = s => fmt(s)+dObj(s).getUTCFullYear();
const isWE = s => wdIdx(s)>=5;
const isHol = s => CAL[s]==='feiertag';
/* 24.12. und 31.12.: Betrieb geschlossen – eigenes Personal ½ Tag Urlaub, Externe bleiben daheim */
const isClosed = s => /-12-(24|31)$/.test(s) && !isWE(s) && !isHol(s);
const isWorkday = s => !isWE(s) && !isHol(s) && !isClosed(s);
const countDay = s => isWorkday(s) || isClosed(s);
const CLOSED_TXT='Betrieb geschlossen – alle daheim';
/* Eigenes Personal = Firma(en) der Teamsprecher – dort kostet ein geschlossener Tag ½ Urlaubstag */
const ownFirms=()=>new Set((state?.people||[]).filter(p=>p.ts&&!p.ex).map(p=>p.firma));
const isOwn=(p,of=ownFirms())=>of.has(p.firma);
/* geschlossener Tag beim eigenen Personal: automatisch ½ Urlaub, außer es ist etwas anderes eingetragen (z. B. krank) */
const closedHalf=(p,d,own)=>own&&isClosed(d)&&(()=>{ const x=dayOf(p,d); return !x||x.s==='U'||x.s==='X'; })();
const daysOfKW = kw => DAYS.filter(d=>isoWeek(d)===kw);

/* ---------- state ---------- */
// Alle Daten bleiben ausschließlich im Browser (localStorage) – nichts wird hochgeladen.
// Umbenennung Beschriftung -> Support: gespeicherte Daten einmalig umstellen
(function renameBer(){ const re=/\bBeschriftung\b/g;
  for(const k of ['','_ui','_roster','_pending','_print','_prog','_min','_cab','_look']){ try{ const v=localStorage.getItem(LS_KEY+k); if(v&&re.test(v)){ re.lastIndex=0; localStorage.setItem(LS_KEY+k,v.replace(re,'Support')); } re.lastIndex=0; }catch(e){} } })();
let state = load();
function load(){
  try{ const s=JSON.parse(localStorage.getItem(LS_KEY)); if(s && s.people && s.data) return s; }catch(e){}
  return null;
}
function persist(){ try{ localStorage.setItem(LS_KEY,JSON.stringify(state)); }catch(e){ toast('Speichern im Browser fehlgeschlagen'); } }
function save(msg){ state.edits=(state.edits||0)+1; state.changed=new Date().toISOString(); persist(); if(msg) toast(msg); renderAll(); refreshSheet(); }
/* TFR (tariflicher Urlaub) war früher Zeitausgleich → jetzt eigener Status T-ZUG-Urlaub */
function migTFR(){ const fix=l=>(l||[]).forEach(p=>Object.values(p.days||{}).forEach(x=>{ if(x&&x.s==='ZA'&&/TFR/.test(x.t||'')){ x.s='TZ'; x.t='T-ZUG-Urlaub'; } }));
  fix(state.people); if(state.orig&&Array.isArray(state.orig.people)) fix(state.orig.people); else if(Array.isArray(state.orig)) fix(state.orig); }
function applyData(){
  migTFR();
  DAYS = state.data.days; CAL = state.data.cal || {};
  KWS = [...new Set(DAYS.map(isoWeek))];
  const seen=[]; state.people.forEach(p=>{ if(!seen.includes(p.firma)) seen.push(p.firma); });
  FIRMEN = seen.sort((a,b)=>a.localeCompare(b,'de'));
  if(!F.kw.size&&!F.pp.size){ try{ const u=JSON.parse(localStorage.getItem(LS_KEY+'_ui'))||{}; (u.kw||[]).forEach(k=>F.kw.add(k)); (u.pp||[]).forEach(k=>F.pp.add(k)); }catch(e){} }
  { const ks=new Set(state.people.map(pkey)); F.pp=new Set([...F.pp].filter(k=>ks.has(k))); }
  F.kw = new Set([...F.kw].filter(k=>KWS.includes(k)));
  F.firma = new Set([...F.firma].filter(f=>FIRMEN.includes(f)));
  filtersBuilt=false; ['fFirma','fBereich','fKW','fStatus'].forEach(id=>document.getElementById(id).innerHTML='');
  const a=DAYS[0], b=DAYS.at(-1);
  document.getElementById('ttlRange').textContent=`KW ${isoWeek(a)} – KW ${isoWeek(b)}`;
  document.title='Einsatzplan';   // fester Name – so heißt auch das Lesezeichen in der Favoritenleiste
  document.getElementById('dateRange').textContent=`${fmtY(a)} – ${fmtY(b)}`;
  document.getElementById('stand').textContent=state.data.stand||'–';
  document.getElementById('srcName').textContent=state.data.source||'PDF';
}
const F = {q:'', firma:new Set(), bereich:new Set(), kw:new Set(), status:'', pp:new Set()};
const pkey=p=>`${p.nach}, ${p.vor}`;
function saveUI(){ try{ localStorage.setItem(LS_KEY+'_ui',JSON.stringify({kw:[...F.kw],pp:[...F.pp]})); }catch(e){} }
let filtersBuilt=false;

/* ---------- helpers ---------- */
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fullName = p => p.nach+', '+p.vor;
const initials = p => ((p.vor||' ')[0]+(p.nach||' ')[0]).toUpperCase();
const selDays = () => F.kw.size ? DAYS.filter(d=>F.kw.has(isoWeek(d))) : DAYS;
const dayOf = (p,d) => p.days[d] || null;
function present(p,d){ if(isClosed(d)) return 0; const x=dayOf(p,d); if(!x) return 0; if(x.s==='X'||x.s==='S') return 1; if(x.h) return 0.5; return 0; }
// Nächster Urlaub ab heute (bzw. aktueller Urlaub): {from,to,in,now}
const todayISO=()=>{ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
function nextVacation(p){
  const t=todayISO(); const ds=DAYS.filter(d=>d>=t); const isU=d=>['U','UU','TZ','AB'].includes(dayOf(p,d)?.s);
  const i=ds.findIndex(isU); if(i<0) return null;
  let j=i; for(let k=i+1;k<ds.length;k++){ if(isU(ds[k])) j=k; else if(isWorkday(ds[k])) break; }
  // Urlaub, der schon vor heute begonnen hat?
  let from=ds[i]; if(i===0||!ds.slice(0,i).some(isWorkday)){ for(let k=DAYS.indexOf(ds[i])-1;k>=0;k--){ const d=DAYS[k]; if(isU(d)) from=d; else if(isWorkday(d)) break; } }
  const n=Math.round((dObj(ds[i])-dObj(t))/864e5);
  return {from, start:ds[i], to:ds[j], in:n, now:ds[i]===t||from<t, ab:dayOf(p,ds[i]).s==='AB'};
}
function vacBadge(p,long){
  const v=nextVacation(p); if(!v) return long?'<span class="badge nu none">kein Urlaub geplant</span>':'';
  const bis=`${WD[wdIdx(v.to)]} ${fmt(v.to)}`;
  const art=v.ab?'abwesend (AB)':'Urlaub';
  if(v.now) return `<span class="badge nu now" data-tip="${v.ab?'Abwesend':'Im Urlaub'} bis ${bis}">🌴 ${v.ab?'abwesend':'im Urlaub'}${long?' bis '+bis:''}</span>`;
  const txt=v.in===1?'morgen':`in ${v.in} T`;
  return `<span class="badge nu ${v.in<=7?'soon':''}" data-tip="Nächster ${art==='Urlaub'?'Urlaub':'freier Zeitraum – '+art}: ${WD[wdIdx(v.start)]} ${fmt(v.start)} – ${bis} (in ${v.in} Tag${v.in===1?'':'en'})">✈ ${long?'Urlaub ':''}${txt}${long?` · ab ${WD[wdIdx(v.start)]} ${fmt(v.start)}`:''}</span>`;
}
function absDays(p,days,types){ let n=0; for(const d of days){ if(!countDay(d)) continue; const x=dayOf(p,d); if(x && types.includes(x.s)) n+= x.h?0.5:1; } return n; }
function matches(p){
  if(F.q){ const q=F.q.toLowerCase(); if(!(fullName(p).toLowerCase().includes(q) || (p.vor+' '+p.nach).toLowerCase().includes(q) || String(p.pnr).includes(q))) return false; }
  if(F.firma.size && !F.firma.has(p.firma)) return false;
  if(F.bereich.size && !F.bereich.has(p.bereich)) return false;
  if(F.pp.size && !F.pp.has(pkey(p))) return false;
  if(F.status){
    const days=selDays();
    if((F.status==='urlaub'||F.status==='plan') && !days.some(d=>{const x=dayOf(p,d);return x&&ABSENCE.includes(x.s)&&x.s!=='K';})) return false;
    if(F.status==='da' && !days.some(d=>present(p,d)>0)) return false;
    if(F.status==='nichtda' && days.filter(isWorkday).some(d=>present(p,d)>0)) return false;
  }
  return true;
}
const visible = () => state.people.filter(p=>!p.ex && matches(p));
const active = () => state.people.filter(p=>!p.ex);
const closedFor=(p,d)=>{ if(!isClosed(d)) return false; const x=dayOf(p,d); return !x||x.s==='X'||x.s==='S'; };
const dayTip=(p,d)=>{ const x=dayOf(p,d); if(closedFor(p,d)) return CLOSED_TXT; const t=x?(x.t||ST[x.s].n):(isHol(d)?'Feiertag':isWE(d)?'Wochenende':'nicht geplant'); return isClosed(d)?t+' · Betrieb geschlossen':t; };
function cellClass(p,d){ if(closedFor(p,d)) return 'cl'; const x=dayOf(p,d); if(x) return 's-'+x.s+(x.h?' half':''); if(isHol(d)) return 'hol'; if(isWE(d)) return 'we'; return ''; }
function cellText(p,d){ if(closedFor(p,d)) return 'zu'; const x=dayOf(p,d); if(!x) return isHol(d)?'F':''; if(x.h) return '½'; return ST[x.s].sh; }
function sortPeople(a){ return a.sort((x,y)=>FIRMEN.indexOf(x.firma)-FIRMEN.indexOf(y.firma) || x.nach.localeCompare(y.nach,'de') || x.vor.localeCompare(y.vor,'de')); }
const rank = p => (p.ts?4:0)+(p.tl?2:0)+(p.etl?1:0);
const fmtN = n => (Math.round(n*10)/10)%1 ? (Math.round(n*10)/10).toFixed(1).replace('.',',') : String(Math.round(n));

/* ---------- motion helpers ---------- */
function flipCapture(root){ const m=new Map(); root.querySelectorAll('[data-key]').forEach(el=>m.set(el.dataset.key,el.getBoundingClientRect())); return m; }
function flipPlay(root,prev,stagger){
  if(RM) return; let i=0;
  root.querySelectorAll('[data-key]').forEach(el=>{
    const a=prev.get(el.dataset.key), b=el.getBoundingClientRect();
    if(a){ const dx=a.left-b.left, dy=a.top-b.top; if(Math.abs(dx)>1||Math.abs(dy)>1) el.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:550,easing:'cubic-bezier(.22,1,.36,1)'}); }
    else el.animate([{opacity:0,transform:'translateY(12px) scale(.96)'},{opacity:1,transform:'none'}],{duration:450,easing:EASE,delay:stagger?Math.min(i++*14,420):0,fill:'backwards'});
  });
}
function countTo(el,to,dec=0,suffix=''){
  const from=parseFloat(el.dataset.v||'0'); el.dataset.v=to;
  const f=v=>(dec?v.toFixed(dec):Math.round(v).toString()).replace('.',',')+suffix;
  if(RM||from===to){ el.textContent=f(to); return; }
  const t0=performance.now(), dur=900;
  const step=t=>{ const k=Math.min(1,(t-t0)/dur), e=1-Math.pow(1-k,4); el.textContent=f(from+(to-from)*e); if(k<1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function enter(el,{y=14,dur=500,delay=0}={}){ if(RM||!el) return; el.animate([{opacity:0,transform:`translateY(${y}px)`,filter:'blur(4px)'},{opacity:1,transform:'none',filter:'blur(0)'}],{duration:dur,delay,easing:EASE,fill:'backwards'}); }

/* ---------- moderne Übergänge ---------- */
const NOM=()=>RM||document.documentElement.classList.contains('nomotion');
const SPRING='cubic-bezier(.22,1,.36,1)';
/* Karte → Detailfenster: ein „Geist“ wächst von der angetippten Karte zum Fenster (und beim Schließen zurück) */
function morph(fromR,toR,{dur=520,back=false,r1=14,r2=22}={}){
  const g=document.createElement('div'); g.className='morph';
  Object.assign(g.style,{left:toR.left+'px',top:toR.top+'px',width:toR.width+'px',height:toR.height+'px'});
  document.body.append(g);
  const sx=Math.max(.02,fromR.width/toR.width), sy=Math.max(.02,fromR.height/toR.height);
  const A={transform:`translate(${fromR.left-toR.left}px,${fromR.top-toR.top}px) scale(${sx},${sy})`,borderRadius:`${r1/sx}px / ${r1/sy}px`,opacity:.85};
  const B={transform:'none',borderRadius:r2+'px',opacity:1};
  const an=g.animate(back?[B,{...A,opacity:0}]:[A,B],{duration:dur,easing:back?'cubic-bezier(.4,0,.2,1)':SPRING,fill:'forwards'});
  an.onfinish=()=>g.remove(); return an;
}
const okRect=r=>r&&r.width>4&&r.height>4&&r.bottom>0&&r.top<innerHeight;
/* Einblenden beim Scrollen: .sr-Elemente gleiten weich ins Bild, Balken wachsen, Zahlen zählen hoch */
const srIO=('IntersectionObserver' in window)?new IntersectionObserver(es=>es.forEach(e=>{ if(!e.isIntersecting) return; srIO.unobserve(e.target); srIn(e.target); }),{rootMargin:'0px 0px -6% 0px',threshold:.06}):null;
function srIn(el,quiet){ el.style.setProperty('--srd',quiet?'0ms':((+el.dataset.sri||0)*70)+'ms'); el.classList.add('in');
  el.querySelectorAll('[data-count]').forEach(c=>{ const to=parseFloat(c.dataset.count); if(quiet||NOM()){ c.dataset.v=to; c.textContent=fmtN(to); return; } c.dataset.v=0; countTo(c,to,Math.round(to*10)%10?1:0); }); }
function reveal(root,quiet){ if(!root) return; const l=[...root.querySelectorAll('.sr:not(.in)')]; if(root.classList?.contains('sr')&&!root.classList.contains('in')) l.unshift(root);
  if(quiet||!srIO||NOM()){ l.forEach(el=>srIn(el,true)); return; } let i=0; l.forEach(el=>{ el.dataset.sri=Math.min(i++,6); srIO.observe(el); }); }
/* Knöpfe geben beim Drücken federnd nach */
document.addEventListener('pointerdown',e=>{ if(NOM()) return; const b=e.target.closest('button,.chip,.gbtn,.btn,.lnk,label.btn,.tile[data-open],.td-p,.fpill'); if(!b||b.disabled) return;
  b.animate([{scale:1},{scale:.94,offset:.35},{scale:1}],{duration:380,easing:'cubic-bezier(.34,1.56,.64,1)'}); },{passive:true});

/* ---------- filters ---------- */
function chipEl(group,value,label,extra=''){ const b=document.createElement('button'); b.className='chip'; b.dataset.g=group; b.dataset.val=value; b.innerHTML=extra+esc(label)+'<span class="n"></span>'; b.onclick=()=>onChip(group,value); return b; }
function onChip(g,v){
  if(g==='status'){ F.status=v; }
  else { const set=F[g]; if(v==='__all') set.clear(); else { const val=g==='kw'?Number(v):v; set.has(val)?set.delete(val):set.add(val); } }
  if(g==='kw') saveUI();
  renderAll({anim:true});
}
function buildFilters(){
  const ff=document.getElementById('fFirma'); ff.append(chipEl('firma','__all','Alle'));
  FIRMEN.forEach(f=>ff.append(chipEl('firma',f,f,`<span class="dot" style="background:${FCOL[f]}"></span>`)));
  const fb=document.getElementById('fBereich'); fb.append(chipEl('bereich','__all','Alle'));
  BEREICHE.forEach(b=>fb.append(chipEl('bereich',b,b,`<span class="dot" style="background:${BCOL[b]}"></span>`)));
  const fk=document.getElementById('fKW'); fk.append(chipEl('kw','__all','Alle'));
  KWS.forEach(k=>{const ds=daysOfKW(k); fk.append(chipEl('kw',k,`KW ${k} · ${fmt(ds[0])}–${fmt(ds.at(-1))}`));});
  const fs=document.getElementById('fStatus');
  [['','Alle'],['urlaub','hat Urlaub/Abwesenheit'],['da','ist anwesend'],['nichtda','komplett abwesend'],['plan','📅 Planung']].forEach(([v,l])=>fs.append(chipEl('status',v,l)));
  filtersBuilt=true;
}
function syncFilters(){
  if(!filtersBuilt) buildFilters();
  document.querySelectorAll('.filters .chip[data-g]').forEach(c=>{
    const g=c.dataset.g, v=c.dataset.val; let on, n='';
    if(g==='status') on=F.status===v;
    else if(v==='__all') on=!F[g].size;
    else on=F[g].has(g==='kw'?Number(v):v);
    if(g==='firma'&&v!=='__all') n=active().filter(p=>p.firma===v).length;
    if(g==='bereich'&&v!=='__all') n=active().filter(p=>p.bereich===v).length;
    c.classList.toggle('on',on); c.querySelector('.n').textContent=n===''?'':' '+n;
  });
  renderPPChips();
}
function renderPPChips(){
  const el=document.getElementById('fPP'); if(!el) return;
  const sel=state.people.filter(p=>F.pp.has(pkey(p)));
  el.innerHTML=`<button class="chip ${F.pp.size?'':'on'}" data-pp="__all">Alle</button>`
    +sel.map(p=>`<button class="chip on ppc" data-pp="${esc(pkey(p))}" data-tip="Aus dem Filter entfernen"><span class="dot" style="background:${FCOL[p.firma]}"></span>${esc(fullName(p))}<span class="x">✕</span></button>`).join('')
    +`<button class="chip ppadd" data-pick>＋ ${F.pp.size?'Weitere':'Mitarbeiter'} auswählen</button>`;
  el.querySelectorAll('[data-pp]').forEach(b=>b.onclick=()=>{ const k=b.dataset.pp; if(k==='__all') F.pp.clear(); else F.pp.delete(k); saveUI(); renderAll({anim:true}); refreshSheet(); });
}
function pickView(){
  return {key:'pick',title:'Mitarbeiter filtern',short:'Filter',icon:'☑',color:'var(--accent)',sub:'Nur die angehakten Mitarbeiter werden in Kalender, Bereichen und Firmen angezeigt',
    render:body=>{
      const q0=body.querySelector('#pkQ')?.value||'';
      const ppl=sortPeople(active());
      const qk=['ts','Teamsprecher'],ql=['tl','Teamleiter'];
      body.innerHTML=`<div class="pk-top"><div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="pkQ" placeholder="Name suchen …"></div>
        <div class="pk-q"><button class="chip" data-pq="ts">Alle Teamsprecher</button><button class="chip" data-pq="tl">Alle Teamleiter</button><button class="chip" data-pq="shown">Alle Treffer anhaken</button><button class="chip" data-pq="none">Auswahl leeren</button></div>
        <div class="note" id="pkN"></div></div>`
        +FIRMEN.map(f=>{ const fp=ppl.filter(p=>p.firma===f); if(!fp.length) return '';
          return `<section class="sec2 pk-sec" data-f="${esc(f)}"><div class="sec2-h"><h3><span class="dot" style="background:${FCOL[f]}"></span>${esc(f)} <span class="note">${fp.length}</span></h3><button class="btn small" data-pf="${esc(f)}">Ganze Firma</button></div>
          ${fp.map(p=>`<label class="pk-row" data-n="${esc((fullName(p)+' '+p.vor+' '+p.nach+' '+p.pnr+' '+(p.bereich||'')).toLowerCase())}"><input type="checkbox" value="${esc(pkey(p))}" ${F.pp.has(pkey(p))?'checked':''}><span class="pk-nm">${esc(fullName(p))}</span><span class="note">${esc(p.bereich||'')}${p.ts?' · Teamsprecher':''}${p.tl?' · Teamleiter':''}</span></label>`).join('')}</section>`; }).join('');
      const qi=body.querySelector('#pkQ'); qi.value=q0;
      const upd=()=>{ body.querySelector('#pkN').textContent=F.pp.size?`${F.pp.size} ausgewählt`:'Keiner ausgewählt – es werden alle angezeigt'; };
      const filt=()=>{ const q=qi.value.trim().toLowerCase(); body.querySelectorAll('.pk-row').forEach(r=>r.hidden=!!q&&!r.dataset.n.includes(q)); body.querySelectorAll('.pk-sec').forEach(s=>s.hidden=![...s.querySelectorAll('.pk-row')].some(r=>!r.hidden)); };
      const apply=()=>{ body.querySelectorAll('.pk-row input').forEach(i=>i.checked=F.pp.has(i.value)); saveUI(); upd(); renderAll(); };
      qi.oninput=filt; filt(); upd();
      body.querySelectorAll('.pk-row input').forEach(i=>i.onchange=()=>{ i.checked?F.pp.add(i.value):F.pp.delete(i.value); apply(); });
      body.querySelectorAll('[data-pf]').forEach(b=>b.onclick=()=>{ const fp=ppl.filter(p=>p.firma===b.dataset.pf).map(pkey); const all=fp.every(k=>F.pp.has(k)); fp.forEach(k=>all?F.pp.delete(k):F.pp.add(k)); apply(); });
      body.querySelectorAll('[data-pq]').forEach(b=>b.onclick=()=>{ const t=b.dataset.pq;
        if(t==='none') F.pp.clear();
        else if(t==='shown') body.querySelectorAll('.pk-row:not([hidden]) input').forEach(i=>F.pp.add(i.value));
        else ppl.filter(p=>p[t]).forEach(p=>F.pp.add(pkey(p)));
        apply(); });
    }};
}
document.addEventListener('click',e=>{ if(e.target.closest('[data-pick]')){ e.preventDefault(); openSheet(pickView()); } });
function legendHTML(){
  return Object.entries(ST).map(([k,v])=>`<span class="lg" data-open="status:${k}" tabindex="0" data-tip="Antippen: alle mit „${v.n}“"><i class="sw s-${k}"></i>${v.n}</span>`).join('')+
    `<span><i class="sw half s-U"></i>½ Tag</span><span><i class="sw hol"></i>Feiertag</span><span data-tip="24.12. und 31.12.: niemand arbeitet – Externe daheim, eigenes Personal ½ Tag Urlaub"><i class="sw cl"></i>Betrieb geschlossen</span><span><i class="sw" style="background:var(--brbg)"></i>Brückentag</span>`;
}

/* ---------- KPIs ---------- */
function renderKPIs(){
  const vis=visible(), days=selDays(), wd=days.filter(isWorkday);
  const exF=state.people.filter(p=>p.ex&&matches(p)).length;
  countTo(document.getElementById('kPeople'),vis.length+exF);
  document.getElementById('kPeopleH').textContent=`${new Set(vis.map(p=>p.firma)).size} Firmen`+(exF?` · ${exF} nicht berücksichtigt`:'');
  const ring=document.getElementById('kRing'); ring.style.strokeDashoffset=150.8*(1-(active().length?vis.length/active().length:0));
  const per=wd.map(d=>vis.reduce((t,p)=>t+present(p,d),0));
  const avg=per.length?per.reduce((a,b)=>a+b,0)/per.length:0;
  countTo(document.getElementById('kAvg'),Math.round(avg*10)/10,1);
  const sp=document.getElementById('kSpark'); const mx=Math.max(1,...per);
  if(sp.children.length!==per.length){ sp.innerHTML=per.map(()=>'<i style="height:0"></i>').join(''); sp.offsetHeight; }
  [...sp.children].forEach((el,i)=>{ el.style.height=Math.max(2,per[i]/mx*44)+'px'; el.dataset.tip=`${WD[wdIdx(wd[i])]} ${fmt(wd[i])}: ${fmtN(per[i])} anwesend`; el.dataset.open='day:'+wd[i]; });
  countTo(document.getElementById('kFree'),vis.reduce((s,p)=>s+absDays(p,days,FREE),0),0);
  countTo(document.getElementById('kDays'),wd.length);
  const kws=[...new Set(days.map(isoWeek))];
  document.getElementById('kDaysH').textContent=`Arbeitstage · KW ${kws.join(', ')}`;
}

/* ---------- board ---------- */
function renderBoard(anim){
  const board=document.getElementById('board');
  const prev=flipCapture(board);
  board.innerHTML='';
  const vis=visible(); const days=selDays(); const wdays=days.filter(isWorkday);
  const refD=wdays.find(d=>d>=todayISO())||wdays[0]||todayISO(); const refL=refD===todayISO()?'heute':`am ${WD[wdIdx(refD)]} ${fmt(refD)}`;
  const bs = F.bereich.size ? BEREICHE.filter(b=>F.bereich.has(b)) : BEREICHE;
  board.style.gridTemplateColumns=`repeat(${bs.length},minmax(180px,1fr))`; board.style.setProperty('--cols',bs.length);
  bs.forEach((b,ci)=>{
    const ppl=sortPeople(vis.filter(p=>p.bereich===b)).sort((x,y)=>rank(y)-rank(x));
    const tls=ppl.filter(p=>p.ts||p.tl);
    // Teamleiter heute weg → Ersatz-Teamleiter nach oben
    const tlOff=p=>p.tl&&present(p,refD)===0, tlAll=ppl.filter(p=>p.tl);
    if(tlAll.length&&tlAll.every(tlOff)) tls.push(...ppl.filter(p=>p.etl&&!p.tl));
    const col=document.createElement('div'); col.className='col'; col.dataset.b=b; col.style.setProperty('--bc',BCOL[b]);
    const byF={}; ppl.forEach(p=>byF[p.firma]=(byF[p.firma]||0)+1);
    const avg = wdays.length ? (wdays.reduce((s,d)=>s+ppl.reduce((t,p)=>t+present(p,d),0),0)/wdays.length) : 0;
    const pct = ppl.length? Math.round(avg/ppl.length*100):0;
    const wl=F.kw.size?'KW '+[...F.kw].join(', '):'alle Wochen';
    col.innerHTML=`<div class="colhead"><h3>${esc(b)}<span class="cnt">${ppl.length}</span></h3>
      <div class="avail big" data-tip="Ø ${fmtN(avg)} von ${ppl.length} anwesend pro Arbeitstag (${wl})"><div class="pv"><b>${ppl.length?pct+' %':'–'}</b><span>anwesend<br><small>${wl} · Ø ${fmtN(avg)}/${ppl.length}</small></span></div><div class="bar"><i style="width:0"></i></div></div>
      <div class="firms">${Object.entries(byF).map(([f,n])=>`<span class="fpill" ${OPEN('firm',f)} data-tip="${esc(f)}: ${n} in ${esc(b)} – antippen für Details"><span class="dot" style="background:${FCOL[f]||'#999'}"></span>${esc(f)} <b>${n}</b></span>`).join('')||'<span class="note">niemand</span>'}</div>
      ${minBadge(b,wdays)}
      ${tls.length?`<div class="tlh">${tls.map(p=>{ const off=(p.tl||p.etl)&&present(p,refD)===0; const x=dayOf(p,refD); const why=off?(x&&ST[x.s]?ST[x.s].n:'nicht da'):''; const whyS=off?({U:'Urlaub',UU:'unbez.',TZ:'T-ZUG',AB:'abw.',ZA:'ZA',K:'krank'}[x&&x.s]||'weg'):'';
        const tip=p.ts?'Teamsprecher (eigenes Personal)':p.tl?(off?`Teamleiter – ${refL} weg (${why}), Ersatz übernimmt`:'Teamleiter (Externe)'):(off?`Ersatz-Teamleiter – ${refL} auch weg (${why})!`:`Ersatz-Teamleiter – vertritt ${refL}`);
        return `<span class="tlchip${p.ts?' ts':''}${p.etl&&!p.tl?' etl':''}${off?' off':''}" ${OPEN('person',p.id)} data-tip="${esc(tip)}"><svg viewBox="0 0 24 24"><path d="${p.ts?'M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z':'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z'}"/></svg><span class="tln">${esc(fullName(p))}</span>${p.etl&&!p.tl&&!off?'<small>Vertretung</small>':''}${off?`<small>${esc(whyS)}</small>`:''}</span>`; }).join('')}</div>`:''}
      </div><div class="cards"></div>`;
    col.querySelector('.colhead').dataset.open='bereich:'+encodeURIComponent(b); col.querySelector('.colhead').tabIndex=0;
    const cards=col.querySelector('.cards');
    if(!ppl.length) cards.innerHTML='<div class="empty">Hierher ziehen</div>';
    for(const p of ppl){
      const c=document.createElement('div'); c.className='card'+(p.ts?' ts':p.tl?' tl':''); c.draggable=true; c.dataset.key=p.id; c.dataset.open='person:'+encodeURIComponent(p.id); c.tabIndex=0; c.style.setProperty('--fc',FCOL[p.firma]||'#999');
      const u=absDays(p,days,FREE), k=absDays(p,days,['K']);
      c.innerHTML=`<div class="top">${avatarHTML(p)}<span class="nm">${esc(fullName(p))}</span>${p.ts?'<span class="badge tsb">Teamsprecher</span>':''}${p.tl?'<span class="badge tlb">Teamleiter</span>':''}${p.etl&&!p.tl?'<span class="badge etlb">Ersatz-TL</span>':''}${vacBadge(p)}${u?`<span class="badge s-U">${fmtN(u)} T frei</span>`:''}${k?`<span class="badge s-K">${fmtN(k)} T krank</span>`:''}</div>
        <div class="fm">${esc(p.firma)} · ${esc(p.pnr)}</div>
        <div class="strip">${days.map(d=>`<i class="${cellClass(p,d)}" data-open="person:${encodeURIComponent(p.id+'|'+d)}" data-tip="${WD[wdIdx(d)]} ${fmt(d)}: ${esc(dayTip(p,d))}"></i>`).join('')}</div>`;
      c.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',p.id);e.dataTransfer.effectAllowed='move';requestAnimationFrame(()=>c.classList.add('dragging'));});
      c.addEventListener('dragend',()=>c.classList.remove('dragging'));
      cards.append(c);
    }
    col.addEventListener('dragover',e=>{e.preventDefault();col.classList.add('drop');});
    col.addEventListener('dragleave',e=>{ if(!col.contains(e.relatedTarget)) col.classList.remove('drop');});
    col.addEventListener('drop',e=>{e.preventDefault();col.classList.remove('drop');const id=e.dataTransfer.getData('text/plain');const p=state.people.find(x=>x.id===id);if(p&&p.bereich!==b){p.bereich=b;rememberPerson(p);save(`${fullName(p)} → ${b} (gemerkt)`);}});
    board.append(col);
    { const bi=col.querySelector('.bar i'); bi.style.background=pct>=80?'linear-gradient(90deg,#10b981,#34d399)':pct>=60?'linear-gradient(90deg,#f59e0b,#fbbf24)':'linear-gradient(90deg,#ef4444,#f87171)'; requestAnimationFrame(()=>requestAnimationFrame(()=>{ bi.style.width=pct+'%'; })); }
    if(anim==='view') enter(col,{delay:ci*70});
  });
  flipPlay(board,prev,!!anim);
}
let popEl=null;
function closePop(){ if(popEl){ const el=popEl; popEl=null; if(RM){el.remove();return;} el.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.96) translateY(-4px)'}],{duration:160,easing:EASE}).onfinish=()=>el.remove(); } }
document.addEventListener('click',e=>{ if(popEl && !popEl.contains(e.target)) closePop(); });
addEventListener('scroll',e=>{ if(popEl && !popEl.contains(e.target)) closePop(); },true);
function placePop(anchor){
  document.body.append(popEl);
  const r=anchor.getBoundingClientRect(); let left=r.left; const w=popEl.offsetWidth, hh=popEl.offsetHeight;
  if(left+w>innerWidth-12) left=Math.max(12,innerWidth-w-12);
  let top=r.bottom+6; if(top+hh>innerHeight-12) top=Math.max(12,r.top-hh-6);
  popEl.style.left=left+'px'; popEl.style.top=top+'px';
  if(!RM) popEl.animate([{opacity:0,transform:'scale(.94) translateY(-6px)'},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.34,1.4,.64,1)'});
}
function heat(v,max,col){ const a=max?v/max:0; return `<span class="heat" style="background:color-mix(in srgb,${col} ${Math.round(a*38)}%,transparent)">${fmtN(v)}</span>`; }
/* ---------- grid ---------- */
function renderGrid(anim){
  const t=document.getElementById('grid'); const days=selDays(); const vis=sortPeople(visible());
  const kws=[...new Set(days.map(isoWeek))];
  let h='<thead><tr><th class="nmcol">Mitarbeiter</th>'+kws.map(k=>`<th class="kw" colspan="${days.filter(d=>isoWeek(d)===k).length}">KW ${k}</th>`).join('')+'</tr><tr><th class="nmcol note">'+vis.length+' Personen<button class="pkbtn '+(F.pp.size?'on':'')+'" data-pick data-tip="Mitarbeiter filtern">☑ '+(F.pp.size?F.pp.size+' gewählt':'Filtern')+'</button></th>';
  h+=days.map((d,i)=>`<th class="d ${isHol(d)?'hol':isWE(d)?'we':isClosed(d)?'cl':CAL[d]==='betriebsruhe'?'br':''} ${i===0||wdIdx(d)===0?'wk':''}" data-open="day:${d}" data-tip="${dayLabel(d)}${isClosed(d)?' – '+CLOSED_TXT:''} – antippen für Tagesdetail">${WD[wdIdx(d)]}<br>${dObj(d).getUTCDate()}.${dObj(d).getUTCMonth()+1}</th>`).join('')+'</tr></thead><tbody>';
  let lastF=null;
  for(const p of vis){
    if(p.firma!==lastF){ lastF=p.firma; const n=vis.filter(x=>x.firma===p.firma).length; h+=`<tr class="grp"><td colspan="${days.length+1}" ${OPEN('firm',p.firma)}><span class="dot" style="background:${FCOL[p.firma]}"></span> ${esc(p.firma)} <span class="note">(${n})</span></td></tr>`; }
    h+=`<tr data-key="${esc(p.id)}"><td class="nmcol"><a href="#" ${OPEN('person',p.id)}>${esc(fullName(p))}</a> <span class="note">· ${esc(p.bereich)}</span></td>`;
    h+=days.map((d,i)=>`<td class="c ${cellClass(p,d)} ${i===0||wdIdx(d)===0?'wk':''}" data-p="${esc(p.id)}" data-d="${d}" data-tip="${esc(fullName(p))} · ${WD[wdIdx(d)]} ${fmt(d)}${dayOf(p,d)||isClosed(d)?' · '+esc(dayTip(p,d)):''}">${cellText(p,d)}</td>`).join('')+'</tr>';
  }
  h+='</tbody><tfoot><tr><td class="nmcol">Anwesend</td>'+days.map((d,i)=>`<td class="${i===0||wdIdx(d)===0?'wk':''}" data-open="day:${d}">${isWorkday(d)||vis.some(p=>present(p,d))?fmtN(vis.reduce((t,p)=>t+present(p,d),0)):''}</td>`).join('')+'</tr></tfoot>';
  t.innerHTML=h;
  t.querySelectorAll('td.c').forEach(td=>td.onclick=e=>{e.stopPropagation();cellEditor(td,td.dataset.p,[td.dataset.d]);});
  if(anim && !RM){ [...t.tBodies[0].rows].slice(0,40).forEach((r,i)=>r.animate([{opacity:0,transform:'translateX(-10px)'},{opacity:1,transform:'none'}],{duration:380,delay:i*16,easing:EASE,fill:'backwards'})); }
}
function statusButtons(onPick){
  const w=document.createElement('div'); w.className='stbtns';
  const opts=[...Object.keys(ST).map(k=>[k,ST[k].n,false]),['U','½ Urlaub',true],['TZ','½ T-ZUG-Urlaub',true],['AB','½ abwesend',true],['ZA','½ Zeitausgl.',true],['','leer / nicht geplant',false]];
  for(const [k,n,h] of opts){ const b=document.createElement('button'); b.className=k?'s-'+k:''; if(!k) b.style.background='var(--panel)'; b.textContent=n; b.onclick=e=>{e.stopPropagation();onPick(k,h);}; w.append(b); }
  return w;
}
function applyStatus(p,days,k,h,txt){
  for(const d of days){
    if(!k){ delete p.days[d]; continue; }
    const old=p.days[d]||{};
    const t = txt ? txt : (k==='X' ? (old.s==='X'&&old.t?old.t:(lastAct(p)||'Einsatz')) : (h?'½ Tag ':'')+ST[k].n);
    p.days[d]={s:k,t,m:1}; if(h) p.days[d].h=1;
  }
}
/* Teamleiter und Ersatz-Teamleiter dürfen nicht gleichzeitig fehlen */
function tlGap(b,days){ const ppl=active().filter(x=>x.bereich===b); const tl=ppl.filter(x=>x.tl), et=ppl.filter(x=>x.etl&&!x.tl);
  if(!tl.length||!et.length) return []; return days.filter(d=>isWorkday(d)&&tl.every(x=>present(x,d)===0)&&et.every(x=>present(x,d)===0)); }
function setStatus(p,days,k,h,txt){
  if(!(p.tl||p.etl)||!k||k==='X'||k==='S'||h){ applyStatus(p,days,k,h,txt); return true; }
  const before=tlGap(p.bereich,days); const old={}; for(const d of days) old[d]=p.days[d];
  applyStatus(p,days,k,h,txt); const gap=tlGap(p.bereich,days).filter(d=>!before.includes(d));
  if(!gap.length) return true;
  const ls=gap.slice(0,8).map(d=>`${WD[wdIdx(d)]} ${fmt(d)}`).join(', ')+(gap.length>8?` … (${gap.length} Tage)`:'');
  if(k==='K'){ toast(`⚠ Achtung: ${p.bereich} hat am ${ls} weder Teamleiter noch Ersatz-Teamleiter`); return true; }
  for(const d of days){ if(old[d]) p.days[d]=old[d]; else delete p.days[d]; }
  alert(`❌ Das geht nicht!\n\nIn ${p.bereich} wären an diesen Tagen Teamleiter UND Ersatz-Teamleiter gleichzeitig weg:\n${ls}\n\nDer Eintrag wurde NICHT gespeichert. Bitte Urlaub mit dem ${p.tl?'Ersatz-Teamleiter':'Teamleiter'} abstimmen.`);
  return false;
}
function lastAct(p){ const c={}; Object.values(p.days).forEach(x=>{if(x.s==='X'&&x.t)c[x.t]=(c[x.t]||0)+1;}); return Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]; }
function cellEditor(anchor,pid,days){
  closePop(); const p=state.people.find(x=>x.id===pid);
  popEl=document.createElement('div'); popEl.className='pop';
  popEl.innerHTML=`<h4>${esc(fullName(p))} · ${WD[wdIdx(days[0])]} ${fmtY(days[0])}</h4><div class="note" style="margin-bottom:8px">${esc(dayOf(p,days[0])?.t||'—')}</div>`;
  popEl.append(statusButtons((k,h)=>{ const ok=setStatus(p,days,k,h); closePop(); if(ok) save('Gespeichert'); }));
  const more=document.createElement('button'); more.className='btn small'; more.style.marginTop='10px'; more.textContent='Alle Details zu '+p.vor+' ›';
  more.onclick=e=>{ e.stopPropagation(); closePop(); openSheet(personView(p.id,days[0])); }; popEl.append(more);
  placePop(anchor);
}

/* ---------- firms ---------- */
function renderFirms(anim){
  const vis=visible(); const days=selDays(); const wd=days.filter(isWorkday);
  const firms=FIRMEN.filter(f=>vis.some(p=>p.firma===f));
  const fc=document.getElementById('fcards'); setTimeout(()=>{ document.querySelectorAll('#v-firms .panel.section').forEach(x=>x.classList.add('sr')); reveal(document.getElementById('v-firms'),anim==='vt'); },0);
  fc.innerHTML=firms.map(f=>{ const fp=vis.filter(p=>p.firma===f);
    const avg=wd.length?wd.reduce((s,d)=>s+fp.reduce((t,p)=>t+present(p,d),0),0)/wd.length:0;
    const rows=BEREICHE.map(b=>[b,fp.filter(p=>p.bereich===b).length]).filter(x=>x[1]);
    return `<div class="fcard" data-f="${esc(f)}" ${OPEN('firm',f)} style="--fc:${FCOL[f]}"><h3><span class="dot" style="background:${FCOL[f]}"></span>${esc(f)}</h3>
      <div class="big" data-count="${fp.length}">0</div><div class="note">Mitarbeiter · Ø ${fmtN(avg)} anwesend / Tag</div>
      <label class="rule" onclick="event.stopPropagation()">Standard <select data-rule="${esc(f)}">${BEREICHE.map(b=>`<option ${(state.rules||{})[f]===b?'selected':''}>${b}</option>`).join('')}</select></label>
      <div class="rows">${rows.map(([b,n])=>`<div class="r"><span>${esc(b)}</span><div class="bar"><i style="width:0" data-w="${Math.round(n/fp.length*100)}"></i></div><b>${n}</b></div>`).join('')}</div></div>`; }).join('');
  fc.querySelectorAll('.fcard').forEach((el,i)=>{ countTo(el.querySelector('.big'),Number(el.querySelector('.big').dataset.count)); if(anim) enter(el,{delay:i*70}); });
  requestAnimationFrame(()=>requestAnimationFrame(()=>fc.querySelectorAll('.bar i').forEach(i=>i.style.width=i.dataset.w+'%')));
  fc.querySelectorAll('select[data-rule]').forEach(s=>s.onchange=()=>{
    const f=s.dataset.rule, b=s.value; (state.rules ||= {})[f]=b;
    const n=state.people.filter(p=>p.firma===f&&p.bereich!==b).length;
    if(n && confirm(`Standard-Bereich für ${f}: ${b}.\n\nAlle ${n} Mitarbeiter dieser Firma, die woanders stehen, jetzt nach „${b}“ verschieben?`)) state.people.forEach(p=>{ if(p.firma===f) p.bereich=b; });
    save(`${f} → ${b}`);
  });
  let h='<thead><tr><th>Firma</th>'+BEREICHE.map(b=>`<th>${b}</th>`).join('')+'<th>Gesamt</th></tr></thead><tbody>';
  for(const f of firms){ h+=`<tr data-f="${esc(f)}"><td><span class="dot" style="background:${FCOL[f]}"></span> ${esc(f)}</td>`+BEREICHE.map(b=>{const n=vis.filter(p=>p.firma===f&&p.bereich===b).length;return `<td>${n||'<span class="note">–</span>'}</td>`;}).join('')+`<td><b>${vis.filter(p=>p.firma===f).length}</b></td></tr>`; }
  h+='</tbody><tfoot><tr><td>Gesamt</td>'+BEREICHE.map(b=>`<td>${vis.filter(p=>p.bereich===b).length}</td>`).join('')+`<td>${vis.length}</td></tr></tfoot>`;
  const m1=document.getElementById('mxBereich'); m1.innerHTML=h;
  const kws=[...new Set(days.map(isoWeek))];
  h='<thead><tr><th>Firma</th>'+kws.map(k=>`<th>KW ${k}</th>`).join('')+'</tr></thead><tbody>';
  for(const f of firms){ const fp=vis.filter(p=>p.firma===f); h+=`<tr data-f="${esc(f)}"><td>${esc(f)} <span class="note">(${fp.length})</span></td>`+kws.map(k=>{const w=daysOfKW(k).filter(isWorkday);const a=w.length?w.reduce((s,d)=>s+fp.reduce((t,p)=>t+present(p,d),0),0)/w.length:0;return `<td>${heat(a,fp.length,FCOL[f])}</td>`;}).join('')+'</tr>'; }
  const m2=document.getElementById('mxKW'); m2.innerHTML=h+'</tbody>';
  h='<thead><tr><th>Firma</th>'+ABSENCE.map(k=>`<th>${ST[k].n.split(' (')[0]}</th>`).join('')+'</tr></thead><tbody>';
  for(const f of firms){ const fp=vis.filter(p=>p.firma===f); h+=`<tr data-f="${esc(f)}"><td>${esc(f)}</td>`+ABSENCE.map(k=>`<td>${fmtN(fp.reduce((s,p)=>s+absDays(p,days,[k]),0))}</td>`).join('')+'</tr>'; }
  const m3=document.getElementById('mxAbs'); m3.innerHTML=h+'</tbody>';
  [m1,m2,m3].forEach(m=>m.querySelectorAll('tbody tr').forEach(tr=>{ tr.dataset.open='firm:'+encodeURIComponent(tr.dataset.f); }));
}

/* ---------- modal ---------- */
let modalBg=null, selDaysSet=new Set();
function openModalShell(html,width){
  closeModal(true);
  modalBg=document.createElement('div'); modalBg.className='modal-bg';
  modalBg.onclick=e=>{ if(e.target===modalBg) closeModal(); };
  modalBg.innerHTML=`<div class="modal" ${width?`style="width:${width}"`:''}>${html}</div>`;
  document.body.append(modalBg); lockScroll(true);
  if(!RM){ modalBg.animate([{opacity:0},{opacity:1}],{duration:250,easing:'ease-out'});
    modalBg.firstElementChild.animate([{opacity:0,transform:'translateY(28px) scale(.96)'},{opacity:1,transform:'none'}],{duration:520,easing:'cubic-bezier(.22,1,.36,1)'}); }
  return modalBg;
}
function closeModal(instant){
  if(!modalBg) return; const bg=modalBg; modalBg=null; lockScroll(false);
  if(instant||RM){ bg.remove(); return; }
  bg.firstElementChild.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(16px) scale(.97)'}],{duration:220,easing:EASE,fill:'forwards'});
  bg.animate([{opacity:1},{opacity:0}],{duration:240,fill:'forwards'}).onfinish=()=>bg.remove();
}
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ if(popEl) closePop(); else if(modalBg) closeModal(); else if(sheet.bg) sheetBack(); } });
function openPerson(id){ const v=personView(id); if(v) openSheet(v); }
function renderPersonBody(p,b,focus){
  const info=p.info||{};
  const rg=ranges(p,DAYS,ABSENCE);
  const u=absDays(p,DAYS,['U']), uu=absDays(p,DAYS,['UU']), tz=absDays(p,DAYS,['TZ']), ab=absDays(p,DAYS,['AB']), za=absDays(p,DAYS,['ZA']), k=absDays(p,DAYS,['K']);
  const att=DAYS.filter(isWorkday).reduce((s,d)=>s+present(p,d),0);
  const tl=[{k:'Anwesend',v:fmtN(att),h:'Arbeitstage',cls:'t-X'},{k:'Urlaub',v:fmtN(u),h:'Arbeitstage',cls:'t-U'},{k:'Abwesend (AB)',v:fmtN(ab),h:'Arbeitstage',cls:'t-AB'},{k:'Zeitausgleich',v:fmtN(za),h:'Arbeitstage',cls:'t-ZA'},...(tz?[{k:'T-ZUG-Urlaub',v:fmtN(tz),h:'Arbeitstage',cls:'t-TZ'}]:[]),...(uu?[{k:'Unbez. Urlaub',v:fmtN(uu),h:'Arbeitstage',cls:'t-UU'}]:[])];
  if(k) tl.push({k:'Krank',v:fmtN(k),h:'Arbeitstage',cls:'t-K'});
  if(info.urlaub!=null) tl.push({k:'Resturlaub lt. PDF',v:fmtN(info.urlaub),h:'Tage'});
  if(info.zk!=null) tl.push({k:'Stand Zeitkonto',v:fmtN(info.zk),h:'Stunden'});
  { const v=nextVacation(p); tl.unshift(v?(v.now?{k:v.ab?'Nächste Abwesenheit':'Nächster Urlaub',v:'jetzt',h:`${v.ab?'abwesend':'im Urlaub'} bis ${WD[wdIdx(v.to)]} ${fmt(v.to)}`,cls:'t-U'}:{k:v.ab?'Nächste Abwesenheit':'Nächster Urlaub',v:v.in===1?'morgen':`in ${v.in} T`,h:`${WD[wdIdx(v.start)]} ${fmt(v.start)} – ${WD[wdIdx(v.to)]} ${fmt(v.to)}${v.ab?' · AB':''}`,cls:v.ab?'t-AB':'t-U'}):{k:'Nächster Urlaub',v:'–',h:'keiner im Plan'}); }
  let h=tiles(tl);
  h+=section('Zuordnung',`<div class="selrow"><label>Bereich <select id="mBer">${BEREICHE.map(x=>`<option ${x===p.bereich?'selected':''}>${x}</option>`).join('')}</select></label>
    <label>Firma <select id="mFirma">${FIRMEN.map(x=>`<option ${x===p.firma?'selected':''}>${x}</option>`).join('')}</select></label>
    <label class="tlcheck"><input type="checkbox" id="mTS" ${p.ts?'checked':''}> Teamsprecher <span class="note">(eigenes Personal, zuständig für die Externen)</span></label>
    <label class="tlcheck"><input type="checkbox" id="mTL" ${p.tl?'checked':''}> Teamleiter <span class="note">(Chef der Externen)</span></label>
    <label class="tlcheck"><input type="checkbox" id="mETL" ${p.etl?'checked':''}> Ersatz-Teamleiter <span class="note">(springt ein, wenn der Teamleiter fehlt)</span></label>
    <label class="tlcheck"><input type="checkbox" id="mEX" ${p.ex?'checked':''}> Nicht berücksichtigen <span class="note">(im Plan ausblenden, nicht mitzählen)</span></label></div>`);
  h+=section('Abwesenheiten im Plan',rg.length?`<div class="rlist">${rg.map(r=>`<div class="rg s-${r.t}"><b>${WD[wdIdx(r.from)]} ${fmt(r.from)}${r.to!==r.from?` – ${WD[wdIdx(r.to)]} ${fmt(r.to)}`:''}</b><span>${esc(r.lbl)}</span><em>${fmtN(r.n)} T</em></div>`).join('')}</div>`:'<div class="empty">Keine Abwesenheiten eingetragen</div>');
  h+=`<section class="sec2"><div class="sec2-h"><h3>Kalender</h3><span class="note">Tage antippen zum Auswählen, dann unten Status wählen</span></div><div class="cal"><div></div>${WD.map(w=>`<div class="h">${w}</div>`).join('')}`;
  for(const kw of KWS){
    h+=`<div class="kwl">KW ${kw}</div>`;
    for(const d of daysOfKW(kw)){
      const x=dayOf(p,d);
      h+=`<div class="day ${cellClass(p,d)} ${selDaysSet.has(d)?'sel':''} ${d===focus?'focus':''}" data-d="${d}" data-tip="${dayLabel(d)}: ${esc(dayTip(p,d))}"><div class="dt">${fmt(d)}${isHol(d)?' · Feiertag':isClosed(d)?' · geschlossen':''}</div><div class="tx">${esc(closedFor(p,d)?'Betrieb zu – daheim':x?(x.t||ST[x.s].n):(isWE(d)||isHol(d)?'':'–'))}${x&&x.m?' ✎':''}</div></div>`;
    }
  }
  h+=`</div></section>
  <div class="edit-row"><b>Bearbeiten</b><span class="note">Tage anklicken (Mehrfachauswahl) oder Zeitraum:</span>
    von <input type="date" id="rFrom" min="${DAYS[0]}" max="${DAYS.at(-1)}"> bis <input type="date" id="rTo" min="${DAYS[0]}" max="${DAYS.at(-1)}">
    <label class="note"><input type="checkbox" id="rWE"> inkl. Wochenende/Feiertag</label>
    <span class="note" id="selInfo"><b>${selDaysSet.size}</b> Tag(e) gewählt</span>
    <div id="stb" style="width:100%"></div>
    <input type="text" id="rTxt" style="flex:1;min-width:260px" placeholder="Bemerkung / Tätigkeit (optional), z. B. Urlaub genehmigt …">
  </div>`;
  b.innerHTML=h;
  if(focus){ const fe=b.querySelector(`.day[data-d="${focus}"]`); if(fe) setTimeout(()=>fe.scrollIntoView({block:'center',behavior:RM?'auto':'smooth'}),350); }
  const upd=()=>{ b.querySelector('#selInfo').innerHTML=`<b>${selDaysSet.size}</b> Tag(e) gewählt`; b.querySelector('.edit-row').classList.toggle('live',selDaysSet.size>0||!!b.querySelector('#rFrom').value); };
  upd(); b.querySelector('#rFrom').addEventListener('change',upd);
  b.querySelector('#mBer').onchange=e=>{p.bereich=e.target.value;rememberPerson(p);save('Bereich geändert (gemerkt)');};
  b.querySelector('#mFirma').onchange=e=>{p.firma=e.target.value;save('Firma geändert');};
  b.querySelector('#mTS').onchange=e=>{p.ts=e.target.checked;rememberPerson(p);save(p.ts?`${fullName(p)} ist Teamsprecher`:'Teamsprecher entfernt');};
  b.querySelector('#mEX').onchange=e=>{p.ex=e.target.checked;rememberPerson(p);save(p.ex?`${fullName(p)} wird nicht berücksichtigt`:`${fullName(p)} wird wieder berücksichtigt`);};
  b.querySelector('#mTL').onchange=e=>{p.tl=e.target.checked; if(p.tl) p.etl=false; rememberPerson(p);save(p.tl?`${fullName(p)} ist Teamleiter`:'Teamleiter entfernt');};
  b.querySelector('#mETL').onchange=e=>{p.etl=e.target.checked; if(p.etl) p.tl=false; rememberPerson(p);save(p.etl?`${fullName(p)} ist Ersatz-Teamleiter`:'Ersatz-Teamleiter entfernt');};
  b.querySelectorAll('.day').forEach(el=>el.onclick=()=>{toggle(selDaysSet,el.dataset.d);el.classList.toggle('sel');upd();});
  const rng=()=>{ const f=b.querySelector('#rFrom').value,t=b.querySelector('#rTo').value; if(!f||!t) return; const we=b.querySelector('#rWE').checked; selDaysSet=new Set(DAYS.filter(d=>d>=f&&d<=t&&(we||isWorkday(d)))); b.querySelectorAll('.day').forEach(el=>el.classList.toggle('sel',selDaysSet.has(el.dataset.d))); upd(); };
  ['#rFrom','#rTo','#rWE'].forEach(s=>b.querySelector(s).onchange=rng);
  b.querySelector('#stb').append(statusButtons((k,h)=>{ if(!selDaysSet.size){toast('Bitte zuerst Tage auswählen');return;} const changed=[...selDaysSet]; if(!setStatus(p,changed,k,h,b.querySelector('#rTxt').value.trim())) return; selDaysSet=new Set(); save('Gespeichert');
    if(!RM) changed.forEach(d=>{const el=sheet.panel?.querySelector(`.day[data-d="${d}"]`); el&&el.animate([{transform:'scale(.9)',filter:'brightness(1.15)'},{transform:'none',filter:'none'}],{duration:450,easing:'cubic-bezier(.34,1.56,.64,1)'});}); }));
}
function toggle(set,v){ set.has(v)?set.delete(v):set.add(v); }

/* ---------- add person ---------- */
document.getElementById('btnAdd').onclick=()=>{
  if(!state){ toast('Bitte zuerst eine PDF laden'); return; }
  const bg=openModalShell(`<header><div class="avatar">+</div><h2>Mitarbeiter hinzufügen</h2><span style="flex:1"></span><button class="gbtn" id="ac">✕</button></header>
  <div class="body"><div class="selrow" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
    <label>Nachname<br><input type="text" id="aN" style="width:100%"></label><label>Vorname<br><input type="text" id="aV" style="width:100%"></label>
    <label>Personalnummer<br><input type="text" id="aP" style="width:100%"></label>
    <label>Firma<br><select id="aF" style="width:100%">${FIRMEN.map(f=>`<option ${F.firma.size===1&&F.firma.has(f)?'selected':''}>${f}</option>`).join('')}</select></label>
    <label>Bereich<br><select id="aB" style="width:100%">${BEREICHE.map(b=>`<option ${b==='Aufbau'?'selected':''}>${b}</option>`).join('')}</select></label>
    <label class="note" style="align-self:end"><input type="checkbox" id="aX" checked> an allen Arbeitstagen als anwesend eintragen</label></div>
    <button class="btn primary" id="aGo">Hinzufügen</button></div>`,'min(620px,100%)');
  bg.querySelector('#ac').onclick=()=>closeModal();
  bg.querySelector('#aN').focus();
  bg.querySelector('#aGo').onclick=()=>{
    const nach=bg.querySelector('#aN').value.trim(); if(!nach){bg.querySelector('#aN').focus();return;}
    const id='neu-'+Date.now();
    const p={id,pnr:bg.querySelector('#aP').value.trim()||'–',nach,vor:bg.querySelector('#aV').value.trim(),firma:bg.querySelector('#aF').value,bereich:bg.querySelector('#aB').value,info:{},days:{}};
    if(bg.querySelector('#aX').checked) applyStatus(p,DAYS.filter(isWorkday),'X',false,'Einsatz');
    state.people.push(p); closeModal(true); save('Hinzugefügt'); openPerson(id);
  };
};

/* ---------- print ---------- */
const PRINT_KEY=LS_KEY+'_print';
const getPrintCfg=()=>{ try{ return JSON.parse(localStorage.getItem(PRINT_KEY))||{}; }catch(e){ return {}; } };
function defaultTL(firma){ const tl=active().filter(p=>p.tl&&p.firma===firma); return tl.length?fullName(sortPeople(tl)[0]):''; }
document.getElementById('btnPrint').onclick=()=>{
  if(!state){ toast('Bitte zuerst eine PDF laden'); return; }
  const keep=F.firma; const all0=sortPeople(active()); const filt=!!(F.pp.size||F.q); const vis0=sortPeople(visible());
  let base=filt?vis0:all0;
  const firms=FIRMEN.filter(f=>all0.some(p=>p.firma===f));
  const cfg=getPrintCfg(); const tlAll=sortPeople(active().filter(p=>p.tl));
  const pre=f=>filt?vis0.some(p=>p.firma===f):keep.size?keep.has(f):true;
  const bg=openModalShell(`<header><div class="avatar">🖨</div><div><h2>Urlaubsliste drucken</h2><div class="note">${F.kw.size?'KW '+[...F.kw].join(', '):'alle Wochen'} · jede Firma auf eigenem Blatt</div></div><span style="flex:1"></span><button class="gbtn" id="pc">✕</button></header><div class="body">
    ${filt?`<div class="ponly"><label><input type="checkbox" id="pOnly" checked> <b>Nur gefilterte Mitarbeiter drucken</b> <span class="note">(${vis0.length}: ${vis0.slice(0,4).map(p=>esc(fullName(p))).join(', ')}${vis0.length>4?' …':''})</span></label><div class="note">Haken raus = alle Mitarbeiter der angehakten Firmen</div></div>`:''}
    <p><b>Firmen</b> <span class="note">– anhaken, welche gedruckt werden</span></p>
    <div class="pfirms">${firms.map(f=>{ const n=all0.filter(p=>p.firma===f).length; const def=cfg.tl?.[f]??defaultTL(f);
      const own=tlAll.filter(p=>p.firma===f).map(fullName), other=tlAll.filter(p=>p.firma!==f).map(fullName);
      const opt=t=>`<option ${t===def?'selected':''}>${esc(t)}</option>`;
      return `<div class="pfr"><label><input type="checkbox" class="pf" value="${esc(f)}" ${pre(f)?'checked':''}><span class="dot" style="background:${FCOL[f]}"></span><b>${esc(f)}</b> <span class="note">${n}</span></label>
      ${ownFirms().has(f)?'<span class="note">eigenes Personal – ohne Teamleiter</span>':`<select class="pts" data-f="${esc(f)}" title="Teamleiter, der unterschreibt"><option value="">– Teamleiter leer lassen –</option>${own.length?`<optgroup label="Teamleiter ${esc(f)}">${own.map(opt).join('')}</optgroup>`:''}${other.length?`<optgroup label="Andere Teamleiter">${other.map(opt).join('')}</optgroup>`:''}</select>`}</div>`; }).join('')}</div>
    <div class="pfq"><button class="chip" id="pfAll">Alle</button><button class="chip" id="pfNone">Keine</button></div>
    <p><b>Format</b><br><label><input type="radio" name="pm" value="list" checked> Sammelliste pro Firma (Spalte zum Unterschreiben)</label><br>
    <label><input type="radio" name="pm" value="single"> Ein Blatt pro Mitarbeiter (zum Austeilen)</label></p>
    <p><b>Aufnehmen</b><br><label><input type="checkbox" class="pt" value="U" checked> Urlaub</label>&nbsp; <label><input type="checkbox" class="pt" value="TZ" checked> T-ZUG-Urlaub</label>&nbsp; <label><input type="checkbox" class="pt" value="UU" checked> Unbezahlter Urlaub</label>&nbsp; <label><input type="checkbox" class="pt" value="AB" checked> Abwesend (AB allgemein)</label>&nbsp; <label><input type="checkbox" class="pt" value="ZA" checked> Zeitausgleich</label>&nbsp; <label><input type="checkbox" class="pt" value="K"> Krank</label></p>
    <p><label><b>Ort</b> <span class="note">(optional, wird unten vorgedruckt)</span><br><input type="text" id="pOrt" value="${esc(cfg.ort||'')}" placeholder="z. B. Werk / Halle" style="width:100%;max-width:320px"></label></p>
    <button class="btn primary" id="pgo">Drucken</button></div>`,'min(620px,100%)');
  bg.querySelector('#pc').onclick=()=>closeModal();
  bg.querySelector('#pfAll').onclick=()=>bg.querySelectorAll('.pf').forEach(c=>c.checked=true);
  bg.querySelector('#pfNone').onclick=()=>bg.querySelectorAll('.pf').forEach(c=>c.checked=false);
  bg.querySelector('#pgo').onclick=()=>{
    const mode=bg.querySelector('input[name=pm]:checked').value;
    const types=[...bg.querySelectorAll('.pt:checked')].map(x=>x.value);
    const sel=[...bg.querySelectorAll('.pf:checked')].map(x=>x.value);
    if(!sel.length){ toast('Bitte mindestens eine Firma anhaken'); return; }
    const ts={}; bg.querySelectorAll('.pts').forEach(x=>ts[x.dataset.f]=x.value);
    const ort=bg.querySelector('#pOrt').value.trim();
    try{ localStorage.setItem(PRINT_KEY,JSON.stringify({tl:ts,ort})); }catch(e){}
    const days=selDays();
    base=filt&&bg.querySelector('#pOnly')?.checked?vis0:all0;
    const ppl=base.filter(p=>sel.includes(p.firma));
    if(!ppl.length){ toast('Keine Mitarbeiter'); return; }
    closeModal(true); doPrint({mode,people:ppl,types,days,ts,ort,firms:sel});
  };
};
function ranges(p,days,types,own=isOwn(p)){
  const out=[]; let cur=null;
  for(const d of days){
    const ch=types.includes('U')&&closedHalf(p,d,own);
    const x=ch?{s:'U',h:1}:dayOf(p,d); const hit=x&&types.includes(x.s);
    if(hit && countDay(d)){
      const lbl=(x.h?'½ ':'')+ST[x.s].n;
      const w=ch?0.5:isWorkday(d)?(x.h?0.5:1):0;
      if(cur && cur.t===x.s && cur.open){ cur.to=d; cur.n+= x.h?0.5:1; cur.wd+=w; if(cur.lbl!==lbl && !(isClosed(d)&&x.h)) cur.lbl=ST[x.s].n; }
      else { cur={from:d,to:d,lbl:isClosed(d)&&x.h&&!ch?ST[x.s].n:lbl,t:x.s,n:x.h?0.5:1,wd:w,open:true,cl:[]}; out.push(cur); }
      if(ch) cur.cl.push(d);
    } else if(isWorkday(d) && cur) cur.open=false;
  }
  out.forEach(r=>{ r.kt=Math.round((dObj(r.to)-dObj(r.from))/864e5)+1; if(r.cl.length&&r.from!==r.to&&r.lbl.startsWith('½')) r.lbl=ST[r.t].n; });
  return out;
}
const clNote=r=>r.cl&&r.cl.length?`inkl. ${r.cl.map(d=>fmt(d)).join(' + ')} geschlossen: je ½ Tag abgezogen`:'';
/* Urlaubstage nach Art: „10 Urlaub · 1 Zeitausgleich“ */
const BRK_L={U:'Urlaub',UU:'unbez. Urlaub',TZ:'T-ZUG-Urlaub',ZA:'Zeitausgleich',AB:'Abwesend',K:'Krank'};
function brk(r){ const m={}; r.forEach(x=>m[x.t]=(m[x.t]||0)+x.wd); return ['U','TZ','UU','ZA','AB','K'].filter(t=>m[t]>0).map(t=>`${fmtN(m[t])} ${BRK_L[t]}`).join(' · '); }
/* Dateiname beim „Als PDF speichern“ = Dokumenttitel */
function printTitle(people,days,firms){
  const k=[...new Set(days.map(isoWeek))]; const kw=!k.length?'':k.length===1?'KW'+k[0]:'KW'+k[0]+'-KW'+k.at(-1);
  let who='';
  if(people.length===1){ const p=people[0]; who=state.people.filter(x=>!x.ex&&x.nach===p.nach).length>1?p.nach+'_'+p.vor:p.nach; }
  else { const fs=[...new Set(people.map(p=>p.firma))]; if(fs.length===1) who=fs[0]; }
  return ['Urlaubsliste',who,kw].filter(Boolean).join('_').replace(/[\\/:*?"<>|]+/g,'').replace(/\s+/g,'-'); }
/* Einzelblatt höher als eine A4-Seite (viele Einträge/Wochen)? Dann vorm Drucken verkleinern, damit Unterschriften nicht abgeschnitten werden */
/* Resturlaub lt. VP-Auswertung: „Stand Urlaub“ (inkl. Übertrag) und „Urlaub bestätigt ab heute (laufendes Jahr)“ → noch zu verplanen */
function restBox(p){ const i=p.info||{}; if(i.urlaub==null&&i.urlaubBest==null) return '';
  const best=i.urlaubBest??0, has=i.urlaub!=null, rest=has?Math.round((i.urlaub-best)*100)/100:null;
  return `<div class="prest"><div class="prk">Resturlaub lt. VP-Auswertung${state?.data?.stand?` · Stand ${esc(state.data.stand)}`:''}</div>
    <div><span>Stand Urlaub</span>${has?`<b>${fmtN(i.urlaub)}</b> Tage`:'<b>–</b> <small>nicht in der VP</small>'}</div><div><span>davon schon genehmigt (ab Stand, lfd. Jahr)</span><b>${fmtN(best)}</b> Tage</div><div class="${rest<0?'neg':''}"><span>noch zu verplanen</span>${has?`<b>${fmtN(rest)}</b> Tage`:'<b>–</b>'}</div></div>`; }
function fitSlips(pa){ const sl=[...pa.querySelectorAll('.pslip')]; if(!sl.length) return;
  const mm=96/25.4, st=pa.style.cssText; pa.style.cssText='display:block;position:absolute;left:-10000px;top:0;width:182mm;visibility:hidden;font-size:11pt;color:#000';
  try{ for(const e of sl){ const hh=e.getBoundingClientRect().height/mm+26; if(hh>294) e.style.zoom=String(Math.floor(294/hh*100)/100); } } finally{ pa.style.cssText=st; } }
function doPrint({mode,people,types,days,ts={},ort='',firms=[]}){
  const pa=document.getElementById('printArea'); const OF=ownFirms();
  const kws=[...new Set(days.map(isoWeek))];
  const span=`${fmtY(days[0])} – ${fmtY(days.at(-1))}`;
  const today=new Date().toLocaleDateString('de-DE');
  const tl={U:'Urlaub',UU:'Unbezahlter Urlaub',TZ:'T-ZUG-Urlaub',AB:'Abwesend',ZA:'Zeitausgleich',K:'Krank'};
  /* eigenes Personal hat keinen Teamleiter: dort nur Ort, Datum (Mitarbeiter unterschreibt trotzdem) */
  const foot=f=>`<div class="pfoot"><div class="fcol"><div class="flab">&nbsp;</div><div class="fv">${ort?esc(ort)+', ':''}</div><div class="fl">Ort, Datum</div></div>
    ${OF.has(f)?'<div class="fcol"><div class="flab">Kontrolle Vorgesetzter</div><div class="fv"></div><div class="fl">Unterschrift Vorgesetzter</div></div>':`<div class="fcol"><div class="flab">Kontrolle Teamleiter ${esc(f)}${ts[f]?`: <b>${esc(ts[f])}</b>`:''}</div><div class="fv"></div><div class="fl">Unterschrift Teamleiter</div></div>`}</div>`;
  let h='';
  if(mode==='list'){
    const fs=firms.filter(f=>people.some(p=>p.firma===f));
    for(const f of fs){ const l=people.filter(p=>p.firma===f);
      h+=`<div class="ppage${l.length>16?' dense':''}${l.length>26?' xdense':''}" style="--fc:${FCOL[f]||'#334'}"><div class="phead"><div><div class="eyebrow">Urlaubs- / Abwesenheitsliste</div><h1>${esc(f)}</h1></div>
        <div class="pmeta"><div><span>Zeitraum</span>${span}</div><div><span>Kalenderwochen</span>KW ${kws.join(', ')}</div><div><span>Stand</span>${today} · ${l.length} Mitarbeiter</div></div></div>
        <div class="plegend"><b>Kalendertage</b> = alle Tage von–bis · <b>Urlaubstage</b> = abgezogene Arbeitstage, in Klammern aufgeteilt nach Art<br>Aufgenommen: ${types.map(t=>tl[t]).join(' · ')}${days.some(isClosed)?` · <b>Betrieb geschlossen: ${days.filter(isClosed).map(d=>WD[wdIdx(d)]+' '+fmt(d)).join(' und ')}</b> (alle daheim${OF.has(f)&&types.includes('U')?' · eigenes Personal: je <b>½ Urlaubstag</b> abgezogen':''})`:''}</div>
        <table class="ptab"><thead><tr><th class="c0">#</th><th class="c1">Mitarbeiter</th><th class="c2">Eingetragen</th><th class="c3">Kalender&shy;tage</th><th class="c3 c3b">Urlaubs&shy;tage</th><th class="c4">Unterschrift Mitarbeiter</th></tr></thead><tbody>`;
      l.forEach((p,i)=>{ const r=ranges(p,days,types,OF.has(p.firma)); const kt=r.reduce((s,x)=>s+x.kt,0), at=r.reduce((s,x)=>s+x.wd,0);
        h+=`<tr class="${r.length?'has':'empty'}"><td class="c0">${i+1}</td><td class="c1"><b>${esc(fullName(p))}</b><small>Pers.-Nr. ${esc(p.pnr)} · ${esc(p.bereich)}</small></td><td class="c2">${r.length?r.map(x=>`<div class="prg"><span class="ptg ${x.t}">${x.lbl.startsWith('½')?'½ ':''}${({ZA:'Zeitausgl.',UU:'unbez. Urlaub'})[x.t]||tl[x.t]}</span><span class="rd">${WD[wdIdx(x.from)]} ${fmt(x.from)}${x.to!==x.from?' – '+WD[wdIdx(x.to)]+' '+fmt(x.to):''}</span>${x.cl?.length?`<small class="pcln">inkl. ½ Tag ${x.cl.map(d=>fmt(d)).join(' + ')} (geschlossen)</small>`:''}${r.length>1?`<em>${x.kt} T · ${fmtN(x.wd)} AT</em>`:''}</div>`).join(''):'<span class="none">– keine Einträge –</span>'}</td><td class="c3">${r.length?kt:'–'}</td><td class="c3 c3b">${r.length?fmtN(at)+(brk(r)?`<small class="pbrk">(${brk(r)})</small>`:''):'–'}</td><td class="c4"></td></tr>`; });
      h+=`</tbody></table><p class="pnote">Bitte Einträge prüfen und mit Unterschrift bestätigen.${OF.has(f)?'':' Abweichungen sofort beim Teamleiter melden.'}</p>${foot(f)}</div>`; }
  } else {
    for(const p of people){ const own=isOwn(p,OF); const r=ranges(p,days,types,own); const kt=r.reduce((s,x)=>s+x.kt,0), at=r.reduce((s,x)=>s+x.wd,0);
      h+=`<div class="pslip ppage${r.length+kws.length>11?' tight':''}" style="--fc:${FCOL[p.firma]||'#334'}"><div class="phead"><div><div class="eyebrow">Urlaubs- / Abwesenheitsbestätigung</div><h1>${esc(fullName(p))}</h1></div>
        <div class="pmeta"><div><span>Firma</span>${esc(p.firma)}</div><div><span>Pers.-Nr. · Bereich</span>${esc(p.pnr)} · ${esc(p.bereich)}</div><div><span>Zeitraum</span>${span}</div></div></div>
      <table class="ptab"><thead><tr><th>Von</th><th>Bis</th><th>Art</th><th>Kalendertage</th><th>Urlaubstage</th></tr></thead><tbody>
      ${r.length?r.map(x=>`<tr><td>${WD[wdIdx(x.from)]} ${fmtY(x.from)}</td><td>${WD[wdIdx(x.to)]} ${fmtY(x.to)}</td><td>${esc(x.lbl)}${clNote(x)?`<small class="pcln">${esc(clNote(x))}</small>`:''}</td><td>${x.kt}</td><td><b>${fmtN(x.wd)}</b></td></tr>`).join(''):'<tr><td colspan="5">Keine Einträge im Zeitraum</td></tr>'}
      <tr class="sum"><td colspan="3"><b>Summe</b></td><td><b>${kt}</b></td><td><b>${fmtN(at)}</b>${brk(r)?` <span class="pbrk">(${brk(r)})</span>`:''}</td></tr></tbody></table>
      ${own?restBox(p):''}
      <div class="pcal"><div class="h"></div>${WD.map(w=>`<div class="h">${w}</div>`).join('')}
      ${kws.map(k=>`<div class="h">KW ${k}</div>`+daysOfKW(k).map(d=>{ if(types.includes('U')&&closedHalf(p,d,own)) return `<div class="cl clh">${fmt(d)}<br>geschlossen<b>−½ U</b></div>`;
        const x=dayOf(p,d);const show=x&&types.includes(x.s);return `<div class="${show?'s-'+x.s+(x.h?' half':''):isHol(d)?'hol':isWE(d)?'we':isClosed(d)?'cl':''}">${fmt(d)}<br>${show?esc((x.h?'½ ':'')+ST[x.s].sh):isHol(d)?'Feiertag':isClosed(d)?'geschlossen':''}</div>`;}).join('')).join('')}</div>
      ${own&&types.includes('U')&&days.some(isClosed)?`<p class="pnote">Betrieb geschlossen am ${days.filter(isClosed).map(d=>fmt(d)).join(' und ')}: beim eigenen Personal wird jeweils <b>½ Urlaubstag</b> abgezogen (in der Summe enthalten).</p>`:''}
      <p class="chk">☐ Die Angaben sind korrekt &nbsp;&nbsp;&nbsp; ☐ Abweichung (bitte notieren): ______________________________________</p>
      ${own?`<div class="sig sig2"><div><span>${ort?esc(ort)+', ':''}</span>Ort, Datum</div><div><span></span>Unterschrift Mitarbeiter</div><div><span></span>Unterschrift Vorgesetzter</div></div>`:`<div class="sig"><div>Unterschrift Mitarbeiter</div></div>${foot(p.firma)}`}</div>`; }
  }
  pa.innerHTML=h; fitSlips(pa);
  const old=document.title; document.title=printTitle(people,days,firms);
  const back=()=>{ document.title=old; window.removeEventListener('afterprint',back); };
  window.addEventListener('afterprint',back); window.print(); setTimeout(back,1500);
}

/* ---------- export / import / reset ---------- */
document.getElementById('btnExport').onclick=()=>{
  if(!state) return;
  const blob=new Blob([JSON.stringify({version:2,exported:new Date().toISOString(),data:state.data,people:state.people,orig:state.orig,rules:state.rules,roster:getRoster(),extra:extraData(),edits:state.edits,changed:state.changed})],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='einsatzplan_'+new Date().toISOString().slice(0,10)+'.json'; a.click();
  setBak({t:new Date().toISOString(),snooze:0}); document.querySelector('.bak')?.remove();
  toast('Sicherung erstellt – Datei gut aufheben (z. B. USB-Stick oder Netzlaufwerk)');
};
document.getElementById('btnImport').onclick=()=>document.getElementById('fileImport').click();
document.getElementById('fileImport').onchange=e=>{ const f=e.target.files[0]; e.target.value=''; if(f) importJson(f); };
async function importJson(f){
  try{ const d=JSON.parse((await f.text()).replace(/\bBeschriftung\b/g,'Support')); if(!Array.isArray(d.people)||!d.data) throw 0;
    state={data:d.data, people:d.people, orig:d.orig||structuredClone(d.people), rules:d.rules||{}, edits:d.edits||0, changed:d.changed||null};
    if(typeof d.roster==='string') setRoster(d.roster);
    restoreExtra(d.extra); applyLook(getLook());
    persist(); hideWelcome(); applyData(); renderAll({anim:'view'}); toast('Import erfolgreich'); }
  catch(err){ alert('Datei konnte nicht gelesen werden. Bitte eine Export-Datei dieser Seite verwenden.'); }
}
document.getElementById('btnReset').onclick=()=>{ if(state && confirm('Alle manuellen Änderungen verwerfen und den Stand der zuletzt geladenen PDF wiederherstellen? (Bereichs-Zuteilungen bleiben erhalten)')){ const ber={},tl={},ts={}; state.people.forEach(p=>{ber[p.id]=p.bereich;tl[p.id]=p.tl;ts[p.id]=p.ts;}); state.people=structuredClone(state.orig).map(p=>({...p,bereich:ber[p.id]||p.bereich,tl:tl[p.id],ts:ts[p.id]})); state.edits=0; state.changed=null; persist(); renderAll({anim:true}); toast('Zurückgesetzt'); } };
document.getElementById('btnWipe').onclick=()=>{ if(confirm('Alle Daten (Mitarbeiter, Zuteilungen, Änderungen) aus diesem Browser löschen?')){ localStorage.removeItem(LS_KEY); localStorage.removeItem(LS_KEY+'_ui'); localStorage.removeItem(ROSTER_KEY); localStorage.removeItem(PENDING_KEY); F.kw.clear(); state=null; closeModal(true); closeSheet(); showWelcome(); toast('Daten gelöscht'); } };

/* ---------- PDF laden ---------- */
const pdfInput=document.getElementById('filePdf');
['btnPdf','btnPdf2'].forEach(id=>document.getElementById(id).onclick=()=>pdfInput.click());
document.getElementById('btnPdf2').onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); pdfInput.click(); } };
pdfInput.onchange=e=>{ const f=e.target.files[0]; e.target.value=''; if(f) loadPdfFile(f); };
let dragDepth=0;
/* Dateien per Drag & Drop: im offenen Fenster auf jedes Upload-Feld (Wochenprogramm, Produktionssitzung, Schrank …), sonst PDF/Sicherung */
const isFileDrag=e=>[...(e.dataTransfer?.types||[])].includes('Files');
function dropZoneAt(t){ for(let el=t; el&&el!==document.body; el=el.parentElement){ if(el.matches?.('.pup,.pvl,.sec2,.psx')&&el.querySelector('input[type=file]')) return el; if(el.classList?.contains('sheet')) break; } return null; }
let dzCur=null; const dzSet=z=>{ if(dzCur===z) return; dzCur?.classList.remove('dz'); dzCur=z; z?.classList.add('dz'); };
addEventListener('dragenter',e=>{ if(isFileDrag(e)&&!sheet.bg){ dragDepth++; document.body.classList.add('filedrag'); } });
addEventListener('dragleave',e=>{ if(isFileDrag(e) && --dragDepth<=0){ dragDepth=0; document.body.classList.remove('filedrag'); } if(isFileDrag(e)&&!e.relatedTarget) dzSet(null); });
addEventListener('dragover',e=>{ if(!isFileDrag(e)) return; e.preventDefault(); if(sheet.bg){ const z=dropZoneAt(e.target); dzSet(z); e.dataTransfer.dropEffect=z?'copy':'none'; } });
addEventListener('drop',e=>{ const fs=e.dataTransfer?.files; if(!fs||!fs.length) return; e.preventDefault(); dragDepth=0; document.body.classList.remove('filedrag');
  if(sheet.bg){ const z=dropZoneAt(e.target); dzSet(null); if(!z){ toast('Bitte direkt auf ein Upload-Feld ziehen'); return; }
    const inp=z.querySelector('input[type=file]'); const acc=(inp.accept||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
    const ok=[...fs].filter(f=>!acc.length||acc.some(a=>a.endsWith('/*')?f.type.startsWith(a.slice(0,-1)):a.startsWith('.')?f.name.toLowerCase().endsWith(a):f.type===a));
    if(!ok.length){ toast('Dieser Dateityp passt hier nicht'); return; } if(ok.length<fs.length) toast(`${fs.length-ok.length} Datei(en) übersprungen – falscher Typ`);
    const dt=new DataTransfer(); (inp.multiple?ok:ok.slice(0,1)).forEach(f=>dt.items.add(f)); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true})); return; }
  const f=fs[0]; if(/\.json$/i.test(f.name)) importJson(f); else loadPdfFile(f); });
async function loadPdfFile(file){
  if(!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)){ toast('Bitte eine PDF-Datei wählen'); return; }
  const ov=document.getElementById('loading'); const msg=document.getElementById('loadingMsg');
  ov.classList.remove('hidden'); msg.textContent='PDF wird gelesen …';
  try{
    const data=await parsePlanPdf(await file.arrayBuffer(), m=>msg.textContent=m);
    data.source=file.name;
    const people=data.people; delete data.people;
    let keepEdits=false;
    if(state){
      const old=new Map(state.people.map(p=>[p.id,p]));
      const hasEdits=state.people.some(p=>Object.entries(p.days).some(([d,x])=>x.m && data.days.includes(d)));
      keepEdits = hasEdits && confirm('Du hast manuelle Änderungen im Plan. Sollen sie in den neuen Plan übernommen werden?\n\nOK = übernehmen · Abbrechen = alles aus der neuen PDF nehmen');
      for(const p of people){ const o=old.get(p.id); if(!o) continue; p.bereich=o.bereich; if(o.tl) p.tl=true; if(o.ts) p.ts=true; if(o.etl) p.etl=true;
        if(keepEdits) for(const [d,x] of Object.entries(o.days)) if(x.m && data.days.includes(d)) p.days[d]=x; }
      for(const o of state.people) if(String(o.id).startsWith('neu-') && !people.some(p=>p.id===o.id)) people.push(o);
    }
    const rules = state?.rules || {};
    assignBereiche(people, rules);
    const pend=JSON.parse(localStorage.getItem(PENDING_KEY)||'null');
    if(pend){ Object.assign(rules,pend.ru||{}); }
    const rr=applyRoster(people);
    const orig=structuredClone(people);
    state={data, people, orig, rules, edits:0, changed:null, loaded:new Date().toISOString()};
    if(pend){ DAYS=data.days; const n=applyEdits(people,pend.e); if(n){ state.edits=n; state.changed=Date.now(); } localStorage.removeItem(PENDING_KEY); }
    persist(); hideWelcome(); applyData(); renderAll({anim:'view'});
    toast(`${people.length} Mitarbeiter aus „${file.name}“ geladen`+(rr?` · Abteilungsliste: ${rr.hit.length} zugeordnet${rr.miss.length?`, ${rr.miss.length} nicht gefunden`:''}`:''));
  }catch(err){ console.error(err); alert('Die PDF konnte nicht gelesen werden.\n\n'+(err.message||err)); }
  finally{ ov.classList.add('hidden'); }
}
// Firma intern? → wenn die meisten Mitarbeiter Urlaubs-/Zeitkonten im PDF haben
function internalFirms(people){
  const by={}; people.forEach(p=>{ const i=p.info||{}; const has=[i.urlaub,i.urlaubBest,i.zk].some(v=>v!=null&&v!==0); (by[p.firma] ||= [0,0]); by[p.firma][0]++; if(has) by[p.firma][1]++; });
  return new Set(Object.entries(by).filter(([,v])=>v[1]>=v[0]/2).map(([f])=>f));
}
// Bereich: 1. bisherige Zuteilung (bleibt), 2. Standard-Bereich der Firma, 3. Vorschlag aus der häufigsten Tätigkeit
function assignBereiche(people, rules){
  for(const f in rules) if(!BEREICHE.includes(rules[f])) delete rules[f];
  const intern=internalFirms(people);
  const firms=[...new Set(people.map(p=>p.firma))];
  for(const f of firms){
    if(rules[f]) continue;
    const c={}; people.filter(p=>p.firma===f&&p.act).forEach(p=>c[p.act]=(c[p.act]||0)+1);
    rules[f]=Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]||'Aufbau';
  }
  for(const p of people){ if(!p.bereich || !BEREICHE.includes(p.bereich)) p.bereich=rules[p.firma]||'Aufbau'; if(!intern.has(p.firma)) p.info={}; }
}
function showWelcome(){ document.body.classList.add('nodata'); document.getElementById('welcome').classList.remove('hidden'); }
function hideWelcome(){ document.body.classList.remove('nodata'); document.getElementById('welcome').classList.add('hidden'); }


/* =====================================================================
   DETAILFENSTER (Sheet) – gleitet rechts herein (Handy: von unten),
   mit Zurück-Navigation. Alles mit data-open="art:wert" öffnet es.
   ===================================================================== */
const sheet={stack:[],bg:null,panel:null};
function lockScroll(on){
  const sb=innerWidth-document.documentElement.clientWidth;
  document.documentElement.style.setProperty('--sbw',(on?sb:0)+'px');
  document.documentElement.classList.toggle('locked',on || !!modalBg || !!sheet.bg);
}
function openSheet(view,push){
  closePop();
  if(!push&&!sheet.click){ sheet.src=null; sheet.from=null; } sheet.click=false;
  if(!push) sheet.stack=[];
  sheet.stack.push(view);
  renderSheet(push?'push':'open');
}
function sheetBack(){ if(sheet.stack.length>1){ sheet.stack.pop(); renderSheet('back'); } else closeSheet(); }
function closeSheet(){
  if(!sheet.bg) return; const bg=sheet.bg, pn=sheet.panel; sheet.bg=null; sheet.panel=null; sheet.stack=[];
  const done=()=>{ bg.remove(); lockScroll(false); };
  if(NOM()){ done(); return; }
  const mob=innerWidth<760; const src=sheet.src; sheet.src=null;
  if(src&&src.isConnected&&okRect(src.getBoundingClientRect())){ morph(src.getBoundingClientRect(),pn.getBoundingClientRect(),{dur:380,back:true});
    pn.animate([{opacity:1},{opacity:0}],{duration:140,fill:'forwards'});
    src.animate([{scale:1},{scale:1.03,offset:.6},{scale:1}],{duration:520,delay:260,easing:SPRING});
    bg.animate([{opacity:1},{opacity:0}],{duration:380,fill:'forwards'}).onfinish=done; return; }
  pn.animate([{transform:'none'},{transform:mob?'translateY(100%)':'translateX(104%)'}],{duration:300,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});
  bg.animate([{opacity:1},{opacity:0}],{duration:300,fill:'forwards'}).onfinish=done;
}
function renderSheet(mode){
  const fresh=!sheet.bg;
  if(fresh){
    sheet.bg=document.createElement('div'); sheet.bg.className='sheet-bg';
    sheet.bg.innerHTML='<aside class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><header class="sh-head"></header><div class="sh-body"></div></aside>';
    sheet.bg.onclick=e=>{ if(e.target===sheet.bg) closeSheet(); };
    document.body.append(sheet.bg); sheet.panel=sheet.bg.firstElementChild; lockScroll(true);
    if(!NOM()){ const mob=innerWidth<760; const fr=sheet.from; sheet.from=null;
      sheet.bg.animate([{opacity:0},{opacity:1}],{duration:320,easing:'ease-out'});
      if(okRect(fr)){ morph(fr,sheet.panel.getBoundingClientRect(),{dur:mob?480:560,r2:22});
        sheet.panel.animate([{opacity:0,transform:'scale(.985)'},{opacity:0,transform:'scale(.985)',offset:.45},{opacity:1,transform:'none'}],{duration:mob?520:600,easing:SPRING}); }
      else sheet.panel.animate([{transform:mob?'translateY(100%)':'translateX(104%)'},{transform:'none'}],{duration:520,easing:SPRING}); }
  }
  const v=sheet.stack.at(-1); const head=sheet.panel.querySelector('.sh-head'), body=sheet.panel.querySelector('.sh-body');
  sheet.panel.style.setProperty('--vc',v.color||'#3b6cff');
  const crumbs=sheet.stack.slice(0,-1).map(x=>x.short||x.title);
  head.innerHTML=`<div class="sh-top">${sheet.stack.length>1?`<button class="ib" data-act="back" aria-label="Zurück"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button>`:''}
      <span class="crumbs">${crumbs.length?esc(crumbs.join(' › '))+' ›':''}</span><span style="flex:1"></span>
      ${(v.actions||[]).map((a,i)=>`<button class="hb" data-act="${i}">${a.label}</button>`).join('')}
      <button class="ib" data-act="close" aria-label="Schließen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="sh-title">${v.avatar?`<div class="sh-av">${esc(v.avatar)}</div>`:`<div class="sh-av ic">${v.icon||'◆'}</div>`}<div><h2>${esc(v.title)}</h2>${v.sub?`<div class="sh-sub">${v.sub}</div>`:''}</div></div>`;
  head.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{ const a=b.dataset.act; if(a==='back') sheetBack(); else if(a==='close') closeSheet(); else v.actions[+a].onClick(); });
  const st=body.scrollTop; body.innerHTML=''; v.render(body);
  if(mode==='refresh') body.scrollTop=st; else body.scrollTop=0;
  reveal(body,mode==='refresh');
  if(!RM && (mode==='push'||mode==='back')) body.animate([{opacity:0,transform:`translateX(${mode==='push'?28:-28}px)`},{opacity:1,transform:'none'}],{duration:380,easing:EASE});
  if(!RM && mode!=='refresh') [...body.children].forEach((c,i)=>c.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:420,delay:60+i*45,easing:EASE,fill:'backwards'}));
}
function refreshSheet(){ if(sheet.bg && sheet.stack.length) renderSheet('refresh'); }

/* ---------- Delegation: data-open ---------- */
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-open]'); if(!el || e.target.closest('select,input,label.rule')) return;
  e.preventDefault(); e.stopPropagation();
  const [kind,...rest]=el.dataset.open.split(':'); const arg=decodeURIComponent(rest.join(':'));
  const inSheet=!!el.closest('.sheet');
  if(!inSheet){ const src=el.closest('.card,.col .colhead,.td-card,.td-p,.kpi,.tile,.fcard,.fpill,tr,.dc,.chip')||el; sheet.src=src; sheet.from=src.getBoundingClientRect(); sheet.click=true; }
  const v=makeView(kind,arg); if(v) openSheet(v,inSheet);
},true);
document.addEventListener('keydown',e=>{ if((e.key==='Enter'||e.key===' ') && e.target.matches?.('[data-open]:not(button):not(a)')){ e.preventDefault(); e.target.click(); } });
const OPEN=(kind,arg)=>`data-open="${kind}:${encodeURIComponent(arg)}" tabindex="0"`;
function makeView(kind,arg){
  if(kind==='person'){ const [id,d]=arg.split('|'); return personView(id,d); }
  if(kind==='day'){ const [d,b,f]=arg.split('|'); return dayView(d,{bereich:b||null,firma:f||null}); }
  if(kind==='firm') return firmView(arg);
  if(kind==='bereich') return bereichView(arg);
  if(kind==='status') return statusView(arg);
  if(kind==='kpi') return kpiView(arg);
  if(kind==='week') return weekView(+arg);
}

/* ---------- Bausteine ---------- */
const avatarHTML=p=>`<span class="av" style="--fc:${FCOL[p.firma]}">${esc(initials(p))}</span>`;
function tiles(list){ return `<div class="tiles">${list.map(t=>`<div class="tile ${t.cls||''}" ${t.open?OPEN(...t.open):''}><div class="k">${t.k}</div><div class="v">${t.v}</div>${t.h?`<div class="h">${t.h}</div>`:''}</div>`).join('')}</div>`; }
function section(title,html,extra=''){ return `<section class="sec2"><div class="sec2-h"><h3>${title}</h3>${extra}</div>${html}</section>`; }
function personRow(p,days,right=''){
  const u=absDays(p,days,FREE), k=absDays(p,days,['K']);
  return `<div class="prow" ${OPEN('person',p.id)}>${avatarHTML(p)}<div class="pr-main"><div class="pr-n">${esc(fullName(p))}</div><div class="pr-s">${esc(p.firma)} · ${esc(p.bereich)}</div></div>
    <div class="pr-r">${right}${vacBadge(p)}${u?`<span class="badge s-U">${fmtN(u)} T frei</span>`:''}${k?`<span class="badge s-K">${fmtN(k)} T krank</span>`:''}</div><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></div>`;
}
function peopleList(ppl,days,rightFn){ return ppl.length?`<div class="plist">${ppl.map(p=>personRow(p,days,rightFn?rightFn(p):'')).join('')}</div>`:'<div class="empty">Keine Personen</div>'; }
function hbar(label,val,max,color,open,suffix=''){ return `<div class="hbar" ${open?OPEN(...open):''}><span class="hl">${label}</span><span class="ht"><i style="width:${max?Math.round(val/max*100):0}%;background:${color}"></i></span><b>${fmtN(val)}${suffix}</b></div>`; }
const dayLabel=d=>`${['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag'][wdIdx(d)]}, ${fmtY(d)}`;
const dayTag=d=>isHol(d)?'<span class="tag hol">Feiertag</span>':isWE(d)?'<span class="tag">Wochenende</span>':isClosed(d)?'<span class="tag cl">Betrieb geschlossen</span>':CAL[d]==='betriebsruhe'?'<span class="tag br">Brückentag</span>':'';
const avgPresent=(ppl,days)=>{ const wd=days.filter(isWorkday); return wd.length?wd.reduce((s,d)=>s+ppl.reduce((t,p)=>t+present(p,d),0),0)/wd.length:0; };

/* ---------- Person ---------- */
function personView(id,focus){
  const p=state.people.find(x=>x.id===id); if(!p) return null;
  if(focus) selDaysSet=new Set([focus]); else selDaysSet=new Set();
  return {key:'p'+id,title:fullName(p),short:p.nach,avatar:initials(p),color:FCOL[p.firma],
    sub:`<span ${OPEN('firm',p.firma)} class="lnk">${esc(p.firma)}</span> · Pers.-Nr. ${esc(p.pnr)} · <span ${OPEN('bereich',p.bereich)} class="lnk">${esc(p.bereich)}</span>`,
    actions:[{label:'🖨 Blatt',onClick:()=>doPrint({mode:'single',people:[p],types:FREE,days:selDays()})},
             {label:'Entfernen',onClick:()=>{ if(confirm(`${fullName(p)} wirklich aus der Planung entfernen?`)){ state.people=state.people.filter(x=>x!==p); closeSheet(); save('Entfernt'); } }}],
    render:body=>renderPersonBody(p,body,focus)};
}
/* ---------- Tag ---------- */
function dayView(d,o={}){
  let ppl=visible(); if(o.bereich) ppl=ppl.filter(p=>p.bereich===o.bereich); if(o.firma) ppl=ppl.filter(p=>p.firma===o.firma);
  const i=DAYS.indexOf(d);
  const nav=(k)=>{ const nd=DAYS[i+k]; if(!nd) return; sheet.stack[sheet.stack.length-1]=dayView(nd,o); renderSheet('push'); };
  return {key:'d'+d,title:dayLabel(d),short:fmt(d),icon:`<b>${dObj(d).getUTCDate()}</b>`,color:'#0ea5e9',
    sub:`KW ${isoWeek(d)} ${dayTag(d)} ${o.bereich?`· Bereich ${esc(o.bereich)}`:''} ${o.firma?`· ${esc(o.firma)}`:''} · ${ppl.length} Personen im Filter`,
    actions:[{label:'‹ Vortag',onClick:()=>nav(-1)},{label:'Folgetag ›',onClick:()=>nav(1)}],
    render:body=>{
      const by={X:[],U:[],UU:[],TZ:[],AB:[],ZA:[],K:[],S:[],'-':[]};
      ppl.forEach(p=>{ const x=dayOf(p,d); (by[x?x.s:'-']).push(p); });
      const pres=ppl.reduce((t,p)=>t+present(p,d),0);
      let h=tiles([{k:'Anwesend',v:fmtN(pres),cls:'t-X'},{k:'Urlaub',v:by.U.length,cls:'t-U',open:['status','U']},...(by.UU.length?[{k:'Unbez. Urlaub',v:by.UU.length,cls:'t-UU',open:['status','UU']}]:[]),...(by.TZ.length?[{k:'T-ZUG-Urlaub',v:by.TZ.length,cls:'t-TZ',open:['status','TZ']}]:[]),{k:'Abwesend (AB)',v:by.AB.length,cls:'t-AB',open:['status','AB']},{k:'Zeitausgleich',v:by.ZA.length,cls:'t-ZA',open:['status','ZA']},{k:'Krank',v:by.K.length,cls:'t-K',open:['status','K']},{k:'Nicht geplant',v:by['-'].length}]);
      const presP=[...by.X,...by.S, ...ppl.filter(p=>dayOf(p,d)?.h)];
      const bs=BEREICHE.map(b=>[b,presP.filter(p=>p.bereich===b)]).filter(x=>x[1].length);
      const mx=Math.max(1,...BEREICHE.map(b=>ppl.filter(p=>p.bereich===b).length));
      if(!isClosed(d)) h+=section('Anwesend nach Bereich',bs.length?bs.map(([b,l])=>hbar(`<span class="dot" style="background:${BCOL[b]}"></span>${esc(b)}`,l.reduce((t,p)=>t+present(p,d),0),mx,BCOL[b],['bereich',b])).join(''):'<div class="empty">Niemand anwesend</div>');
      const fs=FIRMEN.map(f=>[f,ppl.filter(p=>p.firma===f)]).filter(x=>x[1].length);
      if(!isClosed(d)) h+=section('Anwesend nach Firma',fs.map(([f,l])=>hbar(`<span class="dot" style="background:${FCOL[f]}"></span>${esc(f)}`,l.reduce((t,p)=>t+present(p,d),0),l.length,FCOL[f],['firm',f],` / ${l.length}`)).join(''));
      for(const [k,title] of [['U','Urlaub'],['UU','Unbezahlter Urlaub'],['TZ','T-ZUG-Urlaub'],['AB','Abwesend (AB allgemein)'],['ZA','Zeitausgleich'],['K','Krank / AU'],['S','Schulung']]) if(by[k].length) h+=section(`${title} <span class="cnt2 s-${k}">${by[k].length}</span>`,peopleList(sortPeople(by[k]),[d],p=>dayOf(p,d)?.h?'<span class="badge">½ Tag</span>':''));
      if(isClosed(d)){ h=`<div class="clnote"><b>🔒 Betrieb geschlossen</b><span>An diesem Tag wird nicht gearbeitet. Eigenes Personal hat ½ Tag Urlaub, alle Externen bleiben daheim.</span></div>`+h;
        const home=ppl.filter(p=>closedFor(p,d)); if(home.length) h+=section(`Daheim – Betrieb geschlossen <span class="cnt2">${home.length}</span>`,peopleList(sortPeople(home),[d]));
        body.innerHTML=h; return; }
      if(by.X.length) h+=section(`Im Einsatz <span class="cnt2 s-X">${by.X.length}</span>`,peopleList(sortPeople(by.X),[d],p=>`<span class="note">${esc(dayOf(p,d)?.t||'')}</span>`));
      if(by['-'].length && isWorkday(d)) h+=section(`Nicht geplant <span class="cnt2">${by['-'].length}</span>`,peopleList(sortPeople(by['-']),[d]));
      body.innerHTML=h;
    }};
}
/* ---------- Firma ---------- */
function firmView(f){
  return {key:'f'+f,title:f,short:f,icon:'🏢',color:FCOL[f],sub:'Firma',
    actions:[{label:'Im Kalender zeigen',onClick:()=>{ F.firma=new Set([f]); closeSheet(); switchView('grid'); }}],
    render:body=>{
      const days=selDays(); const all=state.people.filter(p=>p.firma===f); const ppl=sortPeople(visible().filter(p=>p.firma===f));
      const avg=avgPresent(ppl,days);
      let h=tiles([{k:'Mitarbeiter',v:all.length,h:ppl.length!==all.length?`${ppl.length} im Filter`:'alle im Filter'},{k:'Ø anwesend / Tag',v:fmtN(avg),cls:'t-X',open:['kpi','avg']},{k:'Urlaub & frei',v:fmtN(ppl.reduce((s,p)=>s+absDays(p,days,FREE),0)),h:'Arbeitstage',cls:'t-U'},{k:'Krank',v:fmtN(ppl.reduce((s,p)=>s+absDays(p,days,['K']),0)),h:'Arbeitstage',cls:'t-K'}]);
      h+=section('Standard-Bereich',`<label class="rule big"><span>Neue Mitarbeiter dieser Firma landen automatisch in</span><select id="shRule">${BEREICHE.map(b=>`<option ${(state.rules||{})[f]===b?'selected':''}>${b}</option>`).join('')}</select></label>`);
      h+=section('Verteilung auf Bereiche',BEREICHE.map(b=>[b,ppl.filter(p=>p.bereich===b).length]).filter(x=>x[1]).map(([b,n])=>hbar(`<span class="dot" style="background:${BCOL[b]}"></span>${esc(b)}`,n,ppl.length,BCOL[b],['bereich',b])).join('')||'<div class="empty">–</div>');
      const kws=[...new Set(days.map(isoWeek))];
      h+=section('Ø anwesend pro Kalenderwoche',kws.map(k=>hbar(`KW ${k}`,avgPresent(ppl,daysOfKW(k)),ppl.length,FCOL[f],['week',k],` / ${ppl.length}`)).join(''));
      h+=section(`Mitarbeiter <span class="cnt2">${ppl.length}</span>`,peopleList(ppl,days));
      body.innerHTML=h;
      body.querySelector('#shRule').onchange=e=>{ const b=e.target.value; (state.rules ||= {})[f]=b; const n=state.people.filter(p=>p.firma===f&&p.bereich!==b).length;
        if(n && confirm(`Alle ${n} Mitarbeiter von ${f}, die woanders stehen, jetzt nach „${b}“ verschieben?`)) state.people.forEach(p=>{ if(p.firma===f) p.bereich=b; });
        save(`${f} → ${b}`); };
    }};
}
/* ---------- Bereich ---------- */
function bereichView(b){
  return {key:'b'+b,title:b,short:b,icon:'▦',color:BCOL[b],sub:'Bereich',
    actions:[{label:'Nur diesen Bereich',onClick:()=>{ F.bereich=new Set([b]); closeSheet(); renderAll({anim:true}); }}],
    render:body=>{
      const days=selDays(), wd=days.filter(isWorkday); const ppl=sortPeople(visible().filter(p=>p.bereich===b));
      const avg=avgPresent(ppl,days);
      let h=tiles([{k:'Zugeteilt',v:ppl.length},{k:'Ø anwesend / Tag',v:fmtN(avg),cls:'t-X',h:ppl.length?Math.round(avg/ppl.length*100)+' %':''},{k:'Urlaub & frei',v:fmtN(ppl.reduce((s,p)=>s+absDays(p,days,FREE),0)),h:'Arbeitstage',cls:'t-U'},{k:'Firmen',v:new Set(ppl.map(p=>p.firma)).size}]);
      const firms=[...new Set(ppl.map(p=>p.firma))];
      h+=section('Firmen in diesem Bereich',firms.map(f=>hbar(`<span class="dot" style="background:${FCOL[f]}"></span>${esc(f)}`,ppl.filter(p=>p.firma===f).length,ppl.length,FCOL[f],['firm',f])).join('')||'<div class="empty">Niemand zugeteilt</div>');
      if(ppl.length){
        const mn=minOf(b); const mx=Math.max(1,mn,...wd.map(d=>ppl.reduce((t,p)=>t+present(p,d),0)));
        h+=section('Anwesend pro Tag',`<div class="daychart sr${mn?' hasmin':''}" style="--minh:${mn/mx*100}%">${mn?`<div class="minline" data-tip="Mindestbesetzung ${mn}"><span>Min. ${mn}</span></div>`:''}${wd.map(d=>{const v=ppl.reduce((t,p)=>t+present(p,d),0); const lo=mn&&presB(b,d)<mn; return `<div class="dc${lo?' lo':''}" ${OPEN('day',d+'|'+b)} data-tip="${WD[wdIdx(d)]} ${fmt(d)}: ${fmtN(v)} von ${ppl.length} anwesend${lo?' – unter Mindestbesetzung':''}"><i style="height:${Math.max(3,v/mx*100)}%;background:${lo?'#ef4444':BCOL[b]}"></i><span>${dObj(d).getUTCDate()}</span></div>`;}).join('')}</div><div class="note">Balken antippen = Tagesdetail${mn?' · rot = unter Mindestbesetzung':''}</div>`);
      }
      h+=section(`Mitarbeiter <span class="cnt2">${ppl.length}</span>`,peopleList(ppl,days));
      const cabBtn=/verdrahtung/i.test(b)?section('🧮 Schrank berechnen',`<div class="optrow"><span>Stückliste eines Schaltschranks hochladen<span class="note">PSP-Element, Vorgang und Bezeichnung eintragen – die App schätzt Aufbau- und Verdrahtungszeit.</span></span><button class="btn primary" id="cabOpen">🧮 Schrank berechnen</button></div>`):'';
      body.innerHTML=progSection(b)+psSection(b)+cabBtn+minSection(b)+h;
      psWire(body,b);
      body.querySelector('#cabOpen')?.addEventListener('click',()=>openSheet(cabView(b),true));
      progWire(body,b); minWire(body,b);
    }};
}
/* ---------- Wochenprogramm: Soll-Stunden vs. Kapazität (Personen × Stunden/Tag) ---------- */
const PROG_KEY=LS_KEY+'_prog';
const getProg=()=>{ try{ return JSON.parse(localStorage.getItem(PROG_KEY))||{}; }catch(e){ return {}; } };
const setProg=pr=>{ try{ localStorage.setItem(PROG_KEY,JSON.stringify(pr)); }catch(e){ toast('Speichern fehlgeschlagen'); } };
const hpd=()=>getProg().hpd||10;
const progKey=k=>{ const d=daysOfKW(k)[0]; return dObj(d).getUTCFullYear()+(isoWeek(d)===1&&dObj(d).getUTCMonth()===11?1:0)+'-'+k; };
const npSet=()=>new Set(getProg().np||[]);
/* laufende Woche: ab heute rechnen (Rückstand = Vorgänge mit Ende vor heute, die noch auf der Steuertafel stehen) */
const ywCode=d=>{ const o=dObj(d); const th=new Date(o); th.setUTCDate(o.getUTCDate()+3-((o.getUTCDay()+6)%7)); return String(th.getUTCFullYear()).slice(2)+String(isoWeek(d)).padStart(2,'0')+'.'+(((o.getUTCDay()+6)%7)+1); };
const isCurKW=k=>daysOfKW(k).includes(todayISO());
const restMode=k=>isCurKW(k)&&!getProg().whole;
function capFor(b,k){ return capacity(b,k,restMode(k)?todayISO():null); }
function backlog(e){ const t=ywCode(todayISO()); let h=0; const byDay={}, touched=new Set();
  for(const r of e.rows||[]){ if(r.end&&(r.off||r.ed)) touched.add(r.end); if(r.end&&r.end<t&&r.plan!=null&&!r.off) byDay[r.end]=(byDay[r.end]||0)+r.plan; }
  const ds=new Set([...Object.keys(byDay),...Object.keys(e.days||{}).filter(d=>d<t)]); for(const d of ds) h+=(e.days&&e.days[d]!=null&&!touched.has(d))?e.days[d]:byDay[d]||0;
  return Math.round(h*10)/10; }
function capacity(b,k,from){ const np=npSet(); const ppl=active().filter(p=>p.bereich===b&&!np.has(pkey(p))); const wd=daysOfKW(k).filter(d=>DAYS.includes(d)&&isWorkday(d)&&(!from||d>=from));
  const ph=getProg().ph||{}; const hOf=p=>ph[pkey(p)]??hpd();
  const pt=wd.reduce((s,d)=>s+ppl.reduce((t,p)=>t+present(p,d),0),0);
  const h=wd.reduce((s,d)=>s+ppl.reduce((t,p)=>t+present(p,d)*hOf(p),0),0);
  return {pt,h:Math.round(h*10)/10,wd:wd.length,n:ppl.length,cust:ppl.some(p=>ph[pkey(p)]!=null)}; }
function loadVerdict(soll,c){
  if(soll==null||soll==='') return {cls:'none',t:'kein Programm',d:''};
  const diff=c.h-soll; const per=c.wd?c.wd*hpd():0; const ppl=per?Math.abs(diff)/per:0;
  const r=c.h?soll/c.h:Infinity;
  if(r>1.05) return {cls:'over',t:'Überlast – schaffen wir nicht',d:`${fmtN(-diff)} h zu viel Arbeit · ≈ ${fmtN(Math.round(ppl*10)/10)} Person${Math.abs(ppl-1)<0.05?'':'en'} fehlen`};
  if(r<0.95) return {cls:'under',t:'Unterlast – schaffen wir',d:`${fmtN(diff)} h Luft · ≈ ${fmtN(Math.round(ppl*10)/10)} Person${Math.abs(ppl-1)<0.05?'':'en'} zu viel`};
  return {cls:'ok',t:'passt – schaffen wir',d:`${diff>=0?'+':''}${fmtN(diff)} h`};
}
function progSection(b){
  const pr=getProg(); const mine=pr[b]||{}; const sel=F.kw.size?[...F.kw]:KWS;
  const rows=KWS.map(k=>{ const c=capFor(b,k); const rm=restMode(k); const e=mine[progKey(k)]; const soll=e?.soll; const v=loadVerdict(soll,c); const pct=soll&&c.h?Math.round(soll/c.h*100):null;
    const rs=rm&&e?backlog(e):0; const td=todayISO();
    return `<tr class="${sel.includes(k)||isCurKW(k)?'':'dim'}${isCurKW(k)?' cur':''}" data-k="${k}"><td><b>KW ${k}</b>${isCurKW(k)?`<span class="curb">${rm?`Rest ab ${WD[wdIdx(td)]}`:'laufende Woche'}</span>`:''}<small>${c.wd} AT${rm?' übrig':''}</small></td>
      <td>${fmtN(c.h)} h<small>${fmtN(c.pt)} Pers.-Tage × ${c.cust?'eigene Std.':hpd()+' h'}${c.n?'':' · niemand in der Kapazität'}</small></td>
      <td><input type="text" inputmode="decimal" class="psoll" data-k="${k}" value="${soll!=null?String(soll).replace('.',','):''}" placeholder="Soll h">${rs?`<small class="rsb">davon Rückstand ${fmtN(rs)} h</small>`:''}</td>
      <td><span class="ld ${v.cls}">${v.t}${pct!=null?` · ${pct} %`:''}</span><small>${v.d}</small>${e?.rows?`<div class="pacts"><button class="lnk" data-proj="${k}">📄 ${e.rows.length} Vorgänge</button><button class="lnk del" data-pdel="${k}">🗑 löschen</button></div>`:e?`<div class="pacts"><button class="lnk del" data-pdel="${k}">🗑 löschen</button></div>`:''}</td></tr>`; }).join('');
  return `<section class="sec2 prog"><div class="sec2-h"><h3>📋 Wochenprogramm & Auslastung</h3><span class="note">Kapazität = anwesende Mitarbeiter × <input type="text" inputmode="decimal" id="pHpd" value="${hpd()}" class="phpd"> h pro Tag</span></div>
    ${KWS.some(isCurKW)?`<div class="pmode"><span class="note">Laufende Woche:</span><button class="chip ${getProg().whole?'':'on'}" data-pm="rest">ab heute + Rückstand</button><button class="chip ${getProg().whole?'on':''}" data-pm="whole">ganze Woche</button></div>`:''}
    <div class="pup"><label class="btn primary" for="pFile">📷 Wochenprogramm hochladen</label><input type="file" id="pFile" accept="image/*" multiple hidden>${Object.keys(mine).some(k=>/^\d{4}-\d+$/.test(k))?'<button class="btn small" id="pDelAll">🗑 Wochenprogramm löschen</button>':''}<span class="note">Ein oder mehrere Screenshots der Steuertafel (auch mehrere auf einmal). Die Plan-Stunden werden direkt im Browser ausgelesen – nichts wird hochgeladen.</span></div>
    <div id="pOcr"></div>
    ${(()=>{ const all=sortPeople(active().filter(p=>p.bereich===b)).sort((x,y)=>rank(y)-rank(x)); const np=npSet(); const out=all.filter(p=>np.has(pkey(p))).length;
      return `<details class="pnp" ${out||getProg().npOpen?'open':''}><summary><b>Mitarbeiter in der Kapazität: ${all.length-out} von ${all.length}</b>${out?` <span class="ld under">${out} nicht am Produkt</span>`:''} <span class="note">– Haken raus = arbeitet nicht am Produkt (z. B. Vorbereitung) · rechts: Stunden pro Tag aktiv am Produkt (leer = Standard)</span></summary>
      <div class="pnpl">${all.map(p=>`<label class="pk-row"><input type="checkbox" class="pnpc" value="${esc(pkey(p))}" ${np.has(pkey(p))?'':'checked'}><span class="pk-nm">${esc(fullName(p))}</span><span class="note">${esc(p.firma)}${p.ts?' · Teamsprecher':''}${p.tl?' · Teamleiter':''}</span><span class="phw" data-tip="Stunden pro Tag aktiv am Produkt"><input type="text" inputmode="decimal" class="phi" data-k="${esc(pkey(p))}" value="${(getProg().ph||{})[pkey(p)]!=null?String(getProg().ph[pkey(p)]).replace('.',','):''}" placeholder="${hpd()}" ${np.has(pkey(p))?'disabled':''}> h/Tag</span></label>`).join('')||'<div class="empty">Niemand zugeteilt</div>'}</div></details>`; })()}
    <details class="pvl" ${getProg().chartClosed?'':'open'}><summary><b>📈 Verlauf: Soll gegen Kapazität</b> <span class="note">– so siehst du früh, wann es eng wird</span></summary>${progChart(b)}</details>
    <div class="ptw"><table class="ptbl"><thead><tr><th>Woche</th><th>Kapazität</th><th>Soll (Programm)</th><th>Ergebnis</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
function progSave(b,k,val){
  const pr=getProg(); pr[b]=pr[b]||{}; const key=progKey(k);
  const sv=String(val).trim(); const n=sv.includes(',')?parseFloat(sv.replace(/\./g,'').replace(',','.')):parseFloat(sv);
  if(val===''||isNaN(n)) delete pr[b][key]; else pr[b][key]={soll:n,at:new Date().toISOString()};
  setProg(pr);
}
function progWire(body,b){
  const re=()=>refreshSheet();
  body.querySelectorAll('.psoll').forEach(i=>{ i.onfocus=()=>{ body.dataset.pk=i.dataset.k; }; i.onchange=()=>{ progSave(b,Number(i.dataset.k),i.value.trim()); re(); }; });
  body.querySelectorAll('.pnpc').forEach(c=>c.onchange=()=>{ const pr=getProg(); const np=new Set(pr.np||[]); c.checked?np.delete(c.value):np.add(c.value); pr.np=[...np]; pr.npOpen=true; setProg(pr); re(); });
  body.querySelectorAll('.phi').forEach(i=>{ i.onclick=e=>e.preventDefault(); i.onchange=()=>{ const pr=getProg(); pr.ph=pr.ph||{}; const v=i.value.trim(); const n=parseFloat(v.replace(',','.'));
    if(v===''||isNaN(n)) delete pr.ph[i.dataset.k]; else if(n>=0&&n<=24) pr.ph[i.dataset.k]=n; pr.npOpen=true; setProg(pr); re(); }; });
  const hp=body.querySelector('#pHpd'); hp.onchange=()=>{ const n=parseFloat(hp.value.replace(',','.')); if(n>0&&n<=24){ const pr=getProg(); pr.hpd=n; setProg(pr); } re(); };
  body.querySelector('#pFile').onchange=e=>{ const fs=[...e.target.files]; if(fs.length) progUpload(fs,b,body); };
  body.querySelector('.pvl')?.addEventListener('toggle',e=>{ const pr=getProg(); pr.chartClosed=!e.target.open; setProg(pr); });
  body.querySelectorAll('[data-pm]').forEach(x=>x.onclick=()=>{ const pr=getProg(); pr.whole=x.dataset.pm==='whole'; setProg(pr); re(); });
  body.querySelector('#pDelAll')?.addEventListener('click',()=>{ if(!confirm(`Wochenprogramm für ${b} komplett löschen (alle Wochen)?`)) return; const pr=getProg(); pr[b]={}; setProg(pr); toast('Wochenprogramm gelöscht'); re(); });
  body.querySelectorAll('[data-pdel]').forEach(x=>x.onclick=()=>{ const k=Number(x.dataset.pdel); if(!confirm(`Wochenprogramm KW ${k} für ${b} löschen?`)) return; progSave(b,k,''); toast(`KW ${k} gelöscht`); re(); });
  body.querySelectorAll('[data-proj]').forEach(x=>x.onclick=()=>openSheet(projView(b,Number(x.dataset.proj)),true));
}
let tessP=null;
function loadTess(){ if(window.Tesseract) return Promise.resolve(); if(tessP) return tessP;
  tessP=new Promise((res,rej)=>{ const sc=document.createElement('script'); sc.src='./vendor/tess/tesseract.min.js'; sc.onload=res; sc.onerror=()=>{ tessP=null; rej(new Error('OCR konnte nicht geladen werden')); }; document.head.append(sc); }); return tessP; }
function parseProg(text){
  const num=t=>parseFloat(t.replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'));
  const lines=text.split(/\n/).map(l=>l.trim()).filter(Boolean);
  const nums=[]; const byKW={};
  const NRE=/(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)\s*(h|std\.?|stunden)?/gi;
  for(const l of lines){
    const kw=l.match(/\bKW\s*[:.]?\s*(\d{1,2})\b/i);
    const ns=[...l.replaceAll(/\bKW\s*[:.]?\s*\d{1,2}\b/gi,' ').replaceAll(/\d{1,2}\.\d{1,2}\.(\d{2,4})?/g,' ').matchAll(NRE)].map(m=>({v:num(m[1]),u:!!m[2],line:l})).filter(x=>x.v>0&&x.v<100000);
    nums.push(...ns);
    if(kw&&ns.length){ const best=ns.filter(x=>x.u).at(-1)||ns.at(-1); byKW[Number(kw[1])]=best.v; }
  }
  const sum=lines.filter(l=>/summe|gesamt|total|soll/i.test(l)&&/\d/.test(l)).at(-1);
  let total=null, how='Summe';
  if(sum){ const ns=[...sum.matchAll(NRE)].map(m=>num(m[1])).filter(v=>v>0); total=ns.at(-1)??null; }
  if(total==null){ const li=lines.findLastIndex(l=>/^\W*(summe|gesamt|total)\b/i.test(l)); if(li>=0) for(const l of lines.slice(li+1,li+4)){ const m=[...l.matchAll(NRE)].map(m=>num(m[1])).filter(v=>v>0); if(m.length){ total=m.at(-1); break; } } }
  if(total==null){ const hs=nums.filter(n=>n.u).map(n=>n.v); if(hs.length>1){ const mx=Math.max(...hs), rest=hs.reduce((a,b)=>a+b,0)-mx; if(Math.abs(rest-mx)<=mx*0.01){ total=mx; } else { total=Math.round(hs.reduce((a,b)=>a+b,0)*10)/10; how='alle Stunden-Werte addiert'; } } else if(hs.length===1){ total=hs[0]; how='Stunden-Wert'; } }
  const kwsIn=[...text.matchAll(/\bKW\s*[:.]?\s*(\d{1,2})\b/gi)].map(m=>Number(m[1]));
  return {byKW,total,how,kwsIn:[...new Set(kwsIn)],nums:[...new Map(nums.map(n=>[n.v,n])).values()].sort((a,b)=>b.u-a.u).slice(0,40)};
}
/* --- Steuertafel (SAP) aus Screenshots lesen --- */
const ppNum=t=>parseFloat(String(t).replace(/\s/g,'').replace(',','.'));
const keyOfYW=yw=>`20${yw.slice(0,2)}-${Number(yw.slice(2,4))}`;
function stapRowsFromWords(words,lines){
  const W=words.filter(w=>w.t&&w.t.trim()&&w.x1>w.x0);
  if(!W.length) return [];
  const sl=lines.filter(l=>l.x1-l.x0>200).map(l=>(l.y1-l.y0)/(l.x1-l.x0)).sort((a,b)=>a-b);
  const slope=sl.length?sl[Math.floor(sl.length/2)]:0;
  const hs=W.map(w=>w.y1-w.y0).sort((a,b)=>a-b); const h=hs[Math.floor(hs.length/2)]||12;
  const pts=W.map(w=>({...w,yy:(w.y0+w.y1)/2-((w.x0+w.x1)/2)*slope})).sort((a,b)=>a.yy-b.yy);
  const rows=[]; let cur=[], last=null;
  for(const w of pts){ if(last!=null&&w.yy-last>h*0.55){ rows.push(cur); cur=[]; } cur.push(w); last=cur.reduce((s,x)=>s+x.yy,0)/cur.length; }
  if(cur.length) rows.push(cur);
  return rows.map(r=>({y:r[0].yy,t:r.sort((a,b)=>a.x0-b.x0).map(w=>w.t).join(' ')}));
}
function parseStapRow(t){
  const o={};
  const L=t.match(/(\S+)\s+[|(\[]?(\d{7})[|)\]]?\s+\W?(\d{4})\b(.*)$/);
  if(L){ let psp=L[1].replace(/^[^A-Za-z0-9]+/,'').replace(/[^A-Za-z0-9]+$/,''); if(!/\d/.test(psp)||psp.length<5) psp='';
    o.psp=psp; o.auftr=L[2]; o.vrg=L[3]; const rest=L[4];
    const kt=rest.match(/(\((?:VM|UM|WM|END|NL)\)[^]*?)(?=\s+1\d{7}\b|\s+[A-Z][A-Z1!]?\/|$)/); if(kt) o.kurz=kt[1].replace(/\s+/g,' ').trim().slice(0,60);
    const bz=rest.match(/\b([A-Z]{1,2})[\/!|1]([A-Z]{1,3}\d{0,3})\b/); if(bz) o.bez=bz[1]+'/'+bz[2];
    if(bz){ let an=rest.slice(rest.indexOf(bz[0])+bz[0].length); an=an.split(/P[il1]?[ae]?n\s*abge|Pkan|Pbin/)[0]; an=an.replace(/^[\s\[\]|{(\d?]{0,5}(?=[+A-Za-z])/,'').replace(/[\[|{(]+\s*\S?\s*$/,'').replace(/\s+/g,' ').trim(); if(an) o.anm=an.slice(0,40); }
  }
  const T=t.match(/(\d{4}[.,]\d{1,2})\D{0,6}?(\d{1,3},\d)\D{0,6}?(2\d)(\d{2})[.,]([1-7])\b/)||(L?t.match(/()(\d{1,3},\d)\s*\W?\s*(2\d)(\d{2})[.,]([1-7])\b/):null);
  if(T&&Number(T[4])>=1&&Number(T[4])<=53){ o.plan=ppNum(T[2]); o.end=`${T[3]}${T[4]}.${T[5]}`; }
  if(!L&&!o.plan){ const S=t.match(/^\W*(\d{1,3},\d)\W{0,4}(2\d)(\d{2})[.,]([1-7])\W*$/)||(t.replace(/[^\w,.]/g,'').length<26?t.match(/(\d{1,3},\d)\W{0,4}(2\d)(\d{2})[.,]([1-7])\b/):null);
    if(S&&Number(S[3])>=1&&Number(S[3])<=53) return {total:ppNum(S[1]),day:`${S[2]}${S[3]}.${S[4]}`}; }
  if(o.plan!=null&&o.plan>200) delete o.plan;
  return (L||o.plan!=null)?o:null;
}
function parseStap(rows){
  const ops=[], days={};
  for(const r of rows){ const x=parseStapRow(r.t); if(!x) continue; if(x.total!=null){ days[x.day]=x.total; continue; } ops.push(x); }
  return {ops,days};
}
function stapWeekSums(ops,days){
  const byKey={};
  const add=(k,field,v)=>{ byKey[k]=byKey[k]||{rows:[],days:{}}; if(field==='row') byKey[k].rows.push(v); else byKey[k].days[field]=v; };
  for(const [d,v] of Object.entries(days)) add(keyOfYW(d),d,v);
  for(const o of ops) if(o.end) add(keyOfYW(o.end),'row',o);
  return byKey;
}
function stapSoll(e){
  const byDay={}, touched=new Set(); for(const r of e.rows||[]){ if(r.end&&(r.off||r.ed)) touched.add(r.end); if(r.end&&r.plan!=null&&!r.off) byDay[r.end]=(byDay[r.end]||0)+r.plan; }
  const ds=new Set([...Object.keys(byDay),...Object.keys(e.days||{})]);
  let s=0; for(const d of ds) s+= (e.days&&e.days[d]!=null&&!touched.has(d))?e.days[d]:byDay[d]||0;
  return Math.round(s*10)/10;
}
async function ocrImage(worker,file,onp){
  const url=URL.createObjectURL(file); const im=new Image(); im.src=url; await im.decode();
  const f=Math.min(3,Math.max(1,4200/im.width)); const c=document.createElement('canvas'); c.width=Math.round(im.width*f); c.height=Math.round(im.height*f);
  const x=c.getContext('2d'); x.filter='grayscale(1) contrast(1.25)'; x.imageSmoothingQuality='high'; x.drawImage(im,0,0,c.width,c.height);
  const r=await worker.recognize(c,{},{blocks:true,text:true});
  const words=[], lines=[];
  for(const bl of r.data.blocks||[]) for(const pa of bl.paragraphs||[]) for(const li of pa.lines||[]){ lines.push(li.baseline); for(const w of li.words||[]) words.push({t:w.text,x0:w.bbox.x0,x1:w.bbox.x1,y0:w.bbox.y0,y1:w.bbox.y1}); }
  return {url,text:r.data.text||'',words,lines};
}
async function progUpload(files,b,body,mode){
  const box=body.querySelector(mode==='ps'?'#psOcr':'#pOcr');
  box.innerHTML=`<div class="pocr"><div class="pinfo"><div class="pst"><span class="spin"></span> Lese ${files.length} Bild${files.length>1?'er':''} … <span id="pPct"></span></div></div></div>`;
  let worker;
  try{
    await loadTess();
    const base=new URL('./vendor/tess/',location.href).href; let cur=0;
    worker=await Tesseract.createWorker('deu',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base.replace(/\/$/,''),workerBlobURL:false,
      logger:m=>{ const el=document.querySelector('.sh-body #pPct'); if(el&&m.status==='recognizing text') el.textContent=`Bild ${cur+1}/${files.length} · ${Math.round(m.progress*100)} %`; }});
    await worker.setParameters({preserve_interword_spaces:'1'});
    const allOps=[], allDays={}, texts=[], urls=[]; const seen=new Set(); const pbis=[];
    for(cur=0;cur<files.length;cur++){
      const o=await ocrImage(worker,files[cur]); urls.push(o.url); texts.push(o.text);
      if(mode==='ps'){ const pb=pbiFromWords(o.words); if(pb){ pbis.push(pb); continue; } }
      const {ops,days}=parseStap(stapRowsFromWords(o.words,o.lines));
      Object.assign(allDays,days);
      for(const op of ops){ const k=op.auftr&&op.vrg?op.auftr+'|'+op.vrg+'|'+(op.bez||''):null; if(k){ if(seen.has(k)) continue; seen.add(k); } allOps.push(op); }
    }
    if(pbis.length){ await worker.terminate(); worker=null; pbiStore(b,pbis,texts,`<div class="pshots">${urls.map(u=>`<img src="${u}" alt="Screenshot">`).join('')}</div>`); return; }
    const ok=allOps.some(o=>o.end)||Object.keys(allDays).length;
    if(!ok&&parseProg(texts.join('\n')).total==null){ await worker.setParameters({tessedit_pageseg_mode:'11'}); for(const f of files) texts.push((await worker.recognize(f)).data.text||''); }
    await worker.terminate(); worker=null;
    const shots=`<div class="pshots">${urls.map(u=>`<img src="${u}" alt="Screenshot">`).join('')}</div>`;
    if(mode==='ps'){ psStore(b,allOps,allDays,texts,shots,ok); return; }
    if(!ok){
      // kein Steuertafel-Format erkannt → einfache Zahlensuche
      const r=parseProg(texts.join('\n')); const target=Number(body.dataset.pk)||(r.kwsIn.find(k=>KWS.includes(k)))||(F.kw.size===1?[...F.kw][0]:KWS.find(k=>daysOfKW(k).some(d=>d>=todayISO()))||KWS[0]);
      if(r.total!=null) progSave(b,target,String(r.total));
      renderSheet('refresh'); const nb=document.querySelector('.sh-body #pOcr'); if(!nb) return;
      nb.innerHTML=`<div class="pocr">${shots}<div class="pinfo"><div class="pst ${r.total!=null?'ok':'warn'}">${r.total!=null?`✓ KW ${target}: ${fmtN(r.total)} h übernommen (${r.how})`:'Keine Steuertafel erkannt – bitte Stunden unten eintippen.'}</div><details><summary>Erkannter Text</summary><pre>${esc(texts.join('\n---\n'))}</pre></details></div></div>`;
      return;
    }
    const wk=stapWeekSums(allOps,allDays);
    { const cur=KWS.find(isCurKW); if(cur){ const ck=progKey(cur); const num=key=>{ const [y,w]=key.split('-').map(Number); return y*100+w; };
      for(const key of Object.keys(wk)) if(num(key)<num(ck)){ wk[ck]=wk[ck]||{rows:[],days:{}}; wk[ck].rows.push(...wk[key].rows); Object.assign(wk[ck].days,wk[key].days); delete wk[key]; } } }
    const loose=allOps.filter(o=>!o.end);
    const pr=getProg(); pr[b]=pr[b]||{}; const done=[];
    for(const [key,e] of Object.entries(wk)){
      const ent={rows:e.rows.map(({psp,auftr,vrg,kurz,anm,bez,plan,end})=>({psp,auftr,vrg,kurz,anm,bez,plan,end})),days:e.days,src:'stap',at:new Date().toISOString()};
      ent.soll=stapSoll(ent); pr[b][key]=ent; done.push([key,ent]);
    }
    if(loose.length&&done.length){ const [,ent]=done.sort((a,b)=>b[1].rows.length-a[1].rows.length)[0]; loose.forEach(o=>ent.rows.push({...o,plan:o.plan??null,end:null})); }
    setProg(pr);
    renderSheet('refresh'); const nb=document.querySelector('.sh-body #pOcr'); if(!nb) return;
    const kwOf=key=>Number(key.split('-')[1]);
    const res=done.sort().map(([key,ent])=>{ const k=kwOf(key); const c=KWS.includes(k)?capFor(b,k):null; const v=c?loadVerdict(ent.soll,c):null;
      const rs=restMode(k)?backlog(ent):0;
      return `<div class="pres ${v?v.cls:''}"><b>KW ${k}: ${fmtN(ent.soll)} h</b> laut Steuertafel${rs?` (davon ${fmtN(rs)} h Rückstand)`:''}${c?` · Kapazität${restMode(k)?` ab ${WD[wdIdx(todayISO())]}`:''} ${fmtN(c.h)} h → <span class="ld ${v.cls}">${v.t}</span>`:' · KW nicht im Einsatzplan'}<button class="lnk" data-proj2="${k}">📄 ${ent.rows.length} Vorgänge</button></div>`; }).join('');
    const nPlan=allOps.filter(o=>o.plan!=null).length, nDays=Object.keys(allDays).length;
    const bad=allOps.length&&nPlan<allOps.length*0.7&&!nDays;
    nb.innerHTML=`<div class="pocr">${shots}<div class="pinfo">${res}${bad?`<div class="pst warn">⚠ Bild schlecht lesbar – nur bei ${nPlan} von ${allOps.length} Vorgängen wurden Plan-Stunden erkannt. Bitte echte Screenshots verwenden (am PC: Windows-Taste + Umschalt + S), keine Handyfotos vom Bildschirm.</div>`:''}<div class="note">${allOps.length} Vorgänge erkannt (${nPlan} mit Plan-Stunden) · ${nDays} Tagessummen (gelbe Zeilen)${loose.length?` · ${loose.length} ohne Datum`:''}. Bitte in „Vorgänge“ prüfen und ggf. korrigieren.</div>
      <details><summary>Erkannter Text</summary><pre>${esc(texts.join('\n---\n'))}</pre></details></div></div>`;
    nb.querySelectorAll('[data-proj2]').forEach(x=>x.onclick=()=>openSheet(projView(b,Number(x.dataset.proj2)),true));
  }catch(err){ try{ worker&&await worker.terminate(); }catch(e){} box.innerHTML=`<div class="pst warn">Texterkennung fehlgeschlagen (${esc(err.message||String(err))}). Bitte die Stunden unten eintippen.</div>`; }
}
function projView(b,k,psKey){
  const PS=!!psKey;
  return {key:'pj'+b+k+(PS?'ps':''),title:`${PS?'Produktionssitzung':'Wochenprogramm'} KW ${k}`,short:`KW ${k}`,icon:PS?'🏭':'📄',color:BCOL[b],sub:`${b} · Vorgänge aus der Steuertafel${PS?' · verbindlich':''}`,
    actions:[{label:`🗑 ${PS?'Produktionssitzung':'Wochenprogramm'} löschen`,onClick:()=>{ if(!confirm(`${PS?'Produktionssitzung':'Wochenprogramm'} KW ${k} für ${b} löschen?`)) return; if(PS){ const pr=getProg(); if(pr[b]?.ps) delete pr[b].ps[psKey]; setProg(pr); } else progSave(b,k,''); closeSheet(); toast(`KW ${k} gelöscht`); }}],
    render:body=>{
      const pr=getProg(); const e=PS?pr[b]?.ps?.[psKey]:pr[b]?.[progKey(k)];
      if(!e||!e.rows){ body.innerHTML='<div class="empty">Kein Programm für diese Woche.</div>'; return; }
      const locked=PS&&psLocked(e);
      const c=PS?psCap(b,e):capFor(b,k); const v=c?loadVerdict(e.soll,c):{cls:'none',t:'KW nicht im Einsatzplan',d:''}; const rs=PS?psBack(e):restMode(k)?backlog(e):0;
      const ds=[...new Set([...e.rows.map(r=>r.end||'—'),...Object.keys(e.days||{})])].sort();
      const tcode=ywCode(todayISO());
      const dayName=d=>{ if(d==='—') return 'ohne Datum'; if(PS?d<e.from:(restMode(k)&&d<tcode)) return `⏪ ${PS?'aus Vorwochen':'Rückstand'} (${d})`; const n=Number(d.split('.')[1]); return `${['','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag'][n]||''} (${d})`; };
      let h=(PS?`<div class="psst ${locked?'lk':''}">${locked?`🔒 Festgeschrieben seit Mo ${fmt(e.mon)} 13:00 – das ist das verbindliche Programm.`:`🔓 Änderbar bis Mo ${fmt(e.mon)} 13:00 (letztes Update in der Produktionssitzung)`}</div>`:'')+tiles([{k:'Soll laut Steuertafel',v:fmtN(e.soll)+' h',h:rs?`davon ${PS?'aus Vorwochen':'Rückstand'} ${fmtN(rs)} h`:''},{k:!PS&&restMode(k)?`Kapazität ab ${WD[wdIdx(todayISO())]}`:'Kapazität',v:c?fmtN(c.h)+' h':'–',cls:'t-X',h:c?`${c.wd} Arbeitstage`:''},{k:'Ergebnis',v:`<span class="ld ${v.cls}">${v.t}</span>`,h:v.d},{k:'Vorgänge',v:e.rows.length}]);
      h+=ds.map(d=>{ const rs=e.rows.map((r,i)=>[r,i]).filter(([r])=>(r.end||'—')===d); const sum=rs.reduce((s,[r])=>s+(r.off?0:(r.plan||0)),0); const tot=e.days?.[d];
        return `<section class="sec2"><div class="sec2-h"><h3>${dayName(d)} <span class="cnt2">${rs.length}</span></h3><span class="note">${tot!=null&&!rs.some(([r])=>r.off||r.ed)?`Tagessumme <b>${fmtN(tot)} h</b> (gelbe Zeile)${Math.abs(tot-sum)>0.05?` · Zeilen ergeben ${fmtN(sum)} h`:''}`:`Summe <b>${fmtN(sum)} h</b>${tot!=null?` (geändert, gelbe Zeile war ${fmtN(tot)} h)`:''}`}</span></div>
          <div class="ptw"><table class="ptbl pjt"><thead><tr><th>PSP-Element</th><th>Vorgang</th><th>Kurztext</th><th>Anmerkung</th><th>E-Plan h</th><th></th></tr></thead><tbody>
          ${rs.map(([r,i])=>`<tr class="${r.off?'off':''}"><td><b>${esc(r.psp||'?')}</b><small>${esc(r.auftr||'')}</small></td><td>${esc(r.vrg||'')}</td><td>${esc(r.kurz||'')}</td><td>${esc(r.anm||'')}</td><td><input type="text" inputmode="decimal" class="pjh" data-i="${i}" value="${r.plan!=null?String(r.plan).replace('.',','):''}" ${locked?'disabled':''}></td><td><button class="lnk del" data-pjx="${i}" ${locked?'disabled':''} title="Zeile ${r.off?'wieder mitzählen':'nicht mitzählen'}">${r.off?'↺':'✕'}</button></td></tr>`).join('')||'<tr><td colspan="6" class="note">Nur Tagessumme erkannt</td></tr>'}
          </tbody></table></div></section>`; }).join('');
      body.innerHTML=h;
      const save=()=>{ e.soll=stapSoll(e); setProg(pr); refreshSheet(); };
      body.querySelectorAll('.pjh').forEach(i=>i.onchange=()=>{ const n=ppNum(i.value); e.rows[i.dataset.i].plan=isNaN(n)?null:n; e.rows[i.dataset.i].ed=true; save(); });
      body.querySelectorAll('[data-pjx]').forEach(x=>x.onclick=()=>{ const r=e.rows[x.dataset.pjx]; r.off=!r.off; save(); });
    }};
}
/* ---------- Status ---------- */
function statusView(code){
  const codes=code==='FREE'?FREE:[code];
  const name=code==='FREE'?'Urlaub & frei':ST[code]?.n||code;
  return {key:'s'+code,title:name,short:name,icon:'●',color:{U:'#d97706',UU:'#92400e',TZ:'#0d9488',AB:'#d97706',ZA:'#2563eb',K:'#dc2626',S:'#7c3aed',X:'#db2777',FREE:'#d97706'}[code],sub:'Im gewählten Zeitraum und Filter',
    render:body=>{
      const days=selDays(); const vis=visible();
      if(code==='X'){ body.innerHTML=section('Anwesend',peopleList(sortPeople(vis.filter(p=>days.some(d=>present(p,d)>0))),days,p=>`<span class="badge s-X">${fmtN(days.filter(isWorkday).reduce((s,d)=>s+present(p,d),0))} T da</span>`)); return; }
      const ppl=vis.map(p=>[p,absDays(p,days,codes)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
      const tot=ppl.reduce((s,x)=>s+x[1],0);
      let h=tiles([{k:'Personen',v:ppl.length},{k:'Arbeitstage gesamt',v:fmtN(tot)},{k:'Ø pro Person',v:ppl.length?fmtN(tot/ppl.length):'0'}]);
      h+=section('Personen',ppl.length?`<div class="plist">${ppl.map(([p,n])=>`<div class="prow tall" ${OPEN('person',p.id)}>${avatarHTML(p)}<div class="pr-main"><div class="pr-n">${esc(fullName(p))}</div><div class="pr-s">${esc(p.firma)} · ${ranges(p,days,codes).map(r=>`${fmt(r.from)}${r.to!==r.from?'–'+fmt(r.to):''}`).join(', ')}</div></div><div class="pr-r"><span class="badge s-${codes[0]}">${fmtN(n)} T</span></div><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></div>`).join('')}</div>`:'<div class="empty">Keine Einträge</div>');
      body.innerHTML=h;
    }};
}
/* ---------- Woche ---------- */
function weekView(k){
  return {key:'w'+k,title:`Kalenderwoche ${k}`,short:`KW ${k}`,icon:`<b>${k}</b>`,color:'#6366f1',sub:`${fmtY(daysOfKW(k)[0])} – ${fmtY(daysOfKW(k).at(-1))}`,
    render:body=>{
      const vis=visible(); const ds=daysOfKW(k);
      let h=section('Tage',`<div class="plist">${ds.map(d=>{const v=vis.reduce((t,p)=>t+present(p,d),0); const fr=vis.filter(p=>{const x=dayOf(p,d);return x&&FREE.includes(x.s);}).length; const kr=vis.filter(p=>dayOf(p,d)?.s==='K').length;
        return `<div class="prow" ${OPEN('day',d)}><span class="av day ${isHol(d)?'hol':isWE(d)?'we':isClosed(d)?'cl':''}">${dObj(d).getUTCDate()}</span><div class="pr-main"><div class="pr-n">${dayLabel(d)} ${dayTag(d)}</div><div class="pr-s">${fmtN(v)} anwesend · ${fr} frei${kr?` · ${kr} krank`:''}</div></div><div class="pr-r"><span class="mini"><i style="width:${vis.length?Math.round(v/vis.length*100):0}%"></i></span></div><svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></div>`;}).join('')}</div>`);
      body.innerHTML=h;
    }};
}
/* ---------- Kennzahlen ---------- */
function kpiView(which){
  const vis=visible(), days=selDays(), wd=days.filter(isWorkday);
  if(which==='people'){ const ex=sortPeople(state.people.filter(p=>p.ex&&matches(p)));
    return {key:'k1',title:'Mitarbeiter',short:'Mitarbeiter',icon:'👥',color:'#3b6cff',sub:`${vis.length+ex.length} Mitarbeiter · ${vis.length} berücksichtigt${ex.length?` · ${ex.length} nicht berücksichtigt`:''}`,
    render:body=>{ const vis=visible(), days=selDays(), ex=sortPeople(state.people.filter(p=>p.ex&&matches(p)));
      const firms=FIRMEN.filter(f=>vis.some(p=>p.firma===f));
      const role=p=>(p.ts?'<span class="badge tsb">Teamsprecher</span>':'')+(p.tl?'<span class="badge tlb">Teamleiter</span>':'');
      const pc=l=>{ const wd=days.filter(isWorkday); if(!l.length||!wd.length) return 0; return Math.round(wd.reduce((s,d)=>s+l.reduce((t,p)=>t+present(p,d),0),0)/wd.length/l.length*100); };
      const pcCls=v=>v>=80?'ok':v>=60?'mid':'low';
      const wl=F.kw.size?'KW '+[...F.kw].join(', '):'alle Wochen';
      const dep=pc(vis);
      body.innerHTML=`<div class="wkpick"><span class="note">Woche:</span><button class="chip ${F.kw.size?'':'on'}" data-wk="__all">Alle</button>${KWS.map(k=>`<button class="chip ${F.kw.has(k)?'on':''}" data-wk="${k}">KW ${k}</button>`).join('')}</div>`
        +`<div class="deppct ${pcCls(dep)}"><div class="ring" style="--p:${dep}"><b>${dep} %</b></div><div><div class="k">Abteilung anwesend</div><div class="v">${dep} % <small>· ${wl}</small></div><div class="note">Ø ${fmtN(avgPresent(vis,days))} von ${vis.length} Mitarbeitern pro Arbeitstag</div></div></div>`
        +`<section class="sec2"><div class="sec2-h"><h3>Anwesenheit pro Firma <span class="note">${wl}</span></h3></div>${firms.map(f=>{ const l=vis.filter(p=>p.firma===f), v=pc(l); return `<div class="fpct ${pcCls(v)}" ${OPEN('firm',f)}><span class="fl"><span class="dot" style="background:${FCOL[f]}"></span>${esc(f)}</span><span class="ht"><i style="width:${v}%"></i></span><b>${v} %</b><span class="note">Ø ${fmtN(avgPresent(l,days))}/${l.length}</span></div>`; }).join('')}</section>`
        +tiles([{k:'Mitarbeiter',v:vis.length+ex.length,h:'gesamt'},{k:'Berücksichtigt',v:vis.length,h:'im Plan',cls:'t-X'},{k:'Nicht berücksichtigt',v:ex.length,h:'ausgeblendet',cls:'t-AB'},{k:'Firmen',v:firms.length}])
        +firms.map(f=>{ const l=sortPeople(vis.filter(p=>p.firma===f)).sort((a,b)=>rank(b)-rank(a)); const v=pc(l);
          return `<section class="sec2"><div class="sec2-h"><h3 ${OPEN('firm',f)}><span class="dot" style="background:${FCOL[f]}"></span>${esc(f)} <span class="cnt2">${l.length}</span> <span class="pcb ${pcCls(v)}" data-tip="Anwesend (${wl})">${v} % da</span></h3><span class="note">${[...new Set(l.map(p=>p.bereich))].map(esc).join(' · ')}</span></div>${peopleList(l,days,role)}</section>`; }).join('')
        +`<section class="sec2 exsec"><div class="sec2-h"><h3>Mitarbeiter, die nicht berücksichtigt werden <span class="cnt2">${ex.length}</span></h3><span class="note">werden im Plan ausgeblendet und nicht gezählt</span></div>${ex.length?peopleList(ex,days):'<div class="empty">Keine</div>'}</section>`;
      body.querySelectorAll('[data-wk]').forEach(b=>b.onclick=()=>{ const v=b.dataset.wk; if(v==='__all') F.kw.clear(); else { const k=Number(v); if(F.kw.size===1&&F.kw.has(k)) F.kw.clear(); else F.kw=new Set([k]); } saveUI(); renderAll(); refreshSheet(); });
    }}; }
  if(which==='avg') return {key:'k2',title:'Anwesenheit pro Tag',short:'Anwesenheit',icon:'📈',color:'#0ea5e9',sub:`${wd.length} Arbeitstage · ${vis.length} Personen im Filter`,
    render:body=>{ const per=wd.map(d=>vis.reduce((t,p)=>t+present(p,d),0)); const mx=Math.max(1,...per);
      const best=wd[per.indexOf(Math.max(...per))], worst=wd[per.indexOf(Math.min(...per))];
      body.innerHTML=tiles([{k:'Ø pro Tag',v:fmtN(per.reduce((a,b)=>a+b,0)/(per.length||1)),cls:'t-X'},{k:'Höchster Tag',v:fmtN(Math.max(...per)),h:best?dayLabel(best):'',open:best?['day',best]:null},{k:'Niedrigster Tag',v:fmtN(Math.min(...per)),h:worst?dayLabel(worst):'',open:worst?['day',worst]:null}])
        +section('Alle Arbeitstage',`<div class="daychart tall">${wd.map((d,i)=>`<div class="dc" ${OPEN('day',d)} data-tip="${dayLabel(d)}: ${fmtN(per[i])} anwesend"><i style="height:${Math.max(3,per[i]/mx*100)}%"></i><span>${dObj(d).getUTCDate()}</span></div>`).join('')}</div>`)
        +section('Pro Woche',[...new Set(wd.map(isoWeek))].map(k=>hbar(`KW ${k}`,avgPresent(vis,daysOfKW(k)),vis.length,'#0ea5e9',['week',k],` / ${vis.length}`)).join('')); }};
  if(which==='free') return statusView('FREE');
  if(which==='range') return {key:'k4',title:'Zeitraum',short:'Zeitraum',icon:'📅',color:'#6366f1',sub:`${fmtY(days[0])} – ${fmtY(days.at(-1))}`,
    render:body=>{ const kws=[...new Set(days.map(isoWeek))];
      body.innerHTML=tiles([{k:'Arbeitstage',v:wd.length},{k:'Feiertage',v:days.filter(isHol).length,cls:'t-K'},{k:'Brückentage',v:days.filter(d=>CAL[d]==='betriebsruhe').length,cls:'t-U'},{k:'Geschlossen',v:days.filter(isClosed).length,h:'24.12. / 31.12.'},{k:'Wochen',v:kws.length}])
        +section('Kalender',`<div class="mcal">${WD.map(w=>`<b>${w}</b>`).join('')}${kws.map(k=>daysOfKW(k).map(d=>`<div class="mc ${isHol(d)?'hol':isWE(d)?'we':isClosed(d)?'cl':CAL[d]==='betriebsruhe'?'br':''} ${days.includes(d)?'':'off'}" ${OPEN('day',d)} data-tip="${dayLabel(d)}"><span>${dObj(d).getUTCDate()}</span><small>${fmtN(vis.reduce((t,p)=>t+present(p,d),0))}</small></div>`).join('')).join('')}</div><div class="note">Zahl = anwesende Personen · antippen = Tagesdetail</div>`)
        +section('Wochen',kws.map(k=>hbar(`KW ${k}`,avgPresent(vis,daysOfKW(k)),vis.length,'#6366f1',['week',k],` / ${vis.length}`)).join('')); }};
}

/* ---------- Tooltip ---------- */
let tipEl=null;
document.addEventListener('pointerover',e=>{
  if(e.pointerType==='touch') return;
  const t=e.target.closest?.('[data-tip]'); if(!t){ if(tipEl) tipEl.style.opacity=0; return; }
  if(!tipEl){ tipEl=document.createElement('div'); tipEl.className='tip'; document.body.append(tipEl); }
  tipEl.textContent=t.dataset.tip; const r=t.getBoundingClientRect();
  tipEl.style.opacity=1; const w=tipEl.offsetWidth;
  tipEl.style.left=Math.min(innerWidth-w-8,Math.max(8,r.left+r.width/2-w/2))+'px';
  tipEl.style.top=(r.top-tipEl.offsetHeight-8<4? r.bottom+8 : r.top-tipEl.offsetHeight-8)+'px';
});
addEventListener('scroll',()=>{ if(tipEl) tipEl.style.opacity=0; },true);



/* ---------- Abteilungsliste (nur im Browser gespeichert) ---------- */
const ROSTER_KEY='einsatzplan_v2_roster';
const getRoster=()=>localStorage.getItem(ROSTER_KEY)||'';
const setRoster=t=>{ if(t&&t.trim()) localStorage.setItem(ROSTER_KEY,t); else localStorage.removeItem(ROSTER_KEY); };
const norm=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ß/g,'ss').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim().replace(/\b(jr|jun|jnr)\b/g,'junior').replace(/\b(sr|sen|snr)\b/g,'senior');
const BER_ALIAS=[['Klemmkasten',/^klemm/],['Verdrahtung',/^verdraht/],['Pult',/^pult/],['Support',/^(support|beschrift)/],['Aufbau',/^aufbau/],['Büro',/^(buro|bueuro|buero|office)/],['Maschinenpark',/^(maschin|masch\b|maschienen)/]];
function berOf(tok){ const n=norm(tok); for(const [b,re] of BER_ALIAS) if(re.test(n)) return b; return null; }
const TL_RE=/^(teamleiter(in)?|tl|teamleitung|leiter(in)?|vorarbeiter(in)?)$/;
const TS_RE=/^(teamsprecher(in)?|ts|sprecher(in)?)$/;
const ETL_RE=/^(ersatz ?(teamleiter(in)?|tl|leiter(in)?)?|stellvertret(er|erin|ung|ender|ende)( ?(teamleiter(in)?|tl))?|stv ?(tl|teamleiter)?|vertretung( ?tl)?|vize ?(teamleiter|tl)?)$/;
const EX_RE=/(nicht.*(einbezogen|einbeziehen|beruecksichtig|berucksichtig|beachten|zaehlen|zahlen|mitzahlen|planen))|ausgeschlossen|ausnahmen|ignorieren|nicht dabei/;
// Tippfehler bei Rollen tolerieren („Temsprecher“, „Temleiter“)
function roleOf(n){ if(ETL_RE.test(n)) return 'etl'; if(TL_RE.test(n)) return 'tl'; if(TS_RE.test(n)) return 'ts'; if(n.includes(' ')) return null;
  if(n.length>=7){ if(n.length>=12&&ratio(n,'ersatzteamleiter')>=0.75) return 'etl'; if(ratio(n,'teamsprecher')>=0.75) return 'ts'; if(ratio(n,'teamleiter')>=0.75) return 'tl'; } return null; }
// aus Excel kopiert (Spalten mit Tabs) → je Spalte untereinander
function normRosterText(t){
  t=String(t||'').replace(/\r/g,'');
  const rows=t.split('\n'); if(rows.filter(x=>x.includes('\t')).length<2) return t;
  const cells=rows.map(x=>x.split('\t')); const nc=Math.max(...cells.map(c=>c.length)); const out=[];
  for(let c=0;c<nc;c++){ const col=cells.map(x=>(x[c]||'').trim()).filter(Boolean); if(col.length){ out.push(...col,''); } }
  return out.join('\n').trim();
}
// Zeilen: „Name; Bereich; Teamleiter“ – oder Überschriftenzeile „Pult:“ und darunter die Namen
function parseRoster(text){
  const out=[]; let cur=null; let li=-1;
  for(let line of normRosterText(text).split('\n')){ li++;
    line=line.replace(/^\s*[-•*\d.)]+\s+/,'').trim(); if(!line) continue;
    const head=line.replace(/[:：]\s*$/,'');
    if(EX_RE.test(norm(head)) && !/;/.test(line)){ cur='EX'; continue; }
    if(berOf(head) && norm(head).split(' ').length<=2 && !/[;\t]/.test(line)){ cur=berOf(head); continue; }
    line=line.replace(/\(([^)]*)\)/g,(m,x)=>{ const n=norm(x); return (roleOf(n)||berOf(x)&&n.split(' ').length<=2)?' ; '+x:' '; }).trim();
    let toks=line.split(/\t|;|\s[|–—-]\s|:\s*/).map(t=>t.trim()).filter(Boolean);
    let ber=null, tl=false, ts=false, etl=false, exT=false; const nameParts=[];
    for(const t of toks){ const n=norm(t);
      const ro=roleOf(n); if(ro==='etl'){ etl=true; continue; } if(ro==='tl'){ tl=true; continue; } if(ro==='ts'){ ts=true; continue; }
      if(EX_RE.test(n)){ exT=true; continue; }
      if(/\b(teamsprecher(in)?|ts)\b/.test(n) && n.split(' ').length>1){ ts=true; const rest=n.replace(/\b(teamsprecher(in)?|ts)\b/g,'').trim(); const b2=berOf(rest); if(b2&&rest.split(' ').length<=2){ ber=b2; continue; } if(rest) nameParts.push(t.replace(/\b(Teamsprecher(in)?|TS)\b/gi,'').trim()); continue; }
      if(/\b(teamleiter(in)?|tl)\b/.test(n) && n.split(' ').length>1){ tl=true; const rest=n.replace(/\b(teamleiter(in)?|tl)\b/g,'').trim(); const b2=berOf(rest); if(b2&&rest.split(' ').length<=2){ ber=b2; continue; } nameParts.push(t.replace(/\b(Teamleiter(in)?|TL)\b/gi,'').trim()); continue; }
      const b=berOf(t); if(b && n.split(' ').length<=2 && nameParts.length){ ber=b; continue; }
      nameParts.push(t);
    }
    const name=nameParts.join(' ').trim(); if(!name) continue;
    const ex=exT || (cur==='EX' && !ber); out.push({name, ber:ex?null:(ber||cur), tl, ts, etl, ex, exT, li, inl:!!ber});
  }
  return out;
}
function matchPerson(people,name){
  const n=norm(name); if(!n) return null;
  if(/^\d{3,}$/.test(n)) return people.find(p=>String(p.pnr)===n)||null;
  const w=n.split(' ');
  const words=p=>new Set((norm(p.nach)+' '+norm(p.vor)).split(' ').filter(Boolean));
  let c=people.filter(p=>{ const s=words(p); return w.length===s.size && w.every(x=>s.has(x)); });
  if(c.length===1) return c[0];
  c=people.filter(p=>{ const s=words(p); return w.every(x=>s.has(x)); });
  if(c.length===1) return c[0];
  c=people.filter(p=>w.includes(norm(p.nach)) && (w.length===1 || w.some(x=>norm(p.vor).startsWith(x)||x.startsWith(norm(p.vor).split(' ')[0]))));
  if(c.length===1) return c[0];
  return fuzzyPerson(people,w);
}
// Tippfehler: ähnlichsten Namen aus der PDF nehmen (die PDF-Schreibweise gilt)
function lev(a,b){ if(a===b) return 0; const m=a.length,n=b.length; if(!m||!n) return m||n; let p=Array.from({length:n+1},(_,j)=>j);
  for(let i=1;i<=m;i++){ const q=[i]; for(let j=1;j<=n;j++) q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1)); p=q; } return p[n]; }
const ratio=(a,b)=>1-lev(a,b)/Math.max(a.length,b.length,1);
function fuzzyPerson(people,w){
  const sc=people.map(p=>{ const t=(norm(p.nach)+' '+norm(p.vor)).split(' ').filter(Boolean);
    const per=w.map(x=>Math.max(...t.map(y=>ratio(x,y))));
    let s=per.reduce((a,b)=>a+b,0)/per.length;
    const whole=ratio([...w].sort().join(' '),[...t].sort().join(' ')); s=Math.max(s,whole);
    if(w.length===1) s=Math.min(s,ratio(w[0],norm(p.nach))+0.0001);
    return [s,p]; }).sort((a,b)=>b[0]-a[0]);
  const [best,second]=sc; if(!best) return null;
  const need=w.join('').length<=5?0.8:0.72;
  if(best[0]>=need && (!second || best[0]-second[0]>=0.06)) return best[1];
  return null;
}
const canon=p=>`${p.nach}, ${p.vor}`;
function applyRoster(people,text=getRoster()){
  const list=parseRoster(text); if(!list.length) return null;
  const hit=[],miss=[]; people.forEach(p=>{ if(p.ex) p.ex=false; });
  for(const e of list){ const p=matchPerson(people,e.name);
    if(!p){ miss.push(e); continue; }
    const fix=norm(e.name).split(' ').sort().join(' ')!==(norm(p.nach)+' '+norm(p.vor)).split(' ').filter(Boolean).sort().join(' ');
    if(e.ber) p.bereich=e.ber; p.tl=!!e.tl; p.ts=!!e.ts; p.etl=!!e.etl&&!e.tl; p.ex=!!e.ex; p.ros=1; hit.push({...e,p,fix}); }
  return {list,hit,miss};
}
// Manuelle Zuordnung merken → steht in der Abteilungsliste und gilt für alle künftigen PDFs
function rememberPerson(p){
  const lines=normRosterText(getRoster()).split('\n'); let done=false;
  const entry=[canon(p),p.bereich,p.ts?'Teamsprecher':null,p.tl?'Teamleiter':null,p.etl?'Ersatzteamleiter':null,p.ex?'nicht berücksichtigt':null].filter(Boolean).join('; ');
  const parsed=parseRoster(lines.join('\n'));
  for(const e of parsed){ if(matchPerson([p],e.name)===p && norm(e.name).split(' ').every(x=>(norm(p.nach)+' '+norm(p.vor)).includes(x))){ lines[e.li]=entry; done=true; } }
  if(!done){ if(lines.length && lines.at(-1).trim()!=='') lines.push(''); lines.push(entry); }
  setRoster(lines.join('\n').replace(/^\n+/,''));
}
function correctedRoster(text,people){
  const r=applyRoster(structuredClone(people),text); if(!r) return text;
  const lines=normRosterText(text).split('\n');
  for(const h of r.hit) if(h.fix) lines[h.li]=[canon(h.p), h.inl?h.ber:null, h.ts?'Teamsprecher':null, h.tl?'Teamleiter':null, h.etl?'Ersatzteamleiter':null, h.exT?'nicht berücksichtigt':null].filter(Boolean).join('; ');
  for(const h of r.hit) if(!h.fix && /:|\(/.test(lines[h.li])) lines[h.li]=[canon(h.p), h.inl?h.ber:null, h.ts?'Teamsprecher':null, h.tl?'Teamleiter':null, h.etl?'Ersatzteamleiter':null].filter(Boolean).join('; ');
  return lines.join('\n');
}
function rosterSection(body){
  const t=getRoster();
  const prev=()=>{ const ta=body.querySelector('#rosT'); const out=body.querySelector('#rosOut'); if(!state){ out.innerHTML='<div class="empty">Erst die PDF laden – dann wird hier angezeigt, wer gefunden wurde.</div>'; return; }
    const ppl=structuredClone(state.people); const r=applyRoster(ppl,ta.value);
    if(!r){ out.innerHTML='<div class="note">Noch keine Namen eingetragen.</div>'; return; }
    out.innerHTML=`<div class="rs-sum"><span class="cnt2 ok">${r.hit.length} gefunden</span>${r.miss.length?`<span class="cnt2 bad">${r.miss.length} nicht im PDF</span>`:''}<span class="cnt2">${r.hit.filter(x=>x.ts).length} Teamsprecher</span><span class="cnt2">${r.hit.filter(x=>x.tl).length} Teamleiter</span></div>`
      +(r.hit.some(x=>x.fix)?`<div class="rs-fix">Schreibweise wird aus der PDF übernommen: ${r.hit.filter(x=>x.fix).map(x=>`<span>„${esc(x.name)}“ → <b>${esc(canon(x.p))}</b></span>`).join('')}</div>`:'')
      +(r.hit.some(x=>x.ex)?`<div class="rs-ex">Nicht berücksichtigt (werden ausgeblendet): ${r.hit.filter(x=>x.ex).map(x=>`<b>${esc(fullName(x.p))}</b>`).join(', ')}</div>`:'')
      +(r.miss.length?`<div class="rs-miss">Nicht gefunden (Schreibweise prüfen): ${r.miss.map(m=>`<b>${esc(m.name)}</b>`).join(', ')}</div>`:'')
      +`<div class="rs-list">${BEREICHE.map(b=>{ const l=r.hit.filter(x=>x.p.bereich===b&&x.ber); return l.length?`<div><span class="dot" style="background:${BCOL[b]}"></span><b>${esc(b)}</b> ${l.sort((a,b2)=>((b2.ts?2:0)+(b2.tl?1:0))-((a.ts?2:0)+(a.tl?1:0))).map(x=>esc(fullName(x.p))+(x.ts?' <span class="badge tsb">TS</span>':'')+(x.tl?' <span class="badge tlb">TL</span>':'')).join(', ')}</div>`:''; }).join('')}</div>`; };
  body.querySelector('#rosT').value=t;
  body.querySelector('#rosT').oninput=()=>{ clearTimeout(body._rt); body._rt=setTimeout(prev,250); };
  body.querySelector('#rosSave').onclick=()=>{ let v=body.querySelector('#rosT').value; if(state){ v=correctedRoster(v,state.people); body.querySelector('#rosT').value=v; prev(); } setRoster(v);
    if(state){ const r=applyRoster(state.people,v); save(r?`Abteilungsliste übernommen: ${r.hit.length} zugeordnet${r.miss.length?`, ${r.miss.length} nicht gefunden`:''}`:'Abteilungsliste geleert'); } else toast('Abteilungsliste gespeichert – wird beim Laden der PDF angewendet'); };
  prev();
}
const ROSTER_HTML=()=>section('Abteilungsliste',`<div class="note" style="margin-bottom:8px">Eine Zeile pro Person: <b>Name; Bereich</b> – dahinter <b>; Teamsprecher</b> (eigenes Personal, zuständig für die Externen) oder <b>; Teamleiter</b> (Chef der Externen). Oder eine Bereichs-Überschrift (z. B. „Büro:“) und darunter die Namen – Spalten aus Excel kannst du auch direkt hineinkopieren. Personen unter einer Überschrift wie „Nicht berücksichtigt“ werden ausgeblendet. Gespeichert nur in diesem Browser, nicht im Internet.</div>
  <textarea id="rosT" rows="9" spellcheck="false" placeholder="Pult:\nMuster, Eva; Teamsprecher\nMustermann, Max; Teamleiter\nBeispiel, Anna\n\nVerdrahtung:\nMuster, Tom; Teamsprecher"></textarea>
  <div class="rs-act"><button class="btn primary" id="rosSave">Übernehmen</button><span class="note">Wird auch bei jeder neuen PDF automatisch angewendet.</span></div><div id="rosOut"></div>`);


/* ---------- Auf anderes Gerät übertragen (Link / QR-Code, ohne Server) ---------- */
const PENDING_KEY='einsatzplan_v2_pending';
const b64u={ enc:u8=>{ let s=''; u8.forEach(b=>s+=String.fromCharCode(b)); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); },
  dec:t=>{ const s=atob(t.replace(/-/g,'+').replace(/_/g,'/')); return Uint8Array.from(s,c=>c.charCodeAt(0)); } };
async function zip(str){ const u=new TextEncoder().encode(str); if(!window.CompressionStream) return 'j'+b64u.enc(u);
  const out=await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer(); return 'z'+b64u.enc(new Uint8Array(out)); }
async function unzip(t){ const k=t[0], u=b64u.dec(t.slice(1)); if(k==='j') return new TextDecoder().decode(u);
  return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); }
function transferPayload(){
  const edits=[];
  if(state) for(const p of state.people){ const d={}; for(const [k,x] of Object.entries(p.days)) if(x.m) d[k]=[x.s,x.t||'',x.h?1:0]; if(Object.keys(d).length) edits.push([p.pnr,canon(p),d]); }
  return {v:1,r:getRoster(),l:getLook(),ru:state?.rules||{},e:edits};
}
async function transferLink(){ const z=await zip(JSON.stringify(transferPayload())); return location.origin+location.pathname+'#sync='+z; }
function applyEdits(people,edits){ let n=0;
  for(const [pnr,name,d] of edits||[]){ const p=people.find(x=>String(x.pnr)===String(pnr))||matchPerson(people,name); if(!p) continue;
    for(const [k,[s2,t,hh]] of Object.entries(d)){ if(DAYS.length && !DAYS.includes(k)) continue; p.days[k]={s:s2,t,...(hh?{h:1}:{}),m:1}; n++; } }
  return n; }
function transferView(){
  return {key:'xfer',title:'Auf anderes Gerät übertragen',short:'Übertragen',icon:'⇄',color:'var(--accent)',sub:'Per QR-Code oder Link – ohne Cloud, ohne Server',
    render:async body=>{
      body.innerHTML='<div class="empty">Code wird erstellt …</div>';
      const url=await transferLink(); const pl=transferPayload();
      let svg='';
      let qr=null; try{ qr=qrcode(0,'L'); qr.addData(url); qr.make(); const n=qr.getModuleCount()+4; const cs=Math.max(2,Math.floor(Math.min(380,innerWidth-80)/n)); svg=qr.createSvgTag(cs,2).replace('<svg ','<svg shape-rendering="crispEdges" '); }catch(e){ svg='<div class="note" style="color:#111;text-align:center">Zu viele Daten für einen QR-Code – bitte den Link verwenden.</div>'; }
      const nNames=parseRoster(pl.r).length, nEd=pl.e.reduce((a,x)=>a+Object.keys(x[2]).length,0);
      body.innerHTML=section('QR-Code scannen',`<div class="xfer"><div class="qrbox">${svg}</div><div>
          <ol><li>Am anderen Gerät die <b>Kamera</b> öffnen und den Code scannen.</li><li>Den Link öffnen und <b>„OK“</b> tippen.</li><li>Falls dort noch kein Plan geladen ist: die PDF laden – alles wird automatisch zugeordnet.</li></ol>
          <div class="xfer-inc"><span class="cnt2">${nNames} Namen in der Abteilungsliste</span><span class="cnt2">${nEd} manuelle Änderungen</span><span class="cnt2">Design &amp; Einstellungen</span></div>
          <div class="xfer-act"><button class="btn primary" id="xBig">⛶ QR-Code groß</button><button class="btn" id="xCopy">Link kopieren</button>${navigator.share?'<button class="btn" id="xShare">Teilen …</button>':''}</div>
          <div class="xfer-warn">🔒 Die Daten stecken nur im Code/Link selbst und werden nirgends gespeichert. Am sichersten: direkt vom Bildschirm scannen. Wenn du den Link per Mail oder Messenger schickst, liegt er dort.</div></div></div>`);
      body.querySelector('#xBig').onclick=()=>{ if(!qr) return; const n=qr.getModuleCount()+4; const cs=Math.max(3,Math.floor(Math.min(innerWidth,innerHeight)*0.86/n));
        const ov=document.createElement('div'); ov.className='qrfull'; ov.innerHTML=`<div class="qrfull-in">${qr.createSvgTag(cs,2).replace('<svg ','<svg shape-rendering="crispEdges" ')}</div><p>Mit der Handy-Kamera scannen · zum Schließen tippen</p>`;
        ov.onclick=()=>ov.remove(); document.body.append(ov); };
      body.querySelector('#xCopy').onclick=async e=>{ try{ await navigator.clipboard.writeText(url); e.target.textContent='Kopiert ✓'; }catch{ prompt('Link kopieren:',url); } };
      body.querySelector('#xShare')?.addEventListener('click',()=>navigator.share({title:'Einsatzplan übertragen',url}).catch(()=>{}));
    }};
}
async function receiveTransfer(){
  const m=location.hash.match(/^#sync=([A-Za-z0-9_-]+)$/); if(!m) return;
  history.replaceState(null,'',location.pathname+location.search);
  let pl; try{ pl=JSON.parse(await unzip(m[1])); }catch(e){ toast('Übertragungs-Link ist unvollständig oder beschädigt'); return; }
  const nNames=parseRoster(pl.r||'').length, nEd=(pl.e||[]).reduce((a,x)=>a+Object.keys(x[2]).length,0);
  if(!confirm(`Daten von einem anderen Gerät übernehmen?\n\n• Abteilungsliste: ${nNames} Namen\n• Manuelle Änderungen: ${nEd}\n• Design & Einstellungen\n\nDie Abteilungsliste auf diesem Gerät wird ersetzt.`)) return;
  if(typeof pl.r==='string') setRoster(pl.r);
  if(pl.l){ localStorage.setItem(LOOK_KEY,JSON.stringify(pl.l)); applyLook(pl.l,true); }
  if(state){ state.rules={...(state.rules||{}),...(pl.ru||{})}; assignBereiche(state.people,state.rules); applyRoster(state.people); const n=applyEdits(state.people,pl.e); if(n){ state.edits=(state.edits||0)+n; state.changed=Date.now(); }
    persist(); applyData(); renderAll({anim:true}); toast(`Übernommen: ${nNames} Namen, ${n} Änderungen`); }
  else { localStorage.setItem(PENDING_KEY,JSON.stringify({ru:pl.ru||{},e:pl.e||[]})); toast('Übernommen – jetzt die PDF laden, dann wird alles zugeordnet'); }
}

/* ---------- Einstellungen / Designs ---------- */
const LOOK_KEY='einsatzplan_v2_look';
const THEMES=[
  {id:'',      n:'Nachtblau', d:'Klar & hell, blauer Kopf (Standard)', bg:'#f3f5fa',hero:'linear-gradient(125deg,#070d24,#18307e)',pan:'#fff',line:'#e5e8f0',acc:'#3b6cff',meta:'#0b1430'},
  {id:'gold',  n:'Gold Noir', d:'Schwarz mit Gold – edel & dunkel',   bg:'#0a0a0a',hero:'radial-gradient(120% 140% at 85% -20%,#3a2c12,#0a0a0a)',pan:'#141413',line:'#3a3222',acc:'#d4af5a',meta:'#0a0a0a',cls:'lux dark'},
  {id:'champagner',n:'Champagner',d:'Elfenbein, Gold & Serifenschrift – hell und edel',bg:'#f6f1e7',hero:'radial-gradient(120% 150% at 85% -30%,#8a6a3a,#1e170e)',pan:'#fffdf8',line:'#e8dfcc',acc:'#b08d4a',meta:'#1e170e',cls:'lux serif'},
  {id:'smaragd',n:'Smaragd',  d:'Tiefgrün mit Gold – wie ein Juwelier',bg:'#06120e',hero:'radial-gradient(120% 140% at 80% -20%,#1f6047,#06120e)',pan:'#0c1c16',line:'#1b3229',acc:'#d4af5a',meta:'#06120e',cls:'lux dark'},
  {id:'bordeaux',n:'Bordeaux',d:'Weinrot mit Roségold & Serifenschrift',bg:'#12080b',hero:'radial-gradient(120% 150% at 85% -25%,#7a1636,#12080b)',pan:'#1b0e12',line:'#35202a',acc:'#e2ab98',meta:'#12080b',cls:'lux dark serif'},
  {id:'onyx',  n:'Onyx & Platin',d:'Tiefschwarz mit Silber – kühl & exklusiv',bg:'#0a0a0b',hero:'linear-gradient(135deg,#040405,#2a2b30)',pan:'#131315',line:'#26262a',acc:'#c9ccd3',meta:'#0a0a0b',cls:'lux dark'},
  {id:'graphit',n:'Graphit',  d:'Dunkel & sachlich, ruhig für die Augen',bg:'#0f1115',hero:'linear-gradient(135deg,#0b0d11,#1d2330)',pan:'#171a20',line:'#2a303a',acc:'#6d8bff',meta:'#0f1115',cls:'dark'},
  {id:'aurora',n:'Aurora',    d:'Hell mit Violett-Pink-Verlauf',      bg:'#f6f4fb',hero:'linear-gradient(125deg,#1a0b33,#6d1a63)',pan:'#fff',line:'#e7e1f2',acc:'#7c3aed',meta:'#1a0b33'},
  {id:'alpin', n:'Alpin',     d:'Hell mit Petrol & Grün',             bg:'#f2f6f5',hero:'linear-gradient(125deg,#04211d,#0f5a55)',pan:'#fff',line:'#dbe7e3',acc:'#0f9d7a',meta:'#04211d'},
];
function getLook(){ try{ return JSON.parse(localStorage.getItem(LOOK_KEY)||'{}'); }catch{ return {}; } }
function applyLook(l,anim){
  const d=document.documentElement;
  const go=()=>{ if(l.theme) d.dataset.theme=l.theme; else delete d.dataset.theme;
    d.classList.remove('lux','dark','serif'); const tt=THEMES.find(t=>t.id===(l.theme||'')); if(tt?.cls) d.classList.add(...tt.cls.split(' '));
    d.classList.toggle('big',!!l.big); d.classList.toggle('nomotion',!!l.nomotion);
    const t=THEMES.find(t=>t.id===(l.theme||''))||THEMES[0]; document.querySelector('meta[name=theme-color]')?.setAttribute('content',t.meta);
    requestAnimationFrame(()=>{ try{moveInd();}catch{} }); };
  if(anim && document.startViewTransition && !RM && !l.nomotion) document.startViewTransition(go); else go();
}
function setLook(patch){ const l={...getLook(),...patch}; localStorage.setItem(LOOK_KEY,JSON.stringify(l)); applyLook(l,true); setTimeout(refreshSheet,30); }
function settingsView(){
  return {key:'settings',title:'Einstellungen',short:'Einstellungen',icon:'⚙︎',color:'var(--accent)',sub:'Abteilung, Design & Darstellung · nur in diesem Browser gespeichert',
    render:body=>{
      const l=getLook();
      const th=THEMES.map(t=>`<button class="th ${(l.theme||'')===t.id?'on':''}" data-th="${t.id}" style="--pbg:${t.bg};--phero:${t.hero};--ppan:${t.pan};--pline:${t.line};--pacc:${t.acc}">
        <div class="pv"><div class="ph"><i></i><b></b></div><div class="pb"><span></span><span></span><span></span></div></div>
        <div class="nm">${t.n}</div><div class="ds">${t.d}</div></button>`).join('');
      const sw=(k,on,t,n)=>`<div class="optrow"><span>${t}<span class="note">${n}</span></span><button class="sw2 ${on?'on':''}" data-opt="${k}" role="switch" aria-checked="${!!on}" aria-label="${t}"></button></div>`;
      body.innerHTML=ROSTER_HTML()+section('Design',`<div class="themes">${th}</div>`)
        +section('Auf anderes Gerät übertragen',`<div class="optrow"><span>Handy ↔ PC<span class="note">Abteilungsliste, Änderungen und Design per QR-Code oder Link mitnehmen – ohne Cloud.</span></span><button class="btn primary" id="xOpen">QR-Code zeigen</button></div>`)
        +section('Darstellung',sw('big',l.big,'Größere Schrift','Alles etwas größer – angenehmer am Tablet oder mit Abstand')+sw('nomotion',l.nomotion,'Animationen aus','Ruhiger und schneller auf älteren Geräten'))
        +section('Daten & Sicherung',`<div class="optrow"><span>Gespeichert nur in diesem Browser<span class="note">Kein Server, keine Cloud. ${bakTxt()} – die Sicherungsdatei enthält alles (Mitarbeiter, Bereiche, Abteilungsliste, Wochenprogramme, Mindestbesetzung, Design).</span></span><button class="btn primary small" id="bakNow">💾 Jetzt sichern</button></div>`)
        +section('Version',`<div class="optrow"><span>Seite aktuell halten<span class="note" id="verInfo">${VER.cur?`Version ${VER.cur.v.slice(0,7)} · ${new Date(VER.cur.t).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'})}`:'Lokale Version'}</span></span><button class="btn small" id="verChk">Nach Update suchen</button></div>`);
      body.querySelector('#verChk').onclick=async e=>{ const b=e.currentTarget; b.textContent='Prüfe …'; const v=await fetchVersion();
        if(v&&VER.cur&&v.v!==VER.cur.v){ VER.seen=null; showUpdate(v); b.textContent='Update gefunden ↑'; } else { b.textContent='Ist aktuell ✓'; } };
      rosterSection(body);
      body.querySelector('#bakNow').onclick=()=>{ document.getElementById('btnExport').click(); refreshSheet(); };
      body.querySelector('#xOpen').onclick=()=>openSheet(transferView(),true);
      body.querySelectorAll('[data-th]').forEach(b=>b.onclick=()=>setLook({theme:b.dataset.th}));
      body.querySelectorAll('[data-opt]').forEach(b=>b.onclick=()=>setLook({[b.dataset.opt]:!getLook()[b.dataset.opt]}));
    }};
}
document.getElementById('btnReport').onclick=reportDialog;
document.getElementById('btnSettings').onclick=()=>openSheet(settingsView());
applyLook(getLook());
receiveTransfer();
addEventListener('hashchange',receiveTransfer);


/* ---------- Update-Hinweis: „Neue Version verfügbar“ ---------- */
const VER={cur:null,seen:null,el:null};
async function fetchVersion(){
  try{ const r=await fetch('./version.json?ts='+Date.now(),{cache:'no-store'}); if(!r.ok) return null; return await r.json(); }catch{ return null; }
}
async function checkUpdate(){
  const v=await fetchVersion(); if(!v||!v.v) return;
  if(!VER.cur){ VER.cur=v; return; }
  if(v.v!==VER.cur.v && v.v!==VER.seen) showUpdate(v);
}
function showUpdate(v){
  VER.seen=v.v;
  if(VER.el) VER.el.remove();
  const el=document.createElement('div'); el.className='upd'; el.setAttribute('role','status');
  el.innerHTML=`<span class="upd-dot"></span><span class="upd-t"><b>Neue Version verfügbar</b>${v.m?`<small>${esc(v.m)}</small>`:''}</span><button class="upd-go">Jetzt aktualisieren</button><button class="upd-x" aria-label="Später">✕</button>`;
  el.querySelector('.upd-go').onclick=doUpdate;
  el.querySelector('.upd-x').onclick=()=>{ el.classList.add('out'); setTimeout(()=>el.remove(),400); VER.el=null; };
  document.body.append(el); VER.el=el;
}
async function doUpdate(){
  const b=VER.el?.querySelector('.upd-go'); if(b){ b.disabled=true; b.textContent='Lädt …'; }
  // Browser-Cache gezielt erneuern, damit wirklich die neue Version geladen wird – Daten bleiben erhalten
  await Promise.all(['./','./index.html','./app.js','./parser.js'].map(u=>fetch(u,{cache:'reload'}).catch(()=>{})));
  location.reload();
}
fetchVersion().then(v=>{ VER.cur=v; const el=document.getElementById('verInfo'); if(el&&v) el.textContent=`Version ${v.v.slice(0,7)} · ${new Date(v.t).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'})}`; });
setInterval(checkUpdate,2*60*1000);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) checkUpdate(); });
addEventListener('focus',checkUpdate);

/* ---------- misc ---------- */
function toast(m){
  document.querySelectorAll('.toast').forEach(t=>t.remove());
  const t=document.createElement('div'); t.className='toast'; t.textContent=m; document.body.append(t);
  if(/erstellt|gespeichert|gesichert|erfolgreich|übernommen|gemerkt|gelöscht/i.test(m)){ t.insertAdjacentHTML('afterbegin','<svg class="tok" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.2 3.2L17 9"/></svg>'); }
  const a=[{opacity:0,transform:'translate(-50%,20px) scale(.95)'},{opacity:1,transform:'translate(-50%,0)'}];
  t.style.transform='translate(-50%,0)';
  if(!RM) t.animate(a,{duration:380,easing:'cubic-bezier(.34,1.56,.64,1)'});
  setTimeout(()=>{ if(RM){t.remove();return;} t.animate([...a].reverse(),{duration:260,easing:EASE,fill:'forwards'}).onfinish=()=>t.remove(); },1900);
}
let view='board';
function moveInd(){ const on=document.querySelector('#seg button.on'), ind=document.querySelector('#seg .ind'); ind.style.left=on.offsetLeft+'px'; ind.style.width=on.offsetWidth+'px'; }
function switchView(v){
  const old=view; view=v;
  document.querySelectorAll('#seg button').forEach(t=>t.classList.toggle('on',t.dataset.v===v)); moveInd(); document.body.classList.toggle('vt',v==='today');
  const show=()=>{ ['today','board','grid','plan','firms','shop'].forEach(x=>document.getElementById('v-'+x).classList.toggle('hidden',x!==v)); renderAll({anim:'view'}); enter(document.getElementById('v-'+v),{y:18,dur:520}); };
  const cur=document.getElementById('v-'+old);
  if(RM||old===v){ show(); return; }
  if(document.startViewTransition&&!NOM()){ const ord=['today','board','grid','plan','firms','shop']; const h=document.documentElement;
    h.classList.add('vt-tab'); h.dataset.dir=ord.indexOf(v)>=ord.indexOf(old)?'fwd':'back';
    const t=document.startViewTransition(()=>{ ['today','board','grid','plan','firms','shop'].forEach(x=>document.getElementById('v-'+x).classList.toggle('hidden',x!==v)); renderAll({anim:'vt'}); });
    t.finished.finally(()=>h.classList.remove('vt-tab')); return; }
  cur.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-8px)'}],{duration:160,easing:'ease-in',fill:'forwards'}).onfinish=a=>{ show(); cur.getAnimations().forEach(x=>x.cancel()); };
}
document.querySelectorAll('#seg button').forEach(t=>t.onclick=()=>switchView(t.dataset.v));
addEventListener('resize',moveInd);
let qT; document.getElementById('q').oninput=e=>{ clearTimeout(qT); qT=setTimeout(()=>{F.q=e.target.value.trim();renderAll({anim:true});},120); };
document.getElementById('btnClear').onclick=()=>{F.q='';F.firma.clear();F.bereich.clear();F.kw.clear();F.pp.clear();saveUI();F.status='';document.getElementById('q').value='';renderAll({anim:true});};
document.getElementById('legend').innerHTML=legendHTML();
function renderAll(o={}){
  if(!state) return;
  closePop(); syncFilters(); renderKPIs();
  document.getElementById('editInfo').textContent = state.changed ? `${state.edits} manuelle Änderung(en), zuletzt ${new Date(state.changed).toLocaleString('de-DE')}` : 'keine manuellen Änderungen';
  if(view==='today') renderToday(o.anim); else if(view==='board') renderBoard(o.anim); else if(view==='grid') renderGrid(o.anim); else if(view==='shop') renderShop(o.anim); else if(view==='plan') renderPlan(o.anim); else renderFirms(o.anim);
  renderTbInfo();
}
function renderTbInfo(){
  const el=document.getElementById('tbInfo'); if(!el) return;
  const t=[]; const vis=visible();
  t.push(`<span class="ti">${vis.length} Personen</span>`);
  if(F.kw.size) t.push(`<span class="ti">KW ${[...F.kw].join(', ')}</span>`);
  if(F.firma.size) t.push(`<span class="ti">${F.firma.size} Firma${F.firma.size>1?'en':''}</span>`);
  if(F.bereich.size) t.push(`<span class="ti">${[...F.bereich].map(esc).join(', ')}</span>`);
  if(F.pp.size) t.push(`<span class="ti">${F.pp.size} Mitarbeiter gewählt</span>`);
  if(F.q) t.push(`<span class="ti">„${esc(F.q)}“</span>`);
  el.innerHTML=t.join('');
}
{ const tb=document.getElementById('tabbar');
  const io=new IntersectionObserver(([e])=>tb.classList.toggle('stuck',e.intersectionRatio<1),{threshold:[1],rootMargin:'-1px 0px 0px 0px'});
  io.observe(tb);
  document.getElementById('tbTop').onclick=()=>{ if(document.body.classList.contains('vt')&&matchMedia('(max-width:760px)').matches) switchView('board'); setTimeout(()=>document.querySelector('.filters')?.scrollIntoView({behavior:'smooth',block:'start'}),50); };
  document.getElementById('tbPrint').onclick=()=>document.getElementById('btnPrint').click();
}
/* ---------- Produktionssitzung: verbindliches Programm (Upload Mittwoch früh, änderbar bis Montag 13:00) ---------- */
const isoLocal=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function psTarget(now=new Date()){ const d=new Date(now); const dow=(d.getDay()+6)%7; const m=new Date(d.getFullYear(),d.getMonth(),d.getDate()+(dow===0&&d.getHours()<13?0:7-dow));
  const mon=isoLocal(m); const code=ywCode(mon); const lock=new Date(m.getFullYear(),m.getMonth(),m.getDate(),13,0,0);
  return {mon,kw:isoWeek(mon),key:keyOfYW(code),from:code.slice(0,4)+'.1',to:code.slice(0,4)+'.7',lock:lock.toISOString()}; }
const psLocked=e=>Date.now()>=Date.parse(e.lock);
const psBack=e=>Math.round((e.rows||[]).filter(r=>r.end&&r.end<e.from&&!r.off&&r.plan!=null).reduce((s,r)=>s+r.plan,0)*10)/10;
function psCap(b,e){ return KWS.includes(e.kw)&&daysOfKW(e.kw).length?capacity(b,e.kw,null):null; }
function psStore(b,allOps,allDays,texts,shots,ok){
  const T=psTarget(); const pr=getProg(); pr[b]=pr[b]||{}; pr[b].ps=pr[b].ps||{}; pr.psOpen=true;
  const rows=allOps.filter(o=>!o.end||o.end<=T.to).map(({psp,auftr,vrg,kurz,anm,bez,plan,end})=>({psp,auftr,vrg,kurz,anm,bez,plan,end:end||null}));
  const days={}; for(const [d,v] of Object.entries(allDays)) if(d<=T.to) days[d]=v;
  const old=pr[b].ps[T.key]; let msg;
  if(ok&&rows.length){ const ent={rows,days,src:'stap',at:new Date().toISOString(),first:old?.first||new Date().toISOString(),ups:(old?.ups||0)+1,kw:T.kw,mon:T.mon,from:T.from,to:T.to,lock:T.lock};
    ent.soll=stapSoll(ent); pr[b].ps[T.key]=ent; pr[b].psLast={t:'ps',key:T.key}; setProg(pr);
    const c=psCap(b,ent); const pct=c&&c.h?Math.round(ent.soll/c.h*100):null; const v=c?loadVerdict(ent.soll,c):null; const later=allOps.filter(o=>o.end&&o.end>T.to).length;
    msg=`<div class="pres ${v?v.cls:''}"><b>KW ${T.kw}: ${fmtN(ent.soll)} h</b> verbindlich${psBack(ent)?` (davon ${fmtN(psBack(ent))} h aus Vorwochen)`:''}${c?` · Kapazität ${fmtN(c.h)} h → <b>${pct} %</b> <span class="ld ${v.cls}">${v.t}</span>`:' · KW nicht im Einsatzplan'}<button class="lnk" data-psp="${T.key}|${T.kw}">🏭 ${rows.length} Vorgänge</button></div>
      <div class="note">${old?`Update Nr. ${ent.ups-1} – ersetzt den Stand vom ${new Date(old.at).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'})}. `:''}Änderbar bis Mo ${fmt(T.mon)} 13:00, danach festgeschrieben.${later?` ${later} Vorgänge mit späterem Termin (nach KW ${T.kw}) wurden nicht mitgezählt.`:''}</div>`; }
  else { setProg(pr); msg=`<div class="pst warn">Keine Steuertafel mit Plan-Stunden erkannt – ist die Spalte „≡Plan“ im Screenshot zu sehen?</div>`; }
  refreshSheet(); const nb=document.querySelector('.sh-body #psOcr'); if(!nb) return;
  nb.innerHTML=`<div class="pocr">${shots}<div class="pinfo">${msg}<details><summary>Erkannter Text</summary><pre>${esc(texts.join('\n---\n'))}</pre></details></div></div>`;
  nb.querySelectorAll('[data-psp]').forEach(x=>x.onclick=()=>{ const [k,kw]=x.dataset.psp.split('|'); openSheet(projView(b,Number(kw),k),true); });
}
let psQ=[];
function psSection(b){
  const pr=getProg(); const all=Object.entries(pr[b]?.ps||{}).sort((x,y)=>y[0].localeCompare(x[0],undefined,{numeric:true}));
  const T=psTarget(); const cur=pr[b]?.ps?.[T.key];
  const rows=all.map(([key,e])=>{ const c=psCap(b,e); const pct=c&&c.h?Math.round(e.soll/c.h*100):null; const v=c?loadVerdict(e.soll,c):{cls:'none',t:'KW nicht im Einsatzplan',d:''}; const lk=psLocked(e);
      const wp=pr[b]?.[key]?.soll; const bk=psBack(e);
      return `<tr class="${lk?'':'cur'}"><td><b>KW ${e.kw}</b><small>${fmt(e.mon)} – ${fmt(isoLocal(new Date(Date.parse(e.mon+'T12:00:00')+6*864e5)))}</small><span class="psb ${lk?'lk':''}">${lk?'🔒 fest':'🔓 bis Mo 13:00'}</span></td>
        <td><b>${fmtN(e.soll)} h</b>${bk?`<small>davon ${fmtN(bk)} h aus Vorwochen</small>`:''}<small>Stand ${new Date(e.at).toLocaleString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}${e.ups>1?` · ${e.ups-1} Update${e.ups>2?'s':''}`:''}</small></td>
        <td>${c?fmtN(c.h)+' h':'–'}${c?`<small>${fmtN(c.pt)} Pers.-Tage</small>`:''}</td>
        <td>${pct!=null?`<div class="pspct ${v.cls}">${pct} %</div>`:''}<span class="ld ${v.cls}">${v.t}</span><small>${v.d}</small></td>
        <td>${wp!=null?`${fmtN(wp)} h<small>${e.soll-wp>=0?'+':''}${fmtN(Math.round((e.soll-wp)*10)/10)} h zur Planung</small>`:'<small>–</small>'}</td>
        <td class="nw"><button class="lnk" data-psp="${key}|${e.kw}">🏭 ${e.rows.length}</button> <button class="lnk del" data-psdel="${key}">🗑</button></td></tr>`; }).join('');
  return `<details class="pvl psx" ${pr.psOpen?'open':''}><summary><b>🏭 Produktionssitzung</b> <span class="note">– das verbindliche Programm, das sicher geschafft werden muss</span>${cur?` <span class="psb ${psLocked(cur)?'lk':''}">KW ${cur.kw}: ${fmtN(cur.soll)} h</span>`:''}</summary>
    <div class="pup"><label class="btn ${psQ.length?'':'primary'}" for="psFile">📷 ${psQ.length?'Weitere Bilder':'Bilder hinzufügen'}</label>${psQ.length?`<button class="btn primary" id="psGo">🔍 Analysieren <span class="cnt2">${psQ.length}</span></button>`:''}<input type="file" id="psFile" accept="image/*,.xlsx,.xlsm,.xls,.csv" multiple hidden>${(()=>{ const l=pr[b]?.psLast; const e=l&&pr[b]?.[l.t]?.[l.key]; return e?`<button class="btn" id="psDel" data-tip="Zuletzt hochgeladenes Bild samt Auswertung entfernen">🗑 Bild löschen</button>`:''; })()}
      <span class="note"><b>Power-BI-Bericht</b> („Rückblick Produktionssitzung“, Screenshot oder Excel-Export) → Fertigstellung in %. <b>Steuertafel</b>: Mittwoch früh hochladen. Gilt für <b>KW ${T.kw}</b> (ab Mo ${fmt(T.mon)}). Bis <b>Mo ${fmt(T.mon)} 13:00</b> kannst du noch aktualisieren (einfach neu hochladen) – danach ist das Programm festgeschrieben. Gezählt werden alle Vorgänge mit Termin bis Ende KW ${T.kw}.</span></div>
    ${psQ.length?`<div class="cabq">${psQ.map((f,i)=>`<div class="cqi">${/^image\//.test(f.type)?`<img src="${cabUrl(f)}" alt="">`:`<span class="cqf">📄</span>`}<small>${esc(f.name)}</small><button class="cqx" data-psq="${i}" title="Entfernen">✕</button></div>`).join('')}</div>`:''}
    <div id="psOcr"></div>
    ${pbiSection(b)}
    ${all.length?`<div class="ptw"><table class="ptbl pstbl"><thead><tr><th>Woche</th><th>Verbindlich</th><th>Kapazität</th><th>Auslastung</th><th>Wochen&shy;programm</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:(Object.keys(pr[b]?.pbi||{}).length?'':'<div class="note">Noch keine Produktionssitzung hochgeladen.</div>')}</details>`;
}
function psWire(body,b){
  const det=body.querySelector('.psx'); if(!det) return;
  det.addEventListener('toggle',()=>{ const pr=getProg(); if(!!pr.psOpen!==det.open){ pr.psOpen=det.open; setProg(pr); } });
  body.querySelector('#psFile').onchange=e=>{ const fs=[...e.target.files]; e.target.value=''; if(!fs.length) return; psQ.push(...fs); const pr=getProg(); pr.psOpen=true; setProg(pr); refreshSheet(); };
  body.querySelectorAll('[data-psq]').forEach(x=>x.onclick=()=>{ const f=psQ.splice(+x.dataset.psq,1)[0]; if(f&&cabUrls.has(f)) URL.revokeObjectURL(cabUrls.get(f)); refreshSheet(); });
  body.querySelector('#psGo')?.addEventListener('click',async()=>{ const fs=[...psQ]; psQ=[]; const img=fs.filter(f=>/^image\//.test(f.type)), tab=fs.filter(f=>!/^image\//.test(f.type));
    refreshSheet(); const nb=document.querySelector('.sh-body')||body; if(!nb.querySelector('#psOcr')) return;
    if(img.length) await progUpload(img,b,nb,'ps'); else if(tab.length) await pbiUploadSheet(tab,b,nb);
    if(img.length&&tab.length) toast('Bilder ausgewertet – Excel/CSV bitte getrennt analysieren'); });
  const pd=body.querySelector('#psDel'); if(pd) pd.onclick=()=>{ const pr=getProg(); const l=pr[b]?.psLast; const e=l&&pr[b]?.[l.t]?.[l.key]; if(!e) return;
    if(!confirm(`Hochgeladenes Bild und Auswertung KW ${e.kw} löschen?`)) return; delete pr[b][l.t][l.key]; delete pr[b].psLast; setProg(pr); toast('Bild und Auswertung gelöscht'); refreshSheet(); };
  body.querySelectorAll('.psx [data-pbi]').forEach(x=>x.onclick=()=>openSheet(pbiView(b,x.dataset.pbi),true));
  body.querySelectorAll('[data-pbidel]').forEach(x=>x.onclick=()=>{ const pr=getProg(); const e=pr[b]?.pbi?.[x.dataset.pbidel]; if(!e||!confirm(`Rückblick KW ${e.kw} löschen?`)) return; delete pr[b].pbi[x.dataset.pbidel]; if(pr[b].psLast?.key===x.dataset.pbidel) delete pr[b].psLast; setProg(pr); toast('Rückblick gelöscht'); refreshSheet(); });
  body.querySelectorAll('.psx [data-psp]').forEach(x=>x.onclick=()=>{ const [k,kw]=x.dataset.psp.split('|'); openSheet(projView(b,Number(kw),k),true); });
  body.querySelectorAll('[data-psdel]').forEach(x=>x.onclick=()=>{ const pr=getProg(); const e=pr[b]?.ps?.[x.dataset.psdel]; if(!e) return;
    if(!confirm(`Produktionssitzung KW ${e.kw} für ${b} löschen?${psLocked(e)?' Sie ist bereits festgeschrieben.':''}`)) return; delete pr[b].ps[x.dataset.psdel]; setProg(pr); toast(`Produktionssitzung KW ${e.kw} gelöscht`); refreshSheet(); });
}

/* ---------- Produktionssitzung: Power-BI-Bericht („Rückblick Produktionssitzung“) lesen → Fertigstellung in % ---------- */
const PBI_STEP=v=>v!=null&&v>=0&&v<=100&&v%5===0;
function pbiDate(t,ref){
  if(t==null||t==='') return null;
  if(typeof t==='number'||/^\d{5}(\.\d+)?$/.test(String(t).trim())){ const n=Number(t); if(n>30000&&n<80000) return new Date(Date.UTC(1899,11,30)+Math.round(n)*864e5).toISOString().slice(0,10); }
  const s=String(t).trim(); let m=s.match(/(\d{4})-(\d{2})-(\d{2})/); if(m) return `${m[1]}-${m[2]}-${m[3]}`;
  m=s.match(/(\d{1,2})[.,](\d{1,2})[.,]?(\d{2,4})?/); if(!m) return null;
  const d=Number(m[1]), mo=Number(m[2]); if(d<1||d>31||mo<1||mo>12) return null;
  const R=ref||new Date(); let best=null;
  for(const y of [R.getFullYear()-1,R.getFullYear(),R.getFullYear()+1]){ const iso=`${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`; const dist=Math.abs(Date.parse(iso)-R.getTime()); if(!best||dist<best.dist) best={iso,dist}; }
  if(m[3]&&/^2\d$/.test(m[3])){ const iso=`20${m[3]}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`; if(Math.abs(Date.parse(iso)-R.getTime())<400*864e5) return iso; }
  return best.iso;
}
function pbiFromWords(words){
  const W=words.filter(w=>w.t&&w.t.trim()&&w.x1>w.x0).map(w=>({...w,t:w.t.trim(),cx:(w.x0+w.x1)/2,cy:(w.y0+w.y1)/2}));
  const sameRow=(a,re)=>W.some(w=>re.test(w.t)&&w!==a&&Math.abs(w.cy-a.cy)<(a.y1-a.y0)*1.5);
  const efab=W.find(w=>/^EFAB$/i.test(w.t)&&sameRow(w,/^status$/i)&&sameRow(w,/^prognose$/i));
  const anchor=efab||W.find(p=>/^Prognose$/i.test(p.t)&&sameRow(p,/^status$/i));
  if(!anchor) return null;
  const hh=anchor.y1-anchor.y0||20, hy=anchor.cy;
  const hdr=W.filter(w=>Math.abs(w.cy-hy)<hh*1.6).sort((a,b)=>a.x0-b.x0);
  const H=re=>hdr.find(w=>re.test(w.t));
  const st=H(/^status$/i)||efab; const pr=hdr.filter(w=>/^prognose$/i.test(w.t)&&w.x0>st.x0); const alt=pr[0], neu=pr[1];
  if(!st||!alt) return null;
  const mk=H(/^merkmal$/i), typ=H(/^stationstyp$/i), psp=H(/^PSP/i), prio=H(/^prio$/i), ws=H(/^WS$/i);
  const lastCol=mk||neu||alt;
  const det=W.find(w=>/^Detailansicht$/i.test(w.t)&&w.x0>lastCol.x1);
  const right=Math.min(hdr.find(w=>/^PSP/i.test(w.t)&&w.x0>lastCol.x1)?.x0??Infinity, det?.x0??Infinity, lastCol.x1+(lastCol.x1-lastCol.x0)*4);
  const pLo=prio?prio.x1+8:psp?psp.x0-(st.x0-psp.x0)*.5:0, pHi=typ?typ.x0-40:st.x0-30;
  const C={st:[st.x0-30,alt.x0-5],alt:[alt.x0-40,(neu?neu.x0:alt.x1+160)-8],neu:neu?[neu.x0-40,(mk?mk.x0:neu.x1+140)-8]:null,mk:mk?[mk.x0-40,Math.min(right-15,mk.x1+(mk.x1-mk.x0)*.8)]:null,typ:typ?[typ.x0-80,st.x0-30]:null,psp:[pLo,pHi],ws:ws?[ws.x0-30,(prio?prio.x0:ws.x1+30)]:null};
  const inC=(w,c)=>c&&w.cx>=c[0]&&w.cx<c[1];
  const body=W.filter(w=>w.y0>hy+hh*.6&&w.cx<right).sort((a,b)=>a.cy-b.cy);
  const rh=body.map(w=>w.y1-w.y0).sort((a,b)=>a-b)[body.length>>1]||hh;
  const groups=[]; let cur=[], last=null;
  for(const w of body){ if(last!=null&&w.cy-last>rh*.7){ groups.push(cur); cur=[]; } cur.push(w); last=cur.reduce((s,x)=>s+x.cy,0)/cur.length; }
  if(cur.length) groups.push(cur);
  // Stand-Datum (Datenaktualisierung) als Bezug fürs Jahr
  const di=W.findIndex(w=>/^Datenaktualisierung/i.test(w.t)); let ref=new Date();
  if(di>=0){ const dw=W.slice(di,di+4).find(w=>/\d{1,2}\.\d{1,2}\.\d{2}/.test(w.t)); const d=dw&&pbiDate(dw.t); if(d) ref=new Date(d+'T12:00:00'); }
  const rows=[];
  for(const g of groups){ g.sort((a,b)=>a.x0-b.x0);
    const txt=c=>g.filter(w=>inC(w,c)).map(w=>w.t).join(' ').trim();
    const sv=g.filter(w=>inC(w,C.st)).map(w=>w.t.replace(/\D/g,'')).filter(Boolean).map(Number).find(PBI_STEP);
    const a=pbiDate(txt(C.alt),ref), n=C.neu?pbiDate(txt(C.neu),ref):null;
    if(sv==null||(!a&&!n)) continue;
    let p=txt(C.psp).replace(/^[^A-Za-z0-9]+/,'').replace(/[^A-Za-z0-9]+$/,'');
    rows.push({psp:p,typ:txt(C.typ).replace(/[^\wÄÖÜäöüß\- ]/g,'').trim(),st:sv,alt:a,neu:n||a,mk:txt(C.mk).split(/\s+/).filter(x=>/[A-Za-zÄÖÜäöü]{4,}/.test(x)).join(' ').replace(/[^\wÄÖÜäöüß\- ]/g,'').trim(),ws:!!(C.ws&&g.some(w=>inC(w,C.ws)&&/[!|]/.test(w.t)))});
  }
  // Kennzahlen-Kacheln (große Zahlen über der Tabelle): Vorgänge · Fertige · Begonnene · Quote % · Rückmeldungen
  const big=W.filter(w=>w.y1<hy-hh*1.5&&w.cx<right&&(w.y1-w.y0)>rh*1.9&&/^[\d%]+$/.test(w.t)).sort((a,b)=>a.x0-b.x0);
  const toks=[]; for(const w of big){ const l=toks.at(-1); const h=w.y1-w.y0; if(l&&w.x0-l.x1<h*.7&&Math.abs(w.cy-l.cy)<h*.5){ l.t+=w.t; l.x1=w.x1; } else toks.push({...w}); }
  let kpi=null; const pc=toks.find(t=>/\d%$/.test(t.t));
  if(pc){ const row=toks.filter(t=>Math.abs(t.cy-pc.cy)<(pc.y1-pc.y0)*.6); const i=row.indexOf(pc); const pre=row.slice(0,i).map(t=>Number(t.t));
    const q=Number(pc.t.replace('%','')); if(pre.length>=3){ const [n,done,started]=pre.slice(-3); if(done<=n&&started<=n) kpi={n,done,started,q}; }
    else if(q<=100) kpi={q};
    const after=row[i+1]; if(kpi&&after&&/^\d+$/.test(after.t)) kpi.rm=Number(after.t); }
  if(!rows.length&&!kpi) return null;
  return {rows,kpi,ref:isoLocal(ref)};
}
function pbiFromTable(rows){
  const hi=rows.findIndex(r=>r.some(c=>/status/i.test(c))&&r.some(c=>/prognose/i.test(c))); if(hi<0) return null;
  const h=rows[hi].map(c=>String(c||'').trim()); const col=re=>h.findIndex(c=>re.test(c));
  const ci={psp:col(/psp/i),typ:col(/stationstyp|^typ/i),st:col(/status/i),alt:col(/prognose.*a\s*lt|^alt/i),neu:col(/prognose.*neu|^neu/i),mk:col(/merkmal/i),ws:col(/^ws$/i)};
  if(ci.st<0||ci.alt<0) return null;
  const out=[];
  for(const r of rows.slice(hi+1)){ if(!r.some(c=>String(c||'').trim())) continue; const g=k=>ci[k]>=0?String(r[ci[k]]??'').trim():'';
    let sv=Number(g('st').replace(',','.').replace('%','')); if(sv>0&&sv<=1&&/[.,]/.test(g('st'))) sv=Math.round(sv*100); if(isNaN(sv)||sv<0||sv>100) continue;
    const a=pbiDate(g('alt')), n=pbiDate(g('neu'))||a; if(!a&&!n) continue;
    out.push({psp:g('psp'),typ:g('typ'),st:sv,alt:a,neu:n,mk:g('mk'),ws:/!/.test(g('ws'))}); }
  return out.length?{rows:out,kpi:null,ref:todayISO()}:null;
}
function pbiStats(e){
  const R=e.rows||[], k=e.kpi||{}; const t=todayISO();
  const n=k.n??R.length, done=k.done??R.filter(r=>r.st>=100).length, started=k.started??R.filter(r=>r.st>0&&r.st<100).length;
  const q=k.q??(n?Math.round(done/n*100):0);
  const avg=R.length?Math.round(R.reduce((s,r)=>s+r.st,0)/R.length):null;
  const full=R.length&&(!k.n||R.length>=k.n); const due=R.filter(r=>r.neu&&r.neu<=t), soll=full?Math.round(due.length/R.length*100):null;
  const over=R.filter(r=>r.st<100&&r.neu&&r.neu<t), moved=R.filter(r=>r.alt&&r.neu&&r.neu>r.alt), early=R.filter(r=>r.alt&&r.neu&&r.neu<r.alt);
  const cls=soll==null?'none':q>=soll?'ok':q>=soll-10?'under':'over';
  const txt=soll==null?'':q>=soll?'im Plan':q>=soll-10?'knapp hinter Plan':'hinter Plan';
  return {n,done,started,open:Math.max(0,n-done-started),q,avg,soll,over,moved,early,cls,txt,vis:R.length};
}
function pbiStore(b,parts,texts,shots){
  const rows=[]; const cnt=new Map(); let kpi=null, ref=null;
  for(const p of parts){ const loc=new Map(); for(const r of p.rows){ const k=[r.psp,r.typ,r.st,r.alt,r.neu,r.mk].join('|'); const c=(loc.get(k)||0)+1; loc.set(k,c); if(c>(cnt.get(k)||0)){ cnt.set(k,c); rows.push(r); } }
    if(p.kpi&&(!kpi||(p.kpi.n&&!kpi.n))) kpi=p.kpi; ref=ref||p.ref; }
  const ds=rows.map(r=>r.alt||r.neu).filter(Boolean); const byW={}; for(const d of ds){ const k=keyOfYW(ywCode(d)); byW[k]=(byW[k]||0)+1; }
  const key=Object.entries(byW).sort((a,b)=>b[1]-a[1])[0]?.[0]||keyOfYW(ywCode(ref||todayISO()));
  const kw=Number(key.split('-')[1]);
  const pr=getProg(); pr[b]=pr[b]||{}; pr[b].pbi=pr[b].pbi||{}; pr.psOpen=true;
  const old=pr[b].pbi[key]; const e={kw,at:new Date().toISOString(),ref,kpi,rows,hist:(old?.hist||[]).slice(-29)};
  const s=pbiStats(e); e.hist.push({at:e.at,q:s.q,done:s.done,n:s.n,started:s.started});
  pr[b].pbi[key]=e; pr[b].psLast={t:'pbi',key}; setProg(pr);
  refreshSheet(); const nb=document.querySelector('.sh-body #psOcr'); if(!nb) return;
  const miss=kpi?.n&&rows.length<kpi.n?kpi.n-rows.length:0;
  nb.innerHTML=`<div class="pocr">${shots}<div class="pinfo"><div class="pres ${s.cls}"><b>KW ${kw}: ${s.q} % fertig</b> · ${s.done} von ${s.n} Vorgängen fertig · ${s.started} begonnen${s.soll!=null?` · Soll bis heute ${s.soll} % → <span class="ld ${s.cls}">${s.txt}</span>`:''}<button class="lnk" data-pbi="${key}">📋 ${rows.length} Vorgänge</button></div>
    <div class="note">${kpi?.n?'Kennzahlen aus den Kacheln des Berichts gelesen. ':''}${rows.length} Zeilen aus „Übersicht Stationen“ erkannt${miss?` – ${miss} Vorgänge sind im Bild nicht sichtbar (Tabelle runterscrollen und weiteren Screenshot dazu hochladen, oder in Power BI „Daten exportieren“ und die Excel-Datei hochladen)`:''}.${old?` Ersetzt den Stand vom ${new Date(old.at).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'})}.`:''}</div>
    ${texts.length?`<details><summary>Erkannter Text</summary><pre>${esc(texts.join('\n---\n'))}</pre></details>`:''}</div></div>`;
  nb.querySelectorAll('[data-pbi]').forEach(x=>x.onclick=()=>openSheet(pbiView(b,x.dataset.pbi),true));
}
function pbiSection(b){
  const all=Object.entries(getProg()[b]?.pbi||{}).sort((x,y)=>y[0].localeCompare(x[0],undefined,{numeric:true}));
  if(!all.length) return '';
  return `<div class="pbil">${all.map(([key,e])=>{ const s=pbiStats(e); const h=e.hist||[]; const prev=h.length>1?h.at(-2):null;
    return `<div class="pbic sr"><div class="pbiq ${s.cls}"><span data-count="${s.q}">${s.q}</span>&#8239;%</div><div class="pbim"><div><b>KW ${e.kw} · Fertigstellung</b>${s.soll!=null?` <span class="ld ${s.cls}">${s.txt}</span>`:''}</div>
      <div class="pbibar"><i class="d" style="width:${s.n?s.done/s.n*100:0}%"></i><i class="s" style="width:${s.n?s.started/s.n*100:0}%"></i>${s.soll!=null?`<em style="left:${s.soll}%" title="Soll bis heute"></em>`:''}</div>
      <small>${s.done} fertig · ${s.started} begonnen · ${s.open} offen · ${s.n} gesamt${s.soll!=null?` · Soll bis heute ${s.soll} %`:''}${s.over.length?` · <b class="bad">${s.over.length} überfällig</b>`:''}${prev?` · seit letztem Stand ${s.q-prev.q>=0?'+':''}${s.q-prev.q} %`:''}</small>
      <small>Stand ${new Date(e.at).toLocaleString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small></div>
      <div class="nw"><button class="lnk" data-pbi="${key}">📋 ${e.rows.length}</button> <button class="lnk del" data-pbidel="${key}">🗑</button></div></div>`; }).join('')}</div>`;
}
function pbiView(b,key){
  return {key:'pbi'+b+key,title:'Produktionssitzung · Rückblick',short:'Rückblick',icon:'🏭',color:BCOL[b],sub:`${b} · aus dem Power-BI-Bericht`,
    actions:[{label:'🗑 Rückblick löschen',onClick:()=>{ if(!confirm('Diesen Rückblick löschen?')) return; const pr=getProg(); if(pr[b]?.pbi) delete pr[b].pbi[key]; setProg(pr); closeSheet(); toast('Rückblick gelöscht'); }}],
    render:body=>{
      const e=getProg()[b]?.pbi?.[key]; if(!e){ body.innerHTML='<div class="empty">Nicht mehr vorhanden.</div>'; return; }
      const s=pbiStats(e); const t=todayISO();
      let h=tiles([{k:'Fertigstellung',v:s.q+' %',h:`${s.done} von ${s.n} Vorgängen fertig`,cls:s.cls==='over'?'t-K':s.cls==='ok'?'t-ok':''},
        {k:'Soll bis heute',v:s.soll!=null?s.soll+' %':'–',h:s.soll!=null?'Anteil mit Prognose bis heute':`nur ${s.vis} von ${s.n} Zeilen im Bild`},
        {k:'Begonnen',v:String(s.started),h:s.avg!=null?`Ø Status ${s.avg} %`:''},
        {k:'Überfällig',v:String(s.over.length),h:'Prognose vorbei, nicht fertig',cls:s.over.length?'t-K':''},
        {k:'Verschoben',v:String(s.moved.length),h:`${s.early.length} früher fertig geplant`}]);
      const days=[...new Set(e.rows.map(r=>r.neu).filter(Boolean))].sort();
      h+=section('Nach Prognose-Tag',`<div class="ptw"><table class="ptbl"><thead><tr><th>Tag</th><th>Vorgänge</th><th>fertig</th><th>Ø Status</th></tr></thead><tbody>${days.map(d=>{ const l=e.rows.filter(r=>r.neu===d); const f=l.filter(r=>r.st>=100).length;
        return `<tr class="${d<t&&f<l.length?'pbad':''}"><td><b>${WD[wdIdx(d)]} ${fmt(d)}</b>${d===t?' <span class="psb">heute</span>':''}</td><td>${l.length}</td><td>${f} <small>(${Math.round(f/l.length*100)} %)</small></td><td>${Math.round(l.reduce((s2,r)=>s2+r.st,0)/l.length)} %</td></tr>`; }).join('')}</tbody></table></div>`);
      const rs=[...e.rows].sort((x,y)=>((y.st<100&&y.neu<t)-(x.st<100&&x.neu<t))||String(x.neu).localeCompare(String(y.neu))||x.st-y.st);
      h+=section('Vorgänge',`<div class="ptw"><table class="ptbl pbit"><thead><tr><th></th><th>PSP</th><th>Stationstyp</th><th>Status</th><th>Prognose alt</th><th>Prognose neu</th><th>Merkmal</th></tr></thead><tbody>${rs.map(r=>{ const od=r.st<100&&r.neu&&r.neu<t; const mv=r.alt&&r.neu&&r.neu!==r.alt;
        return `<tr class="${od?'pbad':''}"><td>${r.ws?'<b class="bad">!</b>':''}</td><td>${esc(r.psp||'–')}</td><td>${esc(r.typ||'')}</td><td><div class="pbist s${r.st>=100?'d':r.st>0?'s':'o'}"><i style="width:${r.st}%"></i><span>${r.st}</span></div></td><td>${r.alt?fmt(r.alt):'–'}</td><td>${r.neu?fmt(r.neu):'–'}${mv?` <small class="${r.neu>r.alt?'bad':'good'}">${r.neu>r.alt?'später':'früher'}</small>`:''}${od?' <small class="bad">überfällig</small>':''}</td><td>${esc(r.mk||'')}</td></tr>`; }).join('')}</tbody></table></div>`);
      if((e.hist||[]).length>1) h+=section('Verlauf',`<div class="ptw"><table class="ptbl"><thead><tr><th>Stand</th><th>Fertig</th><th>Begonnen</th><th>Quote</th></tr></thead><tbody>${[...e.hist].reverse().map(x=>`<tr><td>${new Date(x.at).toLocaleString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</td><td>${x.done} / ${x.n}</td><td>${x.started??''}</td><td><b>${x.q} %</b></td></tr>`).join('')}</tbody></table></div>`);
      body.innerHTML=h;
    }};
}
async function pbiUploadSheet(files,b,body){
  const box=body.querySelector('#psOcr'); box.innerHTML='<div class="pocr"><div class="pinfo"><div class="pst"><span class="spin"></span> Lese Datei …</div></div></div>';
  try{ const parts=[];
    for(const f of files){ const nm=f.name.toLowerCase(); let rows;
      if(/\.xlsx$|\.xlsm$/.test(nm)) rows=await xlsxRows(await f.arrayBuffer()); else if(/\.xls$/.test(nm)) rows=xlsRows(await f.arrayBuffer()); else if(/\.(csv|txt)$/.test(nm)) rows=csvRows(await f.text());
      else throw new Error('Dateityp nicht unterstützt');
      const p=pbiFromTable(rows); if(p) parts.push(p); }
    if(!parts.length) throw new Error('Keine Spalten „Status“ und „Prognose“ gefunden');
    pbiStore(b,parts,[],'');
  }catch(err){ box.innerHTML=`<div class="pst warn">${esc(err.message||String(err))}</div>`; }
}

/* ---------- Schrank berechnen: Stückliste → Aufbau- und Verdrahtungszeit ---------- */
const CAB_KEY=LS_KEY+'_cab';
const getCab=()=>{ try{ return JSON.parse(localStorage.getItem(CAB_KEY))||{}; }catch(e){ return {}; } };
const setCab=c=>{ try{ localStorage.setItem(CAB_KEY,JSON.stringify(c)); }catch(e){ toast('Speichern fehlgeschlagen – Browser-Speicher voll?'); } };
/* Kategorie: id, Name, Erkennung, Aufbau-Minuten je Stück (bzw. je Meter), Anschlüsse im Schrank je Stück, Einheit */
const CABCAT=[
 ['end','Endhalter / Abdeckung',/end(halter|winkel|klammer|platte|deckel|kappe)|\bEL ?9011|abdeckplatte|\bE\/UK|\bCLIPFIX|\bD-(UT|PT|ST)/i,.3,0],
 ['bruecke','Brücke / Querverbinder',/brücke|bruecke|querverbind|\bFBS\b|\bFBST?\b|jumper|\bEB \d/i,.4,0],
 ['busk','Busklemme / E/A-Klemme',/busfunktionsklemme|busklemme|e\/a-klemme|(?<![\dA-DG-Z])[EK][LS]\d{4}|\bEP\d{4}|\bKL\d{4}|\b750-\d{3}|\b753-\d{3}/i,1.5,6],
 ['fleiste','Federleiste / Stecker',/federle|stiftleiste|steckerleiste|buchsenleiste|\b769-\d{3}\/|\b2092-|\b231-/i,.5,2],
 ['entst','Entstörglied / Aufsteckmodul',/entstör|ri?c-?glied|varistor|überspannungsbegrenz|\b3RT29\d6|\b3RT\d916/i,.5,0],
 ['leitung','Leitung / Kabel (konfektioniert)',/leitung(?!s(schutz|kanal))|\bkabel\b|patchkabel|\bC9900-|\bZK\d{4}|\bGK\d{5}/i,4,2],
 ['etage','Etagenklemme',/etagen|doppelstock|mehrstock|\bUTTB|\bPTTB|\bSTTB/i,1,2],
 ['klemme','Reihenklemme',/klemme|reihenkl|terminal block|\b(UT|PT|ST|UK|PIT)\s?\d|\b200[12]-|\b28[0-2]-|\bWDU|\bZDU|(?<!\d)1[0-9]{9}(?!\d)/i,.8,1],
 ['fi','FI / RCD',/\bFI\b|fehlerstrom|\bRCD|\bRCBO|\bFIP\b|\b5SV/i,4,4],
 ['ls','Leitungsschutzschalter',/leitungsschutz|sicherungsautomat|\bLS[- ]?schalter|\bMCB\b|\bFAZ|\bS20[1-4]|\b5SY|\bPL[67]-/i,2.5,2],
 ['hilfs','Hilfsschalter / Aufsteckblock',/hilfsschalter|hilfskontaktblock|hilfsschaltblock|aufsteckblock|\b3RV2901|\b3RV2902|\b3RH29\d\d|\b3RT29\d6-1[A-Z]/i,.5,4],
 ['motor','Motorschutzschalter',/motorschutz|\bPKZ|\b3RV|\bGV2|\bMS1[13]\d/i,4,6],
 ['sich','Sicherheitsrelais',/sicherheits(relais|schalt|steuer)|\bPNOZ|\b3SK|\bPSR-|safety relay/i,3,10],
 ['schuetz','Schütz',/schütz|schuetz|contactor|\b3RT|\b3RH|\bDIL[AM]|\bLC1|\bAF\d/i,3,8],
 ['relais','Relais / Koppelrelais',/relais|relay|koppel|optokoppler|\bPLC-[RO]|\bRIF\b|\b3RQ|\b78[89]-|\b85[78]-/i,1.5,5],
 ['nt','Netzteil',/netzteil|stromversorgung|power supply|\bQUINT|\bSITOP|\bTRIO|\b787-/i,6,6],
 ['fu','Umrichter / Antrieb',/umrichter|frequenz|servo|antriebsregler|leistungsmodul|einspeisemodul|\bAX\d{4}|\bG1[12]0|\bVLT|\bACS\d|\bSINAMICS|\bMOVI/i,20,12],
 ['sps','SPS / E/A-Modul',/\bSPS\b|\bCPU\b|\bPLC\b|\bPC\b|industrie-?pc|\bC60\d\d|\bEK1\d{3}|anschaltung|baugruppe|E\/A|\bI\/O|\bIO-|digital|analog|\bET ?200|\b6ES7|\b75[03]-|buskoppler|feldbus|eingangs|ausgangs/i,4,12],
 ['haupt','Haupt- / Lasttrennschalter',/hauptschalter|lasttrenn|trennschalter|reparaturschalter|\b3LD|\b3KD|\bP[13]-\d/i,12,6],
 ['trafo','Trafo',/transformator|\btrafo/i,15,4],
 ['befehl','Taster / Leuchtmelder / Not-Halt',/taster|leuchtmelder|not-?halt|not-?aus|wahlschalter|schlüsselschalter|signalleuchte|befehlsgerät|\b3SU|\bM22|\bXB[45]/i,6,3],
 ['luefter','Lüfter / Filter / Klima',/lüfter|luefter|filter|ventilator|klima|kühlgerät|wärmetauscher|thermostat/i,25,3],
 ['licht','Leuchte / Steckdose',/leuchte|beleuchtung|steckdose/i,10,3],
 ['stecker','Steckverbinder',/steckverbind|harting|\bHAN\b|einsatz|tüllengeh|anbaugeh|sockelgeh|\bM12\b|\bM8\b/i,12,8],
 ['netz','Switch / Netzwerk',/switch|netzwerk|ethernet|patch|scalance/i,6,2],
 ['kanal','Kabelkanal',/kabelkanal|verdrahtungskanal|leitungskanal|\bkanal\b|wiring duct/i,6,0,'m'],
 ['schiene','Tragschiene',/tragschiene|hutschiene|normschiene|din rail|\b(TS|NS) ?35/i,4,0,'m'],
 ['verschr','Kabelverschraubung',/verschraubung|kabelverschr|skintop|kabeleinführ|kabeldurchführ/i,3,0],
 ['tuer','Tür / Seitenwand / Dach',/(^|[^a-zäöü])(tür|tuer|türe|seitenwand|rückwand|dachblech|dachplatte)(?![a-zäöü])/i,15,0],
 ['schrank','Schrank / Montageplatte',/schrank|gehäuse|montageplatte|^\S*\s*platte\b|\bplatte$|sockel|\bVX ?25|\bAE ?1|\bTS ?8/i,45,0],
 ['klein','Kleinteile / Zubehör',/schild|beschriftung|marker|kabelbinder|kupferband|erdungslitze|scheibe|zahnscheibe|sechskant|schraube|mutter|scheibe|aderendhülse|hülse|label|halter|winkel|clip|abstandsbolzen|zubehör|erdungsband|erdung|blende|bezeichnung/i,.3,0],
 ['sonst','Sonstiges – bitte zuordnen',/$^/,3,2]];
const CABDEF={mv:4,za:15,zv:10,ka:1,kv:1,mlen:2};
function cabCfg(){ const c=getCab().cfg||{}; const cat={}; CABCAT.forEach(([id,,,a,n])=>{ const o=(c.cat||{})[id]||{}; cat[id]={a:o.a??a,n:o.n??n}; }); return {...CABDEF,...c,cat}; }
const catName=id=>(CABCAT.find(c=>c[0]===id)||[])[1]||id;
const catUnit=id=>(CABCAT.find(c=>c[0]===id)||[])[5]||'Stk';
function poles(t){ const m=t.match(/\b([1-4])\s*-?\s*(pol|polig|P\b|p\b)|\/\s*([1-4])\s*-?\s*pol|\b[BCDK]\s?\d{1,3}\s*\/\s*([1-4])\b|\b([1-4])\s*\+\s*N\b/i); return m?Number(m[1]||m[3]||m[4]||m[5])+(/\+\s*N\b/i.test(t)?1:0):1; }
function chans(t){ const bk=t.match(/\bE[LP]([1-4])\d(\d)(\d)\b/); if(bk){ const d=Number(bk[3]); if(d===9) return 16; if(d===8) return 8; if(d>=1&&d<=4) return d; } const m=t.match(/\b(?:DI|DO|AI|AO|DQ|AQ|DE|DA)\s?(\d{1,2})\b|\b(\d{1,2})\s?x\s?\d*\s?(?:24|230|V|DC|AC)|\b(\d{1,2})\s?(?:DI|DO|AI|AO|DQ|AQ|-?kanal|kan\.|channel)/i); const n=m?Number(m[1]||m[2]||m[3]):0; return n>0&&n<=64?n:0; }
function classify(t){ for(const c of CABCAT) if(c[2].test(t)) return c[0]; return 'sonst'; }
function calcCab(pos,cfg=cabCfg()){
  let a=0,n=0; const by={};
  for(const p of pos){ if(p.off) continue; const cat=cfg.cat[p.cat]||cfg.cat.sonst; let q=Number(p.menge)||0;
    if(catUnit(p.cat)==='m'&&!/^m/i.test(p.einh||'')) q*=( /mm/i.test(p.einh||'')?0.001:cfg.mlen ); 
    const fp=p.cat==='fleiste'&&String(p.text).match(/(\d{1,2})\s*-?\s*pol/i); const pl=['ls','fi','motor','haupt'].includes(p.cat)?poles(p.text):fp?Math.max(1,Number(fp[1])/2):1;
    const ch=(p.cat==='sps'||p.cat==='busk')?chans(p.text):0;
    const am=q*cat.a*(1+0.4*(pl-1)), an=q*(ch?ch+2:cat.n*pl);
    a+=am; n+=an; const b=by[p.cat]||(by[p.cat]={q:0,a:0,n:0}); b.q+=q; b.a+=am; b.n+=an; }
  const ver=n/2; const aMin=a*(1+cfg.za/100)*cfg.ka, vMin=ver*cfg.mv*(1+cfg.zv/100)*cfg.kv;
  return {aH:aMin/60,vH:vMin/60,conn:Math.round(ver),by}; }
const h1=x=>fmtN(Math.round(x*10)/10);
/* --- Dateien lesen: Excel (xlsx, eigener Leser ohne Fremdbibliothek), CSV, PDF, Bild --- */
async function unzipX(buf){ const v=new DataView(buf), u8=new Uint8Array(buf); let e=-1; for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-66000);i--) if(v.getUint32(i,true)===0x06054b50){ e=i; break; }
  if(e<0) throw new Error('Keine gültige Excel-Datei (.xlsx)'); const n=v.getUint16(e+10,true); let o=v.getUint32(e+16,true); const files={};
  for(let k=0;k<n;k++){ const meth=v.getUint16(o+10,true), cs=v.getUint32(o+20,true), nl=v.getUint16(o+28,true), xl=v.getUint16(o+30,true), cl=v.getUint16(o+32,true), lo=v.getUint32(o+42,true);
    const name=new TextDecoder().decode(u8.subarray(o+46,o+46+nl)); o+=46+nl+xl+cl;
    files[name]=async()=>{ const s=lo+30+v.getUint16(lo+26,true)+v.getUint16(lo+28,true); const d=u8.subarray(s,s+cs); if(meth===0) return new TextDecoder().decode(d);
      const st=new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return await new Response(st).text(); }; }
  return files; }
async function xlsxRows(buf){ const z=await unzipX(buf); const X=t=>new DOMParser().parseFromString(t,'application/xml'); const tags=(d,n)=>[...d.getElementsByTagNameNS('*',n)];
  const ss=z['xl/sharedStrings.xml']?tags(X(await z['xl/sharedStrings.xml']()),'si').map(si=>tags(si,'t').map(t=>t.textContent).join('')):[];
  let sheet='xl/worksheets/sheet1.xml';
  try{ const wb=X(await z['xl/workbook.xml']()); const rid=tags(wb,'sheet')[0]?.getAttribute('r:id'); const rel=X(await z['xl/_rels/workbook.xml.rels']()); const t=tags(rel,'Relationship').find(r=>r.getAttribute('Id')===rid)?.getAttribute('Target'); if(t) sheet=t.startsWith('/')?t.slice(1):'xl/'+t.replace(/^\.\//,''); }catch(e){}
  if(!z[sheet]) sheet=Object.keys(z).filter(k=>/^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
  const d=X(await z[sheet]()); const col=r=>{ let c=0; for(const ch of r.replace(/\d+/g,'')) c=c*26+ch.charCodeAt(0)-64; return c-1; };
  return tags(d,'row').map(row=>{ const a=[]; tags(row,'c').forEach(c=>{ const t=c.getAttribute('t'); const vv=tags(c,'v')[0]?.textContent; let val=t==='s'?ss[+vv]:t==='inlineStr'?tags(c,'t').map(x=>x.textContent).join(''):vv; a[col(c.getAttribute('r')||'A')]=val??''; }); return [...a].map(x=>x??''); }); }
function csvRows(t){ const sep=[';','\t',','].sort((a,b)=>t.split(b).length-t.split(a).length)[0]; return t.split(/\r?\n/).map(l=>{ const o=[]; let cur='',q=false; for(const ch of l){ if(ch==='"'){ q=!q; continue; } if(ch===sep&&!q){ o.push(cur); cur=''; } else cur+=ch; } o.push(cur); return o.map(x=>x.trim()); }); }
const numDE=x=>{ const s=String(x).trim().replace(/\s/g,''); if(!/^\d+([.,]\d+)?$/.test(s)) return NaN; return parseFloat(s.replace(',','.')); };
/* Tabelle mit Kopfzeile → Positionen */
function rowsToPos(rows){
  rows=rows.filter(r=>r.some(c=>String(c).trim()));
  let hi=-1, cm=-1, ce=-1, ct=[];
  for(let i=0;i<Math.min(25,rows.length);i++){ const r=rows[i].map(c=>String(c).toLowerCase());
    const m=r.findIndex(c=>/^(menge|anzahl|stück|stueck|stk\.?|qty|quantity|anz\.?)$|menge|anzahl/.test(c));
    const t=r.map((c,j)=>/bezeichnung|benennung|beschreibung|text|artikel|typ|bestell|hersteller|description|teilenummer|material|ident/.test(c)&&j!==m?j:-1).filter(j=>j>=0);
    if(m>=0&&t.length){ hi=i; cm=m; ct=t;
      // SAP-Export: nur aussagekräftige Spalten (Identnummer, Bezeichnung, Hersteller) – keine Status-/Typ-/Text-Spalten
      if(r.some(c=>/ident|bezeichnung/.test(c))){ const keep=t.filter(j=>/ident|bezeichnung|hersteller ?name|herst.*typ/.test(r[j])&&!/norm|status|positionstyp|einheit/.test(r[j])); if(keep.length) ct=keep; } ce=r.findIndex(c=>/^(einheit|me|unit|eh)$/.test(c)); break; } }
  if(hi<0) return linesToPos(rows.map(r=>r.join(' ')));
  return rows.slice(hi+1).map(r=>({menge:numDE(r[cm]),einh:ce>=0?String(r[ce]||''):'',text:ct.map(j=>String(r[j]||'').trim()).filter(Boolean).join(' · ')})).filter(p=>p.text&&p.menge>0);
}
/* Freier Text (PDF/Bild) → Positionen */
function linesToPos(lines){ const out=[];
  for(let l of lines){ l=String(Array.isArray(l)?l.join(' '):l).replace(/\s+/g,' ').trim(); if(!/[A-Za-zÄÖÜäöü]{3}/.test(l)) continue;
    if(/^(pos|position|menge|anzahl|stückliste|seite|page|datum|projekt)\b/i.test(l)&&!/\d+\s*(stk|st\.|stück)/i.test(l)) continue;
    let m=l.match(/(\d+(?:[.,]\d+)?)\s*(stk\.?|st\.?|stück|pcs|x|m|meter|mm)\b/i); let menge, einh='', text=l;
    if(m){ menge=numDE(m[1]); einh=m[2]; text=(l.slice(0,m.index)+' '+l.slice(m.index+m[0].length)).trim(); }
    else { const n=l.match(/^(\d+)\s+(\d+(?:[.,]\d+)?)\s+(.*)$/)||l.match(/^()(\d+(?:[.,]\d+)?)\s+(.*)$/); if(!n) continue; menge=numDE(n[2]); text=n[3]; }
    text=text.replace(/^\d+\s+/,'').trim(); if(menge>0&&menge<100000&&text.length>2) out.push({menge,einh,text}); }
  return out; }
/* SAP-Stücklisten-Cockpit (Screenshot): Zeilen „POS Menge ST … Material(7-stellig) Identnummer Bezeichnung MA“ */
function sapPos(lines){
  const out=[]; let total=null; const seen=new Set();
  for(let l of lines){ l=String(l).replace(/\s+/g,' ');
    const g=l.match(/Gesamtzeilen\W*(\d+)/i); if(g){ total=Number(g[1]); continue; }
    const m=l.match(/(\d{1,6})(?:\s*[\/|'’.]\s*(\d{1,3})|\s+(\d{1,3}))?\.?\s+(?:ST|5T|S7|St|M|MTR|PAA|STK)\b(.*)$/); if(!m) continue;
    let pos=null, q;
    if(m[2]||m[3]){ pos=m[1].slice(-4); q=Number(m[2]||m[3]); }
    else { const d=m[1]; if(d.length===5){ pos=d.slice(0,4); q=Number(d.slice(4)); } else if(d.length===6){ pos=d.slice(0,4); q=Number(d.slice(4)); } else q=Number(d); }
    const mt=m[4].match(/(\d{7,8})\b\s*(.*)$/); if(!mt) continue;
    const mat=mt[1].slice(-7);
    let toks=mt[2].replace(/\b(hinzu|entf)\W.*$/i,'').split(' '); const cut=toks.findIndex((t,i)=>i>0&&/^\d{1,3}[.;:]?$/.test(t)); if(cut>0) toks=toks.slice(0,cut);
    const text=toks.filter(t=>/[A-Za-z0-9]{2}/.test(t)).join(' ').replace(/^[^A-Za-z0-9]+/,'').trim();
    if(!text||!(q>0&&q<1000)||seen.has(mat)) continue; seen.add(mat);
    out.push({pos,menge:q,einh:'Stk',mat,text}); }
  return {pos:out,total};
}
async function readBomImages(files,onp){
  await loadTess(); const base=new URL('./vendor/tess/',location.href).href; let cur=0;
  const w=await Tesseract.createWorker('deu',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base.replace(/\/$/,''),workerBlobURL:false,logger:m=>{ if(m.status==='recognizing text') onp&&onp(`Bild ${cur+1}/${files.length} · ${Math.round(m.progress*100)} %`); }});
  const all=[]; let total=null, sap=0;
  try{ await w.setParameters({preserve_interword_spaces:'1'});
    for(cur=0;cur<files.length;cur++){ const o=await ocrImage(w,files[cur]); URL.revokeObjectURL(o.url);
      const rows=stapRowsFromWords(o.words,o.lines).map(r=>r.t); const r=sapPos(rows);
      if(r.total) total=r.total;
      if(r.pos.length>=3){ sap++; all.push(...r.pos); } else all.push(...linesToPos(o.text.split('\n'))); } }
  finally{ await w.terminate(); }
  const seen=new Set(), pos=[]; for(const p of all){ const k=p.mat||(p.menge+'|'+p.text); if(seen.has(k)) continue; seen.add(k); pos.push(p); }
  pos.sort((a,b)=>(Number(a.pos)||1e9)-(Number(b.pos)||1e9));
  return {pos,total,sap};
}
/* Alte Excel-Dateien (.xls, BIFF8 – z. B. SAP-Export) ohne Bibliothek lesen: erstes Tabellenblatt → Zeilen */
function xlsRows(buf){
  const u=new Uint8Array(buf), dv=new DataView(buf);
  if(!(u[0]===0xD0&&u[1]===0xCF&&u[2]===0x11&&u[3]===0xE0)){ // SAP speichert manchmal Text/HTML mit .xls-Endung
    const t=new TextDecoder(/[\u0080-ÿ]/.test(String.fromCharCode(...u.slice(0,400)))?'windows-1252':'utf-8').decode(u);
    if(/<table/i.test(t)){ const d=new DOMParser().parseFromString(t,'text/html'); return [...d.querySelectorAll('tr')].map(tr=>[...tr.children].map(td=>td.textContent.trim())); }
    return csvRows(t); }
  const ss=1<<dv.getUint16(30,true), nFat=dv.getUint32(44,true), dirStart=dv.getUint32(48,true);
  const sec=id=>512+id*ss; const fatIds=[]; for(let i=0;i<109&&fatIds.length<nFat;i++) fatIds.push(dv.getUint32(76+i*4,true));
  let dif=dv.getUint32(68,true); while(fatIds.length<nFat&&dif<0xFFFFFFFA){ for(let i=0;i<ss/4-1&&fatIds.length<nFat;i++) fatIds.push(dv.getUint32(sec(dif)+i*4,true)); dif=dv.getUint32(sec(dif)+ss-4,true); }
  const fat=[]; for(const f of fatIds) for(let i=0;i<ss/4;i++) fat.push(dv.getUint32(sec(f)+i*4,true));
  const stream=(start,size)=>{ const out=new Uint8Array(size); let o=0, s=start, guard=0; while(s<0xFFFFFFFA&&o<size&&guard++<1e6){ const n=Math.min(ss,size-o); out.set(u.subarray(sec(s),sec(s)+n),o); o+=n; s=fat[s]; } return out; };
  const dirB=stream(dirStart,ss*64*4); let wb=null;
  for(let o=0;o+128<=dirB.length;o+=128){ const nl=dirB[o+64]|dirB[o+65]<<8; if(!nl) continue; let n=''; for(let i=0;i<nl/2-1;i++) n+=String.fromCharCode(dirB[o+i*2]|dirB[o+i*2+1]<<8);
    if(/^(workbook|book)$/i.test(n)){ const d2=new DataView(dirB.buffer,dirB.byteOffset+o,128); wb={start:d2.getUint32(116,true),size:d2.getUint32(120,true)}; break; } }
  if(!wb) throw new Error('Excel-Datei nicht lesbar (kein Arbeitsblatt gefunden)');
  if(wb.size<4096) throw new Error('Excel-Datei zu klein / unbekanntes Format – bitte als .xlsx speichern');
  const B=stream(wb.start,wb.size), bv=new DataView(B.buffer);
  const recs=[]; for(let p=0;p+4<=B.length;){ const t=bv.getUint16(p,true), l=bv.getUint16(p+2,true); recs.push({t,p:p+4,l}); p+=4+l; }
  const sst=[]; let sheetOff=null;
  for(let i=0;i<recs.length;i++){ const r=recs[i];
    if(r.t===0x85&&sheetOff==null) sheetOff=bv.getUint32(r.p,true);
    if(r.t===0xFC){ const ch=[B.subarray(r.p,r.p+r.l)]; for(let j=i+1;j<recs.length&&recs[j].t===0x3C;j++) ch.push(B.subarray(recs[j].p,recs[j].p+recs[j].l));
      let ci=0, p=8; const total=new DataView(ch[0].buffer,ch[0].byteOffset).getUint32(4,true);
      const cur=()=>ch[ci]; const u8=()=>{ if(p>=cur().length){ ci++; p=0; } return cur()[p++]; }; const u16=()=>u8()|u8()<<8; const u32=()=>(u16()|u16()<<16)>>>0;
      for(let k=0;k<total&&ci<ch.length;k++){ const cch=u16(); let fl=u8(); const rt=fl&8?u16():0, sz=fl&4?u32():0; let s='', left=cch;
        while(left>0&&ci<ch.length){ if(p>=cur().length){ ci++; p=0; if(ci>=ch.length) break; fl=cur()[p++]; } const w=fl&1; const n=Math.min(left,w?(cur().length-p)>>1:cur().length-p);
          for(let q=0;q<n;q++){ s+=String.fromCharCode(w?cur()[p]|cur()[p+1]<<8:cur()[p]); p+=w?2:1; } left-=n; }
        let sk=rt*4+sz; while(sk>0&&ci<ch.length){ if(p>=cur().length){ ci++; p=0; continue; } const n=Math.min(sk,cur().length-p); p+=n; sk-=n; }
        sst.push(s); } } }
  const rows=[]; const put=(r,c,v)=>{ (rows[r]=rows[r]||[])[c]=v; };
  const rk=v=>{ let n; if(v&2) n=v>>2; else { const t=new DataView(new ArrayBuffer(8)); t.setUint32(4,v&0xFFFFFFFC,true); n=t.getFloat64(0,true); } return v&1?n/100:n; };
  const start=recs.findIndex(r=>r.p-4===sheetOff); if(start<0) throw new Error('Excel-Datei nicht lesbar');
  for(let i=start+1;i<recs.length;i++){ const r=recs[i], p=r.p; if(r.t===0x0A) break;
    const row=bv.getUint16(p,true), col=bv.getUint16(p+2,true);
    if(r.t===0xFD) put(row,col,sst[bv.getUint32(p+6,true)]??'');
    else if(r.t===0x203) put(row,col,bv.getFloat64(p+6,true));
    else if(r.t===0x27E) put(row,col,rk(bv.getUint32(p+6,true)));
    else if(r.t===0xBD){ const last=bv.getUint16(p+r.l-2,true); for(let c=col,o=p+4;c<=last;c++,o+=6) put(row,c,rk(bv.getUint32(o+2,true))); }
    else if(r.t===0x204){ const n=bv.getUint16(p+6,true), w=B[p+8]&1; let s=''; for(let q=0;q<n;q++) s+=String.fromCharCode(w?bv.getUint16(p+9+q*2,true):B[p+9+q]); put(row,col,s); }
    else if(r.t===0x06){ if(bv.getUint16(p+12,true)!==0xFFFF) put(row,col,bv.getFloat64(p+6,true)); } }
  return [...rows].map(r=>[...(r||[])].map(v=>v==null?'':typeof v==='number'?String(v).replace('.',','):String(v)));
}
async function readBom(file,onp){
  const nm=file.name.toLowerCase();
  if(/\.xlsx$|\.xlsm$/.test(nm)) return rowsToPos(await xlsxRows(await file.arrayBuffer()));
  if(/\.xls$/.test(nm)) return rowsToPos(xlsRows(await file.arrayBuffer()));
  if(/\.(csv|txt)$/.test(nm)) return rowsToPos(csvRows(await file.text()));
  if(/\.pdf$/.test(nm)||file.type==='application/pdf'){ const ls=await pdfLines(await file.arrayBuffer()); const p=rowsToPos(ls); return p.length?p:linesToPos(ls); }
  if(/^image\//.test(file.type)){ await loadTess(); const base=new URL('./vendor/tess/',location.href).href;
    const w=await Tesseract.createWorker('deu',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base.replace(/\/$/,''),workerBlobURL:false,logger:m=>{ if(m.status==='recognizing text') onp&&onp(Math.round(m.progress*100)); }});
    try{ await w.setParameters({preserve_interword_spaces:'1'}); const o=await ocrImage(w,file); return linesToPos(o.text.split('\n')); } finally{ await w.terminate(); } }
  throw new Error('Dateityp nicht unterstützt – bitte Excel (.xlsx), CSV, PDF oder Bild');
}
/* --- Vergleichsschränke: gleiche Stückliste → echte Stunden statt Richtzeiten (Daten nur im Browser) --- */
const posKey=p=>String(p.text||'').split(' · ')[0].trim().split(/\s+/)[0].toUpperCase();
const REF_MIN=0.85;
const median=a=>{ const s=[...a].sort((x,y)=>x-y), m=s.length>>1; return s.length?(s.length%2?s[m]:(s[m-1]+s[m])/2):0; };
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const MNAME={med:'Median',avg:'Mittelwert'};
function refVal(t){ const ra=(t.rows||[]).filter(r=>!r.xa&&r.a!=null), rv=(t.rows||[]).filter(r=>!r.xv&&r.v!=null);
  const fa=t.mA==='avg'?mean:median, fv=t.mV==='avg'?mean:median;
  return {aH:fa(ra.map(r=>r.a)),vH:fv(rv.map(r=>r.v)),na:ra.length,nv:rv.length}; }
function refSim(pos,t){ const a=new Set(pos.filter(p=>!p.off).map(posKey).filter(Boolean)), b=new Set(t.sig||[]); if(!a.size||!b.size) return 0; let n=0; for(const x of a) if(b.has(x)) n++; return n/(a.size+b.size-n); }
function refBest(pos,c=getCab()){ let best=null; for(const t of c.ref||[]){ const s=refSim(pos,t); if(!best||s>best.sim) best={t,sim:s}; } return best; }
const ZUS_MIN=0.6;
function refPos(t){ return (t.parts||[]).map(x=>({text:x.t||x.k,menge:x.q??1,einh:'',cat:classify(x.t||x.k)})); }
/* Vergleichswert + Zuschlag (nur Verdrahtung): Mehr-/Minderteile nach Richtzeit, hochgerechnet mit Faktor echte Zeit ÷ Richtzeit des Typs. Aufbau bleibt beim Vergleichswert. */
function refZus(pos,t,v,cfg=cabCfg()){ const R0=calcCab(refPos(t),cfg), fv=R0.vH?v.vH/R0.vH:1; const df=refDiff(pos,t), it=[];
  const one=(x,q)=>{ const r=calcCab([{text:x.t,menge:q,einh:'',cat:classify(x.t)}],cfg); return {t:x.t,q,v:r.vH*fv}; };
  df.extra.forEach(x=>it.push(one(x,x.q))); df.miss.forEach(x=>it.push(one(x,-(x.q??1)))); df.qty.forEach(x=>it.push(one(x,x.q1-x.q0)));
  const zv=it.reduce((s,x)=>s+x.v,0); it.sort((x,y)=>Math.abs(y.v)-Math.abs(x.v)); return {fv,zv,it}; }
function refMatch(pos,c=getCab()){ const best=refBest(pos,c); if(!best||best.sim<ZUS_MIN) return null; const v=refVal(best.t); if(!v.na&&!v.nv) return null; const z=refZus(pos,best.t,v); return {...best,...v,z,aH:v.aH,vH:Math.max(0,v.vH+z.zv),bA:v.aH,bV:v.vH}; }
/* Unterschied Stückliste ↔ Vergleichsliste: fehlende, zusätzliche Teile und andere Mengen */
function refDiff(pos,t){ const cur=new Map(); for(const p of pos){ if(p.off) continue; const k=posKey(p); if(!k) continue; const o=cur.get(k)||{q:0,t:p.text}; o.q+=Number(p.menge)||0; cur.set(k,o); }
  const ref=new Map((t.parts||(t.sig||[]).map(k=>({k}))).map(x=>[x.k,x])); const miss=[],extra=[],qty=[];
  for(const [k,x] of ref){ const o=cur.get(k); if(!o) miss.push({k,t:x.t||k,q:x.q}); else if(x.q!=null&&Math.abs(o.q-x.q)>1e-6) qty.push({k,t:o.t,q0:x.q,q1:o.q}); }
  for(const [k,o] of cur) if(!ref.has(k)) extra.push({k,t:o.t,q:o.q});
  return {miss,extra,qty,n:miss.length+extra.length+qty.length}; }
function refDiffHtml(df){ const li=(cls,sym,x,q)=>`<li class="${cls}"><b>${sym}</b> ${esc(x.t)}${q?` <span class="note">${q}</span>`:''}</li>`;
  return `<ul class="rfdl">${df.miss.map(x=>li('m','−',x,x.q!=null?fmtN(x.q)+' Stk fehlen':'fehlt')).join('')}${df.extra.map(x=>li('p','＋',x,fmtN(x.q)+' Stk zusätzlich')).join('')}${df.qty.map(x=>li('q','≠',x,`Menge ${fmtN(x.q1)} statt ${fmtN(x.q0)}`)).join('')}</ul>`; }
function cabEst(pos,cfg=cabCfg(),c=getCab()){ const r=calcCab(pos,cfg), m=refMatch(pos,c); if(!m) return r; return {...r,mA:r.aH,mV:r.vH,aH:m.na?m.aH:r.aH,vH:m.nv?m.vH:r.vH,ref:m}; }
function refSection(c,d){
  const T=c.ref||[]; const mt=d.pos.length?refMatch(d.pos,c):null;
  const body=T.map((t,ti)=>{ const v=refVal(t); const rows=t.rows||[];
    const ca=rows.filter(r=>!r.xa&&r.a!=null).map(r=>r.a), cv=rows.filter(r=>!r.xv&&r.v!=null).map(r=>r.v);
    const cell=(k,m,vals)=>`<span class="${(k==='a'?t.mA:t.mV)===m||(!(k==='a'?t.mA:t.mV)&&m==='med')?'rfu':''}">${vals.length?h1(m==='med'?median(vals):mean(vals))+' h':'–'}</span>`;
    const msel=k=>`<select class="rfM" data-t="${ti}" data-k="${k}">${Object.entries(MNAME).map(([m,n])=>`<option value="${m}" ${(t[k]||'med')===m?'selected':''}>${n}</option>`).join('')}</select>`;
    const hit=mt&&mt.t===t;
    return `<details class="rft ${hit?'hit':''}" data-rft="${ti}" ${hit||t.open?'open':''}><summary class="rfsum"><b>${esc(t.name||'ohne Namen')}</b><span>Aufbau <b>${v.na?h1(v.aH)+' h':'–'}</b></span><span>Verdrahtung <b>${v.nv?h1(v.vH)+' h':'–'}</b></span><span class="note">${rows.length} Schränke</span>${hit?`<span class="rfb">✓ passt zur Stückliste oben</span>`:''}</summary><div class="rfh"><input class="rfN" data-t="${ti}" value="${esc(t.name||'')}" placeholder="Name des Typs"><span class="note">${(t.sig||[]).length} Erkennungsteile · ${rows.length} Schränke</span>${mt&&mt.t===t?`<span class="rfb">✓ passt zur Stückliste oben (${Math.round(mt.sim*100)} % gleich)</span>`:''}<button class="lnk del" data-rfdel="${ti}" title="Typ löschen">🗑</button></div>
      <div class="ptw"><table class="ctab rftab"><thead><tr><th>Schrank</th><th>Aufbau h</th><th>zählt</th><th>Verdr. h</th><th>zählt</th><th></th></tr></thead><tbody>${rows.map((r,ri)=>`<tr class="${r.xa&&r.xv?'off':''}"><td><input class="rfR rfnr" data-t="${ti}" data-r="${ri}" data-k="nr" value="${esc(r.nr||'')}"></td><td><input class="rfR" data-t="${ti}" data-r="${ri}" data-k="a" inputmode="decimal" value="${r.a!=null?fmtN(r.a):''}"></td><td><input type="checkbox" class="rfX" data-t="${ti}" data-r="${ri}" data-k="xa" ${r.xa?'':'checked'}></td><td><input class="rfR" data-t="${ti}" data-r="${ri}" data-k="v" inputmode="decimal" value="${r.v!=null?fmtN(r.v):''}"></td><td><input type="checkbox" class="rfX" data-t="${ti}" data-r="${ri}" data-k="xv" ${r.xv?'':'checked'}></td><td><button class="lnk del" data-rfrd="${ti}|${ri}">✕</button></td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Median</td><td colspan="2">${cell('a','med',ca)}</td><td colspan="2">${cell('v','med',cv)}</td><td></td></tr><tr><td>Mittelwert</td><td colspan="2">${cell('a','avg',ca)}</td><td colspan="2">${cell('v','avg',cv)}</td><td></td></tr>
      <tr class="rfres"><td><b>Damit rechnet die App</b></td><td colspan="2">${msel('mA')}<b>${v.na?h1(v.aH)+' h':'–'}</b><small>aus ${v.na} Schränken</small></td><td colspan="2">${msel('mV')}<b>${v.nv?h1(v.vH)+' h':'–'}</b><small>aus ${v.nv} Schränken</small></td><td></td></tr></tfoot></table></div>
      <button class="btn small" data-rfadd="${ti}">＋ Schrank mit Ist-Stunden</button></details>`; }).join('');
  const canNew=d.pos.length&&!mt;
  return `<details class="pvl rfs" ${getCab().refOpen||mt?'open':''}><summary><b>📐 Vergleichsschränke</b> <span class="note">– Schränke mit gleicher Stückliste: die App rechnet dann mit euren echten Stunden statt mit Richtzeiten</span></summary>
    <div class="note">So wird gerechnet: Kommt eine Stückliste rein, vergleicht die App sie Teil für Teil (Identnummer) mit jedem Typ. Sind mindestens ${ZUS_MIN*100} % der Teile gleich, nimmt sie dessen Stunden. Andere oder zusätzliche Teile bekommen bei der <b>Verdrahtung</b> einen Zuschlag (Richtzeit × Faktor echte Zeit ÷ Richtzeit des Typs), der <b>Aufbau</b> bleibt immer beim Vergleichswert. Unter ${REF_MIN*100} % steht ein Hinweis zum Prüfen. <b>Median</b> = der mittlere Wert, wenn man alle Schränke der Größe nach sortiert – einzelne Ausreißer verziehen ihn nicht. <b>Mittelwert</b> = alle zusammengezählt ÷ Anzahl. Haken raus bei „zählt“ = Schrank wird nicht mitgerechnet (z. B. falsch gebucht).</div>
    ${body||'<div class="note">Noch keine Vergleichsschränke.</div>'}
    <div class="pacts">${canNew?'<button class="btn small" id="rfNew">＋ Stückliste oben als neuen Typ anlegen</button>':''}<label class="btn small" for="rfImp">📥 Vergleichsdaten laden</label><input type="file" id="rfImp" accept=".json,.txt,application/json,text/plain" hidden>${T.length?'<button class="btn small" id="rfExp">📤 Sichern</button>':''}</div></details>`;
}
function refWire(body,upd){
  const num=v=>{ const n=parseFloat(String(v).replace(',','.')); return isNaN(n)?null:n; };
  body.querySelectorAll('.rfN').forEach(s=>s.onchange=()=>upd(cc=>{ cc.ref[+s.dataset.t].name=s.value.trim(); }));
  body.querySelectorAll('.rfM').forEach(s=>s.onchange=()=>upd(cc=>{ cc.ref[+s.dataset.t][s.dataset.k]=s.value; }));
  body.querySelectorAll('.rfR').forEach(s=>s.onchange=()=>upd(cc=>{ const r=cc.ref[+s.dataset.t].rows[+s.dataset.r]; if(s.dataset.k==='nr') r.nr=s.value.trim(); else { const n=num(s.value); if(n==null) delete r[s.dataset.k]; else r[s.dataset.k]=n; } }));
  body.querySelectorAll('.rfX').forEach(s=>s.onchange=()=>upd(cc=>{ const r=cc.ref[+s.dataset.t].rows[+s.dataset.r]; if(s.checked) delete r[s.dataset.k]; else r[s.dataset.k]=true; }));
  body.querySelectorAll('[data-rfrd]').forEach(s=>s.onclick=()=>{ const [t,r]=s.dataset.rfrd.split('|').map(Number); upd(cc=>{ cc.ref[t].rows.splice(r,1); }); });
  body.querySelectorAll('[data-rfadd]').forEach(s=>s.onclick=()=>upd(cc=>{ const t=cc.ref[+s.dataset.rfadd]; (t.rows=t.rows||[]).push({nr:''}); }));
  body.querySelectorAll('[data-rfdel]').forEach(s=>s.onclick=()=>{ if(confirm('Diesen Vergleichstyp mit allen Stunden löschen?')) upd(cc=>{ cc.ref.splice(+s.dataset.rfdel,1); }); });
  body.querySelector('#rfNew')?.addEventListener('click',()=>{ const n=prompt('Name für diesen Schranktyp:'); if(n==null) return; upd(cc=>{ const pos=(cc.draft||{}).pos||[]; const pm=new Map(); for(const p of pos){ if(p.off) continue; const k=posKey(p); if(!k) continue; const o=pm.get(k)||{k,q:0,t:p.text}; o.q+=Number(p.menge)||0; pm.set(k,o); } (cc.ref=cc.ref||[]).push({name:n.trim(),sig:[...pm.keys()],parts:[...pm.values()],mA:'med',mV:'avg',rows:[]}); cc.refOpen=true; }); });
  body.querySelector('#rfImp').onchange=async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return;
    try{ const j=JSON.parse(await f.text()); const ts=(j.types||[]).filter(t=>t&&Array.isArray(t.sig)&&Array.isArray(t.rows)); if(!ts.length) throw 0;
      upd(cc=>{ cc.ref=cc.ref||[]; for(const t of ts){ const o={name:String(t.name||''),sig:t.sig.map(String),...(Array.isArray(t.parts)?{parts:t.parts.filter(x=>x&&x.k).map(x=>({k:String(x.k),t:String(x.t||x.k),...(x.q!=null?{q:+x.q}:{})}))}:{}),mA:t.mA==='avg'?'avg':'med',mV:t.mV==='avg'?'avg':'med',rows:t.rows.map(r=>({nr:String(r.nr||''),...(r.a!=null?{a:+r.a}:{}),...(r.v!=null?{v:+r.v}:{}),...(r.xa?{xa:true}:{}),...(r.xv?{xv:true}:{})}))}; const i=cc.ref.findIndex(x=>x.name===o.name); if(i>=0) cc.ref[i]=o; else cc.ref.push(o); } cc.refOpen=true; });
      toast(`${ts.length} Vergleichstyp${ts.length>1?'en':''} geladen`); }catch(err){ toast('Datei nicht erkannt – bitte die Vergleichsdaten-Datei (.json oder .txt) wählen'); } };
  body.querySelector('#rfExp')?.addEventListener('click',()=>{ const b=new Blob([JSON.stringify({einsatzplanVergleich:1,types:getCab().ref||[]},null,1)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='Vergleichsschraenke.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000); });
  body.querySelectorAll('[data-rft]').forEach(d=>d.addEventListener('toggle',()=>{ const cc=getCab(); const t=(cc.ref||[])[+d.dataset.rft]; if(!t||!!t.open===d.open) return; if(d.open) t.open=true; else delete t.open; setCab(cc); }));
  const det=body.querySelector('.rfs'); det?.addEventListener('toggle',()=>{ const cc=getCab(); cc.refOpen=det.open; setCab(cc); });
}
/* --- Ansicht --- */
// Bezeichnung nur anzeigen, wenn selbst eingetragen (nicht der Dateiname wie „Tabelle von ALV“)
const cabBez=x=>{ const b=(x.bez||'').trim(); if(!b) return ''; const fs=String(x.file||'').split(', ').map(f=>f.replace(/\.[^.]+$/,'')); return fs.includes(b)||/^tabelle von alv/i.test(b)?'':b; };
let cabQ=[]; const cabUrls=new WeakMap();
const cabUrl=f=>{ if(!cabUrls.has(f)) cabUrls.set(f,URL.createObjectURL(f)); return cabUrls.get(f); };
function cabView(b){
  return {key:'cab',title:'Schrank berechnen',short:'Schrank',icon:'🧮',color:BCOL[b]||'#ec4899',sub:'Stückliste hochladen → geschätzte Aufbau- und Verdrahtungszeit · alles nur in diesem Browser',
    render:body=>{
      const c=getCab(), cfg=cabCfg(), d=c.draft||{psp:'',vrg:'',bez:'',pos:[]};
      const r=cabEst(d.pos,cfg,c); const rm=r.ref; const nS=d.pos.filter(p=>p.cat==='sonst'&&!p.off).length;
      const opts=sel=>CABCAT.map(([id,n])=>`<option value="${id}" ${id===sel?'selected':''}>${esc(n)}</option>`).join('');
      let h=section('Schrank',`<div class="cabf"><label>PSP-Element<input id="cPsp" value="${esc(d.psp)}" placeholder="z. B. U12345-GM1234/01-001"></label><label>Vorgang<input id="cVrg" value="${esc(d.vrg)}" placeholder="z. B. 1630"></label><label class="w">Bezeichnung<input id="cBez" value="${esc(cabBez(d))}" placeholder="z. B. Hauptschrank Pult 3"></label></div>
        <div class="pup"><label class="btn ${cabQ.length?'':'primary'}" for="cFile">📷 ${cabQ.length?'Weitere Bilder':'Stückliste hinzufügen'}</label><input type="file" id="cFile" accept=".xlsx,.xlsm,.xls,.csv,.txt,.pdf,image/*" multiple hidden>${cabQ.length?`<button class="btn primary" id="cCalc">🧮 Berechnen <span class="cnt2">${cabQ.length}</span></button>`:''}${d.pos.length&&!cabQ.length?'<button class="btn small" id="cNew">＋ Neuer Schrank</button>':''}<span class="note">Mehrere Screenshots der Stückliste (z. B. SAP Stücklisten-Cockpit, runtergescrollt) nacheinander hinzufügen, dann <b>Berechnen</b> – die Zeiten schätzt die App selbst. Auch Excel, CSV oder PDF. Wird nur im Browser gelesen.</span></div>
        ${cabQ.length?`<div class="cabq">${cabQ.map((f,i)=>`<div class="cqi">${/^image\//.test(f.type)?`<img src="${cabUrl(f)}" alt="">`:`<span class="cqf">📄</span>`}<small>${esc(f.name)}</small><button class="cqx" data-cq="${i}" title="Entfernen">✕</button></div>`).join('')}</div>`:''}<div id="cMsg"></div>`);
      if(d.pos.length){
        h+=`<div class="tiles cabt"><div class="tile t-U"><div class="k">Aufbau</div><div class="v">${h1(r.aH)} h</div><div class="h">${rm&&rm.na?`${MNAME[rm.t.mA||'med']} aus ${rm.na} gleichen Schränken`:`Montage inkl. ${cfg.za} % Zuschlag`}</div></div><div class="tile t-ZA"><div class="k">Verdrahtung</div><div class="v">${h1(r.vH)} h</div><div class="h">${rm&&rm.nv?`${MNAME[rm.t.mV||'med']} aus ${rm.nv} Schränken ${rm.z.zv>=0?'+':'−'} ${h1(Math.abs(rm.z.zv))} h Zuschlag`:`≈ ${r.conn} Verbindungen × ${fmtN(cfg.mv)} min`}</div></div><div class="tile t-X"><div class="k">Gesamt</div><div class="v">${h1(r.aH+r.vH)} h</div><div class="h">≈ ${fmtN(Math.round((r.aH+r.vH)/hpd()*10)/10)} Personentage à ${hpd()} h</div></div><div class="tile ${nS?'t-K':''}"><div class="k">Positionen</div><div class="v">${d.pos.filter(p=>!p.off).length}</div><div class="h">${nS?`${nS} nicht zugeordnet ⚠`:'alle zugeordnet'}</div></div></div>`;
        if(rm){ const z=rm.z, sg=x=>(x>=0?'+ ':'− ')+h1(Math.abs(x))+' h'; const top=z.it.filter(x=>Math.abs(x.v)>=0.05).slice(0,8);
          h+=`<div class="rfhit">📐 Erkannt als <b>${esc(rm.t.name||'Vergleichstyp')}</b> – ${Math.round(rm.sim*100)} % der Teile gleich.${rm.sim<REF_MIN?' <b>Größere Abweichung – bitte prüfen.</b>':''}
          <table class="ctab zus"><thead><tr><th></th><th>Aufbau</th><th>Verdrahtung</th></tr></thead><tbody>
          <tr><td>Eure echten Stunden ${esc(rm.t.name||'')} (${MNAME[rm.t.mA||'med']} / ${MNAME[rm.t.mV||'med']})</td><td>${h1(rm.bA)} h</td><td>${h1(rm.bV)} h</td></tr>
          <tr><td>Zuschlag für andere Teile <span class="note">(Verdrahtung: Richtzeit × ${fmtN(Math.round(z.fv*100)/100)} · Aufbau ohne Zuschlag)</span></td><td>–</td><td>${sg(z.zv)}</td></tr>
          <tr class="sum"><td><b>Damit rechnet die App</b></td><td><b>${h1(r.aH)} h</b></td><td><b>${h1(r.vH)} h</b></td></tr></tbody></table>
          ${top.length?`<details class="zusd" open><summary>Größte Zuschläge Verdrahtung</summary><table class="ctab zl">${top.map(x=>`<tr><td class="${x.q>0?'zp':'zm'}">${x.q>0?'＋':'−'}${fmtN(Math.abs(x.q))}</td><td>${esc(x.t.slice(0,60))}</td><td>${sg(x.v)}</td></tr>`).join('')}</table></details>`:''}
          <span class="note">Nur nach Richtzeiten wären es ${h1(r.mA)} h + ${h1(r.mV)} h.</span></div>`; }
        { const rb=rm?rm:(d.pos.length?refBest(d.pos,c):null);
          if(rb&&rb.sim>=0.4){ const df=refDiff(d.pos,rb.t); const nm=esc(rb.t.name||'Vergleichstyp');
            if(rm&&df.n) h+=`<details class="rfdev small"><summary>Alle ${df.n} Unterschiede zur Vergleichsliste ${nm} anzeigen</summary>${refDiffHtml(df)}</details>`;
            else if(!rm) h+=`<details class="rfdev big" ${df.n<=12?'open':''}><summary>⚠ <b>Große Abweichung</b> zu ${nm}: nur ${Math.round(rb.sim*100)} % der Teile gleich (ab ${ZUS_MIN*100} % wird mit Vergleichswert + Zuschlag gerechnet). Diese Stückliste wird deshalb nach Richtzeiten berechnet. <span class="note">${df.n} Unterschiede</span></summary>${refDiffHtml(df)}</details>`; } }
        const cats=Object.entries(r.by).sort((x,y)=>(y[1].a+y[1].n)-(x[1].a+x[1].n));
        h+=section('Aufschlüsselung',`<table class="ctab"><thead><tr><th>Kategorie</th><th>Menge</th><th>Aufbau</th><th>Anschlüsse</th></tr></thead><tbody>${cats.map(([id,o])=>`<tr><td>${esc(catName(id))}</td><td>${fmtN(Math.round(o.q*10)/10)} ${catUnit(id)}</td><td>${fmtN(Math.round(o.a))} min</td><td>${fmtN(Math.round(o.n))}</td></tr>`).join('')}</tbody></table>`);
        h+=section(`Positionen <span class="cnt2">${d.pos.length}</span>`,`<div class="note">Kategorie prüfen – falsch erkannte Positionen hier umstellen. Haken raus = nicht mitrechnen.</div><div class="ptw"><table class="ctab cpos"><thead><tr><th></th><th>Menge</th><th>Bezeichnung</th><th>Kategorie</th></tr></thead><tbody>${d.pos.map((p,i)=>`<tr class="${p.off?'off':''}${p.cat==='sonst'?' unk':''}"><td><input type="checkbox" class="cOn" data-i="${i}" ${p.off?'':'checked'}></td><td><input class="cQ" data-i="${i}" inputmode="decimal" value="${String(p.menge).replace('.',',')}"> <small>${esc(p.einh||'')}</small></td><td>${esc(p.text)}</td><td><select class="cCat" data-i="${i}">${opts(p.cat)}</select></td></tr>`).join('')}</tbody></table></div>`);
        h+=`<div class="pacts cabsave"><button class="btn primary" id="cSave">💾 ${d.id?'Änderungen speichern':'Schrank speichern'}</button><span class="note">Gespeicherte Schränke stehen unten – dort kannst du später die echten Stunden eintragen.</span></div>`;
      }
      const L=c.list||[];
      if(L.length){ const rows=L.map(x=>{ const e=cabEst(x.pos,cfg,c); const dev=(ist,est)=>ist?`<span class="ld ${Math.abs(ist/est-1)<.1?'ok':ist>est?'over':'under'}">${ist>est?'+':''}${Math.round((ist/est-1)*100)} %</span>`:'';
          return `<tr><td><b class="cpsp">${esc(x.psp||'– ohne PSP –')}</b><small>${[x.vrg?'Vrg '+esc(x.vrg):'',cabBez(x)?esc(cabBez(x)):'',e.ref?'📐 '+esc(e.ref.t.name||'Vergleich'):''].filter(Boolean).join(' · ')}</small></td><td>${h1(e.aH)} h</td><td>${h1(e.vH)} h</td><td><b>${h1(e.aH+e.vH)} h</b></td><td><input class="cIst" data-id="${x.id}" data-k="ia" inputmode="decimal" value="${x.ia!=null?String(x.ia).replace('.',','):''}" placeholder="Ist h"> ${dev(x.ia,e.aH)}</td><td><input class="cIst" data-id="${x.id}" data-k="iv" inputmode="decimal" value="${x.iv!=null?String(x.iv).replace('.',','):''}" placeholder="Ist h"> ${dev(x.iv,e.vH)}</td><td class="nw cact"><button class="btn small" data-copen="${x.id}">✏️ Öffnen</button><button class="btn small cdel" data-cdel="${x.id}" title="Schrank löschen">🗑 Löschen</button></td></tr>`; }).join('');
        const nr=L.filter(x=>!refMatch(x.pos,c)); const wa=nr.filter(x=>x.ia), wv=nr.filter(x=>x.iv); const sum=(l,k,f)=>l.reduce((s,x)=>s+(k?x[k]:f(calcCab(x.pos,cfg))),0);
        const fa=wa.length?sum(wa,'ia')/sum(wa,null,e=>e.aH):null, fv=wv.length?sum(wv,'iv')/sum(wv,null,e=>e.vH):null;
        h+=section(`Gespeicherte Schränke <span class="cnt2">${L.length}</span>`,`<div class="ptw"><table class="ctab"><thead><tr><th>Schrank</th><th>Aufbau</th><th>Verdr.</th><th>Gesamt</th><th>Ist Aufbau</th><th>Ist Verdr.</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
          ${fa||fv?`<div class="cabcal"><span>Bisher gebraucht im Vergleich zur Schätzung: ${fa?`Aufbau <b>${Math.round(fa*100)} %</b>`:''}${fa&&fv?' · ':''}${fv?`Verdrahtung <b>${Math.round(fv*100)} %</b>`:''}</span><button class="btn small" id="cCal" data-fa="${fa||''}" data-fv="${fv||''}">Richtzeiten danach anpassen</button></div>`:'<div class="note">Trag nach dem Bau die echten Stunden ein – dann kann die App ihre Richtzeiten an euch anpassen.</div>'}`); }
      h+=refSection(c,d);
      h+=`<details class="pvl cabcfg"><summary><b>⚙ Richtzeiten</b> <span class="note">– schon mit geschätzten Erfahrungswerten vorbelegt, <b>du musst hier nichts eintragen</b>. Nur zum Nachjustieren.</span></summary>
        <div class="note">Die Werte sind typische Schaltschrankbau-Zeiten je Bauteil (Montage) und je Verbindung (Verdrahtung). Sobald du bei gespeicherten Schränken die echten Stunden einträgst, rechnet die App mit „Richtzeiten danach anpassen“ eure eigenen Werte aus.</div>
        <div class="cabg"><label>Minuten je Verbindung (Ader)<input class="cG" data-k="mv" value="${fmtN(cfg.mv)}"></label><label>Zuschlag Aufbau %<input class="cG" data-k="za" value="${fmtN(cfg.za)}"></label><label>Zuschlag Verdrahtung %<input class="cG" data-k="zv" value="${fmtN(cfg.zv)}"></label><label>Kanal/Schiene je Stück (m)<input class="cG" data-k="mlen" value="${fmtN(cfg.mlen)}"></label><label>Faktor Aufbau<input class="cG" data-k="ka" value="${fmtN(Math.round(cfg.ka*100)/100)}"></label><label>Faktor Verdrahtung<input class="cG" data-k="kv" value="${fmtN(Math.round(cfg.kv*100)/100)}"></label></div>
        <table class="ctab"><thead><tr><th>Kategorie</th><th>Aufbau min / ${'Stk'}</th><th>Anschlüsse</th></tr></thead><tbody>${CABCAT.map(([id,n,,,,u])=>`<tr><td>${esc(n)}</td><td><input class="cC" data-id="${id}" data-k="a" value="${fmtN(cfg.cat[id].a)}"> <small>${u==='m'?'je m':''}</small></td><td><input class="cC" data-id="${id}" data-k="n" value="${fmtN(cfg.cat[id].n)}"></td></tr>`).join('')}</tbody></table>
        <div class="note">Verdrahtung = Anschlüsse ÷ 2 = Verbindungen × Minuten je Verbindung. Klemmen zählen 1 Anschluss (die Feldseite wird nicht im Schrank verdrahtet). Bei Schutzschaltern wird die Polzahl erkannt (z. B. „3-polig“, „C16/3“), bei E/A-Karten die Kanalzahl (z. B. „DI 32x24VDC“ = 32 + 2 Anschlüsse).</div>
        <button class="btn small" id="cReset">Richtzeiten zurücksetzen</button></details>`;
      body.innerHTML=h;
      /* --- Verdrahtung der Bedienelemente --- */
      const upd=fn=>{ const cc=getCab(); fn(cc); setCab(cc); refreshSheet(); };
      const dr=cc=>cc.draft||(cc.draft={psp:'',vrg:'',bez:'',pos:[]});
      [['cPsp','psp'],['cVrg','vrg'],['cBez','bez']].forEach(([id,k])=>body.querySelector('#'+id).onchange=e=>{ const cc=getCab(); dr(cc)[k]=e.target.value.trim(); setCab(cc); });
      body.querySelector('#cFile').onchange=e=>{ const fs=[...e.target.files]; e.target.value=''; if(!fs.length) return; cabQ.push(...fs); refreshSheet(); };
      body.querySelectorAll('[data-cq]').forEach(x=>x.onclick=()=>{ const f=cabQ.splice(+x.dataset.cq,1)[0]; if(f&&cabUrls.has(f)) URL.revokeObjectURL(cabUrls.get(f)); refreshSheet(); });
      body.querySelector('#cCalc')?.addEventListener('click',async()=>{ const files=[...cabQ]; if(!files.length) return; const msg=body.querySelector('#cMsg'); const btn=body.querySelector('#cCalc'); btn.disabled=true;
        msg.innerHTML=`<div class="pst"><span class="spin"></span> Lese ${files.length} Datei${files.length>1?'en':''} … <span id="cPct"></span></div>`;
        const prog=t=>{ const el=document.querySelector('#cPct'); if(el) el.textContent=t; };
        try{ const imgs=files.filter(f=>/^image\//.test(f.type)), docs=files.filter(f=>!/^image\//.test(f.type)); let pos=[], info='';
          for(const f of docs) pos.push(...await readBom(f,p=>prog(p+' %')));
          if(imgs.length){ const r=await readBomImages(imgs,prog); pos.push(...r.pos); if(r.total) info=` – ${r.pos.length} von ${r.total} Zeilen erkannt${r.pos.length<r.total?', fehlende bitte in der Tabelle prüfen oder sauberen Screenshot nachlegen':''}`; }
          pos=pos.map(p=>({...p,cat:classify(p.text)}));
          if(!pos.length) throw new Error('Keine Positionen mit Menge gefunden – bitte Screenshot (Windows + Umschalt + S) statt Handyfoto, oder Excel mit „Menge“ und „Bezeichnung“');
          const cc=getCab(); const o=dr(cc); o.pos=pos; o.file=files.map(f=>f.name).join(', '); ['psp','vrg','bez'].forEach(k=>{ const v=body.querySelector('#c'+k[0].toUpperCase()+k.slice(1))?.value.trim(); if(v) o[k]=v; });
          setCab(cc); cabQ.forEach(f=>cabUrls.has(f)&&URL.revokeObjectURL(cabUrls.get(f))); cabQ=[]; refreshSheet();
          const m2=document.querySelector('#cMsg'); if(m2) m2.innerHTML=`<div class="pst ok">✓ ${pos.length} Positionen gelesen${info}</div>`; toast(`${pos.length} Positionen gelesen`); }
        catch(err){ const m2=document.querySelector('#cMsg'); if(m2) m2.innerHTML=`<div class="pst warn">${esc(err.message||String(err))}</div>`; const b2=document.querySelector('#cCalc'); if(b2) b2.disabled=false; } });
      body.querySelector('#cNew')?.addEventListener('click',()=>upd(cc=>{ cc.draft={psp:'',vrg:'',bez:'',pos:[]}; }));
      body.querySelectorAll('.cCat').forEach(s=>s.onchange=()=>upd(cc=>{ dr(cc).pos[+s.dataset.i].cat=s.value; }));
      body.querySelectorAll('.cOn').forEach(s=>s.onchange=()=>upd(cc=>{ dr(cc).pos[+s.dataset.i].off=!s.checked; }));
      body.querySelectorAll('.cQ').forEach(s=>s.onchange=()=>upd(cc=>{ const n=parseFloat(s.value.replace(',','.')); if(n>=0) dr(cc).pos[+s.dataset.i].menge=n; }));
      body.querySelector('#cSave')?.addEventListener('click',()=>upd(cc=>{ const o=dr(cc); ['psp','vrg','bez'].forEach(k=>o[k]=body.querySelector('#c'+k[0].toUpperCase()+k.slice(1)).value.trim()); cc.list=cc.list||[];
        if(o.id){ const i=cc.list.findIndex(x=>x.id===o.id); if(i>=0) cc.list[i]={...cc.list[i],...o}; else cc.list.push({...o}); } else cc.list.push({...o,id:Date.now().toString(36),at:new Date().toISOString()});
        cc.draft={psp:'',vrg:'',bez:'',pos:[]}; toast('Schrank gespeichert'); }));
      body.querySelectorAll('.cIst').forEach(s=>s.onchange=()=>upd(cc=>{ const x=(cc.list||[]).find(y=>y.id===s.dataset.id); if(!x) return; const n=parseFloat(s.value.replace(',','.')); if(s.value.trim()===''||isNaN(n)) delete x[s.dataset.k]; else x[s.dataset.k]=n; }));
      body.querySelectorAll('[data-copen]').forEach(s=>s.onclick=()=>{ upd(cc=>{ const x=(cc.list||[]).find(y=>y.id===s.dataset.copen); if(x) cc.draft=structuredClone(x); }); body.closest('.sh-body')?.scrollTo({top:0,behavior:'smooth'}); });
      body.querySelectorAll('[data-cdel]').forEach(s=>s.onclick=()=>{ const x0=(getCab().list||[]).find(y=>y.id===s.dataset.cdel); if(!confirm(`Schrank „${x0?.psp||cabBez(x0||{})||'ohne PSP'}“ wirklich löschen?`)) return; upd(cc=>{ cc.list=(cc.list||[]).filter(y=>y.id!==s.dataset.cdel); }); });
      body.querySelector('#cCal')?.addEventListener('click',e=>{ const fa=parseFloat(e.target.dataset.fa), fv=parseFloat(e.target.dataset.fv);
        if(!confirm('Richtzeiten so anpassen, dass die Schätzung im Schnitt euren echten Stunden entspricht?')) return;
        upd(cc=>{ cc.cfg=cc.cfg||{}; const cf=cabCfg(); if(fa) cc.cfg.ka=Math.round(cf.ka*fa*100)/100; if(fv) cc.cfg.kv=Math.round(cf.kv*fv*100)/100; }); toast('Richtzeiten angepasst'); });
      body.querySelectorAll('.cG').forEach(s=>s.onchange=()=>upd(cc=>{ const n=parseFloat(s.value.replace(',','.')); cc.cfg=cc.cfg||{}; if(n>=0) cc.cfg[s.dataset.k]=n; }));
      body.querySelectorAll('.cC').forEach(s=>s.onchange=()=>upd(cc=>{ const n=parseFloat(s.value.replace(',','.')); cc.cfg=cc.cfg||{}; cc.cfg.cat=cc.cfg.cat||{}; const o=cc.cfg.cat[s.dataset.id]=cc.cfg.cat[s.dataset.id]||{}; if(n>=0) o[s.dataset.k]=n; }));
      refWire(body,upd);
      body.querySelector('#cReset').onclick=()=>{ if(confirm('Alle Richtzeiten auf Standard zurücksetzen?')) upd(cc=>{ delete cc.cfg; }); };
      const det=body.querySelector('.cabcfg'); if(getCab().cfgOpen) det.open=true; det.addEventListener('toggle',()=>{ const cc=getCab(); cc.cfgOpen=det.open; setCab(cc); });
    }};
}

/* ---------- Planung: Schränke/Projekte Mitarbeitern zuteilen → Balken im Kalender ---------- */
const PLAN_KEY=LS_KEY+'_plan';
const getPlan=()=>{ try{ return JSON.parse(localStorage.getItem(PLAN_KEY))||{items:[]}; }catch(e){ return {items:[]}; } };
const setPlan=x=>{ try{ localStorage.setItem(PLAN_KEY,JSON.stringify(x)); }catch(e){ toast('Speichern fehlgeschlagen – Browser-Speicher voll?'); } };
const nextD=s=>{ const d=dObj(s); d.setUTCDate(d.getUTCDate()+1); return d.toISOString().slice(0,10); };
const PART={A:'Aufbau',V:'Verdrahtung',G:'Aufbau + Verdrahtung'};
const PCOL=['#6366f1','#0ea5e9','#10b981','#f59e0b','#ef4444','#a855f7','#14b8a6','#f97316','#ec4899','#84cc16'];
const pKey=it=>it.cab||('n:'+it.name);
function pColor(k){ let h=0; for(const c of String(k)) h=(h*31+c.charCodeAt(0))>>>0; return PCOL[h%PCOL.length]; }
/* Stunden, die ein Mitarbeiter an einem Tag arbeiten kann: Arbeitstag × Anwesenheit (Urlaub/krank = 0, ½ Tag = halb). Noch nicht geplante Tage zählen als normaler Arbeitstag. */
function availH(p,d){ if(!isWorkday(d)) return 0; return dayOf(p,d)?present(p,d)*hpd():hpd(); }
/* Projekte eines Mitarbeiters nacheinander abarbeiten: jedes ab seinem Starttag, so viele Stunden pro Tag wie frei sind */
function planSched(items=getPlan().items){ const out={}, byP={};
  for(const it of items) (byP[it.pid]=byP[it.pid]||[]).push(it);
  for(const [pid,list] of Object.entries(byP)){ const p=state.people.find(x=>x.id===pid); if(!p) continue; const used={};
    list.sort((a,b)=>a.start.localeCompare(b.start)||String(a.id).localeCompare(String(b.id)));
    for(const it of list){ let d=it.start, rem=Number(it.h)||0; const seg={}; let end=d, n=0;
      while(rem>1e-6&&n++<1000){ const c=availH(p,d)-(used[d]||0); if(c>1e-6){ const u=Math.min(c,rem); seg[d]=u; used[d]=(used[d]||0)+u; rem-=u; end=d; } d=nextD(d); }
      out[it.id]={seg,end}; } }
  return out; }
/* Schränke aus „Schrank berechnen“ als Projekte */
function planProjects(){ const c=getCab(), cfg=cabCfg(); return (c.list||[]).map(x=>{ const e=cabEst(x.pos,cfg,c); return {id:x.id,name:[cabBez(x)||x.psp||'Schrank',x.vrg?'Vrg '+x.vrg:''].filter(Boolean).join(' · '),A:e.aH,V:e.vH,G:e.aH+e.vH}; }); }
const planName=(it,pr=planProjects())=>it.cab?(pr.find(x=>x.id===it.cab)?.name||it.name||'Schrank'):it.name;
function planOpen(pr,cab,part,skip){ const x=pr.find(y=>y.id===cab); if(!x) return null; const done=getPlan().items.filter(i=>i.cab===cab&&i.id!==skip&&(i.part===part||i.part==='G'||part==='G')).reduce((t,i)=>t+(Number(i.h)||0),0); return Math.max(0,x[part]-done); }
function planEditor(anchor,pid,d,itemId){
  closePop(); const p=state.people.find(x=>x.id===pid); const pl=getPlan(); const it=itemId?pl.items.find(i=>i.id===itemId):null; const pr=planProjects();
  const defPart=it?it.part:/verdraht/i.test(p.bereich)?'V':/aufbau|montage/i.test(p.bereich)?'A':'G';
  popEl=document.createElement('div'); popEl.className='pop plpop';
  popEl.innerHTML=`<h4>${esc(fullName(p))}</h4><div class="note" style="margin-bottom:10px">${it?'Projekt ändern':'Projekt zuteilen'} · ab ${WD[wdIdx(it?it.start:d)]} ${fmtY(it?it.start:d)}</div>
    <label class="plf">Projekt<select id="plCab">${pr.map(x=>`<option value="${x.id}" ${it&&it.cab===x.id?'selected':''}>🧮 ${esc(x.name)}</option>`).join('')}<option value="" ${it&&!it.cab?'selected':''}>✏️ Eigenes Projekt …</option></select></label>
    <label class="plf" id="plNameL">Name<input id="plName" value="${esc(it&&!it.cab?it.name:'')}" placeholder="z. B. Schrank Pult 3"></label>
    <div class="plf">Arbeit<div class="plparts">${Object.entries(PART).map(([k,n])=>`<label><input type="radio" name="plPart" value="${k}" ${k===defPart?'checked':''}> ${n.replace('Aufbau + Verdrahtung','beides')}</label>`).join('')}</div></div>
    <div class="plrow"><label class="plf">Stunden<input id="plH" inputmode="decimal" value="${it?fmtN(it.h):''}"></label><label class="plf">Start<input id="plStart" type="date" value="${it?it.start:d}"></label></div>
    <div class="note" id="plInfo"></div>
    <div class="pacts"><button class="btn primary small" id="plOk">${it?'Speichern':'Eintragen'}</button>${it?'<button class="btn small" id="plDel">🗑 Entfernen</button>':''}</div>`;
  popEl.onclick=e=>e.stopPropagation(); document.body.append(popEl);
  const $=s=>popEl.querySelector(s); const part=()=>popEl.querySelector('input[name=plPart]:checked').value;
  const fill=keep=>{ const cab=$('#plCab').value; $('#plNameL').style.display=cab?'none':''; if(cab&&!keep){ const o=planOpen(pr,cab,part(),it?.id); if(o!=null) $('#plH').value=fmtN(Math.round(o*10)/10); } info(); };
  const info=()=>{ const h=parseFloat($('#plH').value.replace(',','.')), st=$('#plStart').value; const cab=$('#plCab').value; const x=pr.find(y=>y.id===cab); let t='';
    if(x){ const o=planOpen(pr,cab,part(),it?.id); t+=`Schrank: ${PART[part()]} ${h1(x[part()])} h · noch nicht zugeteilt: <b>${h1(o)} h</b>`; }
    if(h>0&&st){ const tmp={id:'_tmp',pid,cab,name:'',part:part(),h,start:st}; const sc=planSched([...getPlan().items.filter(i=>i.id!==it?.id),tmp])._tmp; const nd=Object.keys(sc.seg).length; t+=`${t?'<br>':''}Fertig voraussichtlich <b>${WD[wdIdx(sc.end)]} ${fmtY(sc.end)}</b> · ${nd} Arbeitstag${nd>1?'e':''} bei ${hpd()} h/Tag`; }
    $('#plInfo').innerHTML=t; };
  $('#plCab').onchange=()=>fill(); popEl.querySelectorAll('input[name=plPart]').forEach(r=>r.onchange=()=>fill()); $('#plH').oninput=info; $('#plStart').oninput=info;
  fill(!!it);
  $('#plOk').onclick=()=>{ const h=parseFloat($('#plH').value.replace(',','.')); const cab=$('#plCab').value; const name=cab?'':$('#plName').value.trim(); const st=$('#plStart').value;
    if(!(h>0)) { toast('Bitte Stunden eintragen'); return; } if(!cab&&!name){ toast('Bitte einen Namen für das Projekt eintragen'); return; } if(!st) return;
    const pl2=getPlan(); const o={id:it?.id||Date.now().toString(36)+Math.random().toString(36).slice(2,5),pid,cab,name:cab?(pr.find(y=>y.id===cab)?.name||''):name,part:part(),h,start:st};
    const i=pl2.items.findIndex(x=>x.id===o.id); if(i>=0) pl2.items[i]=o; else pl2.items.push(o); setPlan(pl2); closePop(); renderAll(); toast(it?'Gespeichert':'Eingetragen'); };
  $('#plDel')?.addEventListener('click',()=>{ const pl2=getPlan(); pl2.items=pl2.items.filter(x=>x.id!==it.id); setPlan(pl2); closePop(); renderAll(); toast('Entfernt'); });
  placePop(anchor);
}
function renderPlan(anim){
  const el=document.getElementById('plan'); const days=selDays(); const vis=visible(); const items=getPlan().items; const sc=planSched(items); const pr=planProjects();
  const ord=[...BEREICHE]; const ppl=[...vis].sort((a,b)=>ord.indexOf(a.bereich)-ord.indexOf(b.bereich)||a.nach.localeCompare(b.nach,'de'));
  const kws=[...new Set(days.map(isoWeek))]; const H=hpd();
  let h='<div class="panel gridwrap"><table class="grid plan"><thead><tr><th class="nmcol">Mitarbeiter</th>'+kws.map(k=>`<th class="kw" colspan="${days.filter(d=>isoWeek(d)===k).length}">KW ${k}</th>`).join('')+'</tr><tr><th class="nmcol note">'+ppl.length+' Personen</th>';
  h+=days.map((d,i)=>`<th class="d ${isHol(d)?'hol':isWE(d)?'we':isClosed(d)?'cl':''} ${i===0||wdIdx(d)===0?'wk':''}">${WD[wdIdx(d)]}<br>${dObj(d).getUTCDate()}.${dObj(d).getUTCMonth()+1}</th>`).join('')+'</tr></thead><tbody>';
  let lastB=null;
  for(const p of ppl){
    if(p.bereich!==lastB){ lastB=p.bereich; h+=`<tr class="grp"><td colspan="${days.length+1}">${esc(p.bereich)} <span class="note">(${ppl.filter(x=>x.bereich===p.bereich).length})</span></td></tr>`; }
    const mine=items.filter(i=>i.pid===p.id).sort((a,b)=>a.start.localeCompare(b.start)); const tot=mine.filter(i=>sc[i.id]&&sc[i.id].end>=days[0]).reduce((t,i)=>t+(Number(i.h)||0),0);
    const last=mine.map(i=>sc[i.id]?.end).filter(Boolean).sort().pop();
    h+=`<tr><td class="nmcol"><a href="#" ${OPEN('person',p.id)}>${esc(fullName(p))}</a>${last&&last>=days[0]?` <span class="note">· belegt bis ${fmt(last)}</span>`:''}</td>`;
    h+=days.map((d,i)=>{ const segs=mine.filter(it=>sc[it.id]?.seg[d]); const wk=i===0||wdIdx(d)===0?'wk':'';
      const absent=isWorkday(d)&&dayOf(p,d)&&present(p,d)<1;
      if(!segs.length) return `<td class="c pc ${absent||!isWorkday(d)?cellClass(p,d):''} ${wk}" data-p="${esc(p.id)}" data-d="${d}" data-tip="${esc(fullName(p))} · ${WD[wdIdx(d)]} ${fmt(d)}${absent?' · '+esc(dayTip(p,d)):isWorkday(d)?' · frei – antippen zum Zuteilen':''}">${absent||!isWorkday(d)?cellText(p,d):''}</td>`;
      return `<td class="c pc has ${wk}" data-p="${esc(p.id)}" data-d="${d}">${segs.map(it=>{ const s=sc[it.id]; const first=Object.keys(s.seg)[0]; const st=d===first||d===days[0]; const en=d===s.end; const nm=planName(it,pr);
        return `<i class="pb ${st?'st':''} ${en?'en':''}" data-it="${it.id}" style="--pc:${pColor(pKey(it))};height:${Math.max(30,Math.round(s.seg[d]/H*100))}%" data-tip="${esc(nm)} · ${PART[it.part]} ${fmtN(it.h)} h · ${fmt(it.start)}–${fmt(s.end)}${absent?' · '+esc(dayTip(p,d)):''}">${st?`<b>${esc(nm)}</b>`:''}</i>`; }).join('')}</td>`; }).join('')+'</tr>';
  }
  h+='</tbody></table></div>';
  /* Projektübersicht */
  const groups={}; for(const it of items){ (groups[pKey(it)]=groups[pKey(it)]||[]).push(it); }
  const prow=Object.entries(groups).map(([k,l])=>{ const nm=planName(l[0],pr); const x=l[0].cab?pr.find(y=>y.id===l[0].cab):null; const ends=l.map(i=>sc[i.id]?.end).filter(Boolean).sort();
    const sum=pt=>l.filter(i=>i.part===pt||i.part==='G').reduce((t,i)=>t+(Number(i.h)||0),0);
    const open=x?['A','V'].map(pt=>{ const o=x[pt]-sum(pt); return o>0.05?`<span class="plopen">${PART[pt]}: noch ${h1(o)} h offen</span>`:''; }).join(''):'';
    return `<div class="plp" style="--pc:${pColor(k)}"><div class="plph"><i></i><b>${esc(nm)}</b>${x?`<span class="note">${h1(x.A)} h Aufbau · ${h1(x.V)} h Verdrahtung</span>`:''}<span class="note">fertig ${ends.length?WD[wdIdx(ends.at(-1))]+' '+fmtY(ends.at(-1)):'–'}</span></div>
      <div class="plpl">${l.map(i=>{ const pp=state.people.find(y=>y.id===i.pid); return `<button class="chip" data-plit="${i.id}" data-pid="${esc(i.pid)}">${esc(pp?fullName(pp):'?')} · ${PART[i.part].replace('Aufbau + Verdrahtung','beides')} ${fmtN(i.h)} h · ${fmt(i.start)}–${sc[i.id]?fmt(sc[i.id].end):'?'}</button>`; }).join('')}${open}</div></div>`; }).join('');
  h+=`<div class="panel section plsum"><h3>Projekte <span class="cnt2">${Object.keys(groups).length}</span></h3>${prow||`<div class="note">Noch nichts zugeteilt. Im Kalender oben auf einen freien Tag bei einem Mitarbeiter tippen → Schrank auswählen → die App trägt die Stunden ab dem Tag ein und zeigt den Balken bis zum voraussichtlichen Ende.${pr.length?'':' Schränke aus „Schrank berechnen“ (gespeicherte Schränke) erscheinen dort automatisch zur Auswahl.'}</div>`}</div>`;
  el.innerHTML=h;
  el.querySelectorAll('td.pc').forEach(td=>td.onclick=e=>{ e.stopPropagation(); const b=e.target.closest('[data-it]'); if(b) planEditor(b,td.dataset.p,td.dataset.d,b.dataset.it); else if(isWorkday(td.dataset.d)) planEditor(td,td.dataset.p,td.dataset.d); });
  el.querySelectorAll('[data-plit]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const it=getPlan().items.find(i=>i.id===b.dataset.plit); if(it) planEditor(b,it.pid,it.start,it.id); });
  if(anim&&!RM) el.querySelectorAll('.pb.st').forEach((x,i)=>x.animate([{opacity:0,transform:'scaleX(.6)'},{opacity:1,transform:'none'}],{duration:420,delay:i*30,easing:EASE,fill:'backwards'}));
}

/* ---------- Mindestbesetzung pro Bereich ---------- */
const MIN_KEY=LS_KEY+'_min';
const getMin=()=>{ try{ return JSON.parse(localStorage.getItem(MIN_KEY))||{}; }catch(e){ return {}; } };
const minOf=b=>getMin()[b]||0;
function setMin(b,n){ const m=getMin(); if(n>0) m[b]=n; else delete m[b]; try{ localStorage.setItem(MIN_KEY,JSON.stringify(m)); }catch(e){} }
const presB=(b,d)=>active().filter(p=>p.bereich===b).reduce((t,p)=>t+present(p,d),0);
function shortDays(b,days){ const m=minOf(b); if(!m) return []; return days.filter(isWorkday).map(d=>({d,v:presB(b,d),m})).filter(x=>x.v<m); }
const shortTxt=sd=>sd.slice(0,8).map(x=>`${WD[wdIdx(x.d)]} ${fmt(x.d)}: ${fmtN(x.v)}`).join(' · ')+(sd.length>8?` · +${sd.length-8} weitere`:'');
function minBadge(b,days){ const m=minOf(b); if(!m) return ''; const sd=shortDays(b,days);
  return `<div class="minb ${sd.length?'bad':'ok'}" data-tip="${sd.length?esc('Unter Mindestbesetzung – '+shortTxt(sd)):'An allen Arbeitstagen mindestens '+m+' Personen da'}">${sd.length?`⚠ ${sd.length} Tag${sd.length>1?'e':''} unter Minimum (${m})`:`✓ Mindestbesetzung ${m} erfüllt`}</div>`; }
function minSection(b){ const m=minOf(b); const wd=selDays().filter(isWorkday); const sd=shortDays(b,wd);
  return section('👥 Mindestbesetzung',`<div class="optrow"><span>Mindestens so viele Personen müssen pro Arbeitstag in „${esc(b)}“ da sein<span class="note">Leer = keine Warnung. Zählt alle Mitarbeiter des Bereichs (½ Tag = 0,5), egal welcher Filter aktiv ist.</span></span><span><input type="text" inputmode="numeric" id="bMin" class="phpd" value="${m||''}" placeholder="–"> Pers.</span></div>
    ${m?(sd.length?`<div class="minlist">${sd.map(x=>`<button class="chip mind" ${OPEN('day',x.d+'|'+b)}><b>${WD[wdIdx(x.d)]} ${fmt(x.d)}</b> ${fmtN(x.v)} / ${m}</button>`).join('')}</div><div class="note">${sd.length} Arbeitstag${sd.length>1?'e':''} im gewählten Zeitraum unter Minimum – antippen für Tagesdetail</div>`:`<div class="note ok">✓ Im gewählten Zeitraum an allen Arbeitstagen erfüllt.</div>`):''}`); }
function minWire(body,b){ const i=body.querySelector('#bMin'); if(!i) return; i.onchange=()=>{ const n=parseFloat(i.value.replace(',','.')); setMin(b,n>0?n:0); refreshSheet(); renderAll(); }; }

/* ---------- Verlauf: Soll vs. Kapazität über die Wochen ---------- */
function progChart(b){ const mine=getProg()[b]||{};
  const data=KWS.map(k=>{ const c=capFor(b,k); const s=mine[progKey(k)]?.soll; return {k,c:c.h,s:s??null,v:loadVerdict(s,c),rm:restMode(k)}; });
  const mx=Math.max(1,...data.map(x=>Math.max(x.c,x.s||0)));
  const any=data.some(x=>x.s!=null);
  return `<div class="pchart sr">${data.map(x=>`<div class="pcg" data-tip="KW ${x.k}: Kapazität ${fmtN(x.c)} h${x.rm?' (ab heute)':''}${x.s!=null?` · Soll ${fmtN(x.s)} h · ${x.v.t}`:' · kein Programm'}"><div class="pcbars"><i class="cap" style="height:${x.c/mx*100}%"></i><i class="soll ${x.v.cls}" style="height:${x.s!=null?Math.max(2,x.s/mx*100):0}%"></i></div><span>${x.k}</span></div>`).join('')}</div>
    <div class="pclg"><span><i class="cap"></i>Kapazität</span><span><i class="soll over"></i>Soll – Überlast</span><span><i class="soll ok"></i>passt</span><span><i class="soll under"></i>Unterlast</span>${any?'':'<span class="note">– noch kein Wochenprogramm hochgeladen</span>'}</div>`; }

/* ---------- Heute (auch fürs Handy) ---------- */
let tDay=null;
const ABS=ABSENCE;

/* ---------- Shopfloor: Anwesenheit in % je Bereich und Firma (ohne Namen) – für Bildschirm/Besprechung ---------- */
function shopStats(ppl,wd){
  const n=ppl.length, D=wd.length||1; let pres=0; const abs={U:0,TZ:0,UU:0,K:0,AB:0,ZA:0};
  for(const p of ppl) for(const d of wd){ pres+=present(p,d); const x=dayOf(p,d); if(x&&abs[x.s]!=null&&present(p,d)<1) abs[x.s]+=x.h?.5:1; }
  const avg=pres/D; return {n,avg,pct:n?Math.round(avg/n*100):0,abs:Object.fromEntries(Object.entries(abs).map(([k,v])=>[k,v/D]))};
}
const shopCls=p=>p>=85?'ok':p>=70?'mid':'low';
function ring(pct,size,col){ return `<div class="ring ${shopCls(pct)}" style="--p:${Math.max(0,Math.min(100,pct))};--sz:${size}px${col?';--rc:'+col:''}"><b><span data-count="${pct}">${pct}</span><small>%</small></b></div>`; }
/* Shopfloor-Umfang: bei Status „Planung“ zählen alle Mitarbeiter (Quote bleibt echt), gezeigt werden nur Bereiche mit geplanter Abwesenheit (Urlaub, T-ZUG, unbez., abwesend, ZA – nicht krank) an Arbeitstagen im Zeitraum */
function shopScope(wd){ const plan=F.status==='plan'; let vis; if(plan){ F.status=''; try{ vis=visible(); } finally{ F.status='plan'; } } else vis=visible();
  const away=p=>wd.some(d=>{ const x=dayOf(p,d); return x&&FREE.includes(x.s); });
  let bs=(F.bereich.size?BEREICHE.filter(b=>F.bereich.has(b)):BEREICHE).filter(b=>vis.some(p=>p.bereich===b));
  if(plan) bs=bs.filter(b=>vis.some(p=>p.bereich===b&&away(p)));
  return {vis,bs,plan,away}; }
/* geplante Abwesenheit eines Bereichs: Personen und Tage je Art */
function planAbs(ppl,wd){ const t={}; let n=0; for(const p of ppl){ let any=false; for(const d of wd){ const x=dayOf(p,d); if(x&&FREE.includes(x.s)){ t[x.s]=(t[x.s]||0)+(x.h?.5:1); any=true; } } if(any) n++; } return {n,t}; }
/* wer fehlt geplant: je Person Tage je Art, zusammenhängende Arbeitstage als Zeitraum */
function planWho(ppl,wd){ const out=[];
  for(const p of ppl){ const runs=[]; let tot=0;
    for(let i=0;i<wd.length;i++){ const d=wd[i], x=dayOf(p,d); if(!x||!FREE.includes(x.s)) continue; tot+=x.h?.5:1; const k=x.s+(x.h?'½':''); const last=runs.at(-1);
      if(last&&last.k===k&&last.i===i-1){ last.to=d; last.i=i; last.n+=x.h?.5:1; } else runs.push({k,s:x.s,h:!!x.h,from:d,to:d,i,n:x.h?.5:1}); }
    if(runs.length) out.push({p,tot,runs}); }
  return out.sort((a,b)=>b.tot-a.tot||a.p.nach.localeCompare(b.p.nach,'de')); }
const rTxt=r=>r.from===r.to?`${WD[wdIdx(r.from)]} ${fmt(r.from)}`:`${WD[wdIdx(r.from)]}–${WD[wdIdx(r.to)]} ${fmt(r.from).slice(0,3)}–${fmt(r.to)}`;
function renderShop(anim){
  const el=document.getElementById('shop'); const days=selDays(); const wd=days.filter(isWorkday); const {vis,bs,plan}=shopScope(wd);
  const kws=[...new Set(days.map(isoWeek))]; const all=shopStats(vis,wd);
  const firms=[...new Set(vis.map(p=>p.firma))].sort((a,b)=>vis.filter(p=>p.firma===b).length-vis.filter(p=>p.firma===a).length);
  const absTxt=a=>[['U','Urlaub'],['TZ','T-ZUG'],['UU','unbez. Urlaub'],['K','krank'],['AB','abwesend'],['ZA','Zeitausgl.']].filter(([k])=>a[k]>=0.05).map(([k,l])=>`<span class="sab s-${k}">Ø ${fmtN(Math.round(a[k]*10)/10)} ${l}</span>`).join('');
  const range=wd.length?`${WD[wdIdx(wd[0])]} ${fmt(wd[0])} – ${WD[wdIdx(wd.at(-1))]} ${fmt(wd.at(-1))}`:'–';
  let h=`<div class="shop-top"><div><div class="shop-k">Shopfloor</div><h2>KW ${kws.length>3?kws[0]+' – KW '+kws.at(-1):kws.join(', ')}</h2><div class="note">${range} · ${wd.length} Arbeitstage${F.firma.size||F.bereich.size||F.q?' · gefiltert':''}${plan?' · <b>📅 Planung: nur Bereiche mit geplanter Abwesenheit</b>':''}</div></div><div class="shop-act"><button class="btn small primary" id="shopPpt" title="Aktuelle Ansicht als PowerPoint-Folie herunterladen">📊 PowerPoint</button><button class="btn small" id="shopFs">⛶ Vollbild</button></div></div>
  <div class="shop-hero sr">${ring(all.pct,190)}<div class="sh-main"><div class="shop-k">Gesamtquote · alle Mitarbeiter</div><div class="sh-big"><span data-count="${all.pct}">${all.pct}</span> % anwesend</div>
    <div class="sh-sub">Ø <b>${fmtN(Math.round(all.avg*10)/10)}</b> von <b>${all.n}</b> Mitarbeitern pro Arbeitstag da · Ø ${fmtN(Math.round((all.n-all.avg)*10)/10)} fehlen</div><div class="sh-abs">${absTxt(all.abs)}</div></div>
    <div class="sh-firms">${firms.map(f=>{ const st=shopStats(vis.filter(p=>p.firma===f),wd); return `<div class="sf"><span class="dot" style="background:${FCOL[f]}"></span><span class="sfn">${esc(f)}</span><b>${st.n}</b><span class="sfp ${shopCls(st.pct)}">${st.pct} %</span></div>`; }).join('')}</div></div>
  ${plan&&!bs.length?`<div class="panel section note" style="text-align:center;padding:28px">📅 Im gewählten Zeitraum ist in keinem Bereich eine Abwesenheit geplant.</div>`:''}
  <div class="shop-grid" style="--n:${Math.max(1,bs.length)}">${bs.map((b,i)=>{ const ppl=vis.filter(p=>p.bereich===b); const st=shopStats(ppl,wd); const fs=[...new Set(ppl.map(p=>p.firma))].sort((x,y)=>ppl.filter(p=>p.firma===y).length-ppl.filter(p=>p.firma===x).length);
    return `<div class="shop-c sr" style="--bc:${BCOL[b]};--d:${i*60}ms"><div class="sc-h"><b>${esc(b)}</b><span class="sc-r"><span class="cnt">${st.n} MA</span><button class="sc-ppt" data-b="${esc(b)}" title="Folie nur für ${esc(b)}">📊</button></span></div>
      <div class="sc-m">${ring(st.pct,108,BCOL[b])}<div><div class="sc-n">Ø <b>${fmtN(Math.round(st.avg*10)/10)}</b> / ${st.n}</div><div class="note">anwesend pro Tag</div></div></div><div class="sh-abs sc-a">${plan?(()=>{ const pa=planAbs(ppl,wd); return `<span class="sab plh">📅 ${pa.n} ${pa.n===1?'Person':'Personen'} geplant weg</span>`+(()=>{ const n=Object.values(pa.t).reduce((x,y)=>x+y,0); return n?`<span class="sab s-AB">${fmtN(n)} ${n===1?'Tag':'Tage'} abwesend</span>`:''; })(); })():absTxt(st.abs)}</div>
      <div class="sc-pl">${plan?`${planWhoAbs(ppl,wd).map(w=>`<div class="plw"><span class="plwn">${esc(w.p.nach)}, ${esc(w.p.vor)}</span><span class="plwr">${w.runs.map(r=>`<span class="sab s-AB">${absTxtR(r)}</span>`).join('')}</span></div>`).join('')}`:''}</div><div class="sc-f">${fs.map(f=>{ const fp=ppl.filter(p=>p.firma===f); const fst=shopStats(fp,wd); return `<div class="sfr"><span class="dot" style="background:${FCOL[f]}"></span><span class="sfn">${esc(f)}</span><span class="sfb"><i style="width:${fst.pct}%;background:${FCOL[f]}"></i></span><b>${fp.length}</b><span class="sfp ${shopCls(fst.pct)}">${fst.pct} %</span></div>`; }).join('')}</div></div>`; }).join('')}</div>
  <div class="shop-days sr"><div class="shop-k">Anwesenheit pro Arbeitstag · alle Mitarbeiter</div><div class="sd-bars">${wd.map(d=>{ const pr=vis.reduce((t,p)=>t+present(p,d),0); const pc=vis.length?Math.round(pr/vis.length*100):0;
    return `<div class="sd ${d===todayISO()?'today':''}" title="${WD[wdIdx(d)]} ${fmt(d)}: ${fmtN(pr)} von ${vis.length} (${pc} %)"><span class="sdv">${pc}</span><i class="${shopCls(pc)}" style="height:${pc}%"></i><small>${WD[wdIdx(d)]}<br>${fmt(d).slice(0,6)}</small></div>`; }).join('')}</div></div>`;
  el.innerHTML=h; reveal(el);
  el.querySelector('#shopPpt').onclick=()=>shopPpt();
  el.querySelectorAll('.sc-ppt').forEach(x=>x.onclick=()=>shopPpt(x.dataset.b));
  el.querySelector('#shopFs').onclick=()=>{ const v=document.getElementById('v-shop'); if(document.fullscreenElement) document.exitFullscreen(); else v.requestFullscreen?.().catch(()=>toast('Vollbild nicht möglich')); };
}

/* ---------- Shopfloor → PowerPoint (pptxgenjs, lokal unter vendor/) – nur Zahlen, keine Namen; bei Status „Planung“ eigene Folie mit den geplant Abwesenden ---------- */
let pptxP=null;
function loadPptx(){ if(window.PptxGenJS) return Promise.resolve(); if(pptxP) return pptxP;
  pptxP=new Promise((res,rej)=>{ const sc=document.createElement('script'); sc.src='./vendor/pptxgen.bundle.js'; sc.onload=res; sc.onerror=()=>{ pptxP=null; rej(new Error('PowerPoint-Modul konnte nicht geladen werden')); }; document.head.append(sc); }); return pptxP; }
/* Übersicht ohne Art: zusammenhängende geplante Abwesenheit (egal ob Urlaub, ZA, AB …) nur als „abwesend“ */
function planWhoAbs(ppl,wd){ return planWho(ppl,wd).map(w=>{ const rs=[];
  for(const r of w.runs){ const l=rs.at(-1); if(l&&!l.h&&!r.h&&wd.indexOf(r.from)===l.i+1){ l.to=r.to; l.i=r.i; l.n+=r.n; } else rs.push({...r}); }
  return {...w,runs:rs}; }); }
const absTxtR=r=>`${r.h?'½ ':''}abwesend · ${rTxt(r)}`;
/* heute nicht da (alle Arten inkl. krank), je Bereich */
function todayAbs(vis){ const t=todayISO(); const out=[]; if(!DAYS.includes(t)||!isWorkday(t)) return {t,work:false,out};
  for(const p of vis){ const x=dayOf(p,t); if(x&&ABSENCE.includes(x.s)) out.push({p,h:!!x.h}); }
  out.sort((a,b)=>BEREICHE.indexOf(a.p.bereich)-BEREICHE.indexOf(b.p.bereich)||a.p.nach.localeCompare(b.p.nach,'de')); return {t,work:true,out}; }
/* wichtige Infos für die Planung-Folie (nur eigenes Personal): heute letzter Tag vor ≥5 Arbeitstagen weg / heute wieder da nach ≥5 (krank zählt nicht) */
function importantInfo(vis,MIN=5){ const t=todayISO(), i=DAYS.indexOf(t), OF=ownFirms(), out=[]; if(i<0||!isWorkday(t)) return out;
  const away=(p,d)=>{ const x=dayOf(p,d); return x&&FREE.includes(x.s)&&!x.h; };
  for(const p of vis.filter(p=>OF.has(p.firma)&&present(p,t)>0)){
    let j=i+1,n=0; for(;j<DAYS.length;j++){ const d=DAYS[j]; if(!isWorkday(d)) continue; if(away(p,d)) n++; else break; }
    if(n>=MIN) out.push({p,k:'last',txt:`heute letzter Tag – ${j<DAYS.length?'zurück '+WD[wdIdx(DAYS[j])]+' '+fmt(DAYS[j]):'zurück nach dem '+fmt(DAYS.at(-1))} (${j<DAYS.length?'':'mind. '}${n} Arbeitstage weg)`});
    let k=i-1,m=0; for(;k>=0;k--){ const d=DAYS[k]; if(!isWorkday(d)) continue; if(away(p,d)) m++; else break; }
    if(m>=MIN) out.push({p,k:'back',txt:`ab heute wieder da (${m} Arbeitstage weg)`}); }
  return out.sort((a,b)=>a.k.localeCompare(b.k)||a.p.nach.localeCompare(b.p.nach,'de')); }
/* vor der Planung-Folie: Vorschläge anhaken, eigene Infos dazuschreiben */
function planInfoDialog(only){ const days=selDays(), wd=days.filter(isWorkday), sc=shopScope(wd), vis=only?sc.vis.filter(p=>p.bereich===only):sc.vis;
  const imp=importantInfo(vis), t=todayISO();
  const bg=openModalShell(`<header><div class="avatar">📊</div><div><h2>Planung-Folie erstellen</h2><div class="note">⚠ Wichtig – was soll auf die Folie? · heute ${WD[wdIdx(t)]} ${fmt(t)}</div></div><span style="flex:1"></span><button class="gbtn" id="piX">✕</button></header><div class="body">
    ${imp.length?`<div class="pinf">${imp.map((x,i)=>`<label class="pk-row"><input type="checkbox" class="piC" value="${i}" checked><span class="pk-nm">${esc(fullName(x.p))}</span><span class="note">${esc(x.p.bereich||'')} · ${esc(x.txt)}</span></label>`).join('')}</div>`:'<p class="note">Heute keine Vorschläge (niemand hat heute seinen letzten Tag vor längerer Abwesenheit oder ist wieder da).</p>'}
    <p style="margin-top:14px"><label><b>Eigene Info dazuschreiben</b> <span class="note">(optional, eine Zeile pro Info)</span><br><textarea id="piN" rows="2" style="width:100%" placeholder="z. B. Fr 9:00 Abteilungsrunde in der Halle"></textarea></label></p>
    <div style="display:flex;gap:10px;margin-top:12px"><button class="btn primary" id="piGo">📊 Folie erstellen</button><button class="btn" id="piC">Abbrechen</button></div></div>`,'min(620px,100%)');
  bg.querySelector('#piX').onclick=bg.querySelector('#piC').onclick=()=>closeModal();
  bg.querySelector('#piGo').onclick=()=>{ const on=[...bg.querySelectorAll('.piC:checked')].map(c=>imp[+c.value]);
    const notes=bg.querySelector('#piN').value.split('\n').map(x=>x.trim()).filter(Boolean); closeModal(true); shopPpt(only,{imp:on,notes}); }; }
/* Planung-Folie(n): links bis zu 6 Bereichs-Blasen mit den geplant Abwesenden (nur „abwesend“ + Zeitraum), rechts „Heute abwesend“ */
/* Textlauf (pptxgenjs-Runs) so verkleinern, dass er in w × h Zoll passt – PowerPoint wendet „Text verkleinern“ erst beim Bearbeiten an */
function fitRuns(runs,w,h){ let lines=[],cur=[]; for(const r of runs){ cur.push(r); if(r.options?.breakLine){ lines.push(cur); cur=[]; } } if(cur.length) lines.push(cur);
  const need=sc=>lines.reduce((t,l)=>{ const fs=Math.max(...l.map(r=>(r.options?.fontSize||10)))*sc; const len=l.reduce((n,r)=>n+String(r.text).length,0);
    const wl=Math.max(1,Math.ceil(len*fs*0.53/((w-0.1)*72))); return t+wl*fs*1.25+Math.max(...l.map(r=>r.options?.paraSpaceBefore||0))*sc; },0);
  let sc=1; while(sc>0.45&&need(sc)>(h-0.1)*72) sc-=0.03;
  if(sc<1) for(const r of runs){ if(r.options){ r.options.fontSize=Math.round((r.options.fontSize||10)*sc*10)/10; if(r.options.paraSpaceBefore) r.options.paraSpaceBefore=Math.round(r.options.paraSpaceBefore*sc); } }
  return runs; }
function planPptSlides(pptx,vis,wd,bs,kwT,range,hx,info={}){ const imp=info.imp||[], notes=info.notes||[];
  const F0='Calibri', INK='1F2937', MUT='6B7280', LN='E5E7EB', RED='DC2626', MAXL=12, PERS=6;
  const cards=[]; let tot=0, days=0;
  for(const b of bs){ const ppl=vis.filter(p=>p.bereich===b), w=planWhoAbs(ppl,wd); tot+=w.length; for(const x of w) days+=x.tot;
    let cur=[], ln=0; const push=()=>{ if(cur.length) cards.push({b,n:w.length,ma:ppl.length,cont:cards.some(c=>c.b===b),w:cur}); cur=[]; ln=0; };
    for(const x of w){ const l=1+x.runs.length; if(ln+l>MAXL) push(); cur.push(x); ln+=l; } push(); }
  /* passen alle Bereiche auf eine Folie, nicht aufteilen – lieber Schrift etwas kleiner */
  if(cards.length>PERS&&new Set(cards.map(c=>c.b)).size<=PERS){ const m=[]; for(const c of cards){ const l=m.find(x=>x.b===c.b); if(l) l.w=l.w.concat(c.w); else m.push({...c,w:[...c.w]}); } cards.splice(0,cards.length,...m); }
  const pages=[]; for(let i=0;i<cards.length;i+=PERS) pages.push(cards.slice(i,i+PERS)); if(!pages.length) pages.push([]);
  const ta=todayAbs(vis);
  pages.forEach((pg,pi)=>{ const sl=pptx.addSlide(); sl.background={color:'FFFFFF'};
    sl.addShape('rect',{x:0,y:0,w:13.333,h:0.12,fill:{color:'2563EB'},line:{color:'2563EB'}});
    sl.addText('SHOPFLOOR · GEPLANTE ABWESENHEIT'+(pages.length>1?`  (${pi+1}/${pages.length})`:''),{x:0.5,y:0.3,w:8,h:0.3,fontFace:F0,fontSize:12,bold:true,color:MUT,charSpacing:3});
    sl.addText(kwT,{x:0.5,y:0.55,w:6,h:0.6,fontFace:F0,fontSize:30,bold:true,color:INK});
    sl.addText(range,{x:0.5,y:1.12,w:6,h:0.3,fontFace:F0,fontSize:12,color:MUT});
    sl.addText([{text:String(tot),options:{bold:true,color:'2563EB',fontSize:24}},{text:tot===1?'  Person geplant weg':'  Personen geplant weg',options:{bold:true,color:INK,fontSize:15}}],{x:4.6,y:0.7,w:4.4,h:0.45,fontFace:F0,align:'right',valign:'middle'});
    sl.addText(`${fmtN(days)} ${days===1?'Tag':'Tage'} abwesend`,{x:4.6,y:1.12,w:4.4,h:0.3,fontFace:F0,fontSize:11,color:MUT,align:'right'});
    // links: Blasen 3 × 2
    const X0=0.5, Y0=1.62, GW=7.25, GH=5.35, g=0.18, cw=(GW-2*g)/3, ch=(GH-g)/2;
    if(!pg.length) sl.addText('Im gewählten Zeitraum ist in keinem Bereich eine Abwesenheit geplant.',{x:X0,y:3.4,w:GW,h:0.6,fontFace:F0,fontSize:15,color:MUT,align:'center'});
    pg.forEach((c,i)=>{ const x=X0+(i%3)*(cw+g), y=Y0+Math.floor(i/3)*(ch+g), bc=hx(BCOL[c.b]);
      sl.addShape('roundRect',{x,y,w:cw,h:ch,fill:{color:'F9FAFB'},line:{color:bc,width:1.25},rectRadius:0.18});
      sl.addText(c.b+(c.cont?' (Forts.)':''),{x:x+0.1,y:y+0.08,w:cw-0.2,h:0.32,fontFace:F0,fontSize:13,bold:true,color:INK,align:'center',fit:'shrink'});
      sl.addText(`${c.n} von ${c.ma} MA geplant weg`,{x:x+0.1,y:y+0.38,w:cw-0.2,h:0.22,fontFace:F0,fontSize:9.5,bold:true,color:bc,align:'center'});
      sl.addShape('line',{x:x+0.18,y:y+0.66,w:cw-0.36,h:0,line:{color:LN,width:0.75}});
      const t=[]; c.w.forEach((w,k)=>{ t.push({text:`${w.p.nach}, ${w.p.vor}`,options:{bold:true,color:INK,fontSize:9.5,breakLine:true}});
        w.runs.forEach((r,j)=>t.push({text:absTxtR(r),options:{color:RED,fontSize:8,breakLine:j<w.runs.length-1||k<c.w.length-1}})); });
      sl.addText(fitRuns(t,cw-0.28,ch-0.8),{x:x+0.14,y:y+0.72,w:cw-0.28,h:ch-0.8,fontFace:F0,valign:'top',align:'left',fit:'shrink',paraSpaceAfter:1});
    });
    // rechts: heute abwesend
    const RX=7.95, RW=2.75; sl.addShape('roundRect',{x:RX,y:Y0,w:RW,h:GH,fill:{color:'FEF2F2'},line:{color:'FCA5A5',width:1},rectRadius:0.18});
    sl.addText('HEUTE ABWESEND',{x:RX+0.15,y:Y0+0.1,w:RW-0.3,h:0.3,fontFace:F0,fontSize:12,bold:true,color:RED,charSpacing:2});
    sl.addText(`${WD[wdIdx(ta.t)]} ${fmt(ta.t)}${ta.work?` · ${ta.out.length} ${ta.out.length===1?'Person':'Personen'}`:''}`,{x:RX+0.15,y:Y0+0.4,w:RW-0.3,h:0.25,fontFace:F0,fontSize:10,color:MUT});
    sl.addShape('line',{x:RX+0.15,y:Y0+0.72,w:RW-0.3,h:0,line:{color:'FCA5A5',width:0.75}});
    const rt=[]; if(!ta.work) rt.push({text:DAYS.includes(ta.t)?'Heute ist kein Arbeitstag.':'Heute liegt nicht im geladenen Plan.',options:{color:MUT,fontSize:11}});
    else if(!ta.out.length) rt.push({text:'Heute sind alle da.',options:{color:MUT,fontSize:11}});
    else { let last=null; ta.out.forEach((o,k)=>{ if(o.p.bereich!==last){ last=o.p.bereich; rt.push({text:(last||'ohne Bereich').toUpperCase(),options:{bold:true,fontSize:8.5,color:hx(BCOL[last]),charSpacing:1,breakLine:true,paraSpaceBefore:k?5:0}}); }
      rt.push({text:`${o.p.nach}, ${o.p.vor}${o.h?'  (½ Tag)':''}`,options:{color:INK,fontSize:10.5,breakLine:k<ta.out.length-1}}); }); }
    sl.addText(fitRuns(rt,RW-0.3,GH-0.9),{x:RX+0.15,y:Y0+0.8,w:RW-0.3,h:GH-0.9,fontFace:F0,valign:'top',align:'left',fit:'shrink'});
    // ganz rechts: wichtig (angehakte Vorschläge + eigene Infos)
    { const items=[...imp.map(x=>({h:`${x.p.nach}, ${x.p.vor}`,s:(x.p.bereich?x.p.bereich+' · ':'')+x.txt,k:x.k})),...notes.map(n=>({h:n,s:'',k:'note'}))];
      const bx=RX+RW+0.18, by=Y0, bw=12.83-bx, bh=GH;
      sl.addShape('roundRect',{x:bx,y:by,w:bw,h:bh,fill:{color:'FFFBEB'},line:{color:'F59E0B',width:1},rectRadius:0.18});
      sl.addText('⚠ WICHTIG',{x:bx+0.15,y:by+0.1,w:bw-0.3,h:0.3,fontFace:F0,fontSize:12,bold:true,color:'B45309',charSpacing:2});
      sl.addShape('line',{x:bx+0.15,y:by+0.45,w:bw-0.3,h:0,line:{color:'FCD34D',width:0.75}});
      const it=[]; if(!items.length) it.push({text:'Keine besonderen Infos.',options:{color:MUT,fontSize:10}});
      items.forEach((o,k)=>{ const last=k===items.length-1; it.push({text:o.h,options:{bold:true,color:INK,fontSize:10,breakLine:!!o.s||!last,paraSpaceBefore:k?6:0}}); if(o.s) it.push({text:o.s,options:{color:o.k==='note'?'B45309':'047857',fontSize:8.5,breakLine:!last}}); });
      sl.addText(fitRuns(it,bw-0.3,bh-0.6),{x:bx+0.15,y:by+0.52,w:bw-0.3,h:bh-0.6,fontFace:F0,valign:'top',align:'left',fit:'shrink'}); }
    sl.addText('Übersicht ohne Art der Abwesenheit · Quelle: Einsatzplan · Stand '+new Date().toLocaleDateString('de-DE'),{x:0.5,y:7.1,w:12,h:0.25,fontFace:F0,fontSize:9,color:'9CA3AF'});
  });
}
async function shopPpt(only,info){
  if(!info&&F.status==='plan'){ planInfoDialog(only); return; }
  const btn=document.getElementById('shopPpt'); if(btn){ btn.disabled=true; btn.textContent='⏳ Erstelle …'; }
  try{
    await loadPptx();
    const days=selDays(), wd=days.filter(isWorkday), sc=shopScope(wd), vis0=sc.vis, vis=only?vis0.filter(p=>p.bereich===only):vis0;
    const kws=[...new Set(days.map(isoWeek))]; const kwT='KW '+(kws.length>3?kws[0]+' – KW '+kws.at(-1):kws.join(', '));
    const range=wd.length?`${WD[wdIdx(wd[0])]} ${fmt(wd[0])} – ${WD[wdIdx(wd.at(-1))]} ${fmt(wd.at(-1))} · ${wd.length} Arbeitstage`:'';
    const hx=c=>String(c||'#888888').replace('#','').slice(0,6).toUpperCase();
    const qc=p=>p>=85?'10B981':p>=70?'F59E0B':'EF4444';
    const n1=v=>fmtN(Math.round(v*10)/10);
    const all=shopStats(vis,wd);
    const firmsOf=ppl=>[...new Set(ppl.map(p=>p.firma))].sort((a,b)=>ppl.filter(p=>p.firma===b).length-ppl.filter(p=>p.firma===a).length).map(f=>{ const fp=ppl.filter(p=>p.firma===f); return {f,n:fp.length,pct:shopStats(fp,wd).pct}; });
    const absL=a=>[['U','Urlaub'],['TZ','T-ZUG-Urlaub'],['UU','unbez. Urlaub'],['K','krank'],['AB','abwesend'],['ZA','Zeitausgleich']].filter(([k])=>a[k]>=0.05).map(([k,l])=>`Ø ${n1(a[k])} ${l}`).join('   ·   ');
    const pptx=new PptxGenJS(); pptx.layout='LAYOUT_WIDE'; pptx.title='Shopfloor '+kwT; pptx.author='Einsatzplan';
    if(sc.plan) planPptSlides(pptx,vis,wd,only?sc.bs.filter(b=>b===only):sc.bs,kwT,range,hx,info); else {
    const sl=pptx.addSlide(); sl.background={color:'FFFFFF'};
    const F0='Calibri', INK='1F2937', MUT='6B7280', LN='E5E7EB';
    const acc=only?hx(BCOL[only]):'111827';
    sl.addShape('rect',{x:0,y:0,w:13.333,h:0.12,fill:{color:acc},line:{color:acc}});
    sl.addText('SHOPFLOOR'+(only?' · '+only.toUpperCase():''),{x:0.5,y:0.3,w:8,h:0.3,fontFace:F0,fontSize:12,bold:true,color:MUT,charSpacing:3});
    sl.addText(kwT+(only?' · '+only:''),{x:0.5,y:0.55,w:9,h:0.6,fontFace:F0,fontSize:30,bold:true,color:INK});
    sl.addText(range+(F.firma.size||(F.bereich.size&&!only)||F.q?' · gefiltert':''),{x:0.5,y:1.12,w:9,h:0.3,fontFace:F0,fontSize:12,color:MUT});
    sl.addText('Stand '+new Date().toLocaleDateString('de-DE'),{x:9.8,y:0.35,w:3,h:0.3,fontFace:F0,fontSize:11,color:MUT,align:'right'});
    const ringAt=(x,y,d,pct,col,lbl)=>{
      sl.addChart(pptx.charts.DOUGHNUT,[{name:'q',labels:['da','fehlt'],values:[pct,Math.max(0,100-pct)]}],{x,y,w:d,h:d,holeSize:72,showLegend:false,showLabel:false,showValue:false,showPercent:false,showTitle:false,chartColors:[col,'E5E7EB'],dataBorder:{pt:0,color:'FFFFFF'}});
      sl.addText([{text:String(pct),options:{fontSize:Math.round(d*15),bold:true,color:INK}},{text:'%',options:{fontSize:Math.round(d*7),bold:true,color:MUT}}],{x,y:y+d*0.3,w:d,h:d*0.4,fontFace:F0,align:'center',valign:'middle'});
      if(lbl) sl.addText(lbl,{x:x-0.2,y:y+d+0.02,w:d+0.4,h:0.3,fontFace:F0,fontSize:11,color:MUT,align:'center'}); };
    // Kopfbereich: Gesamtring + Kennzahlen
    ringAt(0.5,1.6,2.5,all.pct,qc(all.pct));
    sl.addText(only?'QUOTE '+only.toUpperCase():'GESAMTQUOTE · ALLE MITARBEITER',{x:3.3,y:1.75,w:4.6,h:0.3,fontFace:F0,fontSize:11,bold:true,color:MUT,charSpacing:2});
    sl.addText(all.pct+' % anwesend',{x:3.3,y:2.05,w:4.6,h:0.7,fontFace:F0,fontSize:34,bold:true,color:qc(all.pct)});
    sl.addText([{text:'Ø '+n1(all.avg),options:{bold:true}},{text:' von '},{text:String(all.n),options:{bold:true}},{text:' Mitarbeitern pro Arbeitstag da'},{text:'\nØ '+n1(all.n-all.avg)+' fehlen',options:{color:MUT}}],{x:3.3,y:2.8,w:4.6,h:0.7,fontFace:F0,fontSize:14,color:INK,valign:'top'});
    const ab=absL(all.abs); if(ab) sl.addText(ab,{x:3.3,y:3.55,w:4.6,h:0.5,fontFace:F0,fontSize:11,color:MUT,valign:'top'});
    // Firmen-Tabelle
    const fl=firmsOf(vis).slice(0,8);
    const th={bold:true,color:MUT,fontSize:10,fill:{color:'F9FAFB'}};
    sl.addTable([[{text:'Firma',options:th},{text:'MA',options:{...th,align:'right'}},{text:'Quote',options:{...th,align:'right'}}],
      ...fl.map(x=>[{text:[{text:'■ ',options:{color:hx(FCOL[x.f])}},{text:x.f,options:{color:INK}}]},{text:String(x.n),options:{align:'right',bold:true}},{text:x.pct+' %',options:{align:'right',bold:true,color:qc(x.pct)}}])],
      {x:8.1,y:1.6,w:4.75,colW:[3.05,0.7,1.0],rowH:0.28,fontFace:F0,fontSize:11,color:INK,border:{type:'solid',pt:0.5,color:LN},valign:'middle'});
    const yB=4.35;
    if(!only){
      // Bereichs-Kacheln
      const bs=sc.bs.filter(b=>vis.some(p=>p.bereich===b));
      const gap=0.15, W=(12.333-gap*(bs.length-1))/Math.max(1,bs.length), d=Math.min(1.3,W-0.4);
      bs.forEach((b,i)=>{ const x=0.5+i*(W+gap), ppl=vis.filter(p=>p.bereich===b), st=shopStats(ppl,wd), c=hx(BCOL[b]);
        sl.addShape('roundRect',{x,y:yB,w:W,h:2.85,fill:{color:'F9FAFB'},line:{color:LN,width:0.75},rectRadius:0.08});
        sl.addShape('rect',{x,y:yB,w:W,h:0.07,fill:{color:c},line:{color:c}});
        sl.addText(b,{x:x+0.05,y:yB+0.12,w:W-0.1,h:0.3,fontFace:F0,fontSize:12,bold:true,color:INK,align:'center',fit:'shrink'});
        ringAt(x+(W-d)/2,yB+0.45,d,st.pct,c);
        sl.addText('Ø '+n1(st.avg)+' von '+st.n+' MA da',{x:x+0.05,y:yB+0.5+d,w:W-0.1,h:0.25,fontFace:F0,fontSize:10.5,bold:true,color:INK,align:'center'});
        const fs=firmsOf(ppl).slice(0,4);
        sl.addText(fs.map((z,k)=>({text:`${z.f}  ${z.n}\u00a0·\u00a0${z.pct}\u00a0%`,options:{color:INK,breakLine:k<fs.length-1}})),{x:x+0.08,y:yB+0.78+d,w:W-0.16,h:2.75-0.85-d,fontFace:F0,fontSize:8.5,valign:'top',align:'center',fit:'shrink'});
      });
      if(!bs.length) sl.addText('Keine Mitarbeiter im Filter',{x:0.5,y:yB,w:12.3,h:0.5,fontFace:F0,fontSize:14,color:MUT});
    }
    // Tagesverlauf
    const dv=wd.map(d=>{ const pr=vis.reduce((t,p)=>t+present(p,d),0); return vis.length?Math.round(pr/vis.length*100):0; });
    const dl=wd.map(d=>WD[wdIdx(d)]+' '+fmt(d).slice(0,6));
    if(wd.length){
      const box={x:0.5,y:yB,w:12.33,h:2.65};
      if(only){
        sl.addText('ANWESENHEIT PRO ARBEITSTAG',{x:box.x,y:box.y,w:6,h:0.3,fontFace:F0,fontSize:11,bold:true,color:MUT,charSpacing:2});
        sl.addChart(pptx.charts.BAR,[{name:'Anwesend %',labels:dl,values:dv}],{x:box.x,y:box.y+0.3,w:box.w,h:box.h-0.3,barDir:'col',chartColors:[acc],barGapWidthPct:40,
          valAxisMinVal:0,valAxisMaxVal:100,valAxisHidden:true,valGridLine:{style:'none'},catAxisLabelColor:MUT,catAxisLabelFontSize:wd.length>12?7:10,catAxisLineShow:false,
          showValue:true,dataLabelFontSize:wd.length>12?7:10,dataLabelColor:INK,dataLabelFormatCode:'0"%"',showLegend:false});
      }
    }
    sl.addText('Nur Zahlen, keine Namen · Quelle: Einsatzplan',{x:0.5,y:7.1,w:8,h:0.25,fontFace:F0,fontSize:9,color:'9CA3AF'});
    }
    const name=('Shopfloor_'+(sc.plan?'Planung_':'')+(only?only+'_':'')+kwT.replace(/[^\dA-Za-z]+/g,'')).replace(/[^\wÄÖÜäöüß-]+/g,'_')+'.pptx';
    const blob=await pptx.write({outputType:'blob'});
    const file=new File([blob],name,{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
    if(/iPhone|iPad|Android/i.test(navigator.userAgent)&&navigator.canShare?.({files:[file]})){ try{ await navigator.share({files:[file],title:name}); }catch(e){} }
    else { const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); }
    toast('📊 Folie erstellt: '+name);
  }catch(e){ console.error(e); alert('PowerPoint konnte nicht erstellt werden: '+(e.message||e)); }
  finally{ if(btn){ btn.disabled=false; btn.textContent='📊 PowerPoint'; } }
}
function renderToday(anim){
  const el=document.getElementById('today'); const t=todayISO();
  if(!tDay||!DAYS.includes(tDay)) tDay=DAYS.includes(t)?t:(DAYS.find(d=>d>=t&&isWorkday(d))||DAYS.find(isWorkday)||DAYS[0]);
  const d=tDay, i=DAYS.indexOf(d), k=isoWeek(d);
  const vis=visible(); const pres=vis.reduce((s,p)=>s+present(p,d),0);
  const awayOf=p=>{ if(closedFor(p,d)) return {s:'cl',l:'zu'}; const x=dayOf(p,d); if(!x) return null; if(ABS.includes(x.s)) return {s:x.s,l:(x.h?'½ ':'')+ST[x.s].n}; if(x.h) return {s:'U',l:'½ Tag frei'}; return null; };
  const away=vis.filter(awayOf);
  const bs=(F.bereich.size?BEREICHE.filter(b=>F.bereich.has(b)):BEREICHE);
  const lowB=bs.filter(b=>minOf(b)&&isWorkday(d)&&presB(b,d)<minOf(b));
  const pr=getProg();
  let rsTot=0; bs.forEach(b=>{ const e=pr[b]?.[progKey(k)]; if(e&&isCurKW(k)) rsTot+=backlog(e); });
  const head=`<div class="td-head panel"><button class="btn small" data-td="-1" ${i>0?'':'disabled'}>‹</button><div class="td-t"><div class="td-d">${dayLabel(d)}</div><div class="note">KW ${k} ${dayTag(d)} ${d===t?'<span class="tag br">heute</span>':`<button class="lnk" data-td="0">→ heute</button>`}</div></div><button class="btn small" data-td="1" ${i<DAYS.length-1?'':'disabled'}>›</button></div>`;
  const kp=`<div class="tiles td-tiles sr"><div class="tile t-X" ${OPEN('day',d)}><div class="k">Anwesend</div><div class="v">${fmtN(pres)}</div><div class="h">von ${vis.length}${vis.length?` · ${Math.round(pres/vis.length*100)} %`:''}</div></div>
    <div class="tile t-U"><div class="k">Fehlen</div><div class="v">${away.length}</div><div class="h">Urlaub, AB, ZA, krank</div></div>
    <div class="tile ${lowB.length?'t-K':''}"><div class="k">Unter Minimum</div><div class="v">${lowB.length}</div><div class="h">${lowB.length?lowB.map(esc).join(', '):'alle Bereiche ok'}</div></div>
    <div class="tile"><div class="k">Rückstand</div><div class="v">${rsTot?fmtN(rsTot)+' h':'–'}</div><div class="h">${isCurKW(k)?'laut Steuertafel':'nur in der laufenden Woche'}</div></div></div>`;
  const cards=bs.map(b=>{ const all=active().filter(p=>p.bereich===b); const ppl=vis.filter(p=>p.bereich===b); if(!all.length) return '';
    const pb=presB(b,d), m=minOf(b), low=m&&isWorkday(d)&&pb<m;
    const e=pr[b]?.[progKey(k)]; const c=capFor(b,k); const v=e?loadVerdict(e.soll,c):null; const rs=e&&isCurKW(k)?backlog(e):0;
    const aw=sortPeople(ppl.filter(awayOf));
    return `<div class="td-card panel sr${low?' low':''}" style="--bc:${BCOL[b]}"><div class="td-ch" ${OPEN('bereich',b)}><b>${esc(b)}</b><span class="td-n"><span data-count="${pb}">${fmtN(pb)}</span><small> / ${all.length}</small></span></div>
      <div class="bar"><i style="width:${all.length?Math.round(pb/all.length*100):0}%"></i></div>
      <div class="td-st">${m?`<span class="ld ${low?'over':'ok'}">${low?`⚠ unter Minimum ${m}`:`✓ Minimum ${m}`}</span>`:''}${v?`<span class="ld ${v.cls}" data-open="bereich:${encodeURIComponent(b)}">KW ${k}: ${v.t.replace(' – ',' · ')}</span>`:''}${rs?`<span class="ld over">Rückstand ${fmtN(rs)} h</span>`:''}</div>
      ${aw.length?`<div class="td-aw">${aw.map(p=>{ const a=awayOf(p); return `<div class="td-p" ${OPEN('person',p.id)}><span class="nm">${esc(fullName(p))}</span><span class="badge ${a.s==='cl'?'':'s-'+a.s}">${esc(a.l)}</span></div>`; }).join('')}</div>`:'<div class="note">Alle da 👍</div>'}</div>`; }).join('');
  el.innerHTML=head+kp+`<div class="td-grid" style="--n:${Math.max(1,(cards.match(/class="td-card /g)||[]).length)}">${cards}</div>`;
  el.querySelectorAll('[data-td]').forEach(x=>x.onclick=()=>{ const n=Number(x.dataset.td); tDay=n===0?null:DAYS[Math.max(0,Math.min(DAYS.length-1,i+n))]; renderToday(); });
  if(anim==='view') enter(el);
  reveal(el,anim==='vt');
}

/* ---------- Wochenbericht (Druck / PDF) ---------- */
function reportDialog(){
  if(!state){ toast('Bitte zuerst eine PDF laden'); return; }
  const cur=isoWeek(todayISO()); const pre=F.kw.size?[...F.kw]:[KWS.includes(cur)?cur:KWS[0]];
  const bg=openModalShell(`<header><div class="avatar">📊</div><div><h2>Wochenbericht</h2><div class="note">Anwesenheit, Mindestbesetzung, Wochenprogramm und Abwesenheiten – eine Seite pro Woche</div></div><span style="flex:1"></span><button class="gbtn" id="rc">✕</button></header><div class="body">
    <p><b>Wochen</b></p><div class="pfirms">${KWS.map(k=>`<label class="pfr"><span><input type="checkbox" class="rk" value="${k}" ${pre.includes(k)?'checked':''}> <b>KW ${k}</b> <span class="note">${fmt(daysOfKW(k)[0])} – ${fmt(daysOfKW(k).at(-1))}</span></span></label>`).join('')}</div>
    <p class="note">Tipp: Im Druckfenster als Drucker „Als PDF speichern“ wählen – dann kannst du den Bericht per Mail verschicken.</p>
    <button class="btn primary" id="rgo">Drucken / als PDF</button></div>`,'min(520px,100%)');
  bg.querySelector('#rc').onclick=()=>closeModal();
  bg.querySelector('#rgo').onclick=()=>{ const ks=[...bg.querySelectorAll('.rk:checked')].map(x=>Number(x.value)); if(!ks.length){ toast('Bitte mindestens eine Woche wählen'); return; } closeModal(true); doReport(ks); };
}
function doReport(ks){
  const pa=document.getElementById('printArea'); const today=new Date().toLocaleDateString('de-DE'); const pr=getProg();
  const tl={U:'Urlaub',UU:'unbez. Urlaub',TZ:'T-ZUG',AB:'Abwesend',ZA:'Zeitausgl.',K:'Krank'};
  let h='';
  for(const k of ks){ const days=daysOfKW(k), wd=days.filter(isWorkday), cd=days.filter(d=>wdIdx(d)<5);
    const rows=BEREICHE.map(b=>{ const all=active().filter(p=>p.bereich===b); if(!all.length) return '';
      const avg=wd.length?wd.reduce((s,d)=>s+presB(b,d),0)/wd.length:0; const m=minOf(b); const sd=shortDays(b,wd);
      const e=pr[b]?.[progKey(k)]; const c=capFor(b,k); const v=loadVerdict(e?.soll,c); const rs=e&&isCurKW(k)?backlog(e):0;
      return `<tr><td><b>${esc(b)}</b></td><td class="n">${all.length}</td><td class="n">${fmtN(Math.round(avg*10)/10)} <small>(${all.length?Math.round(avg/all.length*100):0} %)</small></td><td>${m?(sd.length?`<span class="rbad">${sd.length} Tag${sd.length>1?'e':''} unter ${m}</span>`:`<span class="rok">✓ ${m}</span>`):'–'}</td><td class="n">${fmtN(c.h)} h${restMode(k)?'<small> ab heute</small>':''}</td><td class="n">${e?fmtN(e.soll)+' h':'–'}${rs?`<small> davon Rückst. ${fmtN(rs)}</small>`:''}</td><td><span class="rvd ${v.cls}">${e?v.t:'kein Programm'}</span></td></tr>`; }).join('');
    const drow=BEREICHE.filter(b=>active().some(p=>p.bereich===b)).map(b=>`<tr><td><b>${esc(b)}</b></td>${cd.map(d=>{ if(isClosed(d)) return '<td class="c zu">zu</td>'; if(!isWorkday(d)) return `<td class="c hol">${isHol(d)?'F':'–'}</td>`; const v=presB(b,d), m=minOf(b); return `<td class="c${m&&v<m?' lo':''}">${fmtN(v)}</td>`; }).join('')}<td class="c">${minOf(b)||'–'}</td></tr>`).join('');
    const ab=sortPeople(active()).map(p=>({p,r:ranges(p,days,ABS)})).filter(x=>x.r.length);
    h+=`<div class="ppage rep" style="--fc:#334155"><div class="phead"><div><div class="eyebrow">Wochenbericht</div><h1>KW ${k}</h1></div>
      <div class="pmeta"><div><span>Zeitraum</span>${fmtY(days[0])} – ${fmtY(days.at(-1))}</div><div><span>Arbeitstage</span>${wd.length}</div><div><span>Stand</span>${today} · ${active().length} Mitarbeiter</div></div></div>
      <h2>Bereiche & Auslastung</h2><table class="ptab rtab"><thead><tr><th>Bereich</th><th>Pers.</th><th>Ø anwesend</th><th>Mindestbes.</th><th>Kapazität</th><th>Soll</th><th>Ergebnis</th></tr></thead><tbody>${rows}</tbody></table>
      <h2>Anwesend pro Tag</h2><table class="ptab rtab"><thead><tr><th>Bereich</th>${cd.map(d=>`<th class="c">${WD[wdIdx(d)]} ${fmt(d)}</th>`).join('')}<th class="c">Min.</th></tr></thead><tbody>${drow}</tbody></table>
      <h2>Abwesenheiten <small>(${ab.length} Personen)</small></h2>${ab.length?`<table class="ptab rtab"><thead><tr><th>Mitarbeiter</th><th>Firma</th><th>Bereich</th><th>Abwesend</th><th class="c">AT</th></tr></thead><tbody>${ab.map(({p,r})=>`<tr><td><b>${esc(fullName(p))}</b></td><td>${esc(p.firma)}</td><td>${esc(p.bereich)}</td><td>${r.map(x=>`<span class="ptg ${x.t}">${x.lbl.startsWith('½')?'½ ':''}${tl[x.t]}</span> ${WD[wdIdx(x.from)]} ${fmt(x.from)}${x.to!==x.from?' – '+WD[wdIdx(x.to)]+' '+fmt(x.to):''}`).join('<br>')}</td><td class="c"><b>${fmtN(r.reduce((s,x)=>s+x.wd,0))}</b></td></tr>`).join('')}</tbody></table>`:'<p class="none">Keine Abwesenheiten in dieser Woche.</p>'}
      ${days.some(isClosed)?`<p class="pnote">Betrieb geschlossen: ${days.filter(isClosed).map(d=>WD[wdIdx(d)]+' '+fmt(d)).join(', ')}</p>`:''}
      <p class="pnote">Kapazität = anwesende Mitarbeiter × Stunden pro Tag (ohne Personen, die nicht am Produkt arbeiten). Rot = Mindestbesetzung unterschritten.</p></div>`; }
  pa.innerHTML=h; window.print();
}

/* ---------- Sicherung / Backup-Erinnerung ---------- */
const BAK_KEY=LS_KEY+'_bak';
const EXTRA=['_prog','_print','_look','_min','_ui','_cab','_plan'];
const getBak=()=>{ try{ return JSON.parse(localStorage.getItem(BAK_KEY))||{}; }catch(e){ return {}; } };
const setBak=p=>{ try{ localStorage.setItem(BAK_KEY,JSON.stringify({...getBak(),...p})); }catch(e){} };
function extraData(){ const o={}; for(const k of EXTRA){ const v=localStorage.getItem(LS_KEY+k); if(v!=null) o[k]=v; } return o; }
function restoreExtra(x){ if(!x||typeof x!=='object') return; for(const k of EXTRA) if(typeof x[k]==='string'){ try{ JSON.parse(x[k]); localStorage.setItem(LS_KEY+k,x[k]); }catch(e){} } }
function bakAge(){ const t=getBak().t; return t?Math.floor((Date.now()-Date.parse(t))/864e5):null; }
const bakTxt=()=>{ const a=bakAge(); return a==null?'noch nie gesichert':a===0?'heute gesichert':`zuletzt vor ${a} Tag${a>1?'en':''} gesichert`; };
function backupCheck(){
  if(!state) return; const b=getBak(); const now=Date.now();
  if(!b.first){ setBak({first:new Date().toISOString()}); return; }
  if(b.snooze&&now<b.snooze) return;
  const age=bakAge(); const due=age==null?(now-Date.parse(b.first))/864e5>=3:age>=14;
  if(!due||document.querySelector('.bak')) return;
  const el=document.createElement('div'); el.className='upd bak';
  el.innerHTML=`<span class="upd-t"><b>💾 Daten sichern?</b><small>Alles liegt nur in diesem Browser (${bakTxt()}). Eine Sicherungsdatei schützt vor Verlust, z. B. wenn der Browser-Verlauf gelöscht wird.</small></span><button class="btn primary small" id="bakGo">Jetzt sichern</button><button class="btn small ghost" id="bakNo">Später</button>`;
  document.body.append(el);
  const close=()=>{ el.classList.add('out'); setTimeout(()=>el.remove(),400); };
  el.querySelector('#bakGo').onclick=()=>{ document.getElementById('btnExport').click(); close(); };
  el.querySelector('#bakNo').onclick=()=>{ setBak({snooze:now+3*864e5}); close(); };
}

if(state){ if(state.people.some(p=>!BEREICHE.includes(p.bereich))||Object.values(state.rules||{}).some(b=>!BEREICHE.includes(b))){ assignBereiche(state.people,state.rules||={}); persist(); } applyData(); renderAll({anim:'view'}); } else showWelcome();
if(state&&matchMedia('(max-width:760px)').matches) switchView('today');
requestAnimationFrame(moveInd);
setTimeout(backupCheck,2500);
/* ---------- Montags-Erinnerung: neue VP-Auswertung laden ----------
   Ab Montag erscheint ein Hinweis, solange die geladene PDF von vor diesem Montag ist.
   Mit Erlaubnis zusätzlich als PC-Benachrichtigung (solange die App in einem Tab offen ist). */
const VP_KEY=LS_KEY+'_vp';
const getVP=()=>{ try{ return JSON.parse(localStorage.getItem(VP_KEY))||{}; }catch(e){ return {}; } };
const setVP=o=>{ try{ localStorage.setItem(VP_KEY,JSON.stringify({...getVP(),...o})); }catch(e){} };
function vpLoadedAt(){ if(state?.loaded) return Date.parse(state.loaded); const m=String(state?.data?.stand||'').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m?new Date(+m[3],m[2]-1,+m[1],23,59).getTime():0; }
function weekMonday(){ const d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-((d.getDay()+6)%7)); return d; }
function vpCheck(){
  if(!state) return; const mon=weekMonday(), wk=mon.toISOString().slice(0,10), now=Date.now(), v=getVP();
  if(vpLoadedAt()>=mon.getTime()) return;            // diese Woche schon aktualisiert
  if(v.done===wk||(v.snooze&&now<v.snooze)) return;
  const txt=`Neue Woche (KW ${isoWeek(todayISO())}) – bitte die aktuelle VP-Auswertung laden, damit alles stimmt.`;
  if('Notification' in window&&Notification.permission==='granted'&&v.notified!==wk){
    try{ const n=new Notification('Einsatzplan',{body:txt,tag:'vp-'+wk}); n.onclick=()=>{ window.focus(); n.close(); }; setVP({notified:wk}); }catch(e){} }
  if(document.querySelector('.vpr')) return;
  const el=document.createElement('div'); el.className='upd vpr';
  const canAsk='Notification' in window&&Notification.permission==='default';
  el.innerHTML=`<span class="upd-t"><b>📄 Montag: VP-Auswertung aktualisieren</b><small>${esc(txt)} Geladener Stand: ${esc(state.data.stand||'–')}.</small></span><button class="btn primary small" id="vpGo">PDF laden</button>${canAsk?'<button class="btn small" id="vpBell" title="Jeden Montag eine Benachrichtigung am PC, solange die App in einem Tab offen ist">🔔 Am PC erinnern</button>':''}<button class="btn small ghost" id="vpNo">Später</button>`;
  document.body.append(el);
  const close=()=>{ el.classList.add('out'); setTimeout(()=>el.remove(),400); };
  el.querySelector('#vpGo').onclick=()=>{ close(); pdfInput.click(); };
  el.querySelector('#vpNo').onclick=()=>{ setVP({snooze:now+3*3600e3}); close(); };
  el.querySelector('#vpBell')?.addEventListener('click',async e=>{ try{ const r=await Notification.requestPermission(); toast(r==='granted'?'🔔 Erinnerung am PC ist an':'Benachrichtigungen wurden nicht erlaubt'); if(r==='granted') e.target.remove(); }catch(err){} });
}
setTimeout(vpCheck,3500); setInterval(vpCheck,30*60e3);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) vpCheck(); });
