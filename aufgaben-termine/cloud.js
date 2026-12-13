// Aufgaben-Termine – gemeinsamer Stand über Supabase mit Live-Updates.
// Jeder Eintrag (Person, Termin, Aufgabe, Erledigung …) ist eine eigene Zeile.
// Lokale Änderungen werden mit dem zuletzt abgeglichenen Stand verglichen und nur die
// Unterschiede hochgeladen. Änderungen der anderen kommen per Realtime sofort an.

export const COLLS = { members: 'member', events: 'event', tasks: 'task', done: 'done', rewards: 'reward', redeemed: 'redeemed' };
const KIND_TO_COLL = Object.fromEntries(Object.entries(COLLS).map(([c, k]) => [k, c]));
const SNAP_KEY = 'aufgaben-termine-sync';

/** JSON mit sortierten Schlüsseln (jsonb ordnet Schlüssel um) */
export function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}

/** Aktueller lokaler Stand als { "kind:id": json } */
export function snapshotOf(S) {
  const map = {};
  for (const [coll, kind] of Object.entries(COLLS)) for (const o of S[coll] || []) if (o?.id) map[`${kind}:${o.id}`] = stable(o);
  return map;
}

/**
 * Zusammenführen nach dem Laden vom Server.
 * - lokal geändert und noch nicht hochgeladen → lokal bleibt
 * - sonst gilt der Server (auch für dort gelöschte Einträge)
 * - lokal gelöscht, aber noch nicht hochgeladen → bleibt gelöscht
 */
export function merge(S, rows, snap) {
  const local = snapshotOf(S);
  const remote = {};
  for (const r of rows) remote[`${r.kind}:${r.id}`] = r.data;
  const out = Object.fromEntries(Object.keys(COLLS).map((c) => [c, []]));
  const seen = new Set();
  for (const r of rows) {
    const k = `${r.kind}:${r.id}`;
    const coll = KIND_TO_COLL[r.kind];
    if (!coll) continue;
    seen.add(k);
    if (local[k] !== undefined && local[k] !== snap[k]) out[coll].push(findLocal(S, coll, r.id)); // eigene offene Änderung
    else if (local[k] === undefined && snap[k] !== undefined) continue; // lokal gelöscht, Löschung steht noch aus
    else out[coll].push(r.data);
  }
  for (const [coll, kind] of Object.entries(COLLS)) {
    for (const o of S[coll] || []) {
      const k = `${kind}:${o.id}`;
      if (seen.has(k)) continue;
      if (snap[k] === undefined || local[k] !== snap[k]) out[coll].push(o); // neu und noch nicht hochgeladen
    }
  }
  const newSnap = {};
  for (const k of Object.keys(remote)) newSnap[k] = stable(remote[k]);
  return { colls: out, snap: newSnap };
}
const findLocal = (S, coll, id) => S[coll].find((o) => o.id === id);

