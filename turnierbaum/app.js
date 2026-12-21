// Prediction Turnierbaum – Oberfläche. Alles wird nur im Browser gespeichert (localStorage).
import * as L from './logic.js?v=dev';
import { PRESETS } from './presets.js?v=dev';

// Wird beim Veröffentlichen ersetzt (Datum + Commit), steht unten im Reiter „Turniere“
const VERSION = '__VERSION__';

const LS = 'turnierbaum-v1';
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);

// ---------- Zustand ----------
let S = load();
function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(LS)) || {}; } catch {}
  s.tournaments = s.tournaments || {};
  s.tipps = s.tipps || {};
  s.active = s.active || PRESETS[0].id;
  s.activeTipp = s.activeTipp || {};
  s.tab = s.tab || 'spiele';
  s.ui = s.ui || {};
  // Voreinstellungen ergänzen bzw. neueren Stand übernehmen
  for (const p of PRESETS) {
    const cur = s.tournaments[p.id];
    if (!cur || (cur.updated || '') < p.updated) s.tournaments[p.id] = { ...JSON.parse(JSON.stringify(p)), preset: true };
  }
  return s;
}
const save = () => { try { localStorage.setItem(LS, JSON.stringify(S)); } catch {} };

const T = () => S.tournaments[S.active] || S.tournaments[PRESETS[0].id];
function tippsOf(t) {
  if (!S.tipps[t.id] || !S.tipps[t.id].length) {
    S.tipps[t.id] = [{ id: uid(), name: 'Mein Tipp', picks: L.applyReal(t, {}), follow: true }];
  }
  return S.tipps[t.id];
}
function tipp() {
  const t = T(), list = tippsOf(t);
  return list.find((x) => x.id === S.activeTipp[t.id]) || list[0];
}
const P = (t, i) => (i == null || i < 0 ? null : t.players[i]);

// ---------- Hilfen ----------
let toastTimer;
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2400);
}
const plName = (t, i, fallback = 'offen') => (i === -1 ? 'Freilos' : P(t, i)?.name || fallback);
const plHtml = (t, i) => {
  const p = P(t, i);
  return `<span class="flag">${p ? L.flag(p.country) : ''}</span><span class="seed">${p?.seed || ''}</span>`;
};
const fmtTime = (iso) => { try { return new Date(iso).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };

function pick(r, i, player) {
  const t = T(), tp = tipp();
  tp.picks = L.setPick(t, tp.picks, r, i, player);
  save();
  render();
}

// Eigener Dialog (statt confirm/prompt). Ergebnis: Eingabetext bzw. true, null = abgebrochen
function ask({ title, text = '', input = null, ok = 'OK', cancel = 'Abbrechen', danger = false, noCancel = false }) {
  return new Promise((resolve) => {
    const bg = document.createElement('div');
    bg.className = 'dlg';
    bg.innerHTML = `<form class="dbox"><h2>${esc(title)}</h2>${text ? `<p class="muted">${esc(text)}</p>` : ''}
      ${input != null ? `<input id="dlgIn" value="${esc(input)}">` : ''}
      <div class="row" style="justify-content:flex-end;margin-top:14px">${noCancel ? '' : `<button type="button" class="btn" data-x>${esc(cancel)}</button>`}
      <button class="btn ${danger ? 'dan' : 'pri'}">${esc(ok)}</button></div></form>`;
    document.body.append(bg);
    const inp = bg.querySelector('#dlgIn');
    (inp || bg.querySelector('.btn.pri,.btn.dan')).focus();
    if (inp) inp.select();
    const end = (v) => { bg.remove(); document.removeEventListener('keydown', esc_); resolve(v); };
    const esc_ = (e) => { if (e.key === 'Escape') end(null); };
    document.addEventListener('keydown', esc_);
    bg.querySelector('form').onsubmit = (e) => { e.preventDefault(); end(inp ? inp.value : true); };
    bg.onclick = (e) => { if (e.target === bg || e.target.closest('[data-x]')) { e.stopPropagation(); end(null); } };
  });
}

// ---------- Kopf ----------
function renderHead() {
  const t = T();
  $('#tName').textContent = t.name;
  const pr = L.progress(t, tipp().picks);
  const ch = L.champion(t, tipp().picks);
  $('#tSub').textContent = `${pr.done}/${pr.total} getippt` + (ch != null ? ` · Sieger: ${t.players[ch].name}` : '') + (t.sub ? ` · ${t.sub}` : '');
  const sel = $('#tippSel');
  sel.innerHTML = tippsOf(t).map((x) => `<option value="${x.id}" ${x.id === tipp().id ? 'selected' : ''}>${esc(x.name)}</option>`).join('') + '<option value="__new">+ Neuer Tipp…</option>';
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.tab));
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('on', v.id === 'v-' + S.tab));
}

// ---------- Spiele ----------
function matchCard(t, m, names) {
  const row = (side) => {
    const i = side === 0 ? m.a : m.b;
    const open = i == null;
    const won = m.pick != null && m.pick === i;
    const lost = m.pick != null && m.pick !== i;
    const out = !open && i >= 0 && L.eliminatedBefore(t, i, m.r);
    const cls = open ? 'tbd' : won ? 'win' : lost ? 'lose' : '';
    const dis = open || m.bye || i < 0 || m.a == null || m.b == null;
    return `<button class="pl ${cls}" data-r="${m.r}" data-i="${m.i}" data-p="${i ?? ''}" ${dis ? 'disabled' : ''}>
      <span class="ck">${won ? '✓' : ''}</span>${open ? '<span class="flag"></span><span class="seed"></span>' : plHtml(t, i)}
      <span class="nm">${esc(open ? 'Sieger aus ' + names[m.r - 1] : plName(t, i))}</span>
      ${out ? '<span class="out">RAUS</span>' : ''}</button>`;
  };
  let badge = '';
  if (m.real != null) {
    if (m.pick == null) badge = `<span class="res re">Echt: ${esc(plName(t, m.real))}${m.score ? ' ' + m.score : ''}</span>`;
    else if (m.pick === m.real) badge = `<span class="res ok">✓ richtig${m.score ? ' · ' + m.score : ''}</span>`;
    else badge = `<span class="res no">✗ echt: ${esc(plName(t, m.real))}${m.score ? ' ' + m.score : ''}</span>`;
  }
  return `<div class="match"><div class="mh"><span>${esc(names[m.r])} · Spiel ${m.i + 1}</span>${badge}</div>${row(0)}${row(1)}</div>`;
}

