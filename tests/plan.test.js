// Plan do egzaminu: harmonogram z dat (czyste funkcje, „dzisiaj” wstrzykiwane).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, planSummary, dayFor, dayKey, daysBetween, answeredOn, plural } from '../js/plan.js';

const ids = Array.from({ length: 20 }, (_, i) => `s-${i + 3}`);
const plan = () => buildPlan({ start: '2027-01-04', exam: '2027-02-16', minutes: 60, sheetIds: ids });

test('daysBetween: dni kalendarzowe niezależnie od zmiany czasu', () => {
  assert.equal(daysBetween('2027-01-04', '2027-02-16'), 43);
  assert.equal(daysBetween('2027-03-27', '2027-03-29'), 2); // zmiana czasu w nocy 28.03
  assert.equal(daysBetween('2027-02-16', '2027-02-16'), 0);
});

test('dayKey: lokalna północ to ten sam dzień (bez toISOString)', () => {
  assert.equal(dayKey(new Date(2027, 0, 4, 0, 0, 0)), '2027-01-04');
  assert.equal(dayKey(new Date(2027, 0, 4, 23, 59, 59)), '2027-01-04');
});

test('harmonogram 4.01–16.02.2027: 44 dni, 11 arkuszy w weekendy, próba generalna 13.02', () => {
  const p = plan();
  assert.equal(p.length, 44);
  assert.equal(p[0].key, '2027-01-04');
  assert.equal(p.at(-1).key, '2027-02-16');
  assert.equal(p.at(-1).kind, 'exam');
  assert.deepEqual(planSummary(p), { days: 44, sheets: 11, hours: 59 });
  const sheets = p.filter((d) => d.sheet);
  assert.deepEqual(sheets.map((d) => d.key), ['2027-01-09', '2027-01-10', '2027-01-16', '2027-01-17', '2027-01-23', '2027-01-24', '2027-01-30', '2027-01-31', '2027-02-06', '2027-02-07', '2027-02-13']);
  assert.deepEqual(sheets.map((d) => d.sheet), ids.slice(0, 11), 'arkusze po kolei');
  assert.deepEqual(sheets.filter((d) => d.rehearsal).map((d) => d.key), ['2027-02-13']);
  const by = Object.fromEntries(p.map((d) => [d.key, d]));
  assert.equal(by['2027-02-14'].kind, 'review');
  assert.equal(by['2027-02-15'].kind, 'light');
  assert.equal(by['2027-01-04'].kind, 'daily');
  assert.equal(by['2027-01-04'].phase, 'start');
  assert.equal(by['2027-02-08'].phase, 'finisz');
  assert.equal(by['2027-01-20'].phase, 'trening');
  assert.ok(p.filter((d) => d.kind === 'daily').every((d) => d.minutes === 60));
});

test('mało arkuszy: dni arkuszowe bez arkusza stają się zwykłą nauką; zły zakres dat daje pusty plan', () => {
  const p = buildPlan({ start: '2027-01-04', exam: '2027-02-16', sheetIds: ['a', 'b'] });
  assert.equal(p.filter((d) => d.sheet).length, 2);
  assert.equal(p.find((d) => d.key === '2027-01-16').kind, 'daily');
  assert.deepEqual(buildPlan({ start: '2027-02-16', exam: '2027-01-04' }), []);
  assert.deepEqual(buildPlan({ start: '2027-01-04', exam: '2027-01-04' }), []);
});

test('dayFor: przed startem, w trakcie, w dniu egzaminu i po egzaminie', () => {
  const p = plan();
  assert.deepEqual(dayFor(p, '2026-12-28'), { before: 7 });
  assert.equal(dayFor(p, '2027-01-04').day.index, 0);
  assert.equal(dayFor(p, '2027-01-09').day.kind, 'sheet');
  assert.equal(dayFor(p, '2027-02-16').day.kind, 'exam');
  assert.deepEqual(dayFor(p, '2027-02-17'), { after: true });
  assert.equal(dayFor([], '2027-01-04'), null);
});

test('answeredOn: liczy pytania z odpowiedzią w danym dniu lokalnym', () => {
  const t = (h) => new Date(2027, 0, 5, h, 0).getTime();
  const cards = { a: { last: t(0) }, b: { last: t(23) }, c: { last: new Date(2027, 0, 4, 23, 59).getTime() }, d: {} };
  assert.equal(answeredOn(cards, '2027-01-05'), 2);
  assert.equal(answeredOn(cards, '2027-01-04'), 1);
});

test('plural: polska odmiana liczebników', () => {
  const f = (n) => plural(n, 'obszar', 'obszary', 'obszarów');
  assert.deepEqual([1, 2, 4, 5, 12, 14, 21, 22, 25, 112].map(f), ['obszar', 'obszary', 'obszary', 'obszarów', 'obszarów', 'obszarów', 'obszarów', 'obszary', 'obszarów', 'obszarów']);
});

test('minuty arkusza z formatu: dzień arkuszowy = czas arkusza + przegląd', () => {
  const p = buildPlan({ start: '2027-01-04', exam: '2027-02-16', sheetIds: ids, sheetMinutes: 90 });
  assert.equal(p.find((d) => d.sheet).minutes, 120);
});
