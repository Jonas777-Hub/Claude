
import { parsePlanPdf } from './parser.js';
const LS_KEY = 'einsatzplan_v2';
let DAYS = [], CAL = {}, KWS = [];
const BEREICHE = ['Pult','Klemmkasten','Aufbau','Verdrahtung','Eigenes Personal'];
const BCOL = {'Pult':'#6366f1','Klemmkasten':'#06b6d4','Aufbau':'#f59e0b','Verdrahtung':'#ec4899','Eigenes Personal':'#3b6cff'};
let FIRMEN = [];
const FPAL = ['#14b8a6','#3b6cff','#f59e0b','#8b5cf6','#ec4899','#0ea5e9','#84cc16','#ef4444','#a16207','#d946ef','#64748b','#f97316'];
const firmColor = f => { const i=FIRMEN.indexOf(f); return i>=0 ? FPAL[i%FPAL.length] : FPAL[Math.abs([...String(f)].reduce((h,c)=>h*31+c.charCodeAt(0)|0,7))%FPAL.length]; };
const FCOL = new Proxy({}, {get:(_,k)=>firmColor(k)});
const ST = {
  X:{n:'Anwesend / Einsatz',sh:'●'},
  U:{n:'Urlaub',sh:'U'},
  AB:{n:'Abwesend (AB allgemein)',sh:'AB'},
  ZA:{n:'Zeitausgleich (ZK/FZA/TFR)',sh:'ZA'},
  K:{n:'Krank / AU',sh:'K'},
  S:{n:'Schulung',sh:'S'},
};
const ABSENCE = ['U','AB','ZA','K'];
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
const isWorkday = s => !isWE(s) && !isHol(s);
const daysOfKW = kw => DAYS.filter(d=>isoWeek(d)===kw);

/* ---------- state ---------- */
// Alle Daten bleiben ausschließlich im Browser (localStorage) – nichts wird hochgeladen.
let state = load();
function load(){
  try{ const s=JSON.parse(localStorage.getItem(LS_KEY)); if(s && s.people && s.data) return s; }catch(e){}
  return null;
}
function persist(){ try{ localStorage.setItem(LS_KEY,JSON.stringify(state)); }catch(e){ toast('Speichern im Browser fehlgeschlagen'); } }
function save(msg){ state.edits=(state.edits||0)+1; state.changed=new Date().toISOString(); persist(); if(msg) toast(msg); renderAll(); }
function applyData(){
  DAYS = state.data.days; CAL = state.data.cal || {};
  KWS = [...new Set(DAYS.map(isoWeek))];
  const seen=[]; state.people.forEach(p=>{ if(!seen.includes(p.firma)) seen.push(p.firma); });
  FIRMEN = seen.sort((a,b)=>a.localeCompare(b,'de'));
  if(!F.kw.size){ try{ (JSON.parse(localStorage.getItem(LS_KEY+'_ui'))?.kw||[]).forEach(k=>F.kw.add(k)); }catch(e){} }
  F.kw = new Set([...F.kw].filter(k=>KWS.includes(k)));
  F.firma = new Set([...F.firma].filter(f=>FIRMEN.includes(f)));
  filtersBuilt=false; ['fFirma','fBereich','fKW','fStatus'].forEach(id=>document.getElementById(id).innerHTML='');
  const a=DAYS[0], b=DAYS.at(-1);
  document.getElementById('ttlRange').textContent=`KW ${isoWeek(a)} – KW ${isoWeek(b)}`;
  document.title=`Einsatzplan · KW ${isoWeek(a)} – KW ${isoWeek(b)}`;
  document.getElementById('dateRange').textContent=`${fmtY(a)} – ${fmtY(b)}`;
  document.getElementById('stand').textContent=state.data.stand||'–';
  document.getElementById('srcName').textContent=state.data.source||'PDF';
}
const F = {q:'', firma:new Set(), bereich:new Set(), kw:new Set(), status:''};
let filtersBuilt=false;

/* ---------- helpers ---------- */
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fullName = p => p.nach+', '+p.vor;
const initials = p => ((p.vor||' ')[0]+(p.nach||' ')[0]).toUpperCase();
const selDays = () => F.kw.size ? DAYS.filter(d=>F.kw.has(isoWeek(d))) : DAYS;
const dayOf = (p,d) => p.days[d] || null;
function present(p,d){ const x=dayOf(p,d); if(!x) return 0; if(x.s==='X'||x.s==='S') return 1; if(x.h) return 0.5; return 0; }
function absDays(p,days,types){ let n=0; for(const d of days){ if(!isWorkday(d)) continue; const x=dayOf(p,d); if(x && types.includes(x.s)) n+= x.h?0.5:1; } return n; }
function matches(p){
  if(F.q){ const q=F.q.toLowerCase(); if(!(fullName(p).toLowerCase().includes(q) || (p.vor+' '+p.nach).toLowerCase().includes(q) || String(p.pnr).includes(q))) return false; }
  if(F.firma.size && !F.firma.has(p.firma)) return false;
  if(F.bereich.size && !F.bereich.has(p.bereich)) return false;
  if(F.status){
    const days=selDays();
    if(F.status==='urlaub' && !days.some(d=>{const x=dayOf(p,d);return x&&ABSENCE.includes(x.s)&&x.s!=='K';})) return false;
    if(F.status==='da' && !days.some(d=>present(p,d)>0)) return false;
    if(F.status==='nichtda' && days.filter(isWorkday).some(d=>present(p,d)>0)) return false;
  }
  return true;
}
const visible = () => state.people.filter(matches);
function cellClass(p,d){ const x=dayOf(p,d); if(x) return 's-'+x.s+(x.h?' half':''); if(isHol(d)) return 'hol'; if(isWE(d)) return 'we'; return ''; }
function cellText(p,d){ const x=dayOf(p,d); if(!x) return isHol(d)?'F':''; if(x.h) return '½'; return ST[x.s].sh; }
function sortPeople(a){ return a.sort((x,y)=>FIRMEN.indexOf(x.firma)-FIRMEN.indexOf(y.firma) || x.nach.localeCompare(y.nach,'de') || x.vor.localeCompare(y.vor,'de')); }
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

