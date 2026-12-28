// Ekrany planu i słabych miejsc w aplikacji (angielski): trasy, karta „Dziś”, ćwiczenie obszaru, bez wycieku ukrytych pytań.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { bootApp } from './helpers/app-env.js';

let app;
let plan;
let store;
before(async () => {
  app = await bootApp({ hash: '#/' });
  await app.goto('#/subject/angielski');
  plan = await import('../js/screens/plan.js');
  store = await import('../js/store.js');
});

const text = (n) => n.textContent.replace(/\s+/g, ' ');

test('menu i strona główna mają plan i słabe miejsca', async () => {
  await app.goto('#/');
  const links = [...document.querySelectorAll('a')].map((a) => a.getAttribute('href'));
  assert.ok(links.includes('#/plan'));
  assert.ok(links.includes('#/weak'));
});

test('karta „Dziś”: przed startem pokazuje datę startu, w dniu arkusza link do arkusza, po egzaminie nic', () => {
  assert.match(text(plan.todayCard(new Date(2026, 11, 28, 10))), /Plan startuje 4 stycznia \(za 7 dni\)/);
  const mon = plan.todayCard(new Date(2027, 0, 4, 9));
  assert.match(text(mon), /Dziś w planie · Start: diagnoza/);
  assert.match(text(mon), /Powtórka na dziś/);
  const sat = plan.todayCard(new Date(2027, 0, 9, 9));
  assert.match(text(sat), /Arkusz: Arkusz 3 – etap wojewódzki/);
  assert.ok(sat.querySelector('a[href="#/sheet/s-en-woj-03"]'));
  const gen = plan.todayCard(new Date(2027, 1, 13, 9));
  assert.match(text(gen), /Próba generalna/);
  assert.match(text(plan.todayCard(new Date(2027, 1, 16, 9))), /Dzień egzaminu/);
  assert.equal(plan.todayCard(new Date(2027, 1, 17, 9)), null);
});

test('ekran planu: 44 dni, podsumowanie i uczciwa informacja o liczbie arkuszy', async () => {
  await app.goto('#/plan');
  assert.equal(document.querySelectorAll('.plan-day').length, 44);
  assert.match(text(app.main), /44 dni, ok\. 59 godzin, 11 pełnych arkuszy z 20/);
  assert.equal(document.querySelectorAll('.plan-day.sheet').length, 11);
});

test('stara albo wyczyszczona data egzaminu w Ustawieniach: komunikat zamiast cichego zniknięcia planu', async () => {
  const set = (v) => store.update((s) => (s.settings.examDates.angielski = v));
  set('2026-12-03');
  assert.match(text(plan.todayCard(new Date(2027, 0, 4, 9))), /wcześniejsza niż start planu/);
  await app.goto('#/plan');
  assert.match(text(app.main), /wcześniejsza niż start planu/);
  assert.ok(app.main.querySelector('a[href="#/settings"]'));
  set('');
  assert.match(text(plan.todayCard(new Date(2027, 0, 4, 9))), /Data egzaminu jest pusta/);
  set('2027-02-23'); // inna poprawna data: plan się przelicza (7 dni dłużej)
  await app.goto('#/plan');
  assert.equal(document.querySelectorAll('.plan-day').length, 51);
  store.update((s) => delete s.settings.examDates.angielski);
});

test('słabe miejsca bez danych: pusty stan z linkiem do arkuszy; ćwiczenie nieznanego obszaru = „nie znaleziono”', async () => {
  await app.goto('#/weak');
  assert.match(text(app.main), /Jeszcze za mało danych/);
  assert.ok(app.main.querySelector('a[href="#/sheets"]'));
  await app.goto('#/weak/ZZZ');
  assert.match(text(app.main), /Nie znaleziono obszaru/);
  await app.goto('#/weak/S15');
  assert.match(text(app.main), /Za mało pytań w ćwiczeniach/, 'pytania z niezatwierdzonych arkuszy nie są w puli ćwiczeń');
});

test('po zatwierdzeniu arkusza: ranking słabych miejsc i ćwiczenie obszaru tylko z odblokowanych pytań', async () => {
  const { DATA } = await import('../js/data.js');
  const { record } = await import('../js/leitner.js');
  const sheet = DATA.sheets.sheets.find((s) => s.id === 's-en-woj-03');
  const ids = sheet.tasks.flatMap((t) => t.items);
  const byId = new Map(DATA.questions.map((q) => [q.id, q]));
  // pierwsze 50 pytań błędnie, reszta dobrze
  ids.forEach((id, i) => record(id, i >= 50));
  store.addExamResult({ t: Date.now(), subject: 'angielski', scope: 'sheet:s-en-woj-03', sheet: 's-en-woj-03', pct: 50, score: 50, total: 100, points: 50, max: 100 });
  await app.goto('#/weak');
  assert.ok(app.main.querySelectorAll('.weak-row').length > 0, 'są obszary do pokazania');
  assert.match(text(app.main), /Wyniki arkuszy: etap wojewódzki/);
  const drill = app.main.querySelector('a[href^="#/weak/"]');
  assert.ok(drill, 'jest przycisk Ćwicz');
  const code = drill.getAttribute('href').slice('#/weak/'.length);
  await app.goto(`#/weak/${code}`);
  assert.ok(!/Za mało pytań|Nie znaleziono/.test(text(app.main)), 'quiz się uruchomił');
  const sealed = new Set(DATA.sheets.sheets.filter((s) => s.id !== 's-en-woj-03').flatMap((s) => s.tasks.flatMap((t) => t.items)));
  const { practiceQuestions } = await import('../js/practice.js');
  assert.ok(practiceQuestions().every((q) => !sealed.has(q.id)), 'pula ćwiczeń nie zawiera ukrytych pytań');
  assert.ok(byId.size > 0);
});

test('plan wskazuje następny niezatwierdzony arkusz, gdy uczeń zrobił któryś poza kolejnością', async () => {
  // s-en-woj-03 jest już zatwierdzony (poprzedni test); soboty planu zaczynają się od niego, dalej kolejne niezatwierdzone
  const first = plan.todayCard(new Date(2027, 0, 9, 9));
  assert.ok(first.querySelector('a[href="#/sheet/s-en-woj-03"]'));
  assert.match(text(first), /✓/);
  const second = plan.todayCard(new Date(2027, 0, 10, 9));
  assert.ok(second.querySelector('a[href="#/sheet/s-en-woj-04"]'), 'drugi dzień arkuszowy to pierwszy niezatwierdzony');
  assert.ok(!/✓/.test(text(second)));
});
