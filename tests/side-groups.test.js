// Menu boczne i strona główna: etapy zwijane przyciskiem; domyślnie otwarty najwyższy i ten z bieżącym działem.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootApp } from './helpers/app-env.js';

const side = () => [...document.querySelectorAll('#side .side-head')].map((h) => [h.textContent.trim(), h.querySelector('.group-toggle').getAttribute('aria-expanded'), document.getElementById(h.querySelector('.group-toggle').getAttribute('aria-controls')).hidden]);

test('menu boczne: szkolny i rejonowy zwinięte, wojewódzki rozwinięty; klik przełącza; bieżący dział otwiera swój etap', async () => {
  const app = await bootApp();
  await app.goto('#/subject/angielski');
  await app.goto('#/');
  const heads = side();
  assert.deepEqual(heads.map((h) => h[1]), ['false', 'false', 'true']);
  assert.deepEqual(heads.map((h) => h[2]), [true, true, false]);

  const toggles = () => [...document.querySelectorAll('#side .group-toggle')];
  toggles()[0].click();
  assert.deepEqual(side().map((h) => h[1]), ['true', 'false', 'true'], 'klik rozwija szkolny');
  toggles()[2].click();
  assert.deepEqual(side().map((h) => h[1]), ['true', 'false', 'false'], 'klik zwija wojewódzki');

  await app.goto('#/settings');
  assert.deepEqual(side().map((h) => h[1]), ['true', 'false', 'false'], 'stan zostaje po zmianie ekranu');

  await app.goto('#/topic/rej-gramatyka');
  assert.deepEqual(side().map((h) => h[1]), ['true', 'true', 'false'], 'wejście w dział rejonowy rozwija rejonowy');
});

test('strona główna (wąski ekran): ten sam układ zwijania etapów', async () => {
  // ten sam proces i ta sama aplikacja co w teście wyżej (app.js jest singletonem)
  window.location.hash = '#/';
  await new Promise((r) => setTimeout(r, 30));
  const home = [...document.querySelectorAll('#main .side-head .group-toggle')];
  assert.equal(home.length, 3);
  assert.deepEqual(home.map((b) => b.getAttribute('aria-expanded')), ['false', 'false', 'true']);
  home[0].click();
  assert.equal(home[0].getAttribute('aria-expanded'), 'true');
  assert.equal(document.getElementById(home[0].getAttribute('aria-controls')).hidden, false);
});
