// @ts-nocheck
// ERZEUGT von edge/build.mjs – nicht von Hand ändern (Quelle: at-remind.src.ts + ../logic.js)
// at-remind – verschickt Push-Erinnerungen für Aufgaben-Termine (Supabase Edge Function).
// Wird jede Minute vom Zeitplan (pg_cron) aufgerufen. Rechnet mit derselben Logik wie die App.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';


// ---------- Logik aus logic.js (dieselbe wie in der App) ----------
// Aufgaben-Termine – reine Logik (ohne Oberfläche), damit sie testbar ist.
// Datumswerte sind immer Texte im Format JJJJ-MM-TT (lokales Datum).

export const pad = (n) => String(n).padStart(2, '0');
export const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ds(new Date());
export const dayNum = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
export const fromNum = (n) => { const d = new Date(n * 864e5); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
export const addDays = (s, n) => fromNum(dayNum(s) + n);
export const diffDays = (a, b) => dayNum(b) - dayNum(a);
/** 0 = Montag … 6 = Sonntag */
export const weekday = (s) => (new Date(dayNum(s) * 864e5).getUTCDay() + 6) % 7;
export const lastDayOfMonth = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // m: 0–11
const monthIdx = (s) => { const [y, m] = s.split('-').map(Number); return y * 12 + (m - 1); };
const weekIdx = (s) => Math.floor((dayNum(s) + 3) / 7); // Wochen ab Montag
const mondayOfWeekIdx = (w) => fromNum(w * 7 - 3);
const firstOfMonthIdx = (mi) => `${Math.floor(mi / 12)}-${pad((mi % 12) + 1)}-01`;

export const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/**
 * Zeitraum einer Aufgabe, in den `date` fällt.
 * Ergebnis: { key, idx, start, end, deadline } oder null (an diesem Tag nicht aktiv).
 */
export function periodOf(task, date) {
  const f = task.freq;
  const anchor = task.start || date;
  if (date < anchor && f.type !== 'once') return null;
  const every = Math.max(1, Number(f.every) || 1);
  switch (f.type) {
    case 'once': {
      if (date < anchor) return null;
      return { key: 'once', idx: 0, start: anchor, end: f.date, deadline: f.date };
    }
    case 'daily': {
      const idx = Math.floor(diffDays(anchor, date) / every);
      const start = addDays(anchor, idx * every);
      const end = addDays(start, every - 1);
      return { key: start, idx, start, end, deadline: end };
    }
    case 'weekdays': {
      const days = f.weekdays || [];
      if (!days.includes(weekday(date))) return null;
      return { key: date, idx: dayNum(date), start: date, end: date, deadline: date };
    }
    case 'weekly': {
      const a = weekIdx(anchor);
      const idx = Math.floor((weekIdx(date) - a) / every);
      const startW = a + idx * every;
      const start = mondayOfWeekIdx(startW);
      const end = addDays(start, every * 7 - 1);
      const due = f.dueWeekday ?? 6;
      const deadline = addDays(start, (every - 1) * 7 + due);
      return { key: start, idx, start, end, deadline };
    }
    case 'monthly': {
      const a = monthIdx(anchor);
      const idx = Math.floor((monthIdx(date) - a) / every);
      const startM = a + idx * every;
      const lastM = startM + every - 1;
      const start = firstOfMonthIdx(startM);
      const ly = Math.floor(lastM / 12), lm = lastM % 12;
      const last = lastDayOfMonth(ly, lm);
      const end = `${ly}-${pad(lm + 1)}-${pad(last)}`;
      const dd = f.dueDay ? Math.min(Number(f.dueDay), last) : last;
      const deadline = `${ly}-${pad(lm + 1)}-${pad(dd)}`;
      return { key: start, idx, start, end, deadline };
    }
    default:
      return null;
  }
}

/** Wer ist in diesem Zeitraum zuständig? */
export function responsible(task, period) {
  const ids = task.assign?.ids || [];
  if (!ids.length) return [];
  if (task.assign.mode === 'rotate') return [ids[((period.idx % ids.length) + ids.length) % ids.length]];
  return ids;
}

/** Erledigungen einer Aufgabe in einem Zeitraum */
export function completionsFor(done, task, period) {
  return done.filter((c) => c.taskId === task.id && c.period === period.key);
}

/** Status pro Person: 'done' | 'pending' (wartet auf Bestätigung) | 'open' */
export function memberStatus(done, task, period, memberId) {
  const cs = completionsFor(done, task, period);
  const pick = task.assign?.mode === 'any' ? cs : cs.filter((c) => c.memberId === memberId);
  if (pick.some((c) => c.approved)) return 'done';
  if (pick.length) return 'pending';
  return 'open';
}

/** Alle Aufgaben-Einträge für einen Tag */
export function instancesOn(state, date) {
  const out = [];
  for (const task of state.tasks) {
    if (task.paused) continue;
    const p = periodOf(task, date);
    if (!p) continue;
    if (task.freq.type === 'once' && date > p.deadline) {
      // einmalige Aufgabe: nach der Frist nur noch zeigen, wenn nicht erledigt
    }
    const members = responsible(task, p);
    const status = Object.fromEntries(members.map((m) => [m, memberStatus(state.done, task, p, m)]));
    const allDone = members.length > 0 && members.every((m) => status[m] === 'done');
    if (task.freq.type === 'once' && allDone && date > p.deadline) continue;
    out.push({ task, period: p, members, status, allDone, daysLeft: diffDays(date, p.deadline), length: diffDays(p.start, p.end) + 1 });
  }
  return out;
}

/** Dringlichkeit 0 (entspannt) … 3 (überfällig) – angelehnt an Tody */
export function urgency(inst) {
  if (inst.daysLeft < 0) return 3;
  if (inst.daysLeft === 0) return 2;
  const total = Math.max(1, diffDays(inst.period.start, inst.period.deadline) + 1);
  return inst.daysLeft / total <= 0.35 ? 1 : 0;
}

/** Text für die tägliche Countdown-Erinnerung */
export function countdownText(inst) {
  const d = inst.daysLeft;
  if (d < 0) return d === -1 ? 'Schon 1 Tag überfällig!' : `Schon ${-d} Tage überfällig!`;
  if (d === 0) return inst.length <= 1 ? 'Heute erledigen.' : 'Heute ist der letzte Tag!';
  if (d === 1) return 'Du hast noch 1 Tag Zeit (bis morgen).';
  return `Du hast noch ${d} Tage Zeit.`;
}

/** Soll heute für diesen Eintrag erinnert werden? */
export function remindsToday(inst) {
  const r = inst.task.remind || {};
  if (r.on === false) return false;
  if (r.daysBefore == null || r.daysBefore === '') return true; // jeden Tag im Zeitraum
  return inst.daysLeft <= Number(r.daysBefore);
}

/** Beschreibung der Wiederholung, z. B. „Alle 2 Wochen, bis Sonntag“ */
export function freqLabel(f) {
  const n = Math.max(1, Number(f.every) || 1);
  switch (f.type) {
    case 'once': return `Einmalig bis ${fmtDate(f.date)}`;
    case 'daily': return n === 1 ? 'Täglich' : `Alle ${n} Tage`;
    case 'weekdays': return (f.weekdays || []).slice().sort().map((i) => WD[i]).join(', ') || 'Keine Tage';
    case 'weekly': return `${n === 1 ? 'Wöchentlich' : `Alle ${n} Wochen`}, bis ${WD_LONG[f.dueWeekday ?? 6]}`;
    case 'monthly': return `${n === 1 ? 'Monatlich' : `Alle ${n} Monate`}, bis ${f.dueDay ? `zum ${f.dueDay}.` : 'Monatsende'}`;
    default: return '';
  }
}

export function fmtDate(s, withWeekday = false) {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  const base = `${d}.${m}.${y !== new Date().getFullYear() ? y : ''}`;
  return withWeekday ? `${WD[weekday(s)]}, ${base}` : base;
}

/** Findet ein Termin an diesem Tag statt (inkl. Wiederholungen)? */
export function eventOn(ev, date) {
  if (date < ev.date) return false;
  if (ev.until && date > ev.until) return false;
  const [, m, d] = ev.date.split('-').map(Number);
  const [, m2, d2] = date.split('-').map(Number);
  switch (ev.repeat || 'none') {
    case 'none': return date === ev.date;
    case 'daily': return true;
    case 'weekly': return weekday(date) === weekday(ev.date);
    case 'biweekly': return weekday(date) === weekday(ev.date) && diffDays(ev.date, date) % 14 === 0;
    case 'monthly': return d === d2;
    case 'yearly': return d === d2 && m === m2;
    default: return false;
  }
}

export function eventsOn(state, date) {
  return state.events
    .filter((e) => eventOn(e, date))
    .sort((a, b) => (a.allDay ? '' : a.time || '').localeCompare(b.allDay ? '' : b.time || ''));
}

/** Serie: wie viele Zeiträume in Folge hat die Person die Aufgabe erledigt? */
export function streak(state, task, memberId, date) {
  let n = 0;
  let p = periodOf(task, date);
  if (!p || task.freq.type === 'once') return 0;
  if (memberStatus(state.done, task, p, memberId) === 'done') n++;
  for (let i = 0; i < 120; i++) {
    const prev = previousPeriod(task, p);
    if (!prev) break;
    p = prev;
    if (!responsible(task, p).includes(memberId)) continue;
    if (memberStatus(state.done, task, p, memberId) !== 'done') break;
    n++;
  }
  return n;
}

function previousPeriod(task, p) {
  let d = addDays(p.start, -1);
  for (let i = 0; i < 8; i++) {
    const q = periodOf(task, d);
    if (q) return q;
    if (task.freq.type !== 'weekdays') return null;
    d = addDays(d, -1);
  }
  return null;
}

/** Punkte = bestätigte Erledigungen − eingelöste Belohnungen */
export function pointsOf(state, memberId) {
  const earned = state.done.filter((c) => c.memberId === memberId && c.approved).reduce((s, c) => s + (c.points || 0), 0);
  const spent = state.redeemed.filter((r) => r.memberId === memberId).reduce((s, r) => s + (r.cost || 0), 0);
  return { earned, spent, balance: earned - spent, level: Math.floor(earned / 100) + 1 };
}

/**
 * Schnelleingabe wie bei Fantastical: „Zahnarzt morgen 15 Uhr“, „Fußball Freitag 17:30“,
 * „Oma 24.12.“, „Elternabend in 3 Tagen um 19 Uhr“.
 */
export function parseQuick(text, base = today()) {
  let t = ` ${text} `;
  let date = null, time = null;
  const take = (re, fn) => { const m = t.match(re); if (m) { fn(m); t = t.replace(m[0], ' '); } return !!m; };

  take(/\s(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?=\s)/, (m) => {
    const y0 = Number(base.slice(0, 4));
    let y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : y0;
    let cand = `${y}-${pad(m[2])}-${pad(m[1])}`;
    if (!m[3] && cand < base) cand = `${y + 1}-${pad(m[2])}-${pad(m[1])}`;
    date = cand;
  });
  if (!date) take(/\s(übermorgen|uebermorgen)(?=\s)/i, () => { date = addDays(base, 2); });
  if (!date) take(/\s(morgen)(?=\s)/i, () => { date = addDays(base, 1); });
  if (!date) take(/\s(heute)(?=\s)/i, () => { date = base; });
  if (!date) take(/\sin\s+(\d{1,3})\s+(tag|tagen|woche|wochen)(?=\s)/i, (m) => {
    date = addDays(base, Number(m[1]) * (/woche/i.test(m[2]) ? 7 : 1));
  });
  if (!date) take(/\s(?:am\s+)?(nächsten\s+|naechsten\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)(?=\s)/i, (m) => {
    const target = WD_LONG.findIndex((w) => w.toLowerCase() === m[2].toLowerCase());
    let delta = (target - weekday(base) + 7) % 7;
    if (m[1] && delta === 0) delta = 7;
    date = addDays(base, delta);
  });
  take(/\s(?:um\s+)?(\d{1,2})[:.](\d{2})(?:\s*uhr)?(?=\s)/i, (m) => { if (+m[1] < 24 && +m[2] < 60) time = `${pad(m[1])}:${m[2]}`; });
  if (!time) take(/\s(?:um\s+)?(\d{1,2})\s*uhr(?=\s)/i, (m) => { if (+m[1] < 24) time = `${pad(m[1])}:00`; });
  if (!time) take(/\sum\s+(\d{1,2})(?=\s)/i, (m) => { if (+m[1] < 24) time = `${pad(m[1])}:00`; });

  const title = t.replace(/\s+(am|um)\s*$/i, ' ').replace(/\s+/g, ' ').trim();
  return { title, date, time };
}

/** Kalenderdatei (.ics) für Termine */
export function toICS(state) {
  const esc = (s) => String(s || '').replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
  const rr = { daily: 'FREQ=DAILY', weekly: 'FREQ=WEEKLY', biweekly: 'FREQ=WEEKLY;INTERVAL=2', monthly: 'FREQ=MONTHLY', yearly: 'FREQ=YEARLY' };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Aufgaben-Termine//DE', 'CALSCALE:GREGORIAN'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  for (const e of state.events) {
    const d = e.date.replace(/-/g, '');
    lines.push('BEGIN:VEVENT', `UID:${e.id}@aufgaben-termine`, `DTSTAMP:${stamp}`);
    if (e.allDay || !e.time) {
      lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${addDays(e.date, 1).replace(/-/g, '')}`);
    } else {
      lines.push(`DTSTART:${d}T${e.time.replace(':', '')}00`);
      lines.push(`DTEND:${d}T${(e.endTime || e.time).replace(':', '')}00`);
    }
    lines.push(`SUMMARY:${esc(e.title)}`);
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`);
    if (e.notes) lines.push(`DESCRIPTION:${esc(e.notes)}`);
    if (rr[e.repeat]) lines.push(`RRULE:${rr[e.repeat]}${e.until ? `;UNTIL=${e.until.replace(/-/g, '')}` : ''}`);
    if (e.remindMin != null && e.remindMin !== '') lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${Number(e.remindMin)}M`, 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/**
 * Welche Erinnerungen sind zu diesem Zeitpunkt fällig? (App und Server nutzen dieselbe Rechnung)
 * memberIds: für wen dieses Gerät erinnert; date: JJJJ-MM-TT; hm: "HH:MM" (Ortszeit).
 * Ergebnis: [{ key, ready, title, body, memberId? , taskId? }]
 */
export function dueRemindersFor(state, memberIds, date, hm) {
  const out = [];
  const nowMin = toMin(hm);
  const byId = Object.fromEntries((state.members || []).map((m) => [m.id, m]));
  for (const inst of instancesOn(state, date)) {
    if (!remindsToday(inst)) continue;
    const at = inst.task.remind?.time || '17:00';
    for (const mid of inst.members) {
      const m = byId[mid];
      if (!m || !memberIds.includes(mid) || inst.status[mid] !== 'open') continue;
      out.push({
        key: `t|${inst.task.id}|${inst.period.key}|${mid}|${date}`, at, ready: hm >= at, memberId: mid, taskId: inst.task.id, inst,
        title: `${inst.task.emoji || '📌'} ${inst.task.title}`,
        body: `Hey ${m.name}, du musst noch „${inst.task.title}“ machen. ${countdownText(inst)}`,
      });
    }
  }
  const forMe = (ev) => !(ev.who || []).length || ev.who.some((w) => memberIds.includes(w));
  const hasRem = (ev) => ev.remindMin != null && ev.remindMin !== '';
  // Termine mit Uhrzeit: heute und morgen (für „1 Tag vorher“)
  for (const [offset, d] of [[0, date], [1, addDays(date, 1)]]) {
    for (const ev of eventsOn(state, d)) {
      if (!hasRem(ev) || !forMe(ev)) continue;
      if (ev.allDay || !ev.time) {
        if (offset === 1) out.push({ key: `e|${ev.id}|${d}`, ready: hm >= '19:00', title: `📅 Morgen: ${ev.title}`, body: `Ganztägiger Termin morgen${ev.location ? ' · ' + ev.location : ''}` });
        continue;
      }
      const start = offset * 1440 + toMin(ev.time);
      const fire = start - Number(ev.remindMin);
      if (nowMin < fire || nowMin > start) continue;
      const left = start - nowMin;
      const when = left <= 0 ? 'jetzt' : left < 60 ? `in ${left} Min.` : left < 1440 ? `in ${Math.round(left / 60)} Std. (${ev.time} Uhr)` : `morgen um ${ev.time} Uhr`;
      out.push({ key: `e|${ev.id}|${d}`, ready: true, title: `📅 ${ev.title}`, body: `${when[0].toUpperCase()}${when.slice(1)}${ev.location ? ' · ' + ev.location : ''}` });
    }
  }
  return out;
}
const toMin = (hm) => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + (m || 0); };

// ---------- Server ----------
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const APP_URL = 'https://jonas777-hub.github.io/Claude/aufgaben-termine/';
const COLL: Record<string, string> = { member: 'members', event: 'events', task: 'tasks', done: 'done', reward: 'rewards', redeemed: 'redeemed' };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function cfg(key: string) {
  const { data } = await sb.from('at_push_config').select('value').eq('key', key).maybeSingle();
  return data?.value as string | undefined;
}

let vapidReady = '';
async function vapid() {
  if (vapidReady) return vapidReady;
  let pub = await cfg('vapid_public'), priv = await cfg('vapid_private');
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await sb.from('at_push_config').upsert([{ key: 'vapid_public', value: k.publicKey }, { key: 'vapid_private', value: k.privateKey }], { onConflict: 'key', ignoreDuplicates: true });
    pub = await cfg('vapid_public'); priv = await cfg('vapid_private'); // falls gleichzeitig erzeugt: gespeicherte Werte gelten
  }
  webpush.setVapidDetails(APP_URL, pub!, priv!);
  return (vapidReady = pub!);
}

function localNow(tz: string) {
  let parts;
  try { parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()); }
  catch { return localNow('Europe/Berlin'); }
  const g = (t: string) => parts.find((x) => x.type === t)!.value;
  return { date: `${g('year')}-${g('month')}-${g('day')}`, hm: `${g('hour')}:${g('minute')}` };
}

async function familyState(fid: string) {
  const S: Record<string, unknown[]> = { members: [], events: [], tasks: [], done: [], rewards: [], redeemed: [] };
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('at_items').select('kind, data').eq('family_id', fid).eq('deleted', false).order('created_at').range(from, from + 999);
    if (error) throw error;
    for (const r of data) if (COLL[r.kind]) S[COLL[r.kind]].push(r.data);
    if (data.length < 1000) break;
  }
  return S;
}

async function send(sub: any, payload: unknown) {
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), { TTL: 6 * 3600, urgency: 'high' });
    return true;
  } catch (e: any) {
    if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from('at_push_subs').delete().eq('id', sub.id); // Gerät abgemeldet
    else console.error('push', e?.statusCode, e?.body || e?.message);
    return false;
  }
}

async function run() {
  await vapid();
  const { data: subs, error } = await sb.from('at_push_subs').select('*');
  if (error) throw error;
  const states = new Map<string, any>();
  let sent = 0;
  for (const sub of subs) {
    if (!states.has(sub.family_id)) states.set(sub.family_id, await familyState(sub.family_id));
    const S = states.get(sub.family_id);
    const all = S.members.map((m: any) => m.id);
    const ids = sub.member_ids?.length ? sub.member_ids.filter((i: string) => all.includes(i)) : all;
    const { date, hm } = localNow(sub.tz);
    const due = dueRemindersFor(S, ids, date, hm).filter((r: any) => r.ready);
    if (!due.length) continue;
    // nur die eintragen, die noch nicht verschickt wurden
    const { data: fresh } = await sb.from('at_push_sent').upsert(due.map((r: any) => ({ sub_id: sub.id, key: r.key })), { onConflict: 'sub_id,key', ignoreDuplicates: true }).select('key');
    const keys = new Set((fresh || []).map((r: any) => r.key));
    for (const r of due.filter((x: any) => keys.has(x.key)).slice(0, 8)) {
      if (await send(sub, { title: r.title, body: r.body, tag: r.key, url: APP_URL })) sent++;
      else await sb.from('at_push_sent').delete().eq('sub_id', sub.id).eq('key', r.key); // nächste Minute nochmal versuchen
    }
  }
  await sb.from('at_push_sent').delete().lt('sent_at', new Date(Date.now() - 3 * 864e5).toISOString());
  return { subs: subs.length, sent };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === 'run') {
      if (!req.headers.get('x-cron-secret') || req.headers.get('x-cron-secret') !== (await cfg('cron_secret'))) return json({ error: 'forbidden' }, 403);
      return json(await run());
    }
    if (body.action === 'key') return json({ publicKey: await vapid() });
    if (body.action === 'test') {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      const { data: u } = await sb.auth.getUser(token);
      if (!u?.user) return json({ error: 'not logged in' }, 401);
      await vapid();
      const { data: sub } = await sb.from('at_push_subs').select('*').eq('endpoint', body.endpoint).eq('user_id', u.user.id).maybeSingle();
      if (!sub) return json({ error: 'device not registered' }, 404);
      const ok = await send(sub, { title: '🔔 Push funktioniert!', body: 'So kommen deine Erinnerungen – auch wenn die App geschlossen ist.', tag: 'test', url: APP_URL });
      return json({ ok });
    }
    return json({ error: 'unknown action' }, 400);
  } catch (e: any) {
    console.error(e);
    return json({ error: e?.message || String(e) }, 500);
  }
});