function renderSpiele() {
  const t = T(), tp = tipp();
  const names = L.roundNames(t);
  const rs = L.computeBracket(t, tp.picks);
  let r = S.ui.round ?? 0;
  if (r >= rs.length) r = 0;
  const filt = S.ui.filter || 'alle';
  const q = (S.ui.q || '').trim().toLowerCase();
  let list = rs[r].filter((m) => !m.bye);
  if (filt === 'offen') list = list.filter((m) => m.pick == null);
  if (filt === 'gespielt') list = list.filter((m) => m.real != null);
  if (q) list = list.filter((m) => [m.a, m.b].some((i) => i != null && i >= 0 && t.players[i].name.toLowerCase().includes(q)));
  const chips = rs.map((row, k) => {
    const open = row.filter((m) => !m.bye && m.pick == null).length;
    return `<button class="chip ${k === r ? 'on' : ''}" data-round="${k}">${esc(names[k])}${open ? `<span class="n">${open} offen</span>` : '<span class="n">✓</span>'}</button>`;
  }).join('');
  $('#v-spiele').innerHTML = `
    <div class="chips">${chips}</div>
    <div class="row" style="margin-top:10px">
      <div class="chips">${['alle', 'offen', 'gespielt'].map((f) => `<button class="chip ${f === filt ? 'on' : ''}" data-filter="${f}">${f === 'alle' ? 'Alle' : f === 'offen' ? 'Noch nicht getippt' : 'Schon gespielt'}</button>`).join('')}</div>
      <span class="sp"></span>
      <input type="search" id="sq" placeholder="Spieler suchen…" value="${esc(S.ui.q || '')}" style="max-width:220px">
    </div>
    ${r === 0 ? `<p class="muted small" style="margin:10px 2px 0">Tippe auf einen Spieler – er kommt weiter. Nochmal tippen nimmt den Tipp zurück. Spätere Runden füllen sich automatisch mit deinen Siegern.</p>` : ''}
    <div class="matches">${list.map((m) => matchCard(t, m, names)).join('') || '<div class="empty">Keine Spiele in dieser Auswahl.</div>'}</div>
    ${r < rs.length - 1 && rs[r].every((m) => m.bye || m.pick != null) ? `<div style="text-align:center;margin-top:16px"><button class="btn pri" data-round="${r + 1}">Weiter: ${esc(names[r + 1])} →</button></div>` : ''}`;
  const sq = $('#sq');
  sq.oninput = () => { S.ui.q = sq.value; const pos = sq.selectionStart; renderSpiele(); const n = $('#sq'); n.focus(); n.setSelectionRange(pos, pos); };
}

// ---------- Turnierbaum ----------
const GEO = { W: 212, G: 34, H: 64, BH: 54, TOP: 50, LEFT: 12 };

function treeViews(t) {
  const N = t.players.length, R = L.log2(N);
  const v = [{ id: 'all', label: 'Ganzer Baum', r0: 0, r1: R - 1, lo: 0, hi: N / 2 }];
  if (R >= 5) {
    const q = N / 8; // Spiele der 1. Runde pro Viertel
    const nm = ['Obere Hälfte 1', 'Obere Hälfte 2', 'Untere Hälfte 1', 'Untere Hälfte 2'];
    for (let k = 0; k < 4; k++) v.push({ id: 'q' + k, label: nm[k], r0: 0, r1: R - 3, lo: k * q, hi: (k + 1) * q });
    v.push({ id: 'ko', label: 'Ab ' + L.roundNames(t)[R - 4], r0: R - 4, r1: R - 1, lo: 0, hi: 8 });
  }
  if (R >= 3) v.push({ id: 'sf', label: 'Halbfinale & Finale', r0: R - 2, r1: R - 1, lo: 0, hi: 2 });
  return v;
}