/* ---------- filters ---------- */
function chipEl(group,value,label,extra=''){ const b=document.createElement('button'); b.className='chip'; b.dataset.g=group; b.dataset.val=value; b.innerHTML=extra+esc(label)+'<span class="n"></span>'; b.onclick=()=>onChip(group,value); return b; }
function onChip(g,v){
  if(g==='status'){ F.status=v; }
  else { const set=F[g]; if(v==='__all') set.clear(); else { const val=g==='kw'?Number(v):v; set.has(val)?set.delete(val):set.add(val); } }
  if(g==='kw') localStorage.setItem(LS_KEY+'_ui',JSON.stringify({kw:[...F.kw]}));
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
  [['','Alle'],['urlaub','hat Urlaub/Abwesenheit'],['da','ist anwesend'],['nichtda','komplett abwesend']].forEach(([v,l])=>fs.append(chipEl('status',v,l)));
  filtersBuilt=true;
}
function syncFilters(){
  if(!filtersBuilt) buildFilters();
  document.querySelectorAll('.filters .chip').forEach(c=>{
    const g=c.dataset.g, v=c.dataset.val; let on, n='';
    if(g==='status') on=F.status===v;
    else if(v==='__all') on=!F[g].size;
    else on=F[g].has(g==='kw'?Number(v):v);
    if(g==='firma'&&v!=='__all') n=state.people.filter(p=>p.firma===v).length;
    if(g==='bereich'&&v!=='__all') n=state.people.filter(p=>p.bereich===v).length;
    c.classList.toggle('on',on); c.querySelector('.n').textContent=n===''?'':' '+n;
  });
}
function legendHTML(){
  return Object.entries(ST).map(([k,v])=>`<span><i class="sw s-${k}"></i>${v.n}</span>`).join('')+
    `<span><i class="sw half s-U"></i>½ Tag</span><span><i class="sw hol"></i>Feiertag</span><span><i class="sw" style="background:#eaf7ee"></i>Brückentag</span>`;
}

