// Ukryty przedmiot (`hidden: true` w subjects.json): dane zostają, ale aplikacja go nie pokazuje.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bootApp } from './helpers/app-env.js';

const { subjects } = JSON.parse(readFileSync(new URL('../data/subjects.json', import.meta.url), 'utf8'));

test('chemia jest ukryta w produkcyjnym subjects.json, a jej dane i status active zostają', () => {
  const chem = subjects.find((s) => s.id === 'chemia');
  assert.equal(chem.hidden, true);
  assert.equal(chem.status, 'active');
});

test('aplikacja z ukrytą chemią startuje na angielskim, bez przełącznika i bez dostępu do chemii', async () => {
  const app = await bootApp({ keepHidden: true });
  const links = [...app.main.querySelectorAll('a')].map((a) => a.getAttribute('href'));
  assert.ok(!links.includes('#/subject/chemia'), 'link do chemii nie powinien być widoczny');
  assert.ok(!app.main.querySelector('.subject-switch'), 'przy jednym przedmiocie przełącznik znika');
  assert.ok(!/chemi/i.test(app.main.textContent), 'na stronie głównej nie ma słowa „chemia”');
  const hash = await app.goto('#/subject/chemia');
  assert.ok(/Nie znaleziono przedmiotu/.test(app.main.textContent), `ręczne wejście w #/subject/chemia: ${hash}`);
  const state = JSON.parse(localStorage.getItem('chemia8.v1') || 'null');
  assert.ok(!state || state.settings.subject !== 'chemia', 'wybór przedmiotu nie przełącza się na ukrytą chemię');
});