function renderBaum(focusPlayer) {
  const t = T(), tp = tipp();
  const names = L.roundNames(t);
  const rs = L.computeBracket(t, tp.picks);
  const views = treeViews(t);
  let view = views.find((x) => x.id === S.ui.view) || views[0];
  if (focusPlayer != null && !(view.r0 === 0 && focusPlayer >> 1 >= view.lo && focusPlayer >> 1 < view.hi)) {
    view = views.find((x) => x.r0 === 0 && x.id !== 'all' && focusPlayer >> 1 >= x.lo && focusPlayer >> 1 < x.hi) || views[0];
    S.ui.view = view.id;
  }
  const { W, G, H, BH, TOP, LEFT } = GEO;
  const nRounds = view.r1 - view.r0 + 1;
  const count0 = view.hi - view.lo;
  const isFinalCol = view.r1 === rs.length - 1;
  const width = LEFT + nRounds * (W + G) + (isFinalCol ? 170 : 0);
  const height = TOP + count0 * H + 20;
  const pos = (r, i) => {
    const d = r - view.r0;
    const lo = view.lo >> d;
    const span = H * 2 ** d;
    return { x: LEFT + d * (W + G), y: TOP + (i - lo + 0.5) * span - BH / 2 };
  };
  let boxes = '', paths = '', heads = '';
  for (let r = view.r0; r <= view.r1; r++) {
    const d = r - view.r0;
    heads += `<div style="left:${LEFT + d * (W + G) - 6}px;width:${W + 12}px">${esc(names[r])}</div>`;
    const lo = view.lo >> d, hi = Math.max(lo + 1, view.hi >> d);
    for (let i = lo; i < hi; i++) {
      const m = rs[r][i];
      const { x, y } = pos(r, i);
      const row = (side) => {
        const p = side === 0 ? m.a : m.b;
        const open = p == null;
        const won = (m.pick != null && m.pick === p) || (m.bye && p >= 0 && m.win === p);
        const lost = m.pick != null && m.pick !== p;
        const out = !open && p >= 0 && L.eliminatedBefore(t, p, r);
        let mk = '';
        if (m.real != null && won) mk = m.real === p ? '<span class="mk ok">✓</span>' : '<span class="mk no">✗</span>';
        else if (m.real != null && m.pick == null && m.real === p) mk = '<span class="mk" style="color:var(--muted)">•</span>';
        const dis = open || m.bye || p < 0 || m.a == null || m.b == null;
        return `<button class="pl ${open ? 'tbd' : p === -1 ? 'bye' : won ? 'win' : lost ? 'lose' : ''}" data-r="${r}" data-i="${i}" data-p="${p ?? ''}" ${dis ? 'disabled' : ''} title="${esc(open ? '' : plName(t, p) + (out ? ' – in Wirklichkeit schon ausgeschieden' : ''))}">
          ${open ? '' : plHtml(t, p)}<span class="nm" ${out ? 'style="text-decoration:line-through;text-decoration-color:var(--red)"' : ''}>${esc(open ? '—' : plName(t, p))}</span>${mk}</button>`;
      };
      boxes += `<div class="bx ${r === rs.length - 1 ? 'final' : ''}" style="left:${x}px;top:${y}px;width:${W}px;height:${BH}px">${row(0)}${row(1)}</div>`;
      if (r < view.r1) {
        const pp = pos(r + 1, i >> 1);
        const y1 = y + BH / 2, y2 = pp.y + BH / 2;
        const xm = x + W + G / 2;
        const lit = m.win != null && m.win >= 0;
        paths += `<path d="M${x + W} ${y1}H${xm}V${y2}H${pp.x}" stroke="${lit ? '#22c55e' : '#33407a'}" stroke-width="${lit ? 2 : 1.5}" fill="none" opacity="${lit ? .8 : 1}"/>`;
      }
    }
  }
  if (isFinalCol) {
    const f = rs[rs.length - 1][0];
    const { x, y } = pos(rs.length - 1, 0);
    const c = f.win != null && f.win >= 0 ? t.players[f.win] : null;
    boxes += `<div class="champ" style="left:${x + W + 20}px;top:${y - 30}px;width:140px;height:${BH + 60}px"><div class="cup">🏆</div><div class="cn">${c ? L.flag(c.country) + ' ' + esc(c.name) : '<span class="muted small">Dein Sieger</span>'}</div></div>`;
  }
  const zoom = S.ui.zoom || 1;
  $('#v-baum').innerHTML = `
    <div class="treebar">
      <div class="chips" style="flex:1;min-width:0">${views.map((v) => `<button class="chip ${v.id === view.id ? 'on' : ''}" data-view="${v.id}">${esc(v.label)}</button>`).join('')}</div>
      <div class="tools"><input type="search" id="tq" placeholder="Spieler finden…" list="plist">
      <datalist id="plist">${t.players.filter(Boolean).map((p) => `<option value="${esc(p.name)}">`).join('')}</datalist>
      <button class="btn sm" data-zoom="-1" title="Kleiner">−</button><button class="btn sm" data-zoom="1" title="Größer">+</button>
      <button class="btn sm" data-act="print" title="Ganzen Turnierbaum auf DIN A3 quer drucken">🖨 A3 drucken</button></div>
    </div>
    <div class="treewrap" id="tw"><div class="tree" style="width:${width}px;height:${height}px;zoom:${zoom}">
      <div class="rh">${heads}</div>
      <svg width="${width}" height="${height}">${paths}</svg>${boxes}</div></div>
    <p class="muted small" style="margin:8px 2px 0">Klick auf einen Namen = der kommt weiter. Grüne Linie = dein Weg. ✓/✗ = echtes Ergebnis stimmt / stimmt nicht, <span style="text-decoration:line-through;text-decoration-color:var(--red)">durchgestrichen</span> = in echt schon raus.</p>`;
  const tq = $('#tq');
  tq.onchange = () => {
    const q = tq.value.trim().toLowerCase();
    if (!q) return;
    const idx = t.players.findIndex((p) => p && p.name.toLowerCase() === q) >= 0
      ? t.players.findIndex((p) => p && p.name.toLowerCase() === q)
      : t.players.findIndex((p) => p && p.name.toLowerCase().includes(q));
    if (idx < 0) return toast('Kein Spieler gefunden');
    renderBaum(idx);
  };
  if (focusPlayer != null) {
    const els = [...document.querySelectorAll(`#v-baum .pl[data-p="${focusPlayer}"]`)];
    const first = els[0];
    if (first) {
      const tw = $('#tw');
      const box = first.closest('.bx');
      tw.scrollTo({ top: (parseFloat(box.style.top) * zoom) - tw.clientHeight / 2 + 30, left: 0, behavior: 'smooth' });
      els.forEach((e) => e.classList.add('flash'));
    }
  } else if (S.ui.scroll && S.ui.scroll.view === view.id) {
    const tw = $('#tw'); tw.scrollTop = S.ui.scroll.top; tw.scrollLeft = S.ui.scroll.left;
  }
  $('#tw').onscroll = (e) => { S.ui.scroll = { view: view.id, top: e.target.scrollTop, left: e.target.scrollLeft }; };
}

