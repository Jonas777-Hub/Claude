// Prediction Turnierbaum – reine Logik (ohne Oberfläche), damit sie testbar ist.
//
// Ein Turnier hat N = 2^R Startplätze (players, Freilos = null).
// Spiel (r, i): Runde r = 0 … R-1, Index i = 0 … N/2^(r+1)-1, Schlüssel "r-i".
// Teilnehmer von (0, i): players[2i] und players[2i+1];
// Teilnehmer von (r, i): Sieger von (r-1, 2i) und (r-1, 2i+1).
// Ein Tipp (picks) speichert pro Spiel den Index des Spielers, der weiterkommt.

export const key = (r, i) => `${r}-${i}`;
export const log2 = (n) => Math.round(Math.log2(n));
export const isPow2 = (n) => n >= 2 && (n & (n - 1)) === 0;
export const nextPow2 = (n) => { let p = 2; while (p < n) p *= 2; return p; };

/** Standard-Rundennamen nach Zahl der verbliebenen Spieler */
export function defaultRoundName(r, R) {
  const left = 2 ** (R - r);
  if (left === 2) return 'Finale';
  if (left === 4) return 'Halbfinale';
  if (left === 8) return 'Viertelfinale';
  if (left === 16) return 'Achtelfinale';
  return `${r + 1}. Runde`;
}
export const roundNames = (t) => {
  const R = log2(t.players.length);
  return Array.from({ length: R }, (_, r) => (t.rounds && t.rounds[r]) || defaultRoundName(r, R));
};

/**
 * Ganzen Baum ausrechnen. picks: { "r-i": Spielerindex }.
 * Ungültige Tipps (Spieler steht gar nicht in diesem Spiel) werden ignoriert.
 * Ergebnis: Runden mit Spielen { r, i, k, a, b, pick, win, real, score }.
 * a/b sind Spielerindizes oder null (offen) oder -1 (Freilos).
 */
export function computeBracket(t, picks = {}, useReal = false) {
  const N = t.players.length;
  const R = log2(N);
  const real = t.real || {};
  const rounds = [];
  for (let r = 0; r < R; r++) {
    const n = N >> (r + 1);
    const row = [];
    for (let i = 0; i < n; i++) {
      let a, b;
      if (r === 0) {
        a = t.players[2 * i] ? 2 * i : -1;
        b = t.players[2 * i + 1] ? 2 * i + 1 : -1;
      } else {
        a = rounds[r - 1][2 * i].win;
        b = rounds[r - 1][2 * i + 1].win;
      }
      const k = key(r, i);
      let pick = picks[k];
      if (pick == null && useReal && real[k] != null) pick = real[k];
      if (pick != null && pick !== a && pick !== b) pick = null;
      if (a == null || b == null) pick = null; // noch offen
      let win = null;
      if (a === -1 && b === -1) win = -1;
      else if (a === -1 && b != null) win = b;
      else if (b === -1 && a != null) win = a;
      else if (pick != null) win = pick;
      // Freilos: kein Tipp nötig
      const bye = a === -1 || b === -1;
      row.push({ r, i, k, a, b, pick: bye ? null : pick, win, bye, real: real[k] ?? null, score: (t.scores || {})[k] || null });
    }
    rounds.push(row);
  }
  return rounds;
}

export const champion = (t, picks) => {
  const rs = computeBracket(t, picks);
  const w = rs[rs.length - 1][0].win;
  return w != null && w >= 0 ? w : null;
};

/** Tipp setzen (oder mit side=null löschen) und alles danach Ungültige entfernen */
export function setPick(t, picks, r, i, player) {
  const next = { ...picks };
  const k = key(r, i);
  if (player == null || next[k] === player) delete next[k];
  else next[k] = player;
  return cleanPicks(t, next);
}

/** Entfernt Tipps, deren Spieler in dem Spiel gar nicht (mehr) steht */
export function cleanPicks(t, picks) {
  const rs = computeBracket(t, picks);
  const out = {};
  for (const row of rs) for (const m of row) if (m.pick != null) out[m.k] = m.pick;
  return out;
}

/** Echte Ergebnisse in den Tipp übernehmen (überschreibt dort, wo es schon ein Ergebnis gibt) */
export function applyReal(t, picks) {
  const next = { ...picks, ...(t.real || {}) };
  // Reihenfolge Runde für Runde, damit spätere echte Ergebnisse gültig bleiben
  return cleanPicks(t, next);
}

