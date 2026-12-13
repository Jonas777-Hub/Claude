// Tests für Aufgaben-Termine (Zeiträume, Rotation, Countdown, Erinnerungen, Abgleich)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { periodOf, responsible, countdownText, instancesOn, dueRemindersFor, parseQuick } from '../aufgaben-termine/logic.js';
import { merge, stable } from '../aufgaben-termine/cloud.js';

const base = () => ({ members: [{ id: 'j', name: 'Jonas' }, { id: 'n', name: 'Noortje' }], events: [], tasks: [], done: [], rewards: [], redeemed: [] });

test('wöchentlich: Zeitraum Mo–So, Frist Sonntag, abwechselnd', () => {
  const t = { id: 't', freq: { type: 'weekly', every: 1, dueWeekday: 6 }, start: '2026-12-01', assign: { mode: 'rotate', ids: ['j', 'n'] } };
  const p1 = periodOf(t, '2026-12-16');
  assert.equal(p1.start, '2026-12-14'); assert.equal(p1.deadline, '2026-12-20');
  const p2 = periodOf(t, '2026-12-21');
  assert.notDeepEqual(responsible(t, p1), responsible(t, p2));
});

test('tägliche Countdown-Erinnerung: noch 5 Tage … letzter Tag … überfällig', () => {
  const S = base();
  S.tasks.push({ id: 't', title: 'Bad putzen', freq: { type: 'weekly', every: 1, dueWeekday: 6 }, start: '2026-12-01', assign: { mode: 'each', ids: ['j'] }, remind: { on: true, time: '17:00' } });
  const texts = ['2026-12-15', '2026-12-19', '2026-12-20'].map((d) => dueRemindersFor(S, ['j'], d, '17:05')[0].body);
  assert.match(texts[0], /Hey Jonas.*Bad putzen.*noch 5 Tage/);
  assert.match(texts[1], /noch 1 Tag/);
  assert.match(texts[2], /letzte Tag/);
  assert.equal(dueRemindersFor(S, ['j'], '2026-12-15', '16:59')[0].ready, false); // erst zur eingestellten Uhrzeit
  assert.equal(dueRemindersFor(S, ['n'], '2026-12-15', '17:05').length, 0); // nur für die zuständige Person
  S.done.push({ id: 'c', taskId: 't', period: '2026-12-14', memberId: 'j', approved: true });
  assert.equal(dueRemindersFor(S, ['j'], '2026-12-16', '17:05').length, 0); // erledigt → keine Erinnerung mehr
  const once = { id: 'o', freq: { type: 'once', date: '2026-12-10' }, start: '2026-12-01', assign: { mode: 'each', ids: ['j'] } };
  assert.match(countdownText({ ...instancesOn({ ...base(), tasks: [once] }, '2026-12-12')[0] }), /2 Tage überfällig/);
});

test('Termin-Erinnerung 30 Min. vorher und 1 Tag vorher', () => {
  const S = base();
  S.events.push({ id: 'e', title: 'Zahnarzt', date: '2026-12-14', time: '15:00', who: ['j'], repeat: 'none', remindMin: '30' });
  S.events.push({ id: 'f', title: 'Elternabend', date: '2026-12-15', time: '19:00', who: [], repeat: 'none', remindMin: '1440' });
  assert.equal(dueRemindersFor(S, ['j'], '2026-12-14', '14:20').filter((r) => r.key.startsWith('e|e')).length, 0);
  assert.match(dueRemindersFor(S, ['j'], '2026-12-14', '14:35').find((r) => r.key.startsWith('e|e')).body, /In 25 Min/);
  assert.equal(dueRemindersFor(S, ['n'], '2026-12-14', '14:35').filter((r) => r.key.startsWith('e|e')).length, 0);
  assert.match(dueRemindersFor(S, ['n'], '2026-12-14', '19:00').find((r) => r.key.startsWith('e|f')).body, /Morgen um 19:00/);
});

test('Schnelleingabe', () => {
  assert.deepEqual(parseQuick('Zahnarzt morgen 15 Uhr', '2026-12-13'), { title: 'Zahnarzt', date: '2026-12-14', time: '15:00' });
  assert.deepEqual(parseQuick('Oma 24.12.', '2026-12-13'), { title: 'Oma', date: '2026-12-24', time: null });
});

test('Abgleich: eigene offene Änderungen bleiben, Server gewinnt sonst', () => {
  const S = { ...base(), events: [{ id: 'a', title: 'lokal neu' }, { id: 'b', title: 'lokal geändert' }] };
  const snap = { 'event:b': stable({ id: 'b', title: 'alt' }), 'event:c': stable({ id: 'c', title: 'lokal gelöscht' }) };
  const rows = [{ kind: 'event', id: 'b', data: { id: 'b', title: 'Server' } }, { kind: 'event', id: 'c', data: { id: 'c', title: 'lokal gelöscht' } }, { kind: 'event', id: 'd', data: { title: 'vom Partner', id: 'd' } }];
  const { colls } = merge(S, rows, snap);
  assert.deepEqual(colls.events.map((e) => e.title).sort(), ['lokal geändert', 'lokal neu', 'vom Partner']);
});
