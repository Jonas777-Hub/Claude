// at-remind – verschickt Push-Erinnerungen für Aufgaben-Termine (Supabase Edge Function).
// Wird jede Minute vom Zeitplan (pg_cron) aufgerufen. Rechnet mit derselben Logik wie die App.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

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
