// Fiszki: odpowiedź pokazuje pytanie, odpowiedź, przykłady i uwagę; angielski ma kontekst w każdej fiszce.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootApp } from './helpers/app-env.js';
import { loadData } from '../tools/load-data.js';

const text = (n) => n.textContent.replace(/\s+/g, ' ');

test('ekran fiszki: po odkryciu odpowiedzi widać pytanie, odpowiedź, przykłady i „Dobrze wiedzieć”', async () => {
  const app = await bootApp({ hash: '#/' });
  await app.goto('#/subject/angielski');
  await app.goto('#/flash/slownictwo');
  const card = () => app.main.querySelector('.flashcard');
  const front = text(card());
  assert.match(front, /Pytanie/);
  assert.ok(!card().querySelector('.flash-note'), 'przed odkryciem nie ma uwagi');
  card().click();
  const c = card();
  assert.match(text(c), /Odpowiedź/);
  assert.ok(c.querySelector('.flash-recall'), 'przypomnienie pytania');
  assert.ok(c.querySelector('.flash-ex'), 'przykłady');
  assert.match(text(c.querySelector('.flash-note')), /^Dobrze wiedzieć:/);
});

test('angielski: każda fiszka ma uwagę (kontekst), a fiszki gramatyki i słownictwa także przykład', () => {
  const { data } = loadData('angielski');
  const weak = [];
  for (const f of data.flash) {
    if (!f.note || f.note.length < 40) weak.push(`${f.id}: za krótka uwaga`);
    if (/(gram|slow)/.test(f.topic) && !(f.examples && f.examples.length)) weak.push(`${f.id}: brak przykładu`);
    if (f.front.length < 8) weak.push(`${f.id}: pytanie zbyt skąpe`);
  }
  assert.deepEqual(weak, []);
});