// ---------- Mein Tipp ----------
function renderTipp() {
  const t = T(), tp = tipp();
  const names = L.roundNames(t);
  const rs = L.computeBracket(t, tp.picks);
  const R = rs.length;
  const pr = L.progress(t, tp.picks);
  const sc = L.score(t, tp.picks);
  const f = rs[R - 1][0];
  const champ = f.win != null && f.win >= 0 ? f.win : null;
  const runner = champ != null ? (f.a === champ ? f.b : f.a) : null;
  const lastRounds = rs.slice(Math.max(1, R - 4)).reverse();
  const pct = pr.total ? Math.round((pr.done / pr.total) * 100) : 0;
  const acc = sc.right + sc.wrong ? Math.round((sc.right / (sc.right + sc.wrong)) * 100) : 0;
  $('#v-tipp').innerHTML = `
    <div class="hero">
      <div class="champcard">
        <div class="k">${/WM|World|Welt/i.test(t.name) ? 'Dein Weltmeister' : 'Dein Turniersieger'}</div>
        <div class="v">${champ != null ? L.flag(t.players[champ].country) + ' ' + esc(t.players[champ].name) : '—'}</div>
        <div class="fin">${f.a != null && f.b != null && f.a >= 0 && f.b >= 0
          ? `Finale: <b>${esc(plName(t, f.a))}</b> gegen <b>${esc(plName(t, f.b))}</b>${runner != null ? '' : ' – wer gewinnt?'}`
          : 'Tippe dich bis ins Finale durch – im Reiter „Spiele“ oder „Turnierbaum“.'}</div>
      </div>
      <div class="stats">
        <div class="stat"><div class="k">Getippt</div><div class="v">${pr.done}<span class="muted" style="font-size:14px"> / ${pr.total}</span></div><div class="bar"><i style="width:${pct}%"></i></div></div>
        <div class="stat"><div class="k">Richtig (echt)</div><div class="v">${sc.right}<span class="muted" style="font-size:14px"> von ${sc.right + sc.wrong}</span></div><div class="bar"><i style="width:${acc}%"></i></div></div>
        <div class="stat"><div class="k">Punkte</div><div class="v">${sc.points}</div><div class="muted small">Runde 1 = 1, dann 2, 4, 8 …</div></div>
        <div class="stat"><div class="k">Echte Ergebnisse</div><div class="v">${sc.played}</div><div class="muted small">${t.fetched ? 'Stand ' + fmtTime(t.fetched) : t.updated ? 'Stand ' + t.updated.split('-').reverse().join('.') : 'eigene Eingabe'}</div></div>
      </div>
    </div>
    <div class="panel" style="margin-top:12px">
      <div class="row">
        <button class="btn" data-act="seed" title="Offene Spiele: besser Gesetzter gewinnt">⭐ Favoriten ausfüllen</button>
        <button class="btn" data-act="random">🎲 Rest zufällig</button>
        <button class="btn" data-act="real">📥 Echte Ergebnisse übernehmen</button>
        <button class="btn" data-act="share">🔗 Tipp teilen</button>
        <button class="btn" data-act="print">🖨 Auf A3 drucken</button>
        <span class="sp"></span>
        <button class="btn" data-act="rename">Umbenennen</button>
        <button class="btn dan" data-act="clear">Leeren</button>
        ${tippsOf(t).length > 1 ? '<button class="btn dan" data-act="deltipp">Tipp löschen</button>' : ''}
      </div>
      <label class="cb small muted" style="margin-top:12px"><input type="checkbox" id="follow" ${tp.follow ? 'checked' : ''}> Neue echte Ergebnisse automatisch in diesen Tipp eintragen</label>
    </div>
    <div class="path">${lastRounds.map((row, k) => `<div class="rd"><h3>${esc(names[R - 1 - k])}</h3>${row.map((m) => {
      if (m.a == null || m.b == null) return `<div class="vs muted">offen</div>`;
      const w = m.pick;
      const one = (i) => `<span class="${w == null ? '' : w === i ? 'w' : 'l'}">${plHtml(t, i).replace('class="seed"', 'class="seed" style="display:none"')} ${esc(plName(t, i))}</span>`;
      const mk = m.real != null && w != null ? (m.real === w ? ' <span class="mk ok">✓</span>' : ' <span class="mk no">✗</span>') : '';
      return `<div class="vs">${one(m.a)} <span class="x">vs</span> ${one(m.b)}${mk}</div>`;
    }).join('')}</div>`).join('')}</div>`;
  $('#follow').onchange = (e) => { tp.follow = e.target.checked; if (tp.follow) tp.picks = L.applyReal(t, tp.picks); save(); render(); };
}

