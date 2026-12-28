// Lista arkuszy: najwyższy etap rozwinięty, niższe zwinięte.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootApp } from './helpers/app-env.js';

test('lista arkuszy: wojewódzki rozwinięty, szkolny i rejonowy zwinięte', async () => {
  const app = await bootApp({ hash: '#/sheets' });
  await app.goto('#/subject/angielski');
  await app.goto('#/sheets');
  const groups = [...app.main.querySelectorAll('details.format-group')];
  assert.equal(groups.length, 3);
  assert.deepEqual(groups.map((g) => g.open), [false, false, true]);
  assert.match(groups[2].querySelector('summary').textContent, /wojewódzki/i);
});
