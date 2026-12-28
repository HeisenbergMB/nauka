// Lista arkuszy: najwyższy etap rozwinięty, niższe zwinięte; nagłówek-przycisk zwija i rozwija; stan jest pamiętany.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootApp } from './helpers/app-env.js';

const state = () => [...document.querySelectorAll('.format-group')].map((g) => [g.querySelector('.format-toggle').getAttribute('aria-expanded'), g.querySelector('.format-body').hidden]);

test('lista arkuszy: wojewódzki rozwinięty, szkolny i rejonowy zwinięte; klik przełącza; stan przeżywa powrót', async () => {
  const app = await bootApp({ hash: '#/sheets' });
  await app.goto('#/subject/angielski');
  await app.goto('#/sheets');
  const toggles = () => [...app.main.querySelectorAll('.format-toggle')];
  assert.equal(toggles().length, 3);
  assert.deepEqual(state(), [['false', true], ['false', true], ['true', false]]);
  assert.match(toggles()[2].textContent, /wojewódzki/i);

  toggles()[0].click();
  assert.deepEqual(state(), [['true', false], ['false', true], ['true', false]], 'klik rozwija szkolny');
  toggles()[2].click();
  assert.deepEqual(state(), [['true', false], ['false', true], ['false', true]], 'klik zwija wojewódzki');
  toggles()[2].click();
  assert.equal(state()[2][0], 'true', 'drugi klik rozwija z powrotem');

  await app.goto('#/settings');
  await app.goto('#/sheets');
  assert.deepEqual(state(), [['true', false], ['false', true], ['true', false]], 'po powrocie stan z sesji, nie domyślny');
});
