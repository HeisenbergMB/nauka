// Słabe miejsca: statystyki per kod wymagania i rodzaj zadania.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { areaStats, kindStats, drillPool, sheetTrend, areaLabel, isLexical } from '../js/weak.js';

const dict = { S15: 'S-II.1.15 as soon as, unless, although', C1: 'S-I.2.1 główna myśl', L12: 'obszar leksykalny 12: nauka i technika (łączy S-I.1.12, S-II.2 i R-I.2)', W1: 'W-I.1 wyrażenia idiomatyczne' };
const q = (id, req) => ({ id, req });

test('areaLabel: bez odwołań do PDF i dopisku „(łączy …)”, z wielką literą', () => {
  assert.equal(areaLabel('S15', dict.S15), 'As soon as, unless, although');
  assert.equal(areaLabel('L12', dict.L12), 'Nauka i technika');
  assert.equal(areaLabel('C1', dict.C1), 'Główna myśl');
  assert.equal(areaLabel('X', ''), 'X');
  assert.equal(areaLabel('W2c-rather', "W-I.2c I'd rather – tylko konstrukcje z innym podmiotem; zwykłe would rather należy do S1"), "I'd rather", 'uwaga do tagowania nie trafia do ucznia');
  assert.equal(areaLabel('S2', 'S-II.1.2 so + przym., such + a/an/- + rzecz.'), 'So + przymiotnik, such + a/an + rzeczownik');
  assert.ok(isLexical('L3') && !isLexical('S15') && !isLexical('SGEO'));
});

test('areaStats: skuteczność z kart, próg odpowiedzi, L osobno, sortowanie od najsłabszych', () => {
  const qs = [q('a', ['S15', 'L12']), q('b', ['S15']), q('c', ['C1']), q('d', ['W1']), q('e', ['C1', 'W1']), q('x', ['ZLY']), { id: 'bez-req' }];
  const cards = { a: { ok: 1, bad: 3 }, b: { ok: 0, bad: 2 }, c: { ok: 4, bad: 0 }, d: { ok: 1, bad: 0 }, e: { ok: 4, bad: 1 }, x: { ok: 9, bad: 0 }, 'bez-req': { ok: 9, bad: 9 } };
  const r = areaStats(qs, cards, dict, 5);
  assert.deepEqual(r.skills.map((a) => [a.code, a.n, a.ok, a.bad]), [['S15', 6, 1, 5], ['W1', 6, 5, 1], ['C1', 9, 8, 1]], 'od najsłabszych: 17%, 83%, 89%');
  assert.equal(r.skills[0].rate, 1 / 6);
  assert.equal(r.skills[0].label, 'As soon as, unless, although');
  assert.deepEqual(r.lexical, [], 'L12 ma 4 odpowiedzi');
  assert.equal(r.unrated, 1, 'L12 ma 4 odpowiedzi – za mało');
  assert.ok(!r.skills.some((a) => a.code === 'ZLY'), 'nieznany kod pomijany');
  const r2 = areaStats(qs, cards, dict, 4);
  assert.deepEqual(r2.lexical.map((a) => a.code), ['L12']);
});

test('areaStats: brak odpowiedzi daje puste listy', () => {
  assert.deepEqual(areaStats([q('a', ['S15'])], {}, dict), { skills: [], lexical: [], unrated: 0 });
});

test('kindStats: skuteczność per rodzaj zadania z kart pytań zadania', () => {
  const sheets = [{ tasks: [{ kind: 'gap-fill', items: ['a', 'b'] }, { kind: 'tf', items: ['c'] }] }, { tasks: [{ kind: 'gap-fill', items: ['d'] }] }];
  const cards = { a: { ok: 0, bad: 3 }, b: { ok: 1, bad: 1 }, c: { ok: 5, bad: 0 }, d: { ok: 0, bad: 1 } };
  const r = kindStats(sheets, cards, { 'gap-fill': 'Luki' }, 5);
  assert.deepEqual(r.map((a) => [a.kind, a.label, a.n, a.rate]), [['gap-fill', 'Luki', 6, 1 / 6], ['tf', 'tf', 5, 1]]);
});

test('drillPool bierze tylko z podanej puli (ukryte pytania nie wyciekają)', () => {
  const pool = [q('a', ['S15']), q('b', ['C1']), { id: 'c' }];
  assert.deepEqual(drillPool(pool, 'S15').map((x) => x.id), ['a']);
  assert.deepEqual(drillPool(pool, 'ZZ'), []);
});

test('sheetTrend: tylko zatwierdzone arkusze wskazanego formatu i przedmiotu, po czasie', () => {
  const exams = [
    { t: 3, subject: 'en', scope: 'sheet:w2', sheet: 'w2', pct: 70 },
    { t: 1, subject: 'en', scope: 'sheet:w1', sheet: 'w1', pct: 50 },
    { t: 2, subject: 'en', scope: 'sheet:r1', sheet: 'r1', pct: 99 },
    { t: 4, subject: 'inny', scope: 'sheet:w1', sheet: 'w1', pct: 10 },
    { t: 5, subject: 'en', scope: null, pct: 10 },
  ];
  assert.deepEqual(sheetTrend(exams, 'en', ['w1', 'w2']).map((e) => [e.sheet, e.pct]), [['w1', 50], ['w2', 70]]);
});