// ---------- Turniere ----------
function renderTurniere() {
  const list = Object.values(S.tournaments).sort((a, b) => (b.preset ? 1 : 0) - (a.preset ? 1 : 0) || (b.created || '').localeCompare(a.created || ''));
  $('#v-turniere').innerHTML = `
    <div class="tlist">${list.map((t) => {
      const n = t.players.filter(Boolean).length;
      return `<div class="tcard ${t.id === S.active ? 'on' : ''}">
        <div class="ic">${t.sport === 'darts' ? '🎯' : '🏆'}</div>
        <div style="flex:1;min-width:0"><div class="nm">${esc(t.name)}</div>
          <div class="muted small">${n} Teilnehmer · ${L.roundNames(t).length} Runden${t.wiki ? ' · Wikipedia' : ''}${Object.keys(t.real || {}).length ? ` · ${Object.keys(t.real).length} Ergebnisse` : ''}</div></div>
        ${t.wiki ? `<button class="btn sm" data-refresh="${t.id}" title="Neueste Ergebnisse von Wikipedia holen">↻</button>` : ''}
        ${t.id === S.active ? '<span class="res ok">aktiv</span>' : `<button class="btn sm pri" data-open="${t.id}">Öffnen</button>`}
        ${t.preset ? '' : `<button class="btn sm dan" data-del="${t.id}" title="Löschen">✕</button>`}
      </div>`;
    }).join('')}</div>
    <div class="grid2">
      <div class="panel">
        <h2>Eigenes Turnier anlegen</h2>
        <label class="f">Name</label><input id="nName" placeholder="z. B. Bürotippspiel Tischkicker">
        <label class="f">Teilnehmer – einer pro Zeile in Setzreihenfolge, oder ein Spiel pro Zeile („A - B“)</label>
        <textarea id="nList" placeholder="(1) Luke Littler&#10;Christian Kist&#10;Joe Cullen [32]&#10;Tommy Morris&#10;…&#10;&#10;oder&#10;&#10;Luke Littler - Christian Kist&#10;Joe Cullen - Tommy Morris"></textarea>
        <div class="row" style="margin-top:10px">
          <label class="cb small muted"><input type="checkbox" id="nShuffle"> zufällig auslosen</label>
          <span class="sp"></span><button class="btn pri" id="nCreate">Turnierbaum erstellen</button>
        </div>
        <p class="muted small">Fehlen Spieler bis zur nächsten Zweierpotenz (8, 16, 32 …), werden Freilose verteilt. Setzlistenplatz optional in Klammern.</p>
      </div>
      <div class="panel">
        <h2>Von Wikipedia laden</h2>
        <p class="muted small" style="margin-top:0">Link oder Titel einer Wikipedia-Seite mit Turnierbaum (z. B. andere Darts-Turniere, Tennis-Grand-Slams). Spiele und schon gespielte Ergebnisse werden übernommen.</p>
        <label class="f">Wikipedia-Link oder Seitentitel</label>
        <input id="wUrl" placeholder="https://de.wikipedia.org/wiki/PDC_World_Darts_Championship_2026">
        <div class="row" style="margin-top:10px"><span class="sp"></span><button class="btn pri" id="wLoad">Laden</button></div>
        <p class="muted small" id="wMsg"></p>
      </div>
    </div>
    <p class="muted small" style="margin-top:16px">Alle Tipps bleiben nur in diesem Browser gespeichert. Daten der Voreinstellungen: Wikipedia (CC BY-SA 4.0).<br>App-Version: <b>${esc(VERSION === '__' + 'VERSION__' ? 'Entwicklung' : VERSION)}</b> – auf allen Rechnern gleich? Sonst Seite mit Strg+F5 neu laden.</p>`;
  $('#nCreate').onclick = () => {
    const name = $('#nName').value.trim() || 'Mein Turnier';
    const players = L.playersFromText($('#nList').value, $('#nShuffle').checked);
    if (players.filter(Boolean).length < 2) return toast('Bitte mindestens 2 Teilnehmer eintragen');
    if (players.length > 256) return toast('Höchstens 256 Startplätze');
    const t = { id: 'c-' + uid(), name, players, real: {}, scores: {}, created: new Date().toISOString() };
    t.rounds = L.roundNames(t);
    S.tournaments[t.id] = t; S.active = t.id; S.tab = 'spiele'; S.ui.round = 0; S.ui.view = 'all';
    save(); render(); toast(`„${name}“ angelegt – jetzt tippen!`);
  };
  $('#wLoad').onclick = async () => {
    const ref = L.wikiRef($('#wUrl').value);
    if (!ref) return toast('Bitte einen Wikipedia-Link eingeben');
    $('#wMsg').textContent = 'Lade …';
    try {
      const data = await fetchWiki(ref);
      const id = 'w-' + ref.lang + '-' + ref.title.replace(/\W+/g, '-').toLowerCase();
      S.tournaments[id] = { id, name: ref.title, wiki: ref, sport: /dart/i.test(ref.title) ? 'darts' : '', created: new Date().toISOString(), fetched: new Date().toISOString(), ...data };
      S.active = id; S.tab = 'spiele'; S.ui.round = 0; S.ui.view = 'all';
      save(); render(); toast(`${data.players.filter(Boolean).length} Spieler geladen`);
    } catch (e) { $('#wMsg').textContent = 'Fehler: ' + e.message; }
  };
}

async function fetchWiki(ref) {
  let json;
  try {
    const res = await fetch(L.wikiRestUrl(ref));
    if (res.status === 404) throw new Error('Seite nicht gefunden.');
    if (!res.ok) throw new Error('Wikipedia antwortet nicht (' + res.status + ')');
    json = await res.json();
  } catch (e) {
    if (/nicht gefunden/.test(e.message)) throw e;
    const res = await fetch(L.wikiApiUrl(ref));
    if (!res.ok) throw new Error('Wikipedia antwortet nicht (' + res.status + ')');
    json = await res.json();
  }
  return L.parseWikiBracket(L.wikitextFromApi(json));
}

async function refresh(id, quiet = false) {
  const t = S.tournaments[id];
  if (!t?.wiki) return;
  try {
    const d = await fetchWiki(t.wiki);
    // Nur Ergebnisse übernehmen, wenn die Auslosung gleich geblieben ist
    const same = d.players.length === t.players.length && d.players.every((p, i) => (p?.name || null) === (t.players[i]?.name || null));
    if (!same) {
      if (d.players.length === t.players.length) t.players = d.players; // Namen korrigiert / Qualifikanten nachgetragen
      else throw new Error('Turnierbaum hat sich geändert');
    }
    const before = Object.keys(t.real || {}).length;
    t.real = d.real; t.scores = d.scores; t.rounds = d.rounds; t.fetched = new Date().toISOString();
    for (const tp of S.tipps[id] || []) if (tp.follow) tp.picks = L.applyReal(t, tp.picks);
    for (const tp of S.tipps[id] || []) tp.picks = L.cleanPicks(t, tp.picks);
    save(); render();
    const nu = Object.keys(t.real).length - before;
    if (!quiet || nu > 0) toast(nu > 0 ? `${nu} neue Ergebnisse` : 'Ergebnisse sind aktuell');
  } catch (e) {
    if (!quiet) toast('Aktualisieren fehlgeschlagen: ' + e.message);
  }
}