/** Lücken automatisch füllen: mode 'seed' (besser gesetzt gewinnt) oder 'random' */
export function autoFill(t, picks, mode = 'seed', rnd = Math.random) {
  let next = { ...picks };
  const R = log2(t.players.length);
  for (let r = 0; r < R; r++) {
    const rs = computeBracket(t, next);
    for (const m of rs[r]) {
      if (m.pick != null || m.bye || m.a == null || m.b == null || m.a < 0 || m.b < 0) continue;
      if (mode === 'random') { next[m.k] = rnd() < 0.5 ? m.a : m.b; continue; }
      const sa = t.players[m.a].seed || 999, sb = t.players[m.b].seed || 999;
      if (sa === sb) continue; // beide ungesetzt: offen lassen
      next[m.k] = sa < sb ? m.a : m.b;
    }
  }
  return next;
}

/** Wie viele Spiele sind getippt / tippbar */
export function progress(t, picks) {
  const rs = computeBracket(t, picks);
  let done = 0, total = 0;
  for (const row of rs) for (const m of row) { if (m.bye) continue; total++; if (m.pick != null) done++; }
  return { done, total };
}

/**
 * Vergleich mit echten Ergebnissen: richtig / falsch / Punkte (Runde r zählt 2^r).
 * Bewertet wird, ob der getippte Sieger das Spiel an dieser Stelle wirklich gewonnen hat.
 */
export function score(t, picks) {
  const real = t.real || {};
  let right = 0, wrong = 0, points = 0, max = 0;
  for (const [k, w] of Object.entries(real)) {
    const r = +k.split('-')[0];
    max += 2 ** r;
    if (picks[k] == null) continue;
    if (picks[k] === w) { right++; points += 2 ** r; } else wrong++;
  }
  return { right, wrong, points, max, played: Object.keys(real).length };
}

/** Ist der getippte Spieler in Wirklichkeit schon vorher ausgeschieden? */
export function eliminatedBefore(t, player, r) {
  const real = t.real || {};
  let idx = player;
  for (let rr = 0; rr < r; rr++) {
    idx = idx >> 1;
    const w = real[key(rr, idx)];
    if (w != null && w !== player) return true;
  }
  return false;
}

// ---------- Tipp als kurzer Text (für Links) ----------
export function encodePicks(t, picks) {
  const rs = computeBracket(t, picks);
  let s = '';
  for (const row of rs) for (const m of row) s += m.pick == null ? '-' : m.pick === m.a ? '0' : '1';
  // Ende ohne Tipps abschneiden
  return s.replace(/-+$/, '');
}
export function decodePicks(t, s = '') {
  let picks = {};
  const R = log2(t.players.length);
  let pos = 0;
  for (let r = 0; r < R; r++) {
    const rs = computeBracket(t, picks);
    for (const m of rs[r]) {
      const c = s[pos++];
      if ((c === '0' || c === '1') && !m.bye && m.a != null && m.b != null) picks[m.k] = c === '0' ? m.a : m.b;
    }
  }
  return picks;
}

// ---------- Eigene Teilnehmerliste ----------
const SEP = /\s+(?:-|–|—|vs\.?|v\.?|gegen)\s+/i;
function parseName(s) {
  let seed = null;
  let n = s.trim().replace(/^\d+[.)]\s+/, ''); // "1. Name" / "1) Name" = Aufzählung
  const m = n.match(/^[([](\d{1,3})[)\]]\s*(.+)$/) || n.match(/^(.+?)\s*[([](\d{1,3})[)\]]$/);
  if (m) {
    if (/^\d+$/.test(m[1])) { seed = +m[1]; n = m[2]; } else { n = m[1]; seed = +m[2]; }
  }
  n = n.trim();
  if (!n || /^(freilos|bye|-+)$/i.test(n)) return null;
  return { name: n, seed };
}

/**
 * Text → Startplätze. Eine Zeile pro Spieler oder ein Spiel pro Zeile ("A - B", "A vs B").
 * Setzlistenplatz in Klammern: "(1) Luke Littler" oder "Luke Littler [1]". "Freilos" = Freilos.
 * Ist die Zahl keine Zweierpotenz, werden Freilose gleichmäßig verteilt.
 */