export function createCloud(hooks) {
  const cfg = window.AT_CONFIG || {};
  const enabled = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase);
  const st = { enabled, user: null, family: null, people: [], live: false, busy: false, error: '' };
  let sb = null, channel = null, timer = null, pushing = false, again = false, gen = 0;
  let snap = loadSnap();

  function loadSnap() { try { return JSON.parse(localStorage.getItem(SNAP_KEY)) || { familyId: null, map: {} }; } catch { return { familyId: null, map: {} }; } }
  function saveSnap() { try { localStorage.setItem(SNAP_KEY, JSON.stringify(snap)); } catch { /* voll */ } }
  const changed = () => hooks.status?.(st);

  async function init() {
    if (!enabled) return;
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'aufgaben-termine-auth' } });
    sb.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') hooks.passwordRecovery?.();
      const u = session?.user || null;
      if (u?.id !== st.user?.id) { st.user = u; setTimeout(loadFamily, 0); }
    });
    const { data } = await sb.auth.getSession();
    st.user = data.session?.user || null;
    await loadFamily();
    window.addEventListener('online', () => { pull(); schedulePush(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && st.family) pull(); });
  }

  async function loadFamily() {
    const g = ++gen;
    unsubscribe();
    st.family = null; st.people = [];
    if (!st.user) { changed(); hooks.familyReady?.(st); return; }
    const { data, error } = await sb.from('at_family_users').select('family_id, joined_at, at_families(id, name, code)').eq('user_id', st.user.id).order('joined_at', { ascending: false }).limit(1);
    if (g !== gen) return;
    if (error) { st.error = error.message; changed(); return; }
    st.family = data?.[0]?.at_families || null;
    if (st.family) { await loadPeople(); subscribe(); await pull(); }
    changed();
    hooks.familyReady?.(st);
  }

  async function loadPeople() {
    const { data } = await sb.from('at_family_users').select('user_id, name').eq('family_id', st.family.id);
    st.people = data || [];
  }

  async function pull() {
    if (!st.family) return;
    const fid = st.family.id;
    if (snap.familyId !== fid) snap = { familyId: fid, map: {} };
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('at_items').select('kind, id, data').eq('family_id', fid).eq('deleted', false).order('created_at').range(from, from + 999);
      if (error) { st.error = error.message; changed(); return; }
      rows.push(...data);
      if (data.length < 1000) break;
    }
    const S = hooks.getState();
    const { colls, snap: map } = merge(S, rows, snap.map);
    snap.map = map; saveSnap();
    hooks.replace(colls);
    st.error = ''; changed();
    schedulePush();
  }

  function schedulePush() {
    if (!st.family) return;
    clearTimeout(timer);
    timer = setTimeout(push, 400);
  }

  async function push() {
    if (!st.family || !navigator.onLine) return;
    if (pushing) { again = true; return; }
    pushing = true;
    try {
      const fid = st.family.id;
      if (snap.familyId !== fid) snap = { familyId: fid, map: {} };
      const local = snapshotOf(hooks.getState());
      const rows = [];
      for (const [k, v] of Object.entries(local)) if (snap.map[k] !== v) { const i = k.indexOf(':'); rows.push({ family_id: fid, kind: k.slice(0, i), id: k.slice(i + 1), data: JSON.parse(v), deleted: false }); }
      for (const k of Object.keys(snap.map)) if (!(k in local)) { const i = k.indexOf(':'); rows.push({ family_id: fid, kind: k.slice(0, i), id: k.slice(i + 1), data: {}, deleted: true }); }
      for (let i = 0; i < rows.length; i += 200) {
        const part = rows.slice(i, i + 200);
        const { error } = await sb.from('at_items').upsert(part, { onConflict: 'family_id,kind,id' });
        if (error) throw error;
        for (const r of part) { const k = `${r.kind}:${r.id}`; if (r.deleted) delete snap.map[k]; else snap.map[k] = local[k]; }
        saveSnap();
      }
      if (st.error) { st.error = ''; changed(); }
    } catch (e) {
      st.error = e.message || String(e); changed();
      setTimeout(schedulePush, 15000);
    } finally {
      pushing = false;
      if (again) { again = false; schedulePush(); }
    }
  }

  function subscribe() {
    unsubscribe();
    const fid = st.family.id;
    channel = sb.channel(`at-${fid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'at_items', filter: `family_id=eq.${fid}` }, (p) => onRemote(p.new))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'at_family_users', filter: `family_id=eq.${fid}` }, () => loadPeople().then(changed))
      .subscribe((status) => {
        const was = st.live;
        st.live = status === 'SUBSCRIBED';
        if (st.live && !was) pull(); // nach Verbindungsabbruch Verpasstes holen
        changed();
      });
  }
  function unsubscribe() { if (channel) { sb.removeChannel(channel); channel = null; } st.live = false; }

  async function onRemote(row) {
    if (!row?.kind || !st.family || row.family_id !== st.family.id) return;
    if (row.updated_by && row.updated_by !== st.user?.id && !st.people.some((p) => p.user_id === row.updated_by)) await loadPeople(); // neu beigetreten
    const k = `${row.kind}:${row.id}`;
    const v = row.deleted ? undefined : stable(row.data);
    if (snap.map[k] === v) return; // eigene Änderung kommt zurück
    if (v === undefined) delete snap.map[k]; else snap.map[k] = v;
    saveSnap();
    const who = row.updated_by && row.updated_by !== st.user?.id ? (st.people.find((p) => p.user_id === row.updated_by)?.name || 'Jemand') : null;
    hooks.remote(KIND_TO_COLL[row.kind], row.id, row.deleted ? null : row.data, who);
  }

  const nameOf = () => st.user?.user_metadata?.name || st.user?.email?.split('@')[0] || '';
  const errText = (e) => {
    const m = e?.message || String(e);
    if (/Invalid login/i.test(m)) return 'E-Mail oder Passwort falsch';
    if (/already registered/i.test(m)) return 'Diese E-Mail hat schon ein Konto – bitte anmelden';
    if (/Password should be/i.test(m)) return 'Passwort zu kurz (mind. 6 Zeichen)';
    if (/Email not confirmed/i.test(m)) return 'Bitte zuerst den Link in der Bestätigungs-Mail antippen';
    if (/CODE_NOT_FOUND/.test(m)) return 'Diesen Code gibt es nicht';
    if (/rate limit/i.test(m)) return 'Zu viele Versuche – bitte kurz warten';
    if (/at_create_family|at_join_family|at_items|schema cache/i.test(m)) return 'Datenbank noch nicht eingerichtet (supabase.sql ausführen)';
    return m;
  };
  const baseUrl = () => location.origin + location.pathname;

  return {
    st, init, schedulePush, pull,
    async signUp(name, email, password) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: baseUrl() } });
      if (error) throw new Error(errText(error));
      return { needsConfirm: !data.session };
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(errText(error));
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: baseUrl() });
      if (error) throw new Error(errText(error));
    },
    async setPassword(pw) {
      const { error } = await sb.auth.updateUser({ password: pw });
      if (error) throw new Error(errText(error));
    },
    async signOut() {
      await sb.auth.signOut(); // abgeglichener Stand bleibt gemerkt, damit nach erneutem Anmelden nichts doppelt hochgeht
    },
    async createFamily(name) {
      const { data, error } = await sb.rpc('at_create_family', { p_name: name, p_user_name: nameOf() });
      if (error) throw new Error(errText(error));
      snap = { familyId: data.id, map: {} }; saveSnap(); // alles Lokale wird hochgeladen
      await loadFamily();
    },
    async joinFamily(code, keepLocal) {
      const { data, error } = await sb.rpc('at_join_family', { p_code: code, p_user_name: nameOf() });
      if (error) throw new Error(errText(error));
      if (!keepLocal) hooks.replace(Object.fromEntries(Object.keys(COLLS).map((c) => [c, []])));
      snap = { familyId: data.id, map: {} }; saveSnap();
      await loadFamily();
    },
    async leaveFamily() {
      if (!st.family) return;
      await sb.from('at_family_users').delete().eq('family_id', st.family.id).eq('user_id', st.user.id);
      snap = { familyId: null, map: {} }; saveSnap();
      await loadFamily();
    },
    nameOf,
    /** Eigenen Namen für Hinweise an die Familie ändern („Noortje hat …“) */
    async setMyName(name) {
      if (!st.user || !name || nameOf() === name) return;
      await sb.auth.updateUser({ data: { name } });
      if (st.family) {
        await sb.from('at_family_users').update({ name }).eq('family_id', st.family.id).eq('user_id', st.user.id);
        const me = st.people.find((p) => p.user_id === st.user.id);
        if (me) me.name = name;
      }
    },
  };
}