/* ---------- KPIs ---------- */
function renderKPIs(){
  const vis=visible(), days=selDays(), wd=days.filter(isWorkday);
  countTo(document.getElementById('kPeople'),vis.length);
  document.getElementById('kPeopleH').textContent=`von ${state.people.length} · ${new Set(vis.map(p=>p.firma)).size} Firmen`;
  const ring=document.getElementById('kRing'); ring.style.strokeDashoffset=150.8*(1-(state.people.length?vis.length/state.people.length:0));
  const per=wd.map(d=>vis.reduce((t,p)=>t+present(p,d),0));
  const avg=per.length?per.reduce((a,b)=>a+b,0)/per.length:0;
  countTo(document.getElementById('kAvg'),Math.round(avg*10)/10,1);
  const sp=document.getElementById('kSpark'); const mx=Math.max(1,...per);
  if(sp.children.length!==per.length){ sp.innerHTML=per.map(()=>'<i style="height:0"></i>').join(''); sp.offsetHeight; }
  [...sp.children].forEach((el,i)=>{ el.style.height=Math.max(2,per[i]/mx*44)+'px'; el.title=`${fmt(wd[i])}: ${fmtN(per[i])}`; });
  countTo(document.getElementById('kFree'),vis.reduce((s,p)=>s+absDays(p,days,['U','AB','ZA']),0),0);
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
  const bs = F.bereich.size ? BEREICHE.filter(b=>F.bereich.has(b)) : BEREICHE;
  board.style.gridTemplateColumns=`repeat(${bs.length},minmax(230px,1fr))`;
  bs.forEach((b,ci)=>{
    const ppl=sortPeople(vis.filter(p=>p.bereich===b));
    const col=document.createElement('div'); col.className='col'; col.dataset.b=b; col.style.setProperty('--bc',BCOL[b]);
    const byF={}; ppl.forEach(p=>byF[p.firma]=(byF[p.firma]||0)+1);
    const avg = wdays.length ? (wdays.reduce((s,d)=>s+ppl.reduce((t,p)=>t+present(p,d),0),0)/wdays.length) : 0;
    const pct = ppl.length? Math.round(avg/ppl.length*100):0;
    col.innerHTML=`<div class="colhead"><h3>${esc(b)}<span class="cnt">${ppl.length}</span></h3>
      <div class="firms">${Object.entries(byF).map(([f,n])=>`<span class="fpill"><span class="dot" style="background:${FCOL[f]||'#999'}"></span>${esc(f)} <b>${n}</b></span>`).join('')||'<span class="note">niemand</span>'}</div>
      <div class="avail"><div class="bar"><i style="width:0"></i></div><div class="t"><span>Ø ${fmtN(avg)} anwesend / Tag</span><span>${pct} %</span></div></div></div><div class="cards"></div>`;
    col.querySelector('.colhead').onclick=e=>{ e.stopPropagation(); showColPop(col.querySelector('.colhead'),b,ppl); };
    const cards=col.querySelector('.cards');
    if(!ppl.length) cards.innerHTML='<div class="empty">Hierher ziehen</div>';
    for(const p of ppl){
      const c=document.createElement('div'); c.className='card'; c.draggable=true; c.dataset.key=p.id; c.style.setProperty('--fc',FCOL[p.firma]||'#999');
      const u=absDays(p,days,['U','AB','ZA']), k=absDays(p,days,['K']);
      c.innerHTML=`<div class="top"><span class="nm">${esc(fullName(p))}</span>${u?`<span class="badge s-U">${fmtN(u)} T frei</span>`:''}${k?`<span class="badge s-K">${fmtN(k)} T krank</span>`:''}</div>
        <div class="fm">${esc(p.firma)} · ${esc(p.pnr)}</div>
        <div class="strip">${days.map(d=>`<i class="${cellClass(p,d)}" title="${WD[wdIdx(d)]} ${fmt(d)}: ${esc(dayOf(p,d)?.t||(isHol(d)?'Feiertag':''))}"></i>`).join('')}</div>`;
      c.querySelector('.nm').onclick=()=>openPerson(p.id);
      c.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',p.id);e.dataTransfer.effectAllowed='move';requestAnimationFrame(()=>c.classList.add('dragging'));});
      c.addEventListener('dragend',()=>c.classList.remove('dragging'));
      cards.append(c);
    }
    col.addEventListener('dragover',e=>{e.preventDefault();col.classList.add('drop');});
    col.addEventListener('dragleave',e=>{ if(!col.contains(e.relatedTarget)) col.classList.remove('drop');});
    col.addEventListener('drop',e=>{e.preventDefault();col.classList.remove('drop');const id=e.dataTransfer.getData('text/plain');const p=state.people.find(x=>x.id===id);if(p&&p.bereich!==b){p.bereich=b;save(`${fullName(p)} → ${b}`);}});
    board.append(col);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{ col.querySelector('.bar i').style.width=pct+'%'; }));
    if(anim==='view') enter(col,{delay:ci*70});
  });
  flipPlay(board,prev,!!anim);
}
let popEl=null;
function closePop(){ if(popEl){ const el=popEl; popEl=null; if(RM){el.remove();return;} el.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.96) translateY(-4px)'}],{duration:160,easing:EASE}).onfinish=()=>el.remove(); } }
document.addEventListener('click',e=>{ if(popEl && !popEl.contains(e.target)) closePop(); });
function placePop(anchor){
  document.body.append(popEl);
  const r=anchor.getBoundingClientRect(); let left=r.left+scrollX; const w=popEl.offsetWidth;
  if(left+w>innerWidth-12) left=Math.max(12,innerWidth-w-12);
  popEl.style.left=left+'px'; popEl.style.top=(r.bottom+scrollY+6)+'px';
  if(!RM) popEl.animate([{opacity:0,transform:'scale(.94) translateY(-6px)'},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.34,1.4,.64,1)'});
}
function heat(v,max,col){ const a=max?v/max:0; return `<span class="heat" style="background:color-mix(in srgb,${col} ${Math.round(a*38)}%,transparent)">${fmtN(v)}</span>`; }
function showColPop(anchor,b,ppl){
  closePop();
  const days=selDays().filter(isWorkday);
  const firms=[...new Set(ppl.map(p=>p.firma))];
  const kws=KWS.filter(k=>!F.kw.size||F.kw.has(k));
  let h=`<h4><span class="dot" style="background:${BCOL[b]}"></span> ${esc(b)} – ${ppl.length} Personen</h4><table><tr><th>Firma</th><th class="num">zugeteilt</th>${kws.map(k=>`<th class="num">Ø KW ${k}</th>`).join('')}</tr>`;
  for(const f of firms){ const fp=ppl.filter(p=>p.firma===f);
    h+=`<tr><td><span class="dot" style="background:${FCOL[f]}"></span> ${esc(f)}</td><td class="num"><b>${fp.length}</b></td>${kws.map(k=>{const wd=daysOfKW(k).filter(isWorkday);const a=wd.length?wd.reduce((s,d)=>s+fp.reduce((t,p)=>t+present(p,d),0),0)/wd.length:0;return `<td class="num">${fmtN(a)}</td>`;}).join('')}</tr>`; }
  h+=`</table><h4 style="margin-top:14px">Anwesend pro Tag</h4><div style="overflow:auto"><table><tr><th>Firma</th>${days.map(d=>`<th class="num">${WD[wdIdx(d)]}<br>${fmt(d)}</th>`).join('')}</tr>`;
  for(const f of firms){ const fp=ppl.filter(p=>p.firma===f); h+=`<tr><td>${esc(f)}</td>${days.map(d=>`<td class="num">${heat(fp.reduce((t,p)=>t+present(p,d),0),fp.length,FCOL[f])}</td>`).join('')}</tr>`; }
  h+=`<tr><td><b>Gesamt</b></td>${days.map(d=>`<td class="num"><b>${fmtN(ppl.reduce((t,p)=>t+present(p,d),0))}</b></td>`).join('')}</tr></table></div>`;
  popEl=document.createElement('div'); popEl.className='pop'; popEl.innerHTML=h; popEl.style.maxWidth='min(960px,94vw)';
  placePop(anchor);
}

/* ---------- grid ---------- */
function renderGrid(anim){
  const t=document.getElementById('grid'); const days=selDays(); const vis=sortPeople(visible());
  const kws=[...new Set(days.map(isoWeek))];
  let h='<thead><tr><th class="nmcol">Mitarbeiter</th>'+kws.map(k=>`<th class="kw" colspan="${days.filter(d=>isoWeek(d)===k).length}">KW ${k}</th>`).join('')+'</tr><tr><th class="nmcol note">'+vis.length+' Personen</th>';
  h+=days.map((d,i)=>`<th class="d ${isHol(d)?'hol':isWE(d)?'we':CAL[d]==='betriebsruhe'?'br':''} ${i===0||wdIdx(d)===0?'wk':''}">${WD[wdIdx(d)]}<br>${dObj(d).getUTCDate()}.${dObj(d).getUTCMonth()+1}</th>`).join('')+'</tr></thead><tbody>';
  let lastF=null;
  for(const p of vis){
    if(p.firma!==lastF){ lastF=p.firma; const n=vis.filter(x=>x.firma===p.firma).length; h+=`<tr class="grp"><td colspan="${days.length+1}"><span class="dot" style="background:${FCOL[p.firma]}"></span> ${esc(p.firma)} <span class="note">(${n})</span></td></tr>`; }
    h+=`<tr data-key="${esc(p.id)}"><td class="nmcol"><a href="#" data-p="${esc(p.id)}">${esc(fullName(p))}</a> <span class="note">· ${esc(p.bereich)}</span></td>`;
    h+=days.map((d,i)=>`<td class="c ${cellClass(p,d)} ${i===0||wdIdx(d)===0?'wk':''}" data-p="${esc(p.id)}" data-d="${d}" title="${esc(fullName(p))} · ${WD[wdIdx(d)]} ${fmtY(d)}${dayOf(p,d)?' · '+esc(dayOf(p,d).t||ST[dayOf(p,d).s].n):''}">${cellText(p,d)}</td>`).join('')+'</tr>';
  }
  h+='</tbody><tfoot><tr><td class="nmcol">Anwesend</td>'+days.map((d,i)=>`<td class="${i===0||wdIdx(d)===0?'wk':''}">${isWorkday(d)||vis.some(p=>present(p,d))?fmtN(vis.reduce((t,p)=>t+present(p,d),0)):''}</td>`).join('')+'</tr></tfoot>';
  t.innerHTML=h;
  t.querySelectorAll('a[data-p]').forEach(a=>a.onclick=e=>{e.preventDefault();openPerson(a.dataset.p);});
  t.querySelectorAll('td.c').forEach(td=>td.onclick=e=>{e.stopPropagation();cellEditor(td,td.dataset.p,[td.dataset.d]);});
  if(anim && !RM){ [...t.tBodies[0].rows].slice(0,40).forEach((r,i)=>r.animate([{opacity:0,transform:'translateX(-10px)'},{opacity:1,transform:'none'}],{duration:380,delay:i*16,easing:EASE,fill:'backwards'})); }
}
function statusButtons(onPick){
  const w=document.createElement('div'); w.className='stbtns';
  const opts=[...Object.keys(ST).map(k=>[k,ST[k].n,false]),['U','½ Urlaub',true],['AB','½ abwesend',true],['ZA','½ Zeitausgl.',true],['','leer / nicht geplant',false]];
  for(const [k,n,h] of opts){ const b=document.createElement('button'); b.className=k?'s-'+k:''; if(!k) b.style.background='#fff'; b.textContent=n; b.onclick=e=>{e.stopPropagation();onPick(k,h);}; w.append(b); }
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
function lastAct(p){ const c={}; Object.values(p.days).forEach(x=>{if(x.s==='X'&&x.t)c[x.t]=(c[x.t]||0)+1;}); return Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]; }
function cellEditor(anchor,pid,days){
  closePop(); const p=state.people.find(x=>x.id===pid);
  popEl=document.createElement('div'); popEl.className='pop';
  popEl.innerHTML=`<h4>${esc(fullName(p))} · ${WD[wdIdx(days[0])]} ${fmtY(days[0])}</h4><div class="note" style="margin-bottom:8px">${esc(dayOf(p,days[0])?.t||'—')}</div>`;
  popEl.append(statusButtons((k,h)=>{applyStatus(p,days,k,h);closePop();save('Gespeichert');}));
  placePop(anchor);
}

/* ---------- firms ---------- */
function renderFirms(anim){
  const vis=visible(); const days=selDays(); const wd=days.filter(isWorkday);
  const firms=FIRMEN.filter(f=>vis.some(p=>p.firma===f));
  const fc=document.getElementById('fcards');
  fc.innerHTML=firms.map(f=>{ const fp=vis.filter(p=>p.firma===f);
    const avg=wd.length?wd.reduce((s,d)=>s+fp.reduce((t,p)=>t+present(p,d),0),0)/wd.length:0;
    const rows=BEREICHE.map(b=>[b,fp.filter(p=>p.bereich===b).length]).filter(x=>x[1]);
    return `<div class="fcard" data-f="${esc(f)}" style="--fc:${FCOL[f]}"><h3><span class="dot" style="background:${FCOL[f]}"></span>${esc(f)}</h3>
      <div class="big" data-count="${fp.length}">0</div><div class="note">Mitarbeiter · Ø ${fmtN(avg)} anwesend / Tag</div>
      <label class="rule" onclick="event.stopPropagation()">Standard <select data-rule="${esc(f)}">${BEREICHE.map(b=>`<option ${(state.rules||{})[f]===b?'selected':''}>${b}</option>`).join('')}</select></label>
      <div class="rows">${rows.map(([b,n])=>`<div class="r"><span>${esc(b)}</span><div class="bar"><i style="width:0" data-w="${Math.round(n/fp.length*100)}"></i></div><b>${n}</b></div>`).join('')}</div></div>`; }).join('');
  fc.querySelectorAll('.fcard').forEach((el,i)=>{ el.onclick=()=>{F.firma=new Set([el.dataset.f]);switchView('grid');}; countTo(el.querySelector('.big'),Number(el.querySelector('.big').dataset.count)); if(anim) enter(el,{delay:i*70}); });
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
  h='<thead><tr><th>Firma</th>'+['U','AB','ZA','K'].map(k=>`<th>${ST[k].n.split(' (')[0]}</th>`).join('')+'</tr></thead><tbody>';
  for(const f of firms){ const fp=vis.filter(p=>p.firma===f); h+=`<tr data-f="${esc(f)}"><td>${esc(f)}</td>`+['U','AB','ZA','K'].map(k=>`<td>${fmtN(fp.reduce((s,p)=>s+absDays(p,days,[k]),0))}</td>`).join('')+'</tr>'; }
  const m3=document.getElementById('mxAbs'); m3.innerHTML=h+'</tbody>';
  [m1,m2,m3].forEach(m=>m.querySelectorAll('tbody tr').forEach(tr=>tr.onclick=()=>{F.firma=new Set([tr.dataset.f]);switchView('grid');}));
}

/* ---------- modal ---------- */
let modalBg=null, selDaysSet=new Set();
function openModalShell(html,width){
  closeModal(true);
  modalBg=document.createElement('div'); modalBg.className='modal-bg';
  modalBg.onclick=e=>{ if(e.target===modalBg) closeModal(); };
  modalBg.innerHTML=`<div class="modal" ${width?`style="width:${width}"`:''}>${html}</div>`;
  document.body.append(modalBg);
  if(!RM){ modalBg.animate([{opacity:0},{opacity:1}],{duration:250,easing:'ease-out'});
    modalBg.firstElementChild.animate([{opacity:0,transform:'translateY(28px) scale(.96)'},{opacity:1,transform:'none'}],{duration:520,easing:'cubic-bezier(.22,1,.36,1)'}); }
  return modalBg;
}
function closeModal(instant){
  if(!modalBg) return; const bg=modalBg; modalBg=null;
  if(instant||RM){ bg.remove(); return; }
  bg.firstElementChild.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(16px) scale(.97)'}],{duration:220,easing:EASE,fill:'forwards'});
  bg.animate([{opacity:1},{opacity:0}],{duration:240,fill:'forwards'}).onfinish=()=>bg.remove();
}
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){closePop();closeModal();} });
function openPerson(id){
  closePop(); selDaysSet=new Set();
  const p=state.people.find(x=>x.id===id); if(!p) return;
  const bg=openModalShell(`<header style="--fc:${FCOL[p.firma]||'#3b6cff'}"><div class="avatar">${esc(initials(p))}</div><div><h2>${esc(fullName(p))}</h2><div class="note">${esc(p.firma)} · Pers.-Nr. ${esc(p.pnr)} · ${esc(p.bereich)}</div></div><span style="flex:1"></span>
    <button class="gbtn" id="mPrint">🖨 Blatt drucken</button><button class="gbtn" id="mDel">Entfernen</button><button class="gbtn" id="mClose">✕</button></header>
    <div class="body" id="mBody"></div>`);
  bg.querySelector('#mClose').onclick=()=>closeModal();
  bg.querySelector('#mPrint').onclick=()=>doPrint({mode:'single',people:[p],types:['U','AB','ZA'],days:DAYS});
  bg.querySelector('#mDel').onclick=()=>{ if(confirm(`${fullName(p)} wirklich aus der Planung entfernen?`)){ state.people=state.people.filter(x=>x!==p); closeModal(); save('Entfernt'); } };
  renderPersonBody(p,true);
}
function renderPersonBody(p,first){
  if(!modalBg) return;
  const b=modalBg.querySelector('#mBody');
  const info=p.info||{};
  const u=absDays(p,DAYS,['U']), ab=absDays(p,DAYS,['AB']), za=absDays(p,DAYS,['ZA']), k=absDays(p,DAYS,['K']);
  const att=DAYS.filter(isWorkday).reduce((s,d)=>s+present(p,d),0);
  const stats=[['Anwesend',att,'s-X'],['Urlaub',u,'s-U'],['Abwesend (AB)',ab,'s-AB'],['Zeitausgleich',za,'s-ZA']];
  if(k) stats.push(['Krank',k,'s-K']);
  let h=`<div class="stats">${stats.map(([n,v,c])=>`<div class="stat"><div class="k">${n}</div><div class="v ${c}" style="background:none" data-count="${v}">${fmtN(v)}</div><div class="note">Arbeitstage</div></div>`).join('')}
    ${info.urlaub!=null?`<div class="stat"><div class="k">Resturlaub lt. PDF</div><div class="v">${fmtN(info.urlaub)}</div><div class="note">Tage</div></div>`:''}${info.zk!=null?`<div class="stat"><div class="k">Stand ZK</div><div class="v">${fmtN(info.zk)}</div><div class="note">Stunden</div></div>`:''}</div>
  <div class="selrow"><span>Bereich <select id="mBer">${BEREICHE.map(x=>`<option ${x===p.bereich?'selected':''}>${x}</option>`).join('')}</select></span>
    <span>Firma <select id="mFirma">${FIRMEN.map(x=>`<option ${x===p.firma?'selected':''}>${x}</option>`).join('')}</select></span></div>
  <div class="cal"><div></div>${WD.map(w=>`<div class="h">${w}</div>`).join('')}`;
  for(const kw of KWS){
    h+=`<div class="kwl">KW ${kw}</div>`;
    for(const d of daysOfKW(kw)){
      const x=dayOf(p,d);
      h+=`<div class="day ${cellClass(p,d)} ${selDaysSet.has(d)?'sel':''}" data-d="${d}"><div class="dt">${fmt(d)}${isHol(d)?' · Feiertag':''}</div><div class="tx">${esc(x?(x.t||ST[x.s].n):(isWE(d)||isHol(d)?'':'–'))}${x&&x.m?' ✎':''}</div></div>`;
    }
  }
  h+=`</div>
  <div class="edit-row"><b>Bearbeiten</b><span class="note">Tage anklicken (Mehrfachauswahl) oder Zeitraum:</span>
    von <input type="date" id="rFrom" min="${DAYS[0]}" max="${DAYS.at(-1)}"> bis <input type="date" id="rTo" min="${DAYS[0]}" max="${DAYS.at(-1)}">
    <label class="note"><input type="checkbox" id="rWE"> inkl. Wochenende/Feiertag</label>
    <span class="note" id="selInfo"><b>${selDaysSet.size}</b> Tag(e) gewählt</span>
    <div id="stb" style="width:100%"></div>
    <input type="text" id="rTxt" style="flex:1;min-width:260px" placeholder="Bemerkung / Tätigkeit (optional), z. B. Urlaub genehmigt …">
  </div>`;
  b.innerHTML=h;
  if(first && !RM) b.querySelectorAll('.cal .day').forEach((el,i)=>el.animate([{opacity:0,transform:'scale(.85)'},{opacity:1,transform:'none'}],{duration:380,delay:120+i*12,easing:'cubic-bezier(.34,1.4,.64,1)',fill:'backwards'}));
  if(first) b.querySelectorAll('.stat .v[data-count]').forEach(el=>{el.dataset.v=0;countTo(el,Number(el.dataset.count),Number(el.dataset.count)%1?1:0);});
  const upd=()=>{ b.querySelector('#selInfo').innerHTML=`<b>${selDaysSet.size}</b> Tag(e) gewählt`; };
  b.querySelector('#mBer').onchange=e=>{p.bereich=e.target.value;save('Bereich geändert');renderPersonBody(p);};
  b.querySelector('#mFirma').onchange=e=>{p.firma=e.target.value;save('Firma geändert');renderPersonBody(p);};
  b.querySelectorAll('.day').forEach(el=>el.onclick=()=>{toggle(selDaysSet,el.dataset.d);el.classList.toggle('sel');upd();});
  const rng=()=>{ const f=b.querySelector('#rFrom').value,t=b.querySelector('#rTo').value; if(!f||!t) return; const we=b.querySelector('#rWE').checked; selDaysSet=new Set(DAYS.filter(d=>d>=f&&d<=t&&(we||isWorkday(d)))); b.querySelectorAll('.day').forEach(el=>el.classList.toggle('sel',selDaysSet.has(el.dataset.d))); upd(); };
  ['#rFrom','#rTo','#rWE'].forEach(s=>b.querySelector(s).onchange=rng);
  b.querySelector('#stb').append(statusButtons((k,h)=>{ if(!selDaysSet.size){toast('Bitte zuerst Tage auswählen');return;} const changed=[...selDaysSet]; applyStatus(p,changed,k,h,b.querySelector('#rTxt').value.trim()); selDaysSet=new Set(); save('Gespeichert'); renderPersonBody(p);
    if(!RM) changed.forEach(d=>{const el=modalBg?.querySelector(`.day[data-d="${d}"]`); el&&el.animate([{transform:'scale(.9)',filter:'brightness(1.15)'},{transform:'none',filter:'none'}],{duration:450,easing:'cubic-bezier(.34,1.56,.64,1)'});}); }));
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
document.getElementById('btnPrint').onclick=()=>{
  if(!state){ toast('Bitte zuerst eine PDF laden'); return; }
  const vis=sortPeople(visible());
  const bg=openModalShell(`<header><div class="avatar">🖨</div><div><h2>Urlaubsliste drucken</h2><div class="note">${vis.length} gefilterte Mitarbeiter · ${F.kw.size?'KW '+[...F.kw].join(', '):'alle Wochen'}</div></div><span style="flex:1"></span><button class="gbtn" id="pc">✕</button></header><div class="body">
    <p><b>Format</b><br><label><input type="radio" name="pm" value="single" checked> Ein Blatt pro Mitarbeiter (zum Austeilen, mit Unterschrift)</label><br>
    <label><input type="radio" name="pm" value="list"> Sammelliste (alle auf einer Liste, Spalte zum Abzeichnen)</label></p>
    <p><b>Aufnehmen</b><br><label><input type="checkbox" class="pt" value="U" checked> Urlaub</label>&nbsp; <label><input type="checkbox" class="pt" value="AB" checked> Abwesend (AB allgemein)</label>&nbsp; <label><input type="checkbox" class="pt" value="ZA" checked> Zeitausgleich</label>&nbsp; <label><input type="checkbox" class="pt" value="K"> Krank</label></p>
    <p><label><input type="checkbox" id="pOnly" checked> Nur Mitarbeiter mit mindestens einem Eintrag</label></p>
    <button class="btn primary" id="pgo">Drucken</button></div>`,'min(580px,100%)');
  bg.querySelector('#pc').onclick=()=>closeModal();
  bg.querySelector('#pgo').onclick=()=>{
    const mode=bg.querySelector('input[name=pm]:checked').value;
    const types=[...bg.querySelectorAll('.pt:checked')].map(x=>x.value);
    let ppl=vis; const days=selDays();
    if(bg.querySelector('#pOnly').checked) ppl=ppl.filter(p=>absDays(p,days,types)>0);
    if(!ppl.length){ toast('Keine Mitarbeiter mit passenden Einträgen'); return; }
    closeModal(true); doPrint({mode,people:ppl,types,days});
  };
};
function ranges(p,days,types){
  const out=[]; let cur=null;
  for(const d of days){
    const x=dayOf(p,d); const hit=x&&types.includes(x.s);
    if(hit && isWorkday(d)){
      const lbl=(x.h?'½ ':'')+ST[x.s].n;
      if(cur && cur.lbl===lbl && cur.open){ cur.to=d; cur.n+= x.h?0.5:1; }
      else { cur={from:d,to:d,lbl,n:x.h?0.5:1,open:true}; out.push(cur); }
    } else if(isWorkday(d) && cur) cur.open=false;
  }
  return out;
}
function doPrint({mode,people,types,days}){
  const pa=document.getElementById('printArea');
  const span=`${fmtY(days[0])} – ${fmtY(days.at(-1))} (KW ${[...new Set(days.map(isoWeek))].join(', ')})`;
  const today=new Date().toLocaleDateString('de-DE');
  let h='';
  if(mode==='list'){
    h=`<h1>Urlaubs- / Abwesenheitsliste</h1><div class="meta">Zeitraum: ${span} · Stand: ${today} · ${people.length} Mitarbeiter</div>
    <table><thead><tr><th style="width:27%">Mitarbeiter</th><th style="width:15%">Firma</th><th>Eingetragen (Arbeitstage)</th><th style="width:16%">Geprüft / Unterschrift</th></tr></thead><tbody>`;
    for(const p of people){ const r=ranges(p,days,types);
      h+=`<tr><td><b>${esc(fullName(p))}</b><br><span style="font-size:8.5pt">Pers.-Nr. ${esc(p.pnr)} · ${esc(p.bereich)}</span></td><td>${esc(p.firma)}</td><td>${r.length?r.map(x=>`${fmt(x.from)}${x.to!==x.from?' – '+fmt(x.to):''} ${esc(x.lbl)} (${fmtN(x.n)} T)`).join('<br>'):'– keine –'}</td><td></td></tr>`; }
    h+='</tbody></table><p class="chk">Bitte Einträge prüfen und Abweichungen sofort beim Vorgesetzten melden.</p>';
  } else {
    for(const p of people){ const r=ranges(p,days,types); const tot=r.reduce((s,x)=>s+x.n,0);
      h+=`<div class="pslip"><h1>${esc(fullName(p))}</h1><div class="meta">Pers.-Nr. ${esc(p.pnr)} · ${esc(p.firma)} · Bereich ${esc(p.bereich)}<br>Zeitraum: ${span} · Stand: ${today}</div>
      <table><thead><tr><th>Von</th><th>Bis</th><th>Art</th><th>Arbeitstage</th></tr></thead><tbody>
      ${r.length?r.map(x=>`<tr><td>${WD[wdIdx(x.from)]} ${fmtY(x.from)}</td><td>${WD[wdIdx(x.to)]} ${fmtY(x.to)}</td><td>${esc(x.lbl)}</td><td>${fmtN(x.n)}</td></tr>`).join(''):'<tr><td colspan="4">Keine Einträge im Zeitraum</td></tr>'}
      <tr><td colspan="3"><b>Summe</b></td><td><b>${fmtN(tot)}</b></td></tr></tbody></table>
      <div class="pcal"><div class="h"></div>${WD.map(w=>`<div class="h">${w}</div>`).join('')}
      ${[...new Set(days.map(isoWeek))].map(k=>`<div class="h">KW ${k}</div>`+daysOfKW(k).map(d=>{const x=dayOf(p,d);const show=x&&types.includes(x.s);return `<div class="${show?'s-'+x.s+(x.h?' half':''):isHol(d)?'hol':isWE(d)?'we':''}">${fmt(d)}<br>${show?esc((x.h?'½ ':'')+ST[x.s].sh):isHol(d)?'Feiertag':''}</div>`;}).join('')).join('')}</div>
      <p class="chk">☐ Die Angaben sind korrekt &nbsp;&nbsp;&nbsp; ☐ Abweichung (bitte notieren): ______________________________________</p>
      <div class="sig"><div>Datum, Unterschrift Mitarbeiter</div><div>Datum, Unterschrift Vorgesetzter</div></div></div>`; }
  }
  pa.innerHTML=h; window.print();
}

/* ---------- export / import / reset ---------- */
document.getElementById('btnExport').onclick=()=>{
  if(!state) return;
  const blob=new Blob([JSON.stringify({version:2,exported:new Date().toISOString(),data:state.data,people:state.people,orig:state.orig,rules:state.rules,edits:state.edits,changed:state.changed})],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='einsatzplan_'+new Date().toISOString().slice(0,10)+'.json'; a.click();
  toast('Export erstellt');
};
document.getElementById('btnImport').onclick=()=>document.getElementById('fileImport').click();
document.getElementById('fileImport').onchange=e=>{ const f=e.target.files[0]; e.target.value=''; if(f) importJson(f); };
async function importJson(f){
  try{ const d=JSON.parse(await f.text()); if(!Array.isArray(d.people)||!d.data) throw 0;
    state={data:d.data, people:d.people, orig:d.orig||structuredClone(d.people), rules:d.rules||{}, edits:d.edits||0, changed:d.changed||null};
    persist(); hideWelcome(); applyData(); renderAll({anim:'view'}); toast('Import erfolgreich'); }
  catch(err){ alert('Datei konnte nicht gelesen werden. Bitte eine Export-Datei dieser Seite verwenden.'); }
}
document.getElementById('btnReset').onclick=()=>{ if(state && confirm('Alle manuellen Änderungen verwerfen und den Stand der zuletzt geladenen PDF wiederherstellen? (Bereichs-Zuteilungen bleiben erhalten)')){ const ber={}; state.people.forEach(p=>ber[p.id]=p.bereich); state.people=structuredClone(state.orig).map(p=>({...p,bereich:ber[p.id]||p.bereich})); state.edits=0; state.changed=null; persist(); renderAll({anim:true}); toast('Zurückgesetzt'); } };
document.getElementById('btnWipe').onclick=()=>{ if(confirm('Alle Daten (Mitarbeiter, Zuteilungen, Änderungen) aus diesem Browser löschen?')){ localStorage.removeItem(LS_KEY); localStorage.removeItem(LS_KEY+'_ui'); F.kw.clear(); state=null; closeModal(true); showWelcome(); toast('Daten gelöscht'); } };

/* ---------- PDF laden ---------- */
const pdfInput=document.getElementById('filePdf');
['btnPdf','btnPdf2'].forEach(id=>document.getElementById(id).onclick=()=>pdfInput.click());
document.getElementById('btnPdf2').onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); pdfInput.click(); } };
pdfInput.onchange=e=>{ const f=e.target.files[0]; e.target.value=''; if(f) loadPdfFile(f); };
let dragDepth=0;
addEventListener('dragenter',e=>{ if([...(e.dataTransfer?.types||[])].includes('Files')){ dragDepth++; document.body.classList.add('filedrag'); } });
addEventListener('dragleave',e=>{ if([...(e.dataTransfer?.types||[])].includes('Files') && --dragDepth<=0){ dragDepth=0; document.body.classList.remove('filedrag'); } });
addEventListener('dragover',e=>{ if([...(e.dataTransfer?.types||[])].includes('Files')) e.preventDefault(); });
addEventListener('drop',e=>{ const f=e.dataTransfer?.files?.[0]; if(!f) return; e.preventDefault(); dragDepth=0; document.body.classList.remove('filedrag');
  if(/\.json$/i.test(f.name)) importJson(f); else loadPdfFile(f); });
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
      for(const p of people){ const o=old.get(p.id); if(!o) continue; p.bereich=o.bereich;
        if(keepEdits) for(const [d,x] of Object.entries(o.days)) if(x.m && data.days.includes(d)) p.days[d]=x; }
      for(const o of state.people) if(String(o.id).startsWith('neu-') && !people.some(p=>p.id===o.id)) people.push(o);
    }
    const rules = state?.rules || {};
    assignBereiche(people, rules);
    const orig=structuredClone(people);
    state={data, people, orig, rules, edits:0, changed:null};
    persist(); hideWelcome(); applyData(); renderAll({anim:'view'});
    toast(`${people.length} Mitarbeiter aus „${file.name}“ geladen`);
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
  const intern=internalFirms(people);
  const firms=[...new Set(people.map(p=>p.firma))];
  for(const f of firms){
    if(rules[f]) continue;
    if(intern.has(f)){ rules[f]='Eigenes Personal'; continue; }
    const c={}; people.filter(p=>p.firma===f&&p.act).forEach(p=>c[p.act]=(c[p.act]||0)+1);
    rules[f]=Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]||'Aufbau';
  }
  for(const p of people){ if(!p.bereich || !BEREICHE.includes(p.bereich)) p.bereich=rules[p.firma]||'Aufbau'; if(!intern.has(p.firma)) p.info={}; }
}
function showWelcome(){ document.body.classList.add('nodata'); document.getElementById('welcome').classList.remove('hidden'); }
function hideWelcome(){ document.body.classList.remove('nodata'); document.getElementById('welcome').classList.add('hidden'); }