export function playersFromText(text, shuffle = false, rnd = Math.random) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const pairs = lines.filter((l) => SEP.test(l)).length;
  let slots;
  if (pairs > 0 && pairs >= lines.length / 2) {
    slots = [];
    for (const l of lines) {
      const parts = l.split(SEP);
      if (parts.length >= 2) slots.push(parseName(parts[0]), parseName(parts.slice(1).join(' - ')));
      else slots.push(parseName(l), null);
    }
  } else {
    slots = lines.map(parseName).filter(Boolean);
    if (shuffle) for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
    const P = slots.length;
    if (P < 2) return slots;
    const S = nextPow2(P);
    const byes = S - P;
    const M = S / 2;
    const byeAt = new Set(Array.from({ length: byes }, (_, j) => Math.floor((j * M) / byes)));
    const out = [];
    let p = 0;
    for (let m = 0; m < M; m++) {
      out.push(slots[p++] || null);
      out.push(byeAt.has(m) ? null : slots[p++] || null);
    }
    return out;
  }
  if (!isPow2(slots.length)) {
    const S = nextPow2(slots.length);
    while (slots.length < S) slots.push(null);
  }
  return slots;
}

// ---------- Wikipedia (Vorlagen „Turnierplan32“, „32TeamBracket“ …) ----------

/** Vorlagen im Wikitext finden: [{ name, body }] */
export function findTemplates(text, re = /^(Turnierplan\d+|\d+TeamBracket[\w-]*)/i) {
  const out = [];
  let i = 0;
  while ((i = text.indexOf('{{', i)) !== -1) {
    const nameM = text.slice(i + 2, i + 80).match(/^\s*([^|}\n]+)/);
    const name = nameM ? nameM[1].trim() : '';
    if (!re.test(name)) { i += 2; continue; }
    let depth = 0, j = i;
    for (; j < text.length - 1; j++) {
      if (text[j] === '{' && text[j + 1] === '{') { depth++; j++; }
      else if (text[j] === '}' && text[j + 1] === '}') { depth--; j++; if (depth === 0) break; }
    }
    out.push({ name, body: text.slice(i + 2, j - 1) });
    i = j + 1;
  }
  return out;
}

