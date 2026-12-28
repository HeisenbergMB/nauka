import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRequirements, reqErrors, dictError } from '../tools/load-data.js';
import { coverage, coverageOf } from '../tools/req-coverage.js';

const dict = { W1: 'idiomy', 'W2c-wish': 'I wish', S15: 'spójniki' };

test('req: brak pola jest poprawny, poprawne kody przechodzą', () => {
  assert.deepEqual(reqErrors({ id: 'q' }, dict), []);
  assert.deepEqual(reqErrors({ id: 'q' }, null), []);
  assert.deepEqual(reqErrors({ req: ['W1', 'W2c-wish'] }, dict), []);
});

test('req: nieznany kod, pusta lista, zły typ, powtórzenie i brak słownika są błędami', () => {
  assert.match(reqErrors({ req: ['W9'] }, dict)[0], /nieznany kod/);
  assert.match(reqErrors({ req: [] }, dict)[0], /niepustą tablicą/);
  assert.match(reqErrors({ req: 'W1' }, dict)[0], /niepustą tablicą/);
  assert.match(reqErrors({ req: ['W1', 'W1'] }, dict)[0], /powtórzony/);
  assert.match(reqErrors({ req: ['toString'] }, dict)[0], /nieznany kod/);
  assert.equal(reqErrors({ req: ['W1'] }, null).length, 1);
});

test('słownik wymagań angielskiego ma komplet kodów z PDF 2026/27, a raport pokrycia działa', () => {
  const d = loadRequirements('angielski');
  assert.equal(Object.keys(d).length, 84);
  for (const c of ['W1', 'W2e', 'W2c-sooner', 'W3-hist', 'W4-NZ', 'S24', 'R17', 'L14', 'C7', 'P1', 'SGEO', 'RHOL']) assert.ok(d[c], c);
  assert.doesNotThrow(() => coverage('angielski'));
});

test('coverageOf: unikalne pytania na kod, tylko arkusze z prefiksem, id spoza danych pomijane', () => {
  const dict = { A: 'a', B: 'b', C: 'c' };
  const data = { questions: [{ id: 'q1', req: ['A', 'B'] }, { id: 'q2', req: ['A'] }, { id: 'q3' }] };
  const sheets = { sheets: [
    { id: 's-en-woj-01', tasks: [{ items: ['q1', 'q2', 'q-brak'] }, { items: ['q3'] }] },
    { id: 's-en-woj-02', tasks: [{ items: ['q1'] }] },
    { id: 's-en-rej-01', tasks: [{ items: ['q2'] }] },
  ] };
  const r = coverageOf(dict, data, sheets, 's-en-woj-');
  assert.deepEqual([...r.perSheet.keys()], ['s-en-woj-01', 's-en-woj-02']);
  assert.equal(r.total.get('A'), 2);
  assert.equal(r.total.get('B'), 1);
  assert.deepEqual(r.missing, ['C']);
  assert.equal(r.perSheet.get('s-en-woj-02').get('A'), 1);
});

test('dictError: kształt słownika', () => {
  assert.equal(dictError(null), null);
  assert.equal(dictError({ A: 'a' }), null);
  assert.ok(dictError([]));
  assert.ok(dictError({ A: '' }));
  assert.ok(dictError({ A: 1 }));
});

// ---- egzekwowanie pokrycia wymagań w arkuszach wojewódzkich 03–22 ----
import { loadData } from '../tools/load-data.js';
import { sheetMax } from '../js/sheets.js';

const REAL = (() => {
  const cov = coverage('angielski');
  const { data, sheets } = loadData('angielski');
  return { cov, byId: new Map(data.questions.map((q) => [q.id, q])), sheets: sheets.sheets };
})();
const NEW_SHEETS = Array.from({ length: 20 }, (_, i) => `s-en-woj-${String(i + 3).padStart(2, '0')}`);

test('wymagania: każdy kod ze słownika jest pokryty', () => {
  assert.deepEqual(REAL.cov.missing, [], 'niepokryte kody');
});

test('wymagania: każdy kod występuje w co najmniej 2 arkuszach wojewódzkich', () => {
  const thin = Object.keys(REAL.cov.dict).filter((c) => [...REAL.cov.perSheet.values()].filter((m) => m.has(c)).length < 2);
  assert.deepEqual(thin, [], 'kody w mniej niż 2 arkuszach');
});

test('arkusze s-en-woj-03…22: 100 punktów i ≥90% pytań z polem req', () => {
  for (const id of NEW_SHEETS) {
    const sh = REAL.sheets.find((s) => s.id === id);
    assert.ok(sh, `brak arkusza ${id}`);
    assert.equal(sheetMax(sh, REAL.byId), 100, `${id}: suma punktów`);
    const ids = sh.tasks.flatMap((t) => t.items);
    const without = ids.filter((q) => !(REAL.byId.get(q) || {}).req);
    assert.ok(without.length <= ids.length * 0.1, `${id}: ${without.length} z ${ids.length} pytań bez req: ${without.join(', ')}`);
  }
});