/* ---------- misc ---------- */
function toast(m){
  document.querySelectorAll('.toast').forEach(t=>t.remove());
  const t=document.createElement('div'); t.className='toast'; t.textContent=m; document.body.append(t);
  const a=[{opacity:0,transform:'translate(-50%,20px) scale(.95)'},{opacity:1,transform:'translate(-50%,0)'}];
  t.style.transform='translate(-50%,0)';
  if(!RM) t.animate(a,{duration:380,easing:'cubic-bezier(.34,1.56,.64,1)'});
  setTimeout(()=>{ if(RM){t.remove();return;} t.animate([...a].reverse(),{duration:260,easing:EASE,fill:'forwards'}).onfinish=()=>t.remove(); },1900);
}
let view='board';
function moveInd(){ const on=document.querySelector('#seg button.on'), ind=document.querySelector('#seg .ind'); ind.style.left=on.offsetLeft+'px'; ind.style.width=on.offsetWidth+'px'; }
function switchView(v){
  const old=view; view=v;
  document.querySelectorAll('#seg button').forEach(t=>t.classList.toggle('on',t.dataset.v===v)); moveInd();
  const show=()=>{ ['board','grid','firms'].forEach(x=>document.getElementById('v-'+x).classList.toggle('hidden',x!==v)); renderAll({anim:'view'}); enter(document.getElementById('v-'+v),{y:18,dur:520}); };
  const cur=document.getElementById('v-'+old);
  if(RM||old===v){ show(); return; }
  cur.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-8px)'}],{duration:160,easing:'ease-in',fill:'forwards'}).onfinish=a=>{ show(); cur.getAnimations().forEach(x=>x.cancel()); };
}
document.querySelectorAll('#seg button').forEach(t=>t.onclick=()=>switchView(t.dataset.v));
addEventListener('resize',moveInd);
let qT; document.getElementById('q').oninput=e=>{ clearTimeout(qT); qT=setTimeout(()=>{F.q=e.target.value.trim();renderAll({anim:true});},120); };
document.getElementById('btnClear').onclick=()=>{F.q='';F.firma.clear();F.bereich.clear();F.kw.clear();F.status='';document.getElementById('q').value='';renderAll({anim:true});};
document.getElementById('legend').innerHTML=legendHTML();
function renderAll(o={}){
  if(!state) return;
  closePop(); syncFilters(); renderKPIs();
  document.getElementById('editInfo').textContent = state.changed ? `${state.edits} manuelle Änderung(en), zuletzt ${new Date(state.changed).toLocaleString('de-DE')}` : 'keine manuellen Änderungen';
  if(view==='board') renderBoard(o.anim); else if(view==='grid') renderGrid(o.anim); else renderFirms(o.anim);
}
if(state){ applyData(); renderAll({anim:'view'}); } else showWelcome();
requestAnimationFrame(moveInd);