/** Parameter einer Vorlage (nur oberste Ebene) */
export function templateParams(body) {
  const parts = [];
  let depth = 0, cur = '';
  for (let j = 0; j < body.length; j++) {
    const two = body.slice(j, j + 2);
    if (two === '{{' || two === '[[') { depth++; cur += two; j++; continue; }
    if (two === '}}' || two === ']]') { depth--; cur += two; j++; continue; }
    if (body[j] === '|' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += body[j];
  }
  parts.push(cur);
  const params = {};
  for (const p of parts.slice(1)) {
    const eq = p.indexOf('=');
    if (eq === -1) continue;
    params[p.slice(0, eq).trim()] = p.slice(eq + 1).replace(/<!--[\s\S]*?-->/g, '').trim();
  }
  return params;
}

const stripMarkup = (s) => s
  .replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '')
  .replace(/<small[^>]*>[\s\S]*?<\/small>/gi, '')
  .replace(/<br\s*\/?>[\s\S]*$/i, '')
  .replace(/<[^>]+>/g, '')
  .replace(/'{2,}/g, '')
  .replace(/&nbsp;/g, ' ')
  .trim();

/** Team-Zelle → { name, country, won } (name leer → null) */
export function parseTeam(raw = '') {
  let s = raw.trim();
  // {{nowrap|…}} auspacken
  for (let n = 0; n < 3; n++) s = s.replace(/^\{\{\s*nowrap\s*\|([\s\S]*)\}\}$/i, '$1').trim();
  const won = /'''/.test(s);
  let country = null;
  const cm = s.match(/\{\{\s*([A-Z]{2,3}(?:-[A-Z]{2,3})?)\s*(?:\|[^}]*)?\}\}/) || s.match(/\{\{\s*flag(?:icon|athlete)?\s*\|\s*([A-Za-z ]+?)\s*[|}]/i);
  if (cm) country = cm[1];
  let name = null;
  const lm = s.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);
  if (lm) name = (lm[2] || lm[1]).trim();
  else {
    const plain = stripMarkup(s.replace(/\{\{[^{}]*\}\}/g, '').replace(/\{\{[^{}]*\}\}/g, ''));
    if (plain) name = plain;
  }
  if (name) name = name.replace(/\s*\((Dartspieler|darts player|Tennisspieler|tennis)\)$/i, '').replace(/'{2,}/g, '').trim();
  return { name: name || null, country, won };
}

const num = (s) => { const m = stripMarkup(String(s || '')).match(/^(\d+)/); return m ? +m[1] : null; };

/**
 * Wikitext → Turnier { rounds, players, real, scores }.
 * Mehrere gleich große Turnierpläne (z. B. 4× Turnierplan32 bei der Darts-WM) werden
 * hintereinander gehängt; ein kleiner Plan mit so vielen Plätzen, wie es große Pläne
 * gibt (Turnierplan4), liefert Halbfinale und Finale.
 */
export function parseWikiBracket(text) {
  const blocks = findTemplates(text).map((tp) => {
    const p = templateParams(tp.body);
    const teams = {}; // round -> idx -> {...}
    let size = 0;
    for (const [k, v] of Object.entries(p)) {
      const m = k.match(/^RD(\d+)-(team|score|seed)0*(\d+)$/i);
      if (!m) continue;
      const rd = +m[1], idx = +m[3], what = m[2].toLowerCase();
      teams[rd] = teams[rd] || {};
      teams[rd][idx] = teams[rd][idx] || {};
      teams[rd][idx][what] = v;
      if (rd === 1 && what === 'team') size = Math.max(size, idx);
    }
    const labels = {};
    for (const [k, v] of Object.entries(p)) { const m = k.match(/^RD(\d+)$/i); if (m) labels[+m[1]] = stripMarkup(v); }
    return { name: tp.name, size, teams, labels };
  }).filter((b) => b.size >= 2 && isPow2(b.size));
  if (!blocks.length) throw new Error('Kein Turnierbaum (Vorlage „Turnierplan…“ oder „…TeamBracket“) gefunden.');

  const size = Math.max(...blocks.map((b) => b.size));
  const main = blocks.filter((b) => b.size === size);
  const B = main.length;
  if (!isPow2(B) && B !== 1) throw new Error(`Unerwartete Zahl an Turnierplänen (${B}).`);
  const N = size * B;
  const R = log2(N);
  const Rb = log2(size);

  const players = [];
  const index = new Map();
  main.forEach((b) => {
    for (let s = 1; s <= size; s++) {
      const cell = b.teams[1]?.[s] || {};
      const tm = parseTeam(cell.team);
      const seed = num(cell.seed);
      if (!tm.name) { players.push(null); continue; }
      index.set(tm.name, players.length);
      players.push({ name: tm.name, country: tm.country, seed });
    }
  });

  const real = {}, scores = {};
  const readRound = (b, rd, globalR, offset) => {
    const row = b.teams[rd];
    if (!row) return;
    const n = Math.max(0, ...Object.keys(row).map(Number));
    for (let m = 0; m * 2 + 2 <= n; m++) {
      const A = row[2 * m + 1] || {}, Bt = row[2 * m + 2] || {};
      const ta = parseTeam(A.team), tb = parseTeam(Bt.team);
      const sa = num(A.score), sb = num(Bt.score);
      if (!ta.name || !tb.name) continue;
      let w = null;
      if (sa != null && sb != null && sa !== sb) w = sa > sb ? ta.name : tb.name;
      else if (ta.won !== tb.won && (sa != null || sb != null)) w = ta.won ? ta.name : tb.name;
      if (w == null || !index.has(w)) continue;
      const k = key(globalR, offset + m);
      real[k] = index.get(w);
      if (sa != null && sb != null) scores[k] = `${sa}:${sb}`;
    }
  };
  main.forEach((b, bi) => {
    for (let rd = 1; rd <= Rb; rd++) readRound(b, rd, rd - 1, bi * (size >> rd));
  });
  const tail = B > 1 ? blocks.find((b) => b.size === B) : null;
  if (tail) for (let rd = 1; rd <= log2(B); rd++) readRound(tail, rd, Rb + rd - 1, 0);

  const rounds = [];
  for (let r = 0; r < R; r++) {
    let lab = r < Rb ? main[0].labels[r + 1] : tail?.labels[r - Rb + 1];
    rounds.push(lab || defaultRoundName(r, R));
  }
  // nur Ergebnisse behalten, die zum Baum passen (Sieger steht wirklich in dem Spiel)
  const t = { rounds, players, real, scores };
  const rs = computeBracket(t, real);
  const okReal = {}, okScores = {};
  for (const row of rs) for (const m of row) if (m.pick != null && real[m.k] === m.pick) { okReal[m.k] = m.pick; if (scores[m.k]) okScores[m.k] = scores[m.k]; }
  return { rounds, players, real: okReal, scores: okScores };
}

/** "https://de.wikipedia.org/wiki/Foo_Bar" oder "Foo Bar" → { lang, title } */
export function wikiRef(s) {
  s = String(s || '').trim();
  const m = s.match(/^https?:\/\/([a-z-]+)\.(?:m\.)?wikipedia\.org\/wiki\/([^?#]+)/i);
  if (m) return { lang: m[1].toLowerCase(), title: decodeURIComponent(m[2]).replace(/_/g, ' ') };
  const m2 = s.match(/^https?:\/\/([a-z-]+)\.(?:m\.)?wikipedia\.org\/w\/index\.php\?.*title=([^&#]+)/i);
  if (m2) return { lang: m2[1].toLowerCase(), title: decodeURIComponent(m2[2]).replace(/_/g, ' ') };
  if (!s || /^https?:/i.test(s)) return null;
  return { lang: 'de', title: s.replace(/_/g, ' ') };
}

export const wikiApiUrl = ({ lang, title }) =>
  `https://${lang}.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&origin=*&titles=${encodeURIComponent(title)}`;

/** REST-Schnittstelle (liefert { source }) – erste Wahl, Ausweich: Action-API */
export const wikiRestUrl = ({ lang, title }) =>
  `https://${lang}.wikipedia.org/w/rest.php/v1/page/${encodeURIComponent(title.replace(/ /g, '_'))}`;

export function wikitextFromApi(json) {
  if (typeof json?.source === 'string') return json.source;
  const page = json?.query?.pages?.[0];
  if (!page || page.missing) throw new Error('Seite nicht gefunden.');
  return page.revisions?.[0]?.slots?.main?.content || '';
}

// ---------- Flaggen ----------
const SUB = { ENG: 'gbeng', SCO: 'gbsct', WAL: 'gbwls' };
const ISO = {
  NLD: 'NL', NED: 'NL', DEU: 'DE', GER: 'DE', IRL: 'IE', AUS: 'AU', USA: 'US', JPN: 'JP', POL: 'PL', CZE: 'CZ', BEL: 'BE',
  NIR: 'GB', CAN: 'CA', AUT: 'AT', PHI: 'PH', PHL: 'PH', 'CN-HK': 'HK', HKG: 'HK', NOR: 'NO', TUR: 'TR', PRT: 'PT', POR: 'PT',
  LVA: 'LV', LAT: 'LV', LTU: 'LT', KEN: 'KE', HUN: 'HU', ESP: 'ES', 'CN-MO': 'MO', CHN: 'CN', ARG: 'AR', RSA: 'ZA', ZAF: 'ZA',
  NZL: 'NZ', IND: 'IN', SWE: 'SE', DEN: 'DK', DNK: 'DK', FIN: 'FI', FRA: 'FR', ITA: 'IT', SUI: 'CH', CHE: 'CH', CRO: 'HR', HRV: 'HR',
  SVK: 'SK', SVN: 'SI', SLO: 'SI', BRA: 'BR', MEX: 'MX', GBR: 'GB', UKR: 'UA', RUS: 'RU', BUL: 'BG', BGR: 'BG', ROU: 'RO', GRE: 'GR', GRC: 'GR',
  ISR: 'IL', KOR: 'KR', THA: 'TH', MAS: 'MY', MYS: 'MY', SGP: 'SG', BAH: 'BH', BHR: 'BH', GIB: 'GI', EST: 'EE', ISL: 'IS', SRB: 'RS',
  LUX: 'LU', URU: 'UY', CHI: 'CL', CHL: 'CL', COL: 'CO', PER: 'PE', VEN: 'VE', EGY: 'EG', MAR: 'MA', TUN: 'TN', NGA: 'NG', VIE: 'VN', VNM: 'VN',
  IDN: 'ID', INA: 'ID', TPE: 'TW', TWN: 'TW', UAE: 'AE', ARE: 'AE', QAT: 'QA', KSA: 'SA', SAU: 'SA', IRN: 'IR', KAZ: 'KZ', GEO: 'GE', ARM: 'AM',
  BLR: 'BY', MDA: 'MD', MNE: 'ME', BIH: 'BA', MKD: 'MK', ALB: 'AL', CYP: 'CY', MLT: 'MT', AND: 'AD', MON: 'MC', LIE: 'LI', SMR: 'SM',
};
export function flag(code) {
  if (!code) return '';
  const c = String(code).toUpperCase();
  if (SUB[c]) return '\u{1F3F4}' + [...SUB[c]].map((ch) => String.fromCodePoint(0xe0000 + ch.charCodeAt(0))).join('') + '\u{E007F}';
  const iso = ISO[c] || (c.length === 2 ? c : null);
  if (!iso) return '';
  return [...iso].map((ch) => String.fromCodePoint(0x1f1e6 + ch.charCodeAt(0) - 65)).join('');
}