// ---------- Teilen ----------
function b64u(str) { return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(s) { return decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))); }
function shareLink() {
  const t = T(), tp = tipp();
  const data = { n: tp.name, p: L.encodePicks(t, tp.picks) };
  if (t.preset) data.t = t.id;
  else if (t.wiki) data.w = t.wiki;
  else data.c = { name: t.name, rounds: t.rounds, players: t.players.map((p) => (p ? [p.name, p.seed || 0, p.country || ''] : 0)) };
  return location.href.split('#')[0] + '#tipp=' + b64u(JSON.stringify(data));
}
async function importFromHash() {
  const m = location.hash.match(/tipp=([\w-]+)/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const d = JSON.parse(unb64u(m[1]));
    let t;
    if (d.t && S.tournaments[d.t]) t = S.tournaments[d.t];
    else if (d.w) {
      const id = 'w-' + d.w.lang + '-' + d.w.title.replace(/\W+/g, '-').toLowerCase();
      if (!S.tournaments[id]) S.tournaments[id] = { id, name: d.w.title, wiki: d.w, created: new Date().toISOString(), fetched: new Date().toISOString(), ...(await fetchWiki(d.w)) };
      t = S.tournaments[id];
    } else if (d.c) {
      const players = d.c.players.map((p) => (p ? { name: p[0], seed: p[1] || null, country: p[2] || null } : null));
      const ex = Object.values(S.tournaments).find((x) => x.name === d.c.name && JSON.stringify(x.players.map((p) => p?.name || null)) === JSON.stringify(players.map((p) => p?.name || null)));
      t = ex || { id: 'c-' + uid(), name: d.c.name, rounds: d.c.rounds, players, real: {}, scores: {}, created: new Date().toISOString() };
      S.tournaments[t.id] = t;
    }
    if (!t) throw new Error('Turnier unbekannt');
    const tp = { id: uid(), name: d.n ? d.n + ' (geteilt)' : 'Geteilter Tipp', picks: L.decodePicks(t, d.p || ''), follow: false };
    tippsOf(t).push(tp);
    S.active = t.id; S.activeTipp[t.id] = tp.id; S.tab = 'tipp';
    save(); toast('Geteilten Tipp übernommen');
  } catch (e) { toast('Link konnte nicht gelesen werden'); }
}

// ---------- Aktionen ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b || b.closest('.dlg')) return;
  const t = T(), tp = tipp();
  if (b.dataset.tab) { S.tab = b.dataset.tab; save(); render(); window.scrollTo(0, 0); return; }
  if (b.classList.contains('pl') && b.dataset.p !== '') { pick(+b.dataset.r, +b.dataset.i, +b.dataset.p); return; }
  if (b.dataset.round != null) { S.ui.round = +b.dataset.round; save(); renderSpiele(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (b.dataset.filter) { S.ui.filter = b.dataset.filter; renderSpiele(); return; }
  if (b.dataset.view) { S.ui.view = b.dataset.view; S.ui.scroll = null; save(); renderBaum(); return; }
  if (b.dataset.zoom) { S.ui.zoom = Math.min(1.4, Math.max(0.4, Math.round(((S.ui.zoom || 1) + 0.15 * b.dataset.zoom) * 100) / 100)); save(); renderBaum(); return; }
  if (b.dataset.open) { S.active = b.dataset.open; S.tab = 'spiele'; S.ui.round = 0; S.ui.view = 'all'; save(); render(); return; }
  if (b.dataset.refresh) { toast('Lade von Wikipedia …'); await refresh(b.dataset.refresh); return; }
  if (b.dataset.del) {
    const x = S.tournaments[b.dataset.del];
    if (await ask({ title: 'Turnier löschen?', text: `„${x.name}“ mit allen Tipps löschen?`, ok: 'Löschen', danger: true }) == null) return;
    delete S.tournaments[x.id]; delete S.tipps[x.id];
    if (S.active === x.id) S.active = PRESETS[0].id;
    save(); render(); return;
  }
  const act = b.dataset.act;
  if (!act) return;
  if (act === 'seed') { tp.picks = L.autoFill(t, tp.picks, 'seed'); toast('Gesetzte Spieler gewinnen – offene Duelle ohne Setzplatz bleiben frei'); }
  if (act === 'random') { tp.picks = L.autoFill(t, tp.picks, 'random'); toast('Alle offenen Spiele zufällig getippt'); }
  if (act === 'real') { tp.picks = L.applyReal(t, tp.picks); toast('Echte Ergebnisse eingetragen'); }
  if (act === 'clear') { if (await ask({ title: 'Tipp leeren?', text: 'Alle Tipps in „' + tp.name + '“ löschen?', ok: 'Leeren', danger: true }) == null) return; tp.picks = {}; tp.follow = false; }
  if (act === 'rename') { const n = await ask({ title: 'Tipp umbenennen', input: tp.name, ok: 'Speichern' }); if (n && n.trim()) tp.name = n.trim(); }
  if (act === 'deltipp') {
    if (await ask({ title: 'Tipp löschen?', text: 'Tipp „' + tp.name + '“ löschen?', ok: 'Löschen', danger: true }) == null) return;
    S.tipps[t.id] = tippsOf(t).filter((x) => x.id !== tp.id); delete S.activeTipp[t.id];
  }
  if (act === 'print') { printTree(); return; }
  if (act === 'share') {
    const url = shareLink();
    let done = false;
    try { if (navigator.share) { await navigator.share({ title: `${tp.name} – ${t.name}`, text: `Mein Tipp für ${t.name}`, url }); done = true; } } catch {}
    if (!done) { try { await navigator.clipboard.writeText(url); toast('Link kopiert'); } catch { await ask({ title: 'Link zum Tipp', text: 'Diesen Link kopieren und verschicken:', input: url, ok: 'Fertig', noCancel: true }); } }
  }
  save(); render();
});

