// Rudel (Aufgaben-Termine) – Oberfläche
import {
  today, addDays, diffDays, weekday, fmtDate, pad, WD, WD_LONG, MONTHS,
  periodOf, instancesOn, urgency, countdownText, remindsToday, freqLabel,
  eventsOn, streak, pointsOf, parseQuick, toICS, lastDayOfMonth, memberStatus, responsible, dueRemindersFor,
} from './logic.js';
import { createCloud } from './cloud.js';

const KEY = 'aufgaben-termine-v1';
const COLORS = ['#4F46E5', '#EC4899', '#F59E0B', '#10B981', '#0EA5E9', '#EF4444', '#8B5CF6', '#14B8A6'];
const AVATARS = ['🦊', '🐻', '🐼', '🦁', '🐯', '🐸', '🐵', '🦄', '🐶', '🐱', '👩', '👨', '👧', '👦', '👵', '👴'];
const CATS = { haushalt: '🏠 Haushalt', kueche: '🍳 Küche', ernaehrung: '🥗 Ernährung', schule: '📚 Schule', garten: '🌱 Garten', tiere: '🐾 Tiere', einkauf: '🛒 Einkauf', finanzen: '💶 Finanzen', sonstiges: '⭐ Sonstiges' };
const TEMPLATES = [
  { title: 'Müll rausbringen', emoji: '🗑️', cat: 'haushalt', freq: { type: 'weekly', every: 1, dueWeekday: 2 }, points: 10 },
  { title: 'Spülmaschine ausräumen', emoji: '🍽️', cat: 'kueche', freq: { type: 'daily', every: 1 }, points: 5 },
  { title: 'Zimmer aufräumen', emoji: '🧸', cat: 'haushalt', freq: { type: 'weekly', every: 1, dueWeekday: 5 }, points: 15 },
  { title: 'Bad putzen', emoji: '🛁', cat: 'haushalt', freq: { type: 'weekly', every: 1, dueWeekday: 6 }, points: 20 },
  { title: 'Staubsaugen', emoji: '🧹', cat: 'haushalt', freq: { type: 'weekly', every: 1, dueWeekday: 6 }, points: 15 },
  { title: 'Wäsche waschen', emoji: '🧺', cat: 'haushalt', freq: { type: 'weekdays', weekdays: [0, 3] }, points: 10 },
  { title: 'Hausaufgaben', emoji: '✏️', cat: 'schule', freq: { type: 'weekdays', weekdays: [0, 1, 2, 3, 4] }, points: 10 },
  { title: 'Pflanzen gießen', emoji: '🪴', cat: 'garten', freq: { type: 'daily', every: 3 }, points: 5 },
  { title: 'Hund füttern', emoji: '🐕', cat: 'tiere', freq: { type: 'daily', every: 1 }, points: 5 },
  { title: 'Bettwäsche wechseln', emoji: '🛏️', cat: 'haushalt', freq: { type: 'weekly', every: 2, dueWeekday: 6 }, points: 15 },
  { title: 'Essensplan für die Woche', emoji: '🥗', cat: 'ernaehrung', freq: { type: 'weekly', every: 1, dueWeekday: 6 }, points: 10 },
  { title: 'Rechnungen bezahlen', emoji: '💶', cat: 'finanzen', freq: { type: 'monthly', every: 1, dueDay: 28 }, points: 10 },
  { title: 'Kühlschrank putzen', emoji: '🧊', cat: 'kueche', freq: { type: 'monthly', every: 1 }, points: 20 },
];

// ---------- Zustand ----------
const blank = () => ({ v: 1, members: [], events: [], tasks: [], done: [], rewards: [], redeemed: [], sent: {}, settings: { me: 'all', theme: 'auto' } });
let S = load();
const ui = { tab: 'heute', who: S.settings.me, calMode: 'monat', calMonth: today().slice(0, 7), sel: today(), showDone: false, taskWho: 'all', taskMode: 'tage', openDays: new Set([today()]) };

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v) return { ...blank(), ...s, settings: { ...blank().settings, ...s.settings } }; } catch { /* leer */ }
  return blank();
}
function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* Speicher voll */ } }
function save() { saveLocal(); cloud.schedulePush(); }
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (sel, root = document) => root.querySelector(sel);
const member = (id) => S.members.find((m) => m.id === id);
const av = (m, cls = '') => m ? `<span class="av ${cls}" style="background:${m.color}" title="${esc(m.name)}">${esc(m.avatar || (m.name[0] || '?').toUpperCase())}</span>` : '';
const isParent = () => S.settings.me === 'all' || member(S.settings.me)?.role !== 'child';

function applyTheme() {
  const t = S.settings.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : S.settings.theme;
  document.documentElement.dataset.theme = t;
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

function toast(msg, ms = 3200) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg;
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}

// ---------- Gemeinsam (Supabase) ----------
const sheetOpen = () => !!document.querySelector('.sheet-bg');
const cloud = createCloud({
  getState: () => S,
  replace(colls) {
    Object.assign(S, colls);
    if (S.settings.me !== 'all' && !member(S.settings.me)) S.settings.me = 'all';
    saveLocal(); render();
  },
  remote(coll, id, data, who) {
    const arr = S[coll];
    const i = arr.findIndex((o) => o.id === id);
    if (data === null) { if (i >= 0) arr.splice(i, 1); }
    else if (i >= 0) { for (const k of Object.keys(arr[i])) delete arr[i][k]; Object.assign(arr[i], data); }
    else arr.push(data);
    saveLocal(); render();
    if (who && data) {
      const msg = remoteText(coll, data, who, i < 0);
      if (msg) { if (document.hidden) notify('Rudel', msg, `r-${id}`); else toast(msg, 4500); }
    }
  },
  status() { if ((ui.tab === 'familie' || ui.tab === 'einstellungen') && !sheetOpen()) render(); },
  pushMembers: () => (S.settings.me === 'all' || !member(S.settings.me) ? [] : [S.settings.me]),
  passwordRecovery() { openNewPassword(); },
  familyReady(st) {
    const code = sessionStorage.getItem('at-invite');
    if (st.user && !st.family && code) { sessionStorage.removeItem('at-invite'); openJoin(code === '-' ? '' : code); return; }
    if (st.family && S.members.length && (S.settings.me === 'all' || !member(S.settings.me)) && !sessionStorage.getItem('at-asked-me')) {
      sessionStorage.setItem('at-asked-me', '1'); openWhoAmI();
    }
  },
});
function remoteText(coll, d, who, isNew) {
  if (coll === 'events') return `📅 ${who} hat ${isNew ? 'einen Termin eingetragen' : 'einen Termin geändert'}: ${d.title} · ${fmtDate(d.date, true)}${d.time && !d.allDay ? ' ' + d.time : ''}`;
  if (coll === 'tasks') return `✅ ${who} hat ${isNew ? 'eine Aufgabe angelegt' : 'eine Aufgabe geändert'}: ${d.title}`;
  if (coll === 'done' && isNew) { const t = S.tasks.find((x) => x.id === d.taskId); const m = member(d.memberId); return t ? `🎉 ${m?.name || who} hat „${t.title}“ erledigt` : ''; }
  if (coll === 'members' && isNew) return `👋 ${who} hat ${d.name} zur Familie hinzugefügt`;
  if (coll === 'redeemed' && isNew) return `🎁 ${member(d.memberId)?.name || who} hat eine Belohnung eingelöst`;
  return '';
}

// ---------- Erledigen ----------
function toggleDone(taskId, periodKey, memberId) {
  const task = S.tasks.find((t) => t.id === taskId);
  if (!task) return;
  const any = task.assign.mode === 'any';
  const existing = S.done.filter((c) => c.taskId === taskId && c.period === periodKey && (any || c.memberId === memberId));
  if (existing.length) {
    S.done = S.done.filter((c) => !existing.includes(c));
  } else {
    const m = member(memberId);
    const approved = !(task.needsApproval && m?.role === 'child');
    S.done.push({ id: uid(), taskId, period: periodKey, memberId, at: new Date().toISOString(), approved, points: Number(task.points) || 0 });
    if (approved) celebrate(m, task); else toast(`${m?.name || ''}: wartet auf Bestätigung durch die Eltern ⏳`);
  }
  save(); render();
}
function celebrate(m, task) {
  const msgs = ['Super gemacht!', 'Stark!', 'Erledigt! 💪', 'Top!', 'Weiter so!'];
  toast(`✅ ${m ? m.name + ': ' : ''}${task.title} – ${msgs[Math.floor(Math.random() * msgs.length)]}${task.points ? ` +${task.points} Punkte` : ''}`);
  navigator.vibrate?.(30);
}
function approve(id, ok) {
  const c = S.done.find((x) => x.id === id);
  if (!c) return;
  if (ok) c.approved = true; else S.done = S.done.filter((x) => x !== c);
  save(); render();
}

// ---------- Erinnerungen ----------
function myMembers() {
  return S.settings.me === 'all' ? S.members.map((m) => m.id) : [S.settings.me];
}
function dueReminders(now = new Date()) {
  const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return dueRemindersFor(S, myMembers(), today(), hm).map((r) => (r.memberId ? { ...r, m: member(r.memberId) } : r));
}
async function notify(title, body, tag) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) return reg.showNotification(title, { body, tag, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: location.href } });
      return new Notification(title, { body, tag, icon: 'icon-192.png' });
    }
  } catch { /* ignorieren */ }
  toast(`${title}\n${body}`, 6000);
}
function checkReminders() {
  if (cloud.st.push) return; // der Server schickt die Erinnerungen per Push
  const list = dueReminders().filter((r) => r.ready && !S.sent[r.key]);
  if (!list.length) return;
  for (const r of list) { S.sent[r.key] = Date.now(); notify(r.title, r.body, r.key); }
  // alte Einträge aufräumen (älter als 40 Tage)
  const cutoff = Date.now() - 40 * 864e5;
  for (const k of Object.keys(S.sent)) if (S.sent[k] < cutoff) delete S.sent[k];
  save();
}

// ---------- Ansichten ----------
const views = { heute: viewHeute, kalender: viewKalender, aufgaben: viewAufgaben, familie: viewFamilie, einstellungen: viewEinstellungen };
let dragging = null, renderLater = false;
function render() {
  if (dragging) { renderLater = true; return; }
  applyTheme();
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === ui.tab));
  const [t, sub, html] = views[ui.tab]();
  $('#title').textContent = t;
  $('#subtitle').textContent = sub;
  $('#view').innerHTML = html;
}

function greeting() {
  const h = new Date().getHours();
  return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
}

