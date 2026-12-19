// Tests für den Prediction Turnierbaum (Baumlogik, Tipps, Wikipedia-Parser)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../turnierbaum/logic.js';
import { PRESETS } from '../turnierbaum/presets.js';

const mk = (names) => ({ players: names.map((n, i) => (n ? { name: n, seed: i < 2 ? i + 1 : null } : null)), real: {} });

test('Klick: Sieger kommt weiter, Umentscheiden löscht spätere Tipps', () => {
  const t = mk(['A', 'B', 'C', 'D']);
  let p = L.setPick(t, {}, 0, 0, 0); // A
  p = L.setPick(t, p, 0, 1, 3);      // D
  let rs = L.computeBracket(t, p);
  assert.deepEqual([rs[1][0].a, rs[1][0].b], [0, 3]);
  p = L.setPick(t, p, 1, 0, 0);
  assert.equal(L.champion(t, p), 0);
  p = L.setPick(t, p, 0, 0, 1);      // doch B → Finaltipp A fällt weg
  assert.equal(p['1-0'], undefined);
  assert.equal(L.champion(t, p), null);
  p = L.setPick(t, p, 0, 0, 1);      // nochmal B = Tipp zurücknehmen
  assert.equal(p['0-0'], undefined);
});

test('Freilose: Spieler kommt automatisch weiter', () => {
  const t = { players: L.playersFromText('A\nB\nC\nD\nE\nF') };
  assert.equal(t.players.length, 8);
  assert.equal(t.players.filter((x) => x === null).length, 2);
  const rs = L.computeBracket(t, {});
  assert.equal(rs[0].filter((m) => m.bye).length, 2);
  assert.equal(L.progress(t, {}).total, 5);
});

test('Spiele als Zeilen "A - B", Setzplatz in Klammern', () => {
  const pl = L.playersFromText('(1) Luke Littler - Christian Kist\nJoe Cullen [32] vs Tommy Morris');
  assert.deepEqual(pl.map((p) => p.name), ['Luke Littler', 'Christian Kist', 'Joe Cullen', 'Tommy Morris']);
  assert.equal(pl[0].seed, 1); assert.equal(pl[2].seed, 32);
});

test('Tipp-Link: kodieren und dekodieren ergibt denselben Tipp', () => {
  const t = PRESETS[0];
  const p = L.autoFill(t, {}, 'random', (() => { let s = 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })());
  assert.equal(L.progress(t, p).done, 127);
  assert.deepEqual(L.decodePicks(t, L.encodePicks(t, p)), p);
});

test('Favoriten ausfüllen: besser Gesetzter gewinnt', () => {
  const t = mk(['A', 'B', 'C', 'D']);
  const p = L.autoFill(t, {}, 'seed');
  assert.equal(p['0-0'], 0); // A (1) vs B (2)
  assert.equal(p['0-1'], undefined); // C vs D ungesetzt → offen
});

test('Darts-WM 2027: 128 Spieler, 7 Runden, echte Ergebnisse passen in den Baum', () => {
  const t = PRESETS[0];
  assert.equal(t.players.length, 128);
  assert.equal(t.players.filter((p) => p?.seed).length, 32);
  assert.deepEqual(L.roundNames(t), ['1. Runde', '2. Runde', '3. Runde', 'Achtelfinale', 'Viertelfinale', 'Halbfinale', 'Finale']);
  assert.equal(t.players[0].name, 'Luke Littler');
  assert.equal(t.real['0-0'], 0); // Littler schlägt Kist
  const p = L.applyReal(t, {});
  assert.deepEqual(p, t.real);
  const s = L.score(t, p);
  assert.equal(s.right, Object.keys(t.real).length);
});

test('Wikipedia-Parser: Turnierplan-Vorlagen', () => {
  const team = (n, c, b) => `{{${c}|#}} ${b ? "'''" : ''}[[${n}]]${b ? "'''" : ''}`;
  const block = (names, sc) => `{{Turnierplan4\n|RD1=Halbfinale <small>x</small>\n|RD2=Finale\n` +
    names.map((n, i) => `|RD1-seed${i + 1}=${i === 0 ? 1 : ''}\n|RD1-team${i + 1}=${team(n, 'ENG', sc[i] === 3)}\n|RD1-score${i + 1}=${sc[i] ?? ''}`).join('\n') +
    `\n|RD2-team1=${team(names[0], 'ENG')}\n|RD2-score1=\n|RD2-team2=${team(names[3], 'ENG')}\n|RD2-score2=\n}}`;
  const t = L.parseWikiBracket('Text ' + block(['A (Dartspieler)|A', 'B', 'C', 'D'], [3, 1, 0, 3]));
  assert.deepEqual(t.players.map((p) => p.name), ['A', 'B', 'C', 'D']);
  assert.equal(t.players[0].seed, 1);
  assert.deepEqual(t.rounds, ['Halbfinale', 'Finale']);
  assert.deepEqual(t.real, { '0-0': 0, '0-1': 3 });
  assert.equal(t.scores['0-0'], '3:1');
  assert.deepEqual(L.wikiRef('https://de.wikipedia.org/wiki/PDC_World_Darts_Championship_2027'), { lang: 'de', title: 'PDC World Darts Championship 2027' });
});

test('Flaggen', () => {
  assert.equal(L.flag('DEU'), '🇩🇪');
  assert.equal(L.flag('NLD'), '🇳🇱');
  assert.ok(L.flag('ENG').startsWith('🏴'));
});