document.addEventListener('change', async (e) => {
  if (e.target.id !== 'tippSel') return;
  const t = T();
  if (e.target.value === '__new') {
    renderHead();
    const n = await ask({ title: 'Neuer Tipp', input: `Tipp ${tippsOf(t).length + 1}`, ok: 'Anlegen' });
    if (n && n.trim()) {
      const fromReal = Object.keys(t.real || {}).length > 0 && (await ask({ title: 'Schon gespielte Spiele?', text: 'Sollen die bereits gespielten Spiele gleich eingetragen werden?', ok: 'Ja, eintragen', cancel: 'Nein, leer starten' })) != null;
      const tp = { id: uid(), name: n.trim(), picks: fromReal ? L.applyReal(t, {}) : {}, follow: fromReal };
      tippsOf(t).push(tp); S.activeTipp[t.id] = tp.id;
    }
  } else S.activeTipp[t.id] = e.target.value;
  save(); render();
});

// Spielerweg hervorheben (Maus)
document.addEventListener('mouseover', (e) => {
  const b = e.target.closest('#v-baum .pl');
  document.querySelectorAll('#v-baum .pl.hl').forEach((x) => x.classList.remove('hl'));
  if (b && b.dataset.p !== '' && +b.dataset.p >= 0) document.querySelectorAll(`#v-baum .pl[data-p="${b.dataset.p}"]`).forEach((x) => x.classList.add('hl'));
});