function whoChips(current, act) {
  if (S.members.length < 2) return '';
  return `<div class="chips">
    <button class="chip ${current === 'all' ? 'on' : ''}" data-act="${act}" data-id="all">👨‍👩‍👧‍👦 Alle</button>
    ${S.members.map((m) => `<button class="chip ${current === m.id ? 'on' : ''}" data-act="${act}" data-id="${m.id}">${av(m, 'sm')} ${esc(m.name)}</button>`).join('')}
  </div>`;
}

function viewHeute() {
  const d = today();
  const me = member(S.settings.me);
  const sub = `${WD_LONG[weekday(d)]}, ${Number(d.slice(8))}. ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
  if (!S.members.length) {
    return ['Rudel', sub, `<div class="hero"><img src="icon.svg" alt=""><h3>Willkommen im Rudel!</h3>
      <p class="muted">Termine eintragen, Aufgaben verteilen und jeden Tag erinnert werden – für die ganze Familie.</p></div>
      <button class="btn full" data-act="setup">Los geht's – Namen eingeben</button>
      <p></p><button class="btn sec full" data-act="have-code">Ich habe einen Einladungscode</button>
      <p></p><button class="btn sec full" data-act="demo">Mit Beispiel-Familie ausprobieren</button>`];
  }
  const who = ui.who;
  const show = (ids) => who === 'all' || ids.includes(who);

  let insts = instancesOn(S, d).filter((i) => show(i.members));
  const relevantDone = (i) => (who === 'all' ? i.allDone : i.status[who] === 'done');
  const open = insts.filter((i) => !relevantDone(i)).sort((a, b) => a.daysLeft - b.daysLeft || (b.task.priority === 'high') - (a.task.priority === 'high'));
  const done = insts.filter(relevantDone);
  const overdueOrToday = open.filter((i) => i.daysLeft <= 0);
  const later = open.filter((i) => i.daysLeft > 0);

  const evToday = eventsOn(S, d).filter((e) => show(e.who || []) || !(e.who || []).length);
  const evTomorrow = eventsOn(S, addDays(d, 1)).filter((e) => show(e.who || []) || !(e.who || []).length);

  // Erinnerungs-Banner wie die tägliche Nachricht
  const rem = dueReminders().filter((r) => r.inst && (who === 'all' || r.m.id === who));
  const banner = rem.length ? `<div class="banner"><b>🔔 ${rem.length === 1 ? 'Eine Erinnerung' : `${rem.length} Erinnerungen`} für heute</b>
    <ul>${rem.slice(0, 5).map((r) => `<li>${esc(r.body)}</li>`).join('')}</ul>${rem.length > 5 ? `<div class="small">… und ${rem.length - 5} weitere</div>` : ''}
    ${!cloud.st.push && 'Notification' in window && Notification.permission !== 'denied' && (cloud.st.family || Notification.permission === 'default') ? '<button data-act="perm">🔔 Erinnerungen aufs Handy schicken</button>' : ''}</div>` : '';

  // Fortschritt pro Person
  const prog = S.members.filter((m) => who === 'all' || m.id === who).map((m) => {
    const mine = insts.filter((i) => i.members.includes(m.id) && (i.daysLeft <= 0 || i.status[m.id] !== 'open'));
    const all = insts.filter((i) => i.members.includes(m.id));
    const n = all.filter((i) => i.status[m.id] === 'done').length;
    const p = all.length ? Math.round((n / all.length) * 100) : 100;
    void mine;
    return `<div class="card row">${av(m)}<div class="grow"><b>${esc(m.name)}</b><div class="small muted">${n} von ${all.length} erledigt</div></div><div class="ring" style="--p:${p}" data-t="${p}%"></div></div>`;
  }).join('');

  const pendings = isParent() ? S.done.filter((c) => !c.approved) : [];

  return [`${greeting()}${me ? ', ' + me.name : ''}`, sub, `
    ${whoChips(who, 'who')}
    ${banner}
    ${pendings.length ? `<h2>⏳ Bestätigen <span class="count">${pendings.length}</span></h2><div class="list">${pendings.map(pendingCard).join('')}</div>` : ''}
    <h2>📅 Termine heute <span class="count">${evToday.length || ''}</span></h2>
    <div class="list">${evToday.length ? evToday.map(eventCard).join('') : '<div class="card empty">Heute keine Termine</div>'}</div>
    ${evTomorrow.length ? `<h2>Morgen</h2><div class="list">${evTomorrow.map(eventCard).join('')}</div>` : ''}
    ${overdueOrToday.length ? `<h2>🔥 Heute fällig <span class="count">${overdueOrToday.length}</span></h2><div class="list">${overdueOrToday.map((i) => taskCard(i, who)).join('')}</div>` : ''}
    <h2>✅ Aufgaben <span class="count">${later.length || ''}</span></h2>
    <div class="list">${later.length ? later.map((i) => taskCard(i, who)).join('') : (open.length ? '' : `<div class="card empty">${insts.length ? 'Alles erledigt! 🎉' : 'Noch keine Aufgaben. Tippe auf + und wähle „Aufgabe“.'}</div>`)}</div>
    ${done.length ? `<h2><button class="chip" data-act="toggle-done">${ui.showDone ? '▾' : '▸'} Erledigt (${done.length})</button></h2>${ui.showDone ? `<div class="list">${done.map((i) => taskCard(i, who)).join('')}</div>` : ''}` : ''}
    <h2>📊 Fortschritt</h2><div class="list">${prog}</div>
  `];
}

function taskCard(inst, who = 'all') {
  const t = inst.task;
  const u = urgency(inst);
  const pill = inst.length <= 1 && inst.daysLeft === 0 ? 'Heute' : inst.daysLeft < 0 ? `${-inst.daysLeft} T. überfällig` : inst.daysLeft === 0 ? 'Letzter Tag' : inst.daysLeft === 1 ? 'Noch 1 Tag' : `Noch ${inst.daysLeft} Tage`;
  const totalDays = Math.max(1, diffDays(inst.period.start, inst.period.deadline) + 1);
  const passed = Math.min(totalDays, diffDays(inst.period.start, today()) + 1);
  const barColor = ['var(--ok)', 'var(--warn)', '#F97316', 'var(--bad)'][u];
  const members = inst.members.filter((m) => who === 'all' || m === who || t.assign.mode === 'any');
  const ticks = members.map((mid) => {
    const m = member(mid); if (!m) return '';
    const st = inst.status[mid];
    const s = streak(S, t, mid, today());
    return `<button class="tick ${st}" data-act="tick" data-task="${t.id}" data-period="${inst.period.key}" data-member="${mid}">
      <span class="box">${st === 'done' ? '✓' : st === 'pending' ? '⏳' : ''}</span>${av(m, 'sm')} ${esc(m.name)}${s > 1 ? ` <span title="Serie">🔥${s}</span>` : ''}</button>`;
  }).join('');
  const mode = t.assign.mode === 'any' ? ' · einer reicht' : t.assign.mode === 'rotate' ? ' · abwechselnd' : '';
  return `<div class="card task ${inst.allDone ? 'alldone' : ''}">
    <div class="row"><div class="emoji">${esc(t.emoji || '📌')}</div>
      <div class="grow"><div class="title ellipsis">${t.priority === 'high' ? '❗ ' : ''}${esc(t.title)}</div>
      <div class="small muted ellipsis">${esc(freqLabel(t.freq))}${mode}${t.points ? ` · ⭐ ${t.points}` : ''}</div></div>
      <span class="pill u${inst.allDone ? 0 : u}">${inst.allDone ? 'Erledigt' : pill}</span></div>
    ${t.checklist?.length ? `<ul class="checklist">${t.checklist.map((c) => `<li>• ${esc(c)}</li>`).join('')}</ul>` : ''}
    ${t.notes ? `<div class="small muted" style="margin:6px 0 0 50px">${esc(t.notes)}</div>` : ''}
    <div class="who">${ticks || '<span class="small muted">Niemand zugeteilt</span>'}</div>
    ${totalDays > 1 && !inst.allDone ? `<div class="bar"><i style="width:${(passed / totalDays) * 100}%;background:${barColor}"></i></div>` : ''}
  </div>`;
}

function pendingCard(c) {
  const t = S.tasks.find((x) => x.id === c.taskId); const m = member(c.memberId);
  if (!t || !m) return '';
  return `<div class="card row">${av(m)}<div class="grow"><b>${esc(m.name)}</b>: ${esc(t.title)}<div class="small muted">${new Date(c.at).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</div></div>
    <button class="btn sec" data-act="reject" data-id="${c.id}">✕</button><button class="btn" data-act="approve" data-id="${c.id}">✓</button></div>`;
}

function eventCard(e) {
  const ms = (e.who || []).map(member).filter(Boolean);
  const color = ms[0]?.color || 'var(--brand)';
  return `<div class="card event row" style="border-left-color:${color}" data-act="event-edit" data-id="${e.id}">
    <div class="time">${e.allDay || !e.time ? '<span class="small">ganzt.</span>' : esc(e.time)}</div>
    <div class="grow"><div class="ellipsis"><b>${esc(e.title)}</b></div>
      <div class="small muted ellipsis">${e.endTime && !e.allDay ? `bis ${esc(e.endTime)} · ` : ''}${e.location ? '📍 ' + esc(e.location) : ''}${e.repeat && e.repeat !== 'none' ? ' 🔁' : ''}${e.remindMin != null && e.remindMin !== '' ? ' 🔔' : ''}</div></div>
    <div class="row" style="gap:-6px">${ms.map((m) => av(m, 'sm')).join('')}</div></div>`;
}

function deadlineTasksOn(d) {
  // Nur Aufgaben, bei denen „Im Kalender anzeigen“ an ist, am Fälligkeitstag zeigen
  return S.tasks.filter((t) => !t.paused && t.inCal).map((t) => {
    const p = periodOf(t, d);
    return p && p.deadline === d ? { t, p } : null;
  }).filter(Boolean);
}

function dayItems(d) {
  const evs = eventsOn(S, d);
  const tks = deadlineTasksOn(d);
  return `${evs.map(eventCard).join('')}${tks.map(({ t, p }) => {
    const ms = responsible(t, p).map(member).filter(Boolean);
    const allDone = ms.length && ms.every((m) => memberStatus(S.done, t, p, m.id) === 'done');
    return `<div class="card row"><div style="font-size:22px;width:52px;text-align:center">${esc(t.emoji || '📌')}</div><div class="grow"><b>${esc(t.title)}</b><div class="small muted">Fällig · ${esc(freqLabel(t.freq))}</div></div>${allDone ? '<span class="pill u0">✓</span>' : ''}${ms.map((m) => av(m, 'sm')).join('')}</div>`;
  }).join('')}` || '<div class="card empty">Nichts geplant</div>';
}

function viewKalender() {
  const seg = `<div class="seg">${[['monat', 'Monat'], ['woche', 'Woche'], ['liste', 'Liste']].map(([k, l]) => `<button class="${ui.calMode === k ? 'on' : ''}" data-act="calmode" data-id="${k}">${l}</button>`).join('')}</div>`;
  const t = today();
  if (ui.calMode === 'monat') {
    const [y, m] = ui.calMonth.split('-').map(Number);
    const first = `${y}-${pad(m)}-01`;
    const startOff = weekday(first);
    const days = lastDayOfMonth(y, m - 1);
    const cells = [];
    const gridStart = addDays(first, -startOff);
    const total = Math.ceil((startOff + days) / 7) * 7;
    for (let i = 0; i < total; i++) {
      const d = addDays(gridStart, i);
      const evs = eventsOn(S, d);
      const tks = deadlineTasksOn(d);
      const dots = [...evs.slice(0, 4).map((e) => `<i style="background:${member(e.who?.[0])?.color || 'var(--brand)'}"></i>`), ...tks.slice(0, 2).map(({ t: tk, p }) => `<i class="sq" style="background:${member(responsible(tk, p)[0])?.color || 'var(--muted)'}"></i>`)].join('');
      cells.push(`<button class="day ${d.slice(0, 7) !== ui.calMonth ? 'other' : ''} ${d === t ? 'today' : ''} ${d === ui.sel ? 'sel' : ''}" data-act="sel" data-id="${d}"><span class="n">${Number(d.slice(8))}</span><span class="dots">${dots}</span></button>`);
    }
    return ['Kalender', '', `${seg}
      <div class="calhead"><button class="iconbtn" data-act="month" data-id="-1">‹</button><b>${MONTHS[m - 1]} ${y}</b><button class="iconbtn" data-act="month" data-id="1">›</button></div>
      <div class="grid">${WD.map((w) => `<div class="wd">${w}</div>`).join('')}${cells.join('')}</div>
      <div class="row" style="justify-content:space-between"><h2>${fmtDate(ui.sel, true)}</h2>${ui.sel !== t ? '<button class="chip" data-act="sel" data-id="' + t + '">Heute</button>' : ''}</div>
      <div class="list">${dayItems(ui.sel)}</div>`];
  }
  if (ui.calMode === 'woche') {
    const mon = addDays(ui.sel, -weekday(ui.sel));
    const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
    return ['Kalender', '', `${seg}
      <div class="calhead"><button class="iconbtn" data-act="week" data-id="-7">‹</button><b>${fmtDate(mon)} – ${fmtDate(days[6])}</b><button class="iconbtn" data-act="week" data-id="7">›</button></div>
      ${days.map((d) => `<h2 style="${d === t ? 'color:var(--bad)' : ''}">${WD_LONG[weekday(d)]} <span class="count">${fmtDate(d)}</span></h2><div class="list">${dayItems(d)}</div>`).join('')}`];
  }
  // Liste: nächste 30 Tage
  const out = [];
  for (let i = 0; i < 30; i++) {
    const d = addDays(t, i);
    if (!eventsOn(S, d).length && !deadlineTasksOn(d).length) continue;
    out.push(`<h2>${i === 0 ? 'Heute' : i === 1 ? 'Morgen' : WD_LONG[weekday(d)]} <span class="count">${fmtDate(d)}</span></h2><div class="list">${dayItems(d)}</div>`);
  }
  return ['Kalender', 'Die nächsten 30 Tage', `${seg}${out.join('') || '<div class="card empty" style="margin-top:12px">Keine Termine in den nächsten 30 Tagen</div>'}`];
}

function viewAufgaben() {
  const who = ui.taskWho;
  const seg = `<div class="seg">${[['tage', 'Nach Tagen'], ['alle', 'Alle Aufgaben']].map(([k, l]) => `<button class="${ui.taskMode === k ? 'on' : ''}" data-act="taskmode" data-id="${k}">${l}</button>`).join('')}</div>`;
  if (ui.taskMode !== 'alle') return ['Aufgaben', 'Diese Woche · tippe auf einen Tag', `${whoChips(who, 'taskwho')}${seg}${taskDays(who)}`];
  const list = S.tasks.filter((t) => who === 'all' || t.assign.ids.includes(who));
  const groups = {};
  for (const t of list) (groups[t.cat || 'sonstiges'] ||= []).push(t);
  const html = Object.entries(groups).map(([c, ts]) => `<h2>${CATS[c] || c}</h2><div class="list">${ts.map((t) => {
    const ms = t.assign.ids.map(member).filter(Boolean);
    const p = periodOf(t, today());
    const now = p ? responsible(t, p).map(member).filter(Boolean) : [];
    return `<div class="card row task" data-act="task-edit" data-id="${t.id}" style="${t.paused ? 'opacity:.5' : ''}">
      <div class="emoji">${esc(t.emoji || '📌')}</div>
      <div class="grow"><div class="title ellipsis">${esc(t.title)}${t.paused ? ' (pausiert)' : ''}</div>
      <div class="small muted ellipsis">${esc(freqLabel(t.freq))} · ${t.assign.mode === 'rotate' ? `abwechselnd, jetzt: ${now.map((m) => esc(m.name)).join('')}` : t.assign.mode === 'any' ? 'einer reicht' : 'jeder'}${t.remind?.on !== false ? ` · 🔔 ${esc(t.remind?.time || '17:00')}` : ''}</div></div>
      <div class="row" style="gap:2px">${ms.map((m) => av(m, 'sm')).join('')}</div></div>`;
  }).join('')}</div>`).join('');
  return ['Aufgaben', `${S.tasks.length} Aufgaben`, `${whoChips(who, 'taskwho')}${seg}${html || '<div class="card empty" style="margin-top:10px">Noch keine Aufgaben. Tippe auf <b>+</b>.</div>'}`];
}

// Aufgaben nach Tagen: Heute (alles, was gerade offen ist) und die nächsten Tage (was dann fällig wird)
function taskDays(who) {
  // Immer die ganze Woche Montag bis Sonntag, damit man sieht, was schon gemacht wurde
  const t = today();
  const mon = addDays(t, -weekday(t));
  const key = (x) => x.task.id + '|' + x.period.key;
  const isDone = (x) => (who === 'all' || x.task.assign.mode === 'any' ? x.allDone : x.status[who] === 'done');
  const localDay = (iso) => { const z = new Date(iso); return `${z.getFullYear()}-${pad(z.getMonth() + 1)}-${pad(z.getDate())}`; };
  const doneOn = (x) => S.done.filter((c) => c.taskId === x.task.id && c.period === x.period.key && (who === 'all' || x.task.assign.mode === 'any' || c.memberId === who))
    .map((c) => localDay(c.at)).sort().pop();
  const mine = (d) => instancesOn(S, d).filter((x) => who === 'all' || x.members.includes(who));
  // Heute: alles, was gerade läuft. Was diese Woche schon an einem früheren Tag erledigt wurde, steht an dem Tag.
  const byDay = {};
  const seen = new Set();
  for (const x of mine(t)) {
    seen.add(key(x));
    const od = isDone(x) ? doneOn(x) : null;
    const day = od && od >= mon && od < t ? od : t;
    (byDay[day] ||= []).push(x);
  }
  const out = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(mon, i);
    const rel = diffDays(t, d);
    let insts = byDay[d] || [];
    if (d !== t) insts = [...insts, ...mine(d).filter((x) => x.period.deadline === d && !seen.has(key(x)))];
    const kind = rel < 0 ? 'past' : rel === 0 ? 'today' : 'future';
    const open = insts.filter((x) => !isDone(x)).sort((a, b) => (a.task.order ?? 1e9) - (b.task.order ?? 1e9) || a.daysLeft - b.daysLeft || (b.task.priority === 'high') - (a.task.priority === 'high'));
    const done = insts.filter(isDone).sort((a, b) => (a.task.order ?? 1e9) - (b.task.order ?? 1e9));
    const isOpen = ui.openDays.has(d);
    const name = rel === 0 ? 'Heute' : rel === 1 ? 'Morgen' : rel === -1 ? 'Gestern' : WD_LONG[weekday(d)];
    const badge = open.length
      ? (kind === 'past' ? `<span class="pill u3">${open.length} nicht gemacht</span>` : `<span class="pill ${kind === 'today' ? 'u2' : 'u1'}">${open.length} offen</span>`)
      : insts.length ? `<span class="pill u0">${kind === 'past' ? `${done.length} erledigt ✓` : 'alles erledigt ✓'}</span>` : '<span class="small muted">frei</span>';
    out.push(`<div class="daybox ${isOpen ? 'open' : ''} ${kind === 'today' ? 'today' : ''} ${kind === 'past' ? 'past' : ''}">
      <button class="dayhead" data-act="day" data-id="${d}"><span class="arrow">›</span><b>${name}</b><span class="small muted">${WD[weekday(d)]}, ${fmtDate(d)}</span><span class="grow"></span>${badge}</button>
      ${isOpen ? `<div class="daybody">${[...open, ...done].map((x) => taskRow(x, who, isDone(x), kind)).join('') || '<div class="small muted" style="padding:6px 4px">Nichts für diesen Tag.</div>'}
        ${kind === 'past' ? '' : `<button class="addday" data-act="day-add" data-id="${d}">+ Aufgabe für ${rel === 0 ? 'heute' : rel === 1 ? 'morgen' : name} hinzufügen</button>`}</div>` : ''}
    </div>`);
  }
  return `<div class="days">${out.join('')}</div>`;
}

function taskRow(inst, who, done, kind = 'today') {
  const t = inst.task;
  const u = urgency(inst);
  let ms = t.assign.mode === 'any' ? [] : inst.members.filter((m) => who === 'all' || m === who);
  const checks = t.assign.mode === 'any' || ms.length <= 1
    ? (() => {
      const mid = t.assign.mode === 'any' ? (inst.members.includes(S.settings.me) ? S.settings.me : (who !== 'all' && inst.members.includes(who) ? who : inst.members[0])) : ms[0];
      const st = t.assign.mode === 'any' ? (inst.allDone ? 'done' : 'open') : inst.status[mid];
      return mid ? `<button class="ck big ${st}" aria-label="Abhaken" data-act="tick" data-task="${t.id}" data-period="${inst.period.key}" data-member="${mid}">${st === 'done' ? '✓' : st === 'pending' ? '⏳' : ''}</button>` : '';
    })()
    : ms.map((mid) => {
      const m = member(mid); if (!m) return '';
      const st = inst.status[mid];
      return `<button class="ck ${st}" style="--c:${m.color}" aria-label="${esc(m.name)} abhaken" data-act="tick" data-task="${t.id}" data-period="${inst.period.key}" data-member="${mid}">${st === 'done' ? '✓' : st === 'pending' ? '⏳' : esc((m.avatar || m.name[0] || '?'))}</button>`;
    }).join('');
  const when = done ? 'Erledigt' : kind === 'past' ? 'Nicht gemacht' : kind === 'future' ? (t.freq.type === 'once' ? 'Fällig' : freqLabel(t.freq)) : inst.daysLeft < 0 ? `${-inst.daysLeft} T. überfällig` : inst.daysLeft === 0 ? (inst.length > 1 ? 'Letzter Tag' : 'Heute') : inst.daysLeft === 1 ? 'Noch 1 Tag' : `Noch ${inst.daysLeft} Tage`;
  const names = inst.members.map(member).filter(Boolean).map((m) => esc(m.name)).join(', ');
  return `<div class="card row trow ${done ? 'alldone' : 'drag'}" data-act="task-edit" data-id="${t.id}">
    <div class="emoji">${esc(t.emoji || '📌')}</div>
    <div class="grow"><div class="title ellipsis">${t.priority === 'high' ? '❗ ' : ''}${esc(t.title)}</div>
      <div class="small ellipsis"><span class="${done ? 'muted' : 'tu' + u}">${when}</span><span class="muted">${names && S.members.length > 1 ? ' · ' + names : ''}</span></div></div>
    <div class="checks">${checks}</div></div>`;
}

function viewFamilie() {
  const rows = S.members.map((m) => {
    const p = pointsOf(S, m.id);
    const week = weekStats(m.id);
    return { m, p, week };
  });
  const ranked = [...rows].sort((a, b) => b.week.done - a.week.done || b.p.earned - a.p.earned);
  const medal = ['🥇', '🥈', '🥉'];
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  return ['Familie', `${S.members.length} ${S.members.length === 1 ? 'Person' : 'Personen'}`, `
    ${cloudCard()}
    <div class="list">${rows.map(({ m, p, week }) => `<div class="card row member" data-act="member-edit" data-id="${m.id}">${av(m, 'lg')}
      <div class="grow"><b>${esc(m.name)}</b> <span class="small muted">${m.role === 'child' ? 'Kind' : 'Elternteil'}</span>
      <div class="stats"><span>⭐ ${p.balance} Punkte</span><span>🏅 Level ${p.level}</span><span>✅ ${week.done}/${week.total} diese Woche</span></div></div></div>`).join('')}</div>
    <div class="hint" style="margin:2px 6px 10px">Tippe auf eine Person, um Namen, Farbe oder Bild zu ändern.</div>
    <button class="btn sec full" data-act="member-new">+ Person hinzufügen</button>

    ${S.members.length > 1 ? `<h2>🏆 Rangliste der Woche</h2><div class="card">${ranked.map(({ m, week }, i) => `<div class="row" style="padding:6px 0"><span class="rank">${medal[i] || i + 1}</span>${av(m, 'sm')}<span class="grow">${esc(m.name)}</span><b>${week.done}</b><span class="small muted">erledigt</span></div>`).join('')}</div>` : ''}

    <h2>🎁 Belohnungen</h2>
    <div class="list">${S.rewards.map((r) => `<div class="card row"><span style="font-size:26px">${esc(r.emoji || '🎁')}</span><div class="grow"><b>${esc(r.title)}</b><div class="small muted">${r.cost} Punkte</div></div>
      <button class="btn sec" data-act="redeem" data-id="${r.id}">Einlösen</button><button class="btn bad" data-act="reward-del" data-id="${r.id}">✕</button></div>`).join('') || '<div class="card empty">Lege Belohnungen an, z. B. „30 Min. Tablet“ für 50 Punkte.</div>'}</div>
    <button class="btn sec full" data-act="reward-new">+ Belohnung anlegen</button>

  `];
}

function viewEinstellungen() {
  const meOpts = `<option value="all" ${S.settings.me === 'all' ? 'selected' : ''}>Alle (Familien-Tablet)</option>${S.members.map((m) => `<option value="${m.id}" ${S.settings.me === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}`;
  return ['Einstellungen', '', `
    <div class="card">
      ${member(S.settings.me) ? `<div class="setting"><div><b>Mein Name</b><div class="small muted">${esc(member(S.settings.me).name)}</div></div><button class="btn sec" data-act="my-name">Ändern</button></div>` : ''}
      <div class="setting"><div><b>Dieses Gerät gehört</b><div class="small muted">Erinnerungen kommen für diese Person</div></div><select id="set-me" style="border:0;background:none;text-align:right">${meOpts}</select></div>
      ${notifyRow()}
      <div class="setting"><b>Design</b><select id="set-theme" style="border:0;background:none">${[['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([k, l]) => `<option value="${k}" ${S.settings.theme === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="setting"><div><b>Termine exportieren</b><div class="small muted">.ics für Google, Apple, Outlook</div></div><button class="btn sec" data-act="ics">Export</button></div>
      <div class="setting"><div><b>Datensicherung</b><div class="small muted">Auf ein anderes Gerät übertragen</div></div><div class="row"><button class="btn sec" data-act="backup">Sichern</button><button class="btn sec" data-act="restore">Laden</button></div></div>
      <div class="setting"><div><b>Alles löschen</b>${cloud.st.family ? '<div class="small muted">Für die ganze Familie!</div>' : ''}</div><button class="btn bad" data-act="reset">Löschen</button></div>
    </div>
    <p class="small muted" style="text-align:center;margin-top:18px">Rudel · ${cloud.st.family ? 'Gemeinsamer Stand über Supabase' : 'Daten bleiben auf diesem Gerät'} · <a href="ANALYSE.md" style="color:inherit">Analyse der 30 Apps</a></p>
  `];
}

const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function notifyRow() {
  const c = cloud.st;
  if (isIOS && !standalone()) return `<div class="setting"><div><b>Mitteilungen</b><div class="small muted">Auf dem iPhone zuerst in Safari: Teilen <b>⎋</b> → „Zum Home-Bildschirm“. Dann die App von dort öffnen und hier einschalten.</div></div></div>`;
  if (c.push) return `<div class="setting"><div><b>Push-Erinnerungen</b><div class="small muted">An ✓ – kommen zur eingestellten Uhrzeit, auch wenn die App geschlossen ist</div></div><div class="row"><button class="btn sec" data-act="push-test">Testen</button><button class="btn bad" data-act="push-off">Aus</button></div></div>`;
  if (c.family) return `<div class="setting"><div><b>Push-Erinnerungen</b><div class="small muted">Erinnerungen aufs Handy, auch wenn die App zu ist</div></div><button class="btn" data-act="push-on">Einschalten</button></div>`;
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  return `<div class="setting"><div><b>Mitteilungen</b><div class="small muted">${perm === 'granted' ? 'Erlaubt ✓ (nur solange die App offen ist – für Push bei geschlossener App: unter Familie anmelden)' : perm === 'denied' ? 'Blockiert – in den Browser-Einstellungen erlauben' : 'Nur solange die App offen ist. Für Push bei geschlossener App: unter Familie anmelden.'}</div></div>
    ${perm === 'granted' ? '<button class="btn sec" data-act="test-notify">Testen</button>' : perm === 'default' ? '<button class="btn" data-act="perm">Erlauben</button>' : ''}</div>`;
}

function cloudCard() {
  const c = cloud.st;
  if (!c.enabled) return '';
  if (!c.user) return `<div class="card"><b>☁️ Gemeinsam nutzen</b><p class="small muted" style="margin:4px 0 12px">Melde dich an, dann sieht deine Familie jeden Termin und jede Aufgabe sofort auf ihrem Handy – und du ihre.</p>
    <button class="btn full" data-act="account">Anmelden oder Konto erstellen</button></div>`;
  if (!c.family) return `<div class="card"><b>☁️ Gemeinsam nutzen</b><p class="small muted" style="margin:4px 0 12px">Angemeldet als ${esc(c.user.email)}. Gründe eure Familie oder tritt mit dem Code deines Partners bei.</p>
    <button class="btn full" data-act="family-new">Familie gründen</button><p></p><button class="btn sec full" data-act="family-join">Mit Code beitreten</button>
    <button class="linkbtn" data-act="logout">Abmelden</button></div>`;
  const live = c.error ? `<span class="live err"><i></i>Fehler: ${esc(c.error)}</span>` : c.live ? '<span class="live on"><i></i>Live verbunden</span>' : '<span class="live"><i></i>Verbinde …</span>';
  return `<div class="card"><div class="row"><b class="grow">☁️ ${esc(c.family.name)}</b>${live}</div>
    <div class="small muted" style="margin-top:6px">Einladungscode für deine Familie:</div>
    <div class="code">${esc(c.family.code)}</div>
    <button class="btn full" data-act="invite">Einladung schicken</button>
    <div class="small muted" style="margin-top:12px">Verbundene Konten: ${c.people.map((p) => esc(p.name || '?')).join(', ')}</div>
    <div class="row" style="justify-content:space-between"><button class="linkbtn" data-act="logout">Abmelden</button><button class="linkbtn" style="color:var(--bad)" data-act="family-leave">Familie verlassen</button></div></div>`;
}

function formErr(f, msg) { const el = $('.err', f); if (el) el.textContent = msg || ''; }
async function busy(btn, fn) {
  const t = btn.textContent; btn.disabled = true; btn.textContent = 'Bitte warten …';
  try { await fn(); } finally { btn.disabled = false; btn.textContent = t; }
}

function openAccount(mode = 'register') {
  const s = openSheet({ title: mode === 'register' ? 'Konto erstellen' : 'Anmelden', body: `
    <div class="seg" style="margin-bottom:14px"><button type="button" data-m="register" class="${mode === 'register' ? 'on' : ''}">Neu hier</button><button type="button" data-m="login" class="${mode === 'login' ? 'on' : ''}">Ich habe ein Konto</button></div>
    <div class="field">${mode === 'register' ? '<label>Dein Name<input name="name" autocomplete="given-name" placeholder="z. B. Jonas"></label>' : ''}
      <label>E-Mail<input name="email" type="email" autocomplete="email" inputmode="email" placeholder="name@beispiel.de" style="text-align:right;border:0;background:none;outline:none"></label>
      <label>Passwort<input name="pw" type="password" autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}" placeholder="mind. 6 Zeichen" style="text-align:right;border:0;background:none;outline:none"></label></div>
    <div class="err"></div>
    <button class="btn full" type="submit" data-go>${mode === 'register' ? 'Konto erstellen' : 'Anmelden'}</button>
    ${mode === 'login' ? '<button type="button" class="linkbtn" data-forgot>Passwort vergessen?</button>' : ''}` });
  const f = s.form;
  s.wrap.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { s.close(); openAccount(b.dataset.m); }));
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); e.stopImmediatePropagation();
    const email = f.email.value.trim(), pw = f.pw.value;
    if (!email || !pw) return formErr(f, 'Bitte E-Mail und Passwort eingeben');
    await busy($('[data-go]', f), async () => {
      try {
        if (mode === 'register') {
          const name = f.name.value.trim();
          if (!name) return formErr(f, 'Bitte deinen Namen eingeben');
          const r = await cloud.signUp(name, email, pw);
          s.close();
          toast(r.needsConfirm ? '📧 Fast fertig: Bitte den Link in der E-Mail antippen, dann anmelden.' : `Willkommen, ${name}!`, 7000);
        } else {
          await cloud.signIn(email, pw);
          s.close(); ui.tab = 'familie'; render(); toast('Angemeldet ✓');
        }
      } catch (err) { formErr(f, err.message); }
    });
  }, true);
  $('[data-forgot]', f)?.addEventListener('click', async () => {
    const email = f.email.value.trim();
    if (!email) return formErr(f, 'Bitte zuerst die E-Mail eingeben');
    try { await cloud.resetPassword(email); toast('📧 Link zum Zurücksetzen ist unterwegs', 6000); } catch (err) { formErr(f, err.message); }
  });
}

function openNewPassword() {
  const s = openSheet({ title: 'Neues Passwort', body: `<div class="field"><label>Neues Passwort<input name="pw" type="password" autocomplete="new-password" style="text-align:right;border:0;background:none;outline:none"></label></div><div class="err"></div><button class="btn full" type="submit">Speichern</button>` });
  s.form.addEventListener('submit', async (e) => {
    e.preventDefault(); e.stopImmediatePropagation();
    try { await cloud.setPassword(s.form.pw.value); s.close(); toast('Passwort geändert ✓'); } catch (err) { formErr(s.form, err.message); }
  }, true);
}

function openFamilyNew() {
  const s = openSheet({ title: 'Familie gründen', body: `<div class="field"><input name="name" class="big" placeholder="z. B. Familie Müller" value="Familie"></div>
    ${S.members.length || S.tasks.length || S.events.length ? '<div class="hint">Deine bisherigen Personen, Termine und Aufgaben werden übernommen.</div>' : ''}
    <div class="err"></div><button class="btn full" type="submit" data-go>Gründen</button>` });
  s.form.addEventListener('submit', async (e) => {
    e.preventDefault(); e.stopImmediatePropagation();
    const name = s.form.name.value.trim();
    if (!name) return formErr(s.form, 'Bitte einen Namen eingeben');
    await busy($('[data-go]', s.form), async () => {
      try { await cloud.createFamily(name); s.close(); toast('🏠 Familie gegründet – jetzt Einladung schicken!', 5000); render(); } catch (err) { formErr(s.form, err.message); }
    });
  }, true);
}

function openJoin(code = '') {
  if (!cloud.st.user) { sessionStorage.setItem('at-invite', code || '-'); return openAccount('register'); }
  const hasLocal = S.members.length || S.tasks.length || S.events.length;
  const s = openSheet({ title: 'Familie beitreten', body: `<div class="field"><input name="code" class="big" placeholder="Code, z. B. K7M2QX" value="${esc(code)}" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase;letter-spacing:4px;text-align:center"></div>
    ${hasLocal ? `<div class="field"><label><span>Meine bisherigen Einträge mitnehmen<br><span class="small muted">Aus: nur die Daten der Familie</span></span>${sw('keep', false)}</label></div>` : ''}
    <div class="err"></div><button class="btn full" type="submit" data-go>Beitreten</button>` });
  s.form.addEventListener('submit', async (e) => {
    e.preventDefault(); e.stopImmediatePropagation();
    const c = s.form.code.value.trim().toUpperCase();
    if (c.length < 4) return formErr(s.form, 'Bitte den Code eingeben');
    await busy($('[data-go]', s.form), async () => {
      try { await cloud.joinFamily(c, !!s.form.keep?.checked); s.close(); toast(`🎉 Willkommen in „${cloud.st.family?.name}“`, 5000); } catch (err) { formErr(s.form, err.message); }
    });
  }, true);
}

function openWhoAmI() {
  const s = openSheet({ title: 'Wer bist du?', body: `<div class="hint" style="margin-top:6px">Dann kommen die Erinnerungen auf diesem Handy für dich.</div><div class="list">${S.members.map((m) => `<button type="button" class="card row" style="width:100%;border:0;text-align:left" data-m="${m.id}">${av(m)}<b class="grow">${esc(m.name)}</b></button>`).join('')}
    <button type="button" class="card row" style="width:100%;border:0;text-align:left" data-m="all"><span class="av" style="background:var(--muted)">👨‍👩‍👧‍👦</span><b class="grow">Alle (Familien-Tablet)</b></button></div>` });
  s.wrap.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    S.settings.me = b.dataset.m; ui.who = b.dataset.m; saveLocal(); s.close(); render(); cloud.syncPush().catch(() => {});
    const m = member(b.dataset.m); if (m) cloud.setMyName(m.name).catch(() => {});
  }));
}

async function invite() {
  const c = cloud.st.family;
  const url = `${location.origin}${location.pathname}?einladung=${c.code}`;
  const text = `Komm in unsere Familie „${c.name}“ bei Rudel – dann sehen wir alle Termine und Aufgaben gemeinsam. Code: ${c.code}`;
  try { if (navigator.share) return await navigator.share({ title: 'Rudel', text, url }); } catch { return; }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Einladung kopiert – jetzt z. B. in WhatsApp einfügen'); } catch { toast(`Code: ${c.code}`, 8000); }
}

function weekStats(mid) {
  const mon = addDays(today(), -weekday(today()));
  let done = 0, total = 0;
  const seen = new Set();
  for (let i = 0; i <= weekday(today()); i++) {
    for (const inst of instancesOn(S, addDays(mon, i))) {
      if (!inst.members.includes(mid)) continue;
      const k = inst.task.id + inst.period.key;
      if (seen.has(k)) continue;
      seen.add(k); total++;
      if (inst.status[mid] === 'done') done++;
    }
  }
  return { done, total };
}

// ---------- Blätter (Formulare) ----------
function openSheet({ title, body, onSave, saveLabel = 'Sichern', onDelete }) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-bg';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(title)}"><header><button data-x>Abbrechen</button><b>${esc(title)}</b>${onSave ? `<button class="save" data-s>${saveLabel}</button>` : '<span style="width:70px"></span>'}</header><form class="body" novalidate>${body}${onDelete ? '<button type="button" class="btn bad full" data-del>Löschen</button>' : ''}</form></div>`;
  $('#sheets').append(wrap);
  const close = () => wrap.remove();
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-x]')) close(); });
  const form = $('form', wrap);
  const submit = () => { if (!onSave) return; if (onSave(form) !== false) { close(); save(); render(); } };
  $('[data-s]', wrap)?.addEventListener('click', submit);
  form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  $('[data-del]', wrap)?.addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Nochmal tippen zum Löschen'; return; }
    onDelete(); close(); save(); render();
  });
  return { wrap, form, close };
}

function openAdd() {
  if (!S.members.length) return openSetup();
  const s = openSheet({ title: 'Was möchtest du hinzufügen?', body: `<div class="choice">
    <button type="button" data-k="event"><span class="ic">📅</span><b>Termin</b><small>Arzt, Training, Geburtstag …</small></button>
    <button type="button" data-k="task"><span class="ic">✅</span><b>Aufgabe</b><small>Täglich, wöchentlich, monatlich – mit Erinnerung</small></button></div>` });
  s.wrap.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { s.close(); b.dataset.k === 'event' ? openEvent() : openTask(); }));
}