// ---------- Drucken: ganzer Baum auf DIN A3 quer ----------
// Gespiegelt: linke Hälfte läuft von links, rechte von rechts, Finale in der Mitte.
function printSvg(t, tp) {
  const rs = L.computeBracket(t, tp.picks);
  const names = L.roundNames(t);
  const R = rs.length, N = t.players.length;
  const W = 404, Ht = 281, top = 17, H = Ht - top - 2; // mm (A3 quer minus 8 mm Rand)
  const k = R - 1; // Spalten je Seite
  const cf = R > 1 ? 50 : 80, g = 3;
  const sideW = (W - cf - 2 * g) / 2;
  const unit = k ? (sideW - (k - 1) * g) / (k + 0.25) : 0;
  const colW = (r) => (r === 0 ? unit * 1.25 : unit);
  const colX = (r) => { let x = 0; for (let q = 0; q < r; q++) x += colW(q) + g; return x; };
  const rows = Math.max(1, N / 4); // Spiele der 1. Runde je Seite
  const U = H / rows;
  const bh = Math.min(U * 0.86, 16), lh = bh / 2;
  const fs = Math.min(lh * 0.7, 4.2);
  const cw = fs * 0.56; // geschätzte Zeichenbreite
  const fit = (name, w) => {
    const max = Math.floor(w / cw);
    if (name.length <= max) return name;
    const parts = name.split(' ');
    if (parts.length > 1) { const short = parts[0][0] + '. ' + parts.slice(1).join(' '); if (short.length <= max) return short; }
    return name.slice(0, Math.max(1, max - 1)) + '…';
  };
  let out = '';
  const box = (m, x, y, w, final = false) => {
    out += `<rect x="${x}" y="${y}" width="${w}" height="${bh}" rx="0.8" fill="#fff" stroke="${final ? '#b7791f' : '#9aa3b5'}" stroke-width="${final ? 0.6 : 0.25}"/>`;
    out += `<line x1="${x}" y1="${y + lh}" x2="${x + w}" y2="${y + lh}" stroke="#d5dae4" stroke-width="0.2"/>`;
    [m.a, m.b].forEach((p, side) => {
      const yy = y + lh * side + lh / 2 + fs * 0.36;
      const won = (m.pick != null && m.pick === p) || (m.bye && p != null && p >= 0 && m.win === p);
      const lost = m.pick != null && m.pick !== p;
      if (won) out += `<rect x="${x}" y="${y + lh * side}" width="1" height="${lh}" fill="#16a34a"/>`;
      const pl = p != null && p >= 0 ? t.players[p] : null;
      const seedW = fs * 1.5;
      if (pl?.seed) out += `<text x="${x + 1.6 + seedW - 0.6}" y="${yy}" font-size="${fs * 0.78}" text-anchor="end" fill="#b7791f" font-weight="700">${pl.seed}</text>`;
      let mark = '';
      if (won && m.real != null) mark = m.real === p ? '✓' : '✗';
      const avail = w - seedW - 2.5 - (mark ? fs : 0);
      const txt = p === -1 ? 'Freilos' : pl ? fit(pl.name, avail) : '';
      out += `<text x="${x + 1.6 + seedW}" y="${yy}" font-size="${fs}" fill="${won ? '#000' : lost || p === -1 ? '#8a93a6' : '#1f2937'}" font-weight="${won ? 700 : 400}"${p === -1 ? ' font-style="italic"' : ''}>${esc(txt)}</text>`;
      if (mark) out += `<text x="${x + w - 1}" y="${yy}" font-size="${fs}" text-anchor="end" fill="${mark === '✓' ? '#16a34a' : '#dc2626'}" font-weight="700">${mark}</text>`;
    });
  };
  const yc = (r, j) => top + (j + 0.5) * 2 ** r * U;
  for (let r = 0; r < k; r++) {
    const n = rs[r].length / 2;
    for (let s = 0; s < 2; s++) {
      const x = s === 0 ? colX(r) : W - colX(r) - colW(r);
      for (let j = 0; j < n; j++) {
        const m = rs[r][s * n + j];
        const y = yc(r, j);
        box(m, x, y - bh / 2, colW(r));
        // Linie zum nächsten Spiel
        const y2 = r + 1 < k ? yc(r + 1, j >> 1) : top + H / 2;
        const lit = m.win != null && m.win >= 0;
        const st = `stroke="${lit ? '#16a34a' : '#9aa3b5'}" stroke-width="${lit ? 0.45 : 0.25}" fill="none"`;
        if (s === 0) {
          const x1 = x + colW(r), xm = x1 + g / 2, x2 = r + 1 < k ? colX(r + 1) : sideW + g;
          out += `<path d="M${x1} ${y}H${xm}V${y2}H${x2}" ${st}/>`;
        } else {
          const x1 = x, xm = x1 - g / 2, x2 = r + 1 < k ? W - colX(r + 1) : W - sideW - g;
          out += `<path d="M${x1} ${y}H${xm}V${y2}H${x2}" ${st}/>`;
        }
      }
    }
    // Rundennamen oben
    for (let s = 0; s < 2; s++) {
      const x = s === 0 ? colX(r) : W - colX(r) - colW(r);
      out += `<text x="${x + colW(r) / 2}" y="${top - 2.2}" font-size="2.6" text-anchor="middle" fill="#475569" font-weight="700">${esc(names[r].toUpperCase())}</text>`;
    }
  }
  // Finale + Sieger
  const f = rs[R - 1][0];
  const fx = (W - cf) / 2, fbh = Math.max(bh, 9);
  const fy = top + H / 2 - fbh / 2;
  out += `<text x="${W / 2}" y="${fy - 3}" font-size="3.2" text-anchor="middle" fill="#b7791f" font-weight="800">${esc(names[R - 1].toUpperCase())}</text>`;
  // Finale etwas größer zeichnen
  const fsF = Math.min(fbh / 2 * 0.62, 4.2);
  out += `<rect x="${fx}" y="${fy}" width="${cf}" height="${fbh}" rx="1" fill="#fffbeb" stroke="#b7791f" stroke-width="0.6"/><line x1="${fx}" y1="${fy + fbh / 2}" x2="${fx + cf}" y2="${fy + fbh / 2}" stroke="#e5d3a1" stroke-width="0.25"/>`;
  [f.a, f.b].forEach((p, side) => {
    const pl = p != null && p >= 0 ? t.players[p] : null;
    const won = f.pick != null && f.pick === p;
    const yy = fy + fbh / 2 * side + fbh / 4 + fsF * 0.36;
    out += `<text x="${W / 2}" y="${yy}" font-size="${fsF}" text-anchor="middle" font-weight="${won ? 800 : 400}" fill="${won ? '#000' : '#374151'}">${esc(p === -1 ? 'Freilos' : pl ? pl.name : '')}</text>`;
  });
  const ch = f.win != null && f.win >= 0 ? t.players[f.win].name : '';
  out += `<text x="${W / 2}" y="${fy + fbh + 9}" font-size="3" text-anchor="middle" fill="#475569" font-weight="700">SIEGER</text>`;
  out += `<rect x="${fx - 4}" y="${fy + fbh + 11}" width="${cf + 8}" height="9" rx="1.5" fill="${ch ? '#fbbf24' : '#fff'}" stroke="#b7791f" stroke-width="0.5"/>`;
  out += `<text x="${W / 2}" y="${fy + fbh + 17.2}" font-size="4.4" text-anchor="middle" font-weight="800" fill="#000">${esc(ch)}</text>`;
  // Kopf
  const pr = L.progress(t, tp.picks);
  const date = new Date().toLocaleDateString('de-DE');
  out += `<text x="0" y="6" font-size="6" font-weight="800" fill="#0b1020">${esc(t.name)}</text>`;
  out += `<text x="0" y="11" font-size="3" fill="#475569">Prediction Turnierbaum · ${esc(tp.name)} · ${pr.done}/${pr.total} getippt · gedruckt am ${date}</text>`;
  out += `<text x="${W}" y="6" font-size="3" text-anchor="end" fill="#475569">Fett + grüner Strich = kommt weiter · ✓/✗ = echtes Ergebnis richtig/falsch</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${Ht}mm" viewBox="0 0 ${W} ${Ht}" font-family="Inter, Arial, Helvetica, sans-serif">${out}</svg>`;
}

function printTree() {
  const t = T(), tp = tipp();
  let el = document.getElementById('printArea');
  if (!el) { el = document.createElement('div'); el.id = 'printArea'; document.body.append(el); }
  el.innerHTML = printSvg(t, tp);
  try { window.print(); } catch { toast('Drucken ist hier nicht möglich – öffne die App im Browser'); }
}

function render() {
  renderHead();
  const tab = S.tab;
  if (tab === 'spiele') renderSpiele();
  if (tab === 'baum') renderBaum();
  if (tab === 'tipp') renderTipp();
  if (tab === 'turniere') renderTurniere();
}

// ---------- Start ----------
importFromHash().catch(() => {}).then(() => {
render();
// Ergebnisse still im Hintergrund aktualisieren (höchstens alle 15 Minuten)
{
  const t = T();
  if (t.wiki && (!t.fetched || Date.now() - new Date(t.fetched).getTime() > 15 * 60e3)) refresh(t.id, true);
}
});
try { if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