const memberPick = (name, selected) => `<div class="pick people">${S.members.map((m) => `<label><input type="checkbox" name="${name}" value="${m.id}" ${selected.includes(m.id) ? 'checked' : ''}><span>${av(m, 'sm')} ${esc(m.name)}</span></label>`).join('')}</div>`;
const sw = (name, on) => `<label class="switch"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span></span></label>`;

function openEvent(ev) {
  const e = ev || { title: '', date: ui.tab === 'kalender' ? ui.sel : today(), time: '', endTime: '', allDay: false, location: '', who: S.settings.me !== 'all' ? [S.settings.me] : [], repeat: 'none', remindMin: '30', notes: '' };
  const s = openSheet({
    title: ev ? 'Termin bearbeiten' : 'Neuer Termin',
    body: `
      ${ev ? '' : `<div class="field"><input name="quick" class="big" placeholder="Schnell: „Zahnarzt morgen 15 Uhr“" autocomplete="off"></div><div class="hint">Tippe einfach drauflos – Datum und Uhrzeit werden erkannt.</div>`}
      <div class="field"><input name="title" class="big" placeholder="Titel" value="${esc(e.title)}" required><label>Ort<input name="location" placeholder="optional" value="${esc(e.location)}"></label></div>
      <div class="field">
        <label>Ganztägig ${sw('allDay', e.allDay)}</label>
        <label>Datum<input type="date" name="date" value="${e.date}"></label>
        <label class="tm">Beginn<input type="time" name="time" value="${e.time || ''}"></label>
        <label class="tm">Ende<input type="time" name="endTime" value="${e.endTime || ''}"></label>
        <label>Wiederholen<select name="repeat">${[['none', 'Nie'], ['daily', 'Täglich'], ['weekly', 'Jede Woche'], ['biweekly', 'Alle 2 Wochen'], ['monthly', 'Jeden Monat'], ['yearly', 'Jedes Jahr']].map(([k, l]) => `<option value="${k}" ${e.repeat === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="until">Endet am<input type="date" name="until" value="${e.until || ''}"></label>
        <label>Erinnerung<select name="remindMin">${[['', 'Keine'], ['0', 'Zum Termin'], ['10', '10 Min. vorher'], ['30', '30 Min. vorher'], ['60', '1 Std. vorher'], ['120', '2 Std. vorher'], ['1440', '1 Tag vorher']].map(([k, l]) => `<option value="${k}" ${String(e.remindMin ?? '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      <div class="lbl">Wer ist dabei?</div><div class="field">${memberPick('who', e.who || [])}</div>
      <div class="field"><textarea name="notes" placeholder="Notizen">${esc(e.notes)}</textarea></div>`,
    onSave: (f) => {
      const fd = new FormData(f);
      const title = fd.get('title').trim();
      if (!title) { toast('Bitte einen Titel eingeben'); return false; }
      const data = { title, location: fd.get('location').trim(), allDay: fd.has('allDay'), date: fd.get('date') || today(), time: fd.get('time'), endTime: fd.get('endTime'), repeat: fd.get('repeat'), until: fd.get('until'), remindMin: fd.get('remindMin'), who: fd.getAll('who'), notes: fd.get('notes').trim() };
      if (!data.allDay && !data.time) data.allDay = true;
      if (data.remindMin === '1440' && data.time) { /* wird als Termin am Vortag nicht unterstützt → 1 Tag vorher über Abend-Erinnerung */ }
      const cur = ev && S.events.find((x) => x.id === ev.id);
      if (cur) Object.assign(cur, data); else S.events.push({ id: ev?.id || uid(), ...data });
      toast(ev ? 'Termin gespeichert' : `📅 ${title} am ${fmtDate(data.date, true)} eingetragen`);
    },
    onDelete: ev ? () => { S.events = S.events.filter((x) => x.id !== ev.id); } : null,
  });
  const f = s.form;
  const sync = () => {
    const ad = f.allDay.checked;
    f.querySelectorAll('.tm').forEach((el) => { el.style.display = ad ? 'none' : ''; });
    f.querySelector('.until').style.display = f.repeat.value === 'none' ? 'none' : '';
  };
  f.allDay.addEventListener('change', sync); f.repeat.addEventListener('change', sync); sync();
  f.quick?.addEventListener('input', () => {
    const r = parseQuick(f.quick.value);
    f.title.value = r.title;
    if (r.date) f.date.value = r.date;
    if (r.time) { f.time.value = r.time; f.allDay.checked = false; const [h, m] = r.time.split(':').map(Number); f.endTime.value = `${pad((h + 1) % 24)}:${pad(m)}`; }
    sync();
  });
  f.quick?.focus();
}

function openTask(task, preset) {
  const base = task || preset || {};
  const t = {
    title: '', emoji: '📌', cat: 'haushalt', notes: '', checklist: [], priority: 'normal', points: 10, needsApproval: false,
    freq: { type: 'weekly', every: 1, dueWeekday: 6, dueDay: '', weekdays: [], date: addDays(today(), 7) },
    assign: { mode: 'each', ids: S.settings.me !== 'all' ? [S.settings.me] : S.members.map((m) => m.id) },
    remind: { on: true, time: '17:00', daysBefore: '' }, start: today(), ...structuredClone(base),
  };
  t.freq = { every: 1, dueWeekday: 6, dueDay: '', weekdays: [], date: addDays(today(), 7), ...t.freq };
  const s = openSheet({
    title: task ? 'Aufgabe bearbeiten' : 'Neue Aufgabe',
    body: `
      ${task ? '' : `<div class="lbl">Vorlagen</div><div class="templates">${TEMPLATES.map((x, i) => `<button type="button" data-tpl="${i}">${x.emoji} ${esc(x.title)}</button>`).join('')}</div>`}
      <div class="field"><div class="line"><input name="emoji" value="${esc(t.emoji)}" style="width:44px;font-size:26px;text-align:center" maxlength="4" aria-label="Symbol"><input name="title" class="big" placeholder="Was ist zu tun?" value="${esc(t.title)}"></div>
        <label>Kategorie<select name="cat">${Object.entries(CATS).map(([k, l]) => `<option value="${k}" ${t.cat === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>

      <div class="lbl">Wie oft?</div>
      <div class="field">
        <div class="line"><div class="seg" style="flex:1;margin:8px 0">${[['once', 'Einmal'], ['daily', 'Täglich'], ['weekly', 'Wöchentl.'], ['monthly', 'Monatl.'], ['weekdays', 'Tage']].map(([k, l]) => `<button type="button" data-ft="${k}" class="${t.freq.type === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <input type="hidden" name="ftype" value="${t.freq.type}">
        <label class="f-every">Alle<span><input type="number" name="every" min="1" max="52" value="${t.freq.every}" style="width:50px"> <span class="unit"></span></span></label>
        <label class="f-weekly">Erledigen bis<select name="dueWeekday">${WD_LONG.map((w, i) => `<option value="${i}" ${Number(t.freq.dueWeekday) === i ? 'selected' : ''}>${w}</option>`).join('')}</select></label>
        <label class="f-monthly">Erledigen bis<select name="dueDay"><option value="">Monatsende</option>${Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}" ${Number(t.freq.dueDay) === i + 1 ? 'selected' : ''}>zum ${i + 1}.</option>`).join('')}</select></label>
        <div class="line f-weekdays"><div class="wdpick" style="flex:1">${WD.map((w, i) => `<label><input type="checkbox" name="wd" value="${i}" ${t.freq.weekdays.includes(i) ? 'checked' : ''}><span>${w}</span></label>`).join('')}</div></div>
        <label class="f-once">Erledigen bis<input type="date" name="onceDate" value="${t.freq.date}"></label>
        <label>Startet am<input type="date" name="start" value="${t.start}"></label>
        <label><span>Im Kalender anzeigen<br><span class="small muted">Aus: steht nur unter Aufgaben</span></span>${sw('inCal', !!t.inCal)}</label>
      </div>
      <div class="hint" id="freq-hint"></div>

      <div class="lbl">Wer muss die Aufgabe machen?</div>
      <div class="field">${memberPick('ids', t.assign.ids)}
        <div class="one-person"></div>
        <div class="radio">
          <label><input type="radio" name="mode" value="each" ${t.assign.mode === 'each' ? 'checked' : ''}><span><b>Jeder für sich</b><br><span class="small muted">Jede ausgewählte Person muss es selbst erledigen</span></span></label>
          <label><input type="radio" name="mode" value="rotate" ${t.assign.mode === 'rotate' ? 'checked' : ''}><span><b>Abwechselnd</b><br><span class="small muted">Jeden Zeitraum ist die nächste Person dran</span></span></label>
          <label><input type="radio" name="mode" value="any" ${t.assign.mode === 'any' ? 'checked' : ''}><span><b>Einer reicht</b><br><span class="small muted">Gemeinsame Aufgabe – erledigt, sobald es einer gemacht hat</span></span></label>
        </div></div>

      <div class="lbl">Erinnerung</div>
      <div class="field">
        <label><span>Tägliche Erinnerung<br><span class="small muted">„Du hast noch 5 Tage Zeit …“</span></span>${sw('remindOn', t.remind.on !== false)}</label>
        <label class="r-x">Uhrzeit<input type="time" name="remindTime" value="${t.remind.time || '17:00'}"></label>
        <label class="r-x">Erinnern<select name="daysBefore"><option value="">Jeden Tag bis erledigt</option>${[1, 2, 3, 5, 7].map((n) => `<option value="${n}" ${String(t.remind.daysBefore) === String(n) ? 'selected' : ''}>Ab ${n} ${n === 1 ? 'Tag' : 'Tagen'} vorher</option>`).join('')}<option value="0" ${String(t.remind.daysBefore) === '0' ? 'selected' : ''}>Nur am letzten Tag</option></select></label>
      </div>
      <div class="hint" id="remind-preview"></div>

      <div class="lbl">Mehr</div>
      <div class="field">
        <label>Punkte ⭐<input type="number" name="points" min="0" max="500" value="${t.points}" style="width:70px"></label>
        <label><span>Eltern bestätigen<br><span class="small muted">Bei Kindern zählt es erst nach OK</span></span>${sw('needsApproval', t.needsApproval)}</label>
        <label>Wichtig ❗${sw('high', t.priority === 'high')}</label>
        <label>Pausieren${sw('paused', t.paused)}</label>
      </div>
      <div class="field"><textarea name="checklist" placeholder="Checkliste (eine Zeile pro Schritt), z. B.&#10;Waschbecken&#10;Spiegel&#10;Boden">${esc((t.checklist || []).join('\n'))}</textarea></div>
      <div class="field"><textarea name="notes" placeholder="Notiz">${esc(t.notes)}</textarea></div>`,
    onSave: (f) => {
      const fd = new FormData(f);
      const title = fd.get('title').trim();
      const ids = fd.getAll('ids');
      if (!title) { toast('Bitte sag, was zu tun ist'); return false; }
      if (!ids.length) { toast('Bitte mindestens eine Person auswählen'); return false; }
      const type = fd.get('ftype');
      const weekdays = fd.getAll('wd').map(Number);
      if (type === 'weekdays' && !weekdays.length) { toast('Bitte mindestens einen Wochentag wählen'); return false; }
      const data = {
        title, emoji: fd.get('emoji').trim() || '📌', cat: fd.get('cat'), notes: fd.get('notes').trim(),
        checklist: fd.get('checklist').split('\n').map((x) => x.trim()).filter(Boolean),
        priority: fd.has('high') ? 'high' : 'normal', points: Number(fd.get('points')) || 0, needsApproval: fd.has('needsApproval'), paused: fd.has('paused'),
        freq: { type, every: Number(fd.get('every')) || 1, dueWeekday: Number(fd.get('dueWeekday')), dueDay: fd.get('dueDay'), weekdays, date: fd.get('onceDate') || today() },
        assign: { mode: ids.length > 1 ? fd.get('mode') : 'each', ids }, start: fd.get('start') || today(), inCal: fd.has('inCal'),
        remind: { on: fd.has('remindOn'), time: fd.get('remindTime') || '17:00', daysBefore: fd.get('daysBefore') },
      };
      const cur = task && S.tasks.find((x) => x.id === task.id);
      if (cur) Object.assign(cur, data); else S.tasks.push({ id: task?.id || uid(), created: new Date().toISOString(), ...data });
      toast(task ? 'Aufgabe gespeichert' : `✅ „${title}“ angelegt`);
    },
    onDelete: task ? () => { S.tasks = S.tasks.filter((x) => x.id !== task.id); S.done = S.done.filter((c) => c.taskId !== task.id); } : null,
  });
  const f = s.form;
  const sync = () => {
    const ty = f.ftype.value;
    f.querySelectorAll('[data-ft]').forEach((b) => b.classList.toggle('on', b.dataset.ft === ty));
    const show = (cls, on) => f.querySelectorAll(cls).forEach((el) => { el.style.display = on ? '' : 'none'; });
    show('.f-every', ['daily', 'weekly', 'monthly'].includes(ty));
    show('.f-weekly', ty === 'weekly'); show('.f-monthly', ty === 'monthly'); show('.f-weekdays', ty === 'weekdays'); show('.f-once', ty === 'once');
    const n = Number(f.every.value) || 1;
    f.querySelector('.unit').textContent = { daily: n === 1 ? 'Tag' : 'Tage', weekly: n === 1 ? 'Woche' : 'Wochen', monthly: n === 1 ? 'Monat' : 'Monate' }[ty] || '';
    show('.r-x', f.remindOn.checked);
    // Bei nur einer Person gibt es nichts abzuwechseln oder zu teilen
    const chosen = [...f.querySelectorAll('[name=ids]:checked')].map((x) => member(x.value)?.name).filter(Boolean);
    show('.radio', chosen.length > 1);
    $('.one-person', f).style.display = chosen.length > 1 ? 'none' : '';
    $('.one-person', f).textContent = chosen.length === 1 ? `Nur ${chosen[0]} macht diese Aufgabe.` : 'Bitte tippe oben auf die Person(en), die die Aufgabe machen.';
    // Vorschau berechnen
    const fake = { id: '_', freq: { type: ty, every: n, dueWeekday: Number(f.dueWeekday.value), dueDay: f.dueDay.value, weekdays: [...f.querySelectorAll('[name=wd]:checked')].map((x) => Number(x.value)), date: f.onceDate.value || today() }, start: f.start.value || today(), assign: { mode: f.querySelector('[name=mode]:checked')?.value || 'each', ids: [...f.querySelectorAll('[name=ids]:checked')].map((x) => x.value) }, remind: { on: f.remindOn.checked, time: f.remindTime.value, daysBefore: f.daysBefore.value } };
    $('#freq-hint', f).textContent = freqLabel(fake.freq) + (fake.assign.mode === 'rotate' && fake.assign.ids.length > 1 ? ` · Reihenfolge: ${fake.assign.ids.map((i) => member(i)?.name).join(' → ')}` : '');
    const p = periodOf(fake, today());
    if (p && fake.remind.on) {
      const name = member(responsible(fake, p)[0])?.name || 'du';
      const inst = { task: fake, period: p, daysLeft: diffDays(today(), p.deadline), length: diffDays(p.start, p.end) + 1 };
      $('#remind-preview', f).innerHTML = `Heute um ${esc(fake.remind.time)}: „Hey ${esc(name)}, du musst noch ${esc(f.title.value || '…')} machen. ${esc(countdownText(inst))}“`;
    } else $('#remind-preview', f).textContent = '';
  };
  f.querySelectorAll('[data-ft]').forEach((b) => b.addEventListener('click', () => { f.ftype.value = b.dataset.ft; sync(); }));
  f.addEventListener('input', sync); f.addEventListener('change', sync);
  f.querySelectorAll('[data-tpl]').forEach((b) => b.addEventListener('click', () => {
    const x = TEMPLATES[Number(b.dataset.tpl)];
    f.title.value = x.title; f.emoji.value = x.emoji; f.cat.value = x.cat; f.points.value = x.points;
    f.ftype.value = x.freq.type; f.every.value = x.freq.every || 1;
    if (x.freq.dueWeekday != null) f.dueWeekday.value = x.freq.dueWeekday;
    f.dueDay.value = x.freq.dueDay || '';
    f.querySelectorAll('[name=wd]').forEach((c) => { c.checked = (x.freq.weekdays || []).includes(Number(c.value)); });
    sync();
  }));
  sync();
}

function openSetup() {
  const row = (ph, v = '') => `<div class="line kid"><input name="kid" placeholder="${ph}" value="${esc(v)}" autocomplete="off" style="text-align:left;width:100%;padding:12px 0"></div>`;
  const s = openSheet({
    title: 'Deine Familie',
    body: `<div class="hint" style="margin-top:6px">Gib eure Namen ein. Du kannst sie später jederzeit unter <b>Familie</b> ändern.</div>
      <div class="lbl">Dein Name</div><div class="field"><input name="me" class="big" placeholder="z. B. Jonas" autocomplete="given-name" value="${esc(cloud.st.user ? cloud.nameOf() : '')}"></div>
      <div class="lbl">Partner/in (optional)</div><div class="field"><input name="partner" class="big" placeholder="z. B. Noortje" autocomplete="off"></div>
      <div class="lbl">Kinder (optional)</div><div class="field" id="kids">${row('Name des Kindes')}</div>
      <button type="button" class="linkbtn" data-addkid>+ Weiteres Kind</button>
      <div class="err"></div><button class="btn full" type="submit" data-go>Fertig</button>`,
    onSave: (f) => {
      const me = f.me.value.trim();
      if (!me) { formErr(f, 'Bitte deinen Namen eingeben'); f.me.focus(); return false; }
      const names = [[me, 'parent'], [f.partner.value.trim(), 'parent'], ...[...f.querySelectorAll('[name=kid]')].map((i) => [i.value.trim(), 'child'])].filter(([n]) => n);
      const start = S.members.length;
      names.forEach(([name, role], i) => S.members.push({ id: uid(), name, role, color: COLORS[(start + i) % COLORS.length], avatar: '' }));
      S.settings.me = S.members[start].id; ui.who = S.members.length > 1 ? 'all' : S.settings.me;
      cloud.setMyName(me).catch(() => {});
      toast(`👋 Willkommen, ${me}!${names.length > 1 ? ` ${names.slice(1).map(([n]) => n).join(', ')} ${names.length > 2 ? 'sind' : 'ist'} auch dabei.` : ''}`, 4500);
    },
  });
  s.wrap.querySelector('[data-addkid]').addEventListener('click', () => {
    $('#kids', s.form).insertAdjacentHTML('beforeend', row('Name des Kindes'));
    [...s.form.querySelectorAll('[name=kid]')].pop().focus();
  });
  s.form.me.focus();
}

function openMember(m) {
  const x = m || { name: '', role: S.members.length ? 'child' : 'parent', color: COLORS[S.members.length % COLORS.length], avatar: AVATARS[S.members.length % AVATARS.length] };
  openSheet({
    title: m ? 'Person bearbeiten' : 'Neue Person',
    body: `<div class="field"><input name="name" class="big" placeholder="Name" value="${esc(x.name)}" autocomplete="off">
      <label>Rolle<select name="role"><option value="parent" ${x.role === 'parent' ? 'selected' : ''}>Elternteil</option><option value="child" ${x.role === 'child' ? 'selected' : ''}>Kind</option></select></label></div>
      <div class="lbl">Farbe</div><div class="field"><div class="colors">${COLORS.map((c) => `<label><input type="radio" name="color" value="${c}" ${x.color === c ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</div></div>
      <div class="lbl">Bild</div><div class="field"><div class="pick"><label><input type="radio" name="avatar" value="" ${!x.avatar ? 'checked' : ''}><span style="font-size:17px;padding:6px 12px;font-weight:700">${esc((x.name || 'A')[0].toUpperCase())}</span></label>${AVATARS.map((a) => `<label><input type="radio" name="avatar" value="${a}" ${x.avatar === a ? 'checked' : ''}><span style="font-size:22px;padding:4px 8px">${a}</span></label>`).join('')}</div></div>`,
    onSave: (f) => {
      const fd = new FormData(f);
      const name = fd.get('name').trim();
      if (!name) { toast('Bitte einen Namen eingeben'); return false; }
      const data = { name, role: fd.get('role'), color: fd.get('color') || x.color, avatar: fd.get('avatar') ?? '' };
      if (m && m.id === S.settings.me) cloud.setMyName(name).catch(() => {});
      const cur = m && member(m.id);
      if (cur) Object.assign(cur, data);
      else {
        const nm = { id: uid(), ...data };
        S.members.push(nm);
        if (S.members.length === 1) S.settings.me = nm.id;
        toast(`👋 ${name} ist dabei`);
      }
    },
    onDelete: m ? () => {
      S.members = S.members.filter((y) => y.id !== m.id);
      S.tasks.forEach((t) => { t.assign.ids = t.assign.ids.filter((i) => i !== m.id); });
      S.events.forEach((e) => { e.who = (e.who || []).filter((i) => i !== m.id); });
      if (S.settings.me === m.id) S.settings.me = 'all';
      if (ui.who === m.id) ui.who = 'all';
    } : null,
  });
}

function openReward() {
  openSheet({
    title: 'Neue Belohnung',
    body: `<div class="field"><div class="line"><input name="emoji" value="🎁" style="width:44px;font-size:26px;text-align:center" maxlength="4"><input name="title" class="big" placeholder="z. B. 30 Min. Tablet"></div>
      <label>Kosten (Punkte)<input type="number" name="cost" value="50" min="1" style="width:80px"></label></div>`,
    onSave: (f) => {
      const fd = new FormData(f);
      const title = fd.get('title').trim();
      if (!title) { toast('Bitte einen Namen eingeben'); return false; }
      S.rewards.push({ id: uid(), title, emoji: fd.get('emoji') || '🎁', cost: Number(fd.get('cost')) || 1 });
    },
  });
}

function redeem(rid) {
  const r = S.rewards.find((x) => x.id === rid);
  const s = openSheet({ title: `${r.emoji} ${r.title}`, body: `<div class="lbl">Wer löst ein? (${r.cost} Punkte)</div><div class="list">${S.members.map((m) => {
    const p = pointsOf(S, m.id).balance;
    return `<button type="button" class="card row" style="width:100%;border:0;text-align:left" data-m="${m.id}" ${p < r.cost ? 'disabled' : ''}>${av(m)}<span class="grow"><b>${esc(m.name)}</b><br><span class="small muted">${p} Punkte</span></span>${p < r.cost ? '<span class="small muted">zu wenig</span>' : '<span class="pill u0">Einlösen</span>'}</button>`;
  }).join('')}</div>` });
  s.wrap.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    if (b.disabled) return;
    S.redeemed.push({ id: uid(), rewardId: r.id, memberId: b.dataset.m, cost: r.cost, at: new Date().toISOString() });
    save(); s.close(); render(); toast(`🎉 ${member(b.dataset.m).name} hat „${r.title}“ eingelöst`);
  }));
}

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function loadDemo() {
  const mk = (name, role, color, avatar) => ({ id: uid(), name, role, color, avatar });
  const mama = mk('Mama', 'parent', COLORS[1], '👩'), papa = mk('Papa', 'parent', COLORS[0], '👨'), lea = mk('Lea', 'child', COLORS[3], '👧'), max = mk('Max', 'child', COLORS[2], '👦');
  S.members = [mama, papa, lea, max];
  const t0 = today();
  const T = (i, extra) => ({ id: uid(), created: new Date().toISOString(), title: TEMPLATES[i].title, emoji: TEMPLATES[i].emoji, cat: TEMPLATES[i].cat, points: TEMPLATES[i].points, freq: { ...TEMPLATES[i].freq }, start: addDays(t0, -21), notes: '', checklist: [], priority: 'normal', needsApproval: false, remind: { on: true, time: '17:00', daysBefore: '' }, ...extra });
  S.tasks = [
    T(0, { assign: { mode: 'rotate', ids: [lea.id, max.id] } }),
    T(1, { assign: { mode: 'rotate', ids: [lea.id, max.id, papa.id] } }),
    T(2, { assign: { mode: 'each', ids: [lea.id, max.id] }, needsApproval: true }),
    T(3, { assign: { mode: 'rotate', ids: [mama.id, papa.id] }, checklist: ['Waschbecken', 'Spiegel', 'Toilette', 'Boden'] }),
    T(6, { assign: { mode: 'each', ids: [lea.id, max.id] }, remind: { on: true, time: '15:00', daysBefore: '' } }),
    T(10, { assign: { mode: 'any', ids: [mama.id, papa.id] }, priority: 'high', remind: { on: true, time: '19:00', daysBefore: '5' } }),
    T(9, { assign: { mode: 'each', ids: [lea.id, max.id] } }),
  ];
  const ev = (title, d, time, who, extra = {}) => ({ id: uid(), title, date: addDays(t0, d), time, endTime: time ? `${pad((Number(time.slice(0, 2)) + 1) % 24)}:${time.slice(3)}` : '', allDay: !time, who, repeat: 'none', remindMin: '30', location: '', notes: '', ...extra });
  S.events = [
    ev('Zahnarzt', 1, '15:00', [lea.id, mama.id], { location: 'Praxis Dr. Weber' }),
    ev('Fußballtraining', -weekday(t0) + 1, '17:30', [max.id], { repeat: 'weekly', location: 'Sportplatz' }),
    ev('Elternabend', 3, '19:00', [papa.id], { location: 'Grundschule' }),
    ev('Oma Geburtstag 🎂', 6, '', [mama.id, papa.id, lea.id, max.id], { repeat: 'yearly' }),
    ev('Klavierstunde', -weekday(t0) + 3, '16:00', [lea.id], { repeat: 'weekly' }),
  ];
  S.rewards = [{ id: uid(), title: '30 Min. Tablet', emoji: '📱', cost: 50 }, { id: uid(), title: 'Eis essen gehen', emoji: '🍦', cost: 120 }, { id: uid(), title: 'Film aussuchen', emoji: '🎬', cost: 80 }];
  // etwas Verlauf, damit Punkte und Serien sichtbar sind
  S.done = [];
  for (let back = 1; back <= 14; back++) {
    const d = addDays(t0, -back);
    for (const inst of instancesOn(S, d)) for (const m of inst.members) {
      if (inst.task.freq.type === 'weekly' && back < 7) continue;
      if (Math.random() < 0.8 && memberStatus(S.done, inst.task, inst.period, m) === 'open') S.done.push({ id: uid(), taskId: inst.task.id, period: inst.period.key, memberId: m, at: new Date().toISOString(), approved: true, points: inst.task.points });
    }
  }
  S.settings.me = 'all'; ui.who = 'all';
  save(); render(); toast('Beispiel-Familie geladen 👨‍👩‍👧‍👦');
}

// ---------- Ereignisse ----------
document.addEventListener('click', async (e) => {
  const tab = e.target.closest('#tabs button');
  if (tab) { ui.tab = tab.dataset.tab; render(); scrollTo(0, 0); return; }
  const el = e.target.closest('[data-act]');
  if (!el || el.closest('.sheet')) return;
  const { act, id } = el.dataset;
  switch (act) {
    case 'who': ui.who = id; render(); break;
    case 'taskwho': ui.taskWho = id; render(); break;
    case 'taskmode': ui.taskMode = id; render(); break;
    case 'day': ui.openDays.has(id) ? ui.openDays.delete(id) : ui.openDays.add(id); render(); break;
    case 'day-add': openTask(null, { freq: { type: 'once', date: id }, start: id }); break;
    case 'tick': toggleDone(el.dataset.task, el.dataset.period, el.dataset.member); break;
    case 'approve': approve(id, true); toast('Bestätigt ✓'); break;
    case 'reject': approve(id, false); break;
    case 'toggle-done': ui.showDone = !ui.showDone; render(); break;
    case 'event-edit': openEvent(S.events.find((x) => x.id === id)); break;
    case 'task-edit': openTask(S.tasks.find((x) => x.id === id)); break;
    case 'member-new': openMember(); break;
    case 'setup': openSetup(); break;
    case 'my-name': openMember(member(S.settings.me)); break;
    case 'member-edit': openMember(member(id)); break;
    case 'reward-new': openReward(); break;
    case 'reward-del': S.rewards = S.rewards.filter((r) => r.id !== id); save(); render(); break;
    case 'redeem': redeem(id); break;
    case 'calmode': ui.calMode = id; render(); break;
    case 'sel': ui.sel = id; ui.calMonth = id.slice(0, 7); render(); break;
    case 'month': { const [y, m] = ui.calMonth.split('-').map(Number); const mi = y * 12 + m - 1 + Number(id); ui.calMonth = `${Math.floor(mi / 12)}-${pad((mi % 12) + 1)}`; render(); break; }
    case 'week': ui.sel = addDays(ui.sel, Number(id)); render(); break;
    case 'demo': loadDemo(); break;
    case 'account': openAccount(); break;
    case 'have-code': openJoin(); break;
    case 'family-new': openFamilyNew(); break;
    case 'family-join': openJoin(); break;
    case 'invite': invite(); break;
    case 'logout': await cloud.signOut(); toast('Abgemeldet – deine Daten bleiben auf diesem Gerät'); render(); break;
    case 'family-leave':
      if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'Sicher? Nochmal tippen'; break; }
      await cloud.leaveFamily(); toast('Familie verlassen'); render(); break;
    case 'push-on': try { el.disabled = true; await cloud.enablePush(); toast('🔔 Push-Erinnerungen sind an'); } catch (err) { toast(err.message, 6000); } render(); break;
    case 'push-off': await cloud.disablePush().catch(() => {}); toast('Push-Erinnerungen aus'); render(); break;
    case 'push-test': try { await cloud.testPush(); toast('Test-Push verschickt – kommt gleich 📲'); } catch (err) { toast(err.message, 6000); } break;
    case 'perm': {
      if (cloud.st.family) { try { await cloud.enablePush(); toast('🔔 Push-Erinnerungen sind an'); } catch (err) { toast(err.message, 6000); } render(); break; }
      if (!('Notification' in window)) { toast('Auf dem iPhone: Teilen → „Zum Home-Bildschirm“, dann die App von dort öffnen.', 6000); break; }
      const r = await Notification.requestPermission();
      if (r === 'granted') { notify('🔔 Erinnerungen sind an', 'So sieht deine tägliche Erinnerung aus.', 'test'); }
      render(); break;
    }
    case 'test-notify': {
      const r = dueReminders().find((x) => x.inst);
      notify(r?.title || '🔔 Test', r?.body || 'Hey, du musst noch den Müll rausbringen. Du hast noch 5 Tage Zeit.', 'test');
      break;
    }
    case 'ics': download('aufgaben-termine.ics', toICS(S), 'text/calendar'); break;
    case 'backup': download(`aufgaben-termine-${today()}.json`, JSON.stringify(S, null, 1), 'application/json'); break;
    case 'restore': {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = async () => {
        try { const d = JSON.parse(await inp.files[0].text()); if (!d.v || !Array.isArray(d.tasks)) throw 0; S = { ...blank(), ...d }; save(); render(); toast('Daten geladen ✓'); } catch { toast('Diese Datei passt nicht'); }
      };
      inp.click(); break;
    }
    case 'reset':
      if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'Sicher? Nochmal tippen'; break; }
      S = blank(); ui.who = 'all'; save(); render(); toast('Alles gelöscht'); break;
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'set-me') { S.settings.me = e.target.value; ui.who = e.target.value; save(); render(); cloud.syncPush().catch(() => {}); const m = member(e.target.value); if (m) cloud.setMyName(m.name).catch(() => {}); }
  if (e.target.id === 'set-theme') { S.settings.theme = e.target.value; save(); render(); }
});
$('#fab').addEventListener('click', openAdd);

// ---------- Aufgaben verschieben: lange drücken, dann nach oben/unten ziehen ----------
{
  let timer = null, start = null, swallowClick = false;
  const rows = (box) => [...box.querySelectorAll('.trow.drag')];
  const cancel = () => { clearTimeout(timer); timer = null; start = null; };
  document.addEventListener('pointerdown', (e) => {
    const row = e.target.closest('.trow.drag');
    if (!row || e.target.closest('.ck') || e.button > 0) return;
    start = { x: e.clientX, y: e.clientY, row };
    timer = setTimeout(() => {
      timer = null;
      const box = row.parentElement;
      dragging = { row, box, startY: start.y, startTop: row.getBoundingClientRect().top };
      row.classList.add('dragging'); box.classList.add('sorting');
      navigator.vibrate?.(25);
    }, 450);
  });
  document.addEventListener('pointermove', (e) => {
    if (timer && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) cancel();
    if (!dragging) return;
    e.preventDefault();
    const { row, box } = dragging;
    for (const o of rows(box)) {
      if (o === row) continue;
      const r = o.getBoundingClientRect(), mid = r.top + r.height / 2;
      const rr = row.getBoundingClientRect();
      if (e.clientY < mid && rr.top > r.top) { box.insertBefore(row, o); break; }
      if (e.clientY > mid && rr.top < r.top) { box.insertBefore(row, o.nextSibling); break; }
    }
    row.style.transform = '';
    const natural = row.getBoundingClientRect().top;
    row.style.transform = `translateY(${e.clientY - dragging.startY - (natural - dragging.startTop)}px)`;
  }, { passive: false });
  // iOS: während des Ziehens nicht scrollen
  document.addEventListener('touchmove', (e) => { if (dragging) e.preventDefault(); }, { passive: false });
  const end = () => {
    cancel();
    if (!dragging) return;
    const { row, box } = dragging;
    row.classList.remove('dragging'); row.style.transform = ''; box.classList.remove('sorting');
    swallowClick = true; setTimeout(() => { swallowClick = false; }, 400);
    rows(box).forEach((r, i) => { const t = S.tasks.find((x) => x.id === r.dataset.id); if (t) t.order = i; });
    dragging = null; renderLater = false;
    save(); render();
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  document.addEventListener('click', (e) => { if (swallowClick) { e.stopPropagation(); e.preventDefault(); swallowClick = false; } }, true);
  document.addEventListener('contextmenu', (e) => { if (e.target.closest('.trow.drag')) e.preventDefault(); });
}

// ---------- Start ----------
{
  const q = new URLSearchParams(location.search);
  const code = q.get('einladung');
  if (code) { sessionStorage.setItem('at-invite', code.toUpperCase()); history.replaceState(null, '', location.pathname); }
}
render();
cloud.init().then(() => {
  const code = sessionStorage.getItem('at-invite');
  if (code && code !== '-' && !cloud.st.user) { sessionStorage.removeItem('at-invite'); openJoin(code); }
}).catch((e) => console.warn('Cloud', e));
if ('serviceWorker' in navigator) {
  // Neue Version: beim Öffnen nach Updates schauen und automatisch neu laden (nicht mitten in einer Eingabe)
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    const go = () => { if (!sheetOpen()) { reloading = true; location.reload(); } else setTimeout(go, 3000); };
    go();
  });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
setTimeout(checkReminders, 1500);
setInterval(checkReminders, 30000);
let lastDay = today();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (today() !== lastDay) { lastDay = today(); ui.sel = today(); ui.openDays = new Set([today()]); }
  render(); checkReminders();
});
