// Plan do egzaminu (#/plan), słabe miejsca (#/weak) i ćwiczenie wybranego obszaru (#/weak/<kod>).
// Plan jest wyliczany z dat w subjects.json (plan.start, examDate) – nic nie trafia do localStorage.

import { h } from '../dom.js';
import * as store from '../store.js';
import { withIcon } from '../icons.js';
import { DATA, sheetById, formatById } from '../data.js';
import { practiceQuestions, committedSheets } from '../practice.js';
import { buildExtra } from '../leitner.js';
import { runQuiz } from '../quiz.js';
import { notFound } from '../ui.js';
import { examDateOf, plDays } from '../countdown.js';
import { KIND_LABELS } from '../sheets.js';
import { buildPlan, planSummary, dayFor, dayKey, answeredOn, plural, daysBetween, DAILY_TARGET, REVIEW_MINUTES } from '../plan.js';
import { areaStats, kindStats, drillPool, sheetTrend, areaLabel, DRILL_MIN, DRILL_SIZE, MIN_ANSWERS } from '../weak.js';

const KIND_TEXT = { daily: 'Nauka', sheet: 'Arkusz', review: 'Przegląd błędów', light: 'Lekka powtórka', exam: 'Egzamin' };
const PHASE_TEXT = { start: 'Start: diagnoza', trening: 'Trening', finisz: 'Finisz' };
const fmt = (key, opts) => new Date(...key.split('-').map((n, i) => (i === 1 ? Number(n) - 1 : Number(n)))).toLocaleDateString('pl-PL', opts);
const pct = (r) => `${Math.round(r * 100)}%`;
const hoursText = (n) => `${n} ${plural(n, 'godzina', 'godziny', 'godzin')}`;

/**
 * Stan planu aktywnego przedmiotu: { ctx } albo { problem } (powód, dla którego go nie ma) albo null (przedmiot bez cechy plan).
 * Arkusze w kolejności: najpierw już zatwierdzone (jak były robione), potem kolejne niezatwierdzone – dzięki temu plan
 * wskazuje „następny” arkusz także wtedy, gdy uczeń zrobił któryś poza kolejnością.
 */
function planState() {
  const cfg = DATA.subject && DATA.subject.plan;
  if (!cfg) return null;
  const exam = examDateOf();
  if (!exam) return { problem: 'Data egzaminu jest pusta w Ustawieniach, więc nie ma do czego liczyć planu.' };
  if (daysBetween(cfg.start, exam) <= 0) return { problem: `Data egzaminu w Ustawieniach (${fmt(exam, { day: 'numeric', month: 'long', year: 'numeric' })}) jest wcześniejsza niż start planu (${fmt(cfg.start, { day: 'numeric', month: 'long', year: 'numeric' })}).` };
  const all = DATA.sheets.sheets.filter((s) => s.format === cfg.sheetFormat).map((s) => s.id);
  const known = new Set(all);
  const solved = [];
  for (const e of [...store.get().exams].sort((a, b) => a.t - b.t)) {
    const id = e.subject === DATA.subject.id && typeof e.scope === 'string' && e.scope.startsWith('sheet:') ? e.scope.slice('sheet:'.length) : null;
    if (id && known.has(id) && !solved.includes(id)) solved.push(id);
  }
  const sheetIds = [...solved, ...all.filter((id) => !solved.includes(id))];
  const format = formatById(cfg.sheetFormat);
  const sheetMin = format ? format.minutes : 120;
  const days = buildPlan({ start: cfg.start, exam, minutes: cfg.minutesPerDay, sheetIds, sheetMinutes: sheetMin });
  return { ctx: { cfg, exam, days, sheetIds, sheetMin, format } };
}

const problemCard = (text) => h('section', { class: 'card' }, h('div', { class: 'eyebrow' }, 'Plan do egzaminu'), h('p', null, text), h('div', { class: 'btn-row' }, h('a', { class: 'btn', href: '#/settings' }, 'Ustawienia')));

/** Najsłabsze obszary umiejętności, które da się ćwiczyć (są pytania w ćwiczeniach). Liczone raz na ekran. */
function drillableWeak(limit = 5) {
  const stats = areaStats(DATA.questions, store.get().cards, DATA.requirements);
  const pool = practiceQuestions();
  return stats.skills.filter((a) => drillPool(pool, a.code).length >= DRILL_MIN).slice(0, limit);
}

const sharedFor = () => ({ weak: drillableWeak(5), done: committedSheets() });

/** Pozycje do zrobienia danego dnia: { label, min, href?, done? }. */
function dayItems(ctx, day, shared) {
  const m = day.minutes;
  if (day.kind === 'exam') return [{ label: 'Dzień egzaminu. Spokojnie, najwyżej przejrzyj fiszki.', min: 0 }];
  if (day.kind === 'light') return [{ label: 'Lekka powtórka na dziś i wczesny sen', min: m, href: '#/review' }];
  if (day.kind === 'sheet') {
    const sh = sheetById(day.sheet);
    const done = shared.done.has(day.sheet);
    return [
      { label: `${day.rehearsal ? 'Próba generalna: ' : 'Arkusz: '}${sh ? sh.title : day.sheet}`, min: ctx.sheetMin, href: `#/sheet/${day.sheet}`, done },
      { label: 'Przegląd, samoocena i zatwierdzenie wyniku', min: REVIEW_MINUTES, done },
    ];
  }
  const pick = shared.weak.length ? shared.weak[day.index % shared.weak.length] : null;
  // Zapasowo (zanim będą dane o słabych miejscach) działy z modułu o id = plan.sheetFormat, a gdy go nie ma – wszystkie aktywne.
  const inModule = DATA.topics.filter((t) => t.status === 'active' && t.module === ctx.cfg.sheetFormat);
  const topics = inModule.length ? inModule : DATA.topics.filter((t) => t.status === 'active');
  const topic = topics.length ? topics[day.index % topics.length] : null;
  const weakItem = pick
    ? { label: `Słaby obszar: ${pick.label} (${pct(pick.rate)})`, href: `#/weak/${pick.code}` }
    : topic
      ? { label: `Dział: ${topic.title}`, href: `#/topic/${topic.id}` }
      : { label: 'Ćwiczenie dodatkowe', href: '#/review/extra' };
  if (day.kind === 'review') return [{ label: 'Powtórka błędów z arkuszy', min: Math.round(m * 0.6), href: '#/review' }, { ...weakItem, min: m - Math.round(m * 0.6) }];
  const a = Math.round(m / 3);
  const b = Math.round((m * 5) / 12);
  return [{ label: 'Powtórka na dziś', min: a, href: '#/review' }, { ...weakItem, min: b }, { label: 'Fiszki i teoria', min: m - a - b, href: topic ? `#/topic/${topic.id}` : '#/' }];
}

const itemRow = (it) =>
  h('li', { class: it.done ? 'done' : null }, it.done ? h('span', { class: 'visually-hidden' }, 'zrobione: ') : null, it.href ? h('a', { href: it.href }, it.label) : it.label, it.min ? h('span', { class: 'muted' }, ` · ${it.min} min`) : null, it.done ? ' ✓' : null);

/** Karta „Dziś w planie” (strona główna i ekran planu); null, gdy przedmiot nie ma planu albo egzamin już minął. */
export function todayCard(now = new Date(), shared = null, onPlan = false) {
  const st = planState();
  if (!st) return null;
  if (st.problem) return problemCard(st.problem);
  const { ctx } = st;
  const today = dayKey(now);
  const r = dayFor(ctx.days, today);
  const more = onPlan ? null : h('a', { href: '#/plan', class: 'btn secondary' }, 'Cały plan');
  if (r.before != null) return h('section', { class: 'card' }, h('div', { class: 'eyebrow' }, 'Plan do egzaminu'), h('p', null, `Plan startuje ${fmt(ctx.days[0].key, { day: 'numeric', month: 'long' })} (za ${r.before} ${plDays(r.before)}). Do tego czasu możesz spokojnie przejrzeć teorię i fiszki.`), h('div', { class: 'btn-row' }, more));
  if (r.after) return null;
  const day = r.day;
  const answered = answeredOn(store.get().cards, today);
  const items = dayItems(ctx, day, shared || sharedFor());
  const daily = day.kind === 'daily' || day.kind === 'review';
  return h(
    'section',
    { class: 'card plan-today' },
    h('div', { class: 'eyebrow' }, `Dziś w planie · ${PHASE_TEXT[day.phase]}`),
    h('h2', null, `${day.rehearsal ? 'Próba generalna' : KIND_TEXT[day.kind]}${day.minutes ? ` · ${day.minutes} min` : ''}`),
    h('ul', { class: 'plan-items' }, items.map(itemRow)),
    daily ? h('p', { class: 'muted' }, answered >= DAILY_TARGET ? `Odpowiedzi dziś: ${answered}. Cel na dziś osiągnięty ✓` : `Odpowiedzi dziś: ${answered} z ok. ${DAILY_TARGET}.`) : null,
    h('div', { class: 'btn-row' }, more, h('a', { href: '#/weak', class: 'btn secondary' }, 'Słabe miejsca'))
  );
}

function planScreen(now = new Date()) {
  const st = planState();
  if (!st) return notFound('Ten przedmiot nie ma planu do egzaminu.');
  if (st.problem) return h('div', null, h('a', { class: 'back', href: '#/' }, '← Ekran główny'), h('h1', null, 'Plan do egzaminu'), problemCard(st.problem));
  const { ctx } = st;
  const sum = planSummary(ctx.days);
  const today = dayKey(now);
  const left = daysBetween(today, ctx.exam);
  const shared = sharedFor();
  const rehearsal = ctx.days.some((d) => d.rehearsal);
  const weeks = [];
  for (const d of ctx.days) {
    if (!weeks.length || d.weekday === 1) weeks.push([]);
    weeks[weeks.length - 1].push(d);
  }
  const rest = ctx.sheetIds.length - sum.sheets;
  const hours = Math.round(sum.hours);
  return h(
    'div',
    null,
    h('a', { class: 'back', href: '#/' }, '← Ekran główny'),
    h('h1', null, 'Plan do egzaminu'),
    h(
      'section',
      { class: 'card' },
      left >= 0 ? h('p', null, left === 0 ? h('strong', null, 'Egzamin dzisiaj') : [h('strong', null, `${left} ${plDays(left)}`), ` do egzaminu (${fmt(ctx.exam, { weekday: 'long', day: 'numeric', month: 'long' })}).`]) : h('p', null, 'Egzamin już się odbył.'),
      h('p', null, `Od ${fmt(ctx.days[0].key, { day: 'numeric', month: 'long' })}: ${sum.days} ${plural(sum.days, 'dzień', 'dni', 'dni')}, ok. ${hoursText(hours)}, ${sum.sheets} ${plural(sum.sheets, 'pełny arkusz', 'pełne arkusze', 'pełnych arkuszy')} z ${ctx.sheetIds.length}.`),
      h('p', { class: 'muted' }, `Pn–pt po ${ctx.cfg.minutesPerDay} min (powtórka, słaby obszar, fiszki). W sobotę i niedzielę pełny arkusz (${ctx.sheetMin} min + przegląd).${rehearsal ? ' Trzy dni przed egzaminem próba generalna, potem tylko przegląd błędów i lekka powtórka.' : ''}${rest > 0 ? ` Pozostałe ${rest} ${plural(rest, 'arkusz', 'arkusze', 'arkuszy')} możesz zrobić dodatkowo; ich pytania trafią do powtórek dopiero po zatwierdzeniu wyniku.` : ''}`)
    ),
    todayCard(now, shared, true),
    weeks.map((w, i) =>
      h(
        'section',
        null,
        h('div', { class: 'section-title' }, `Tydzień ${i + 1} · od ${fmt(w[0].key, { day: 'numeric', month: 'long' })}`),
        h(
          'ol',
          { class: 'plan-week' },
          w.map((d) => {
            const isToday = d.key === today;
            const past = d.key < today;
            const items = dayItems(ctx, d, shared);
            const sheetDone = d.sheet && shared.done.has(d.sheet);
            return h(
              'li',
              { class: `plan-day ${d.kind}${isToday ? ' today' : ''}${past ? ' past' : ''}`, 'aria-current': isToday ? 'date' : null },
              h('div', { class: 'plan-date' }, fmt(d.key, { weekday: 'short', day: 'numeric', month: 'numeric' })),
              h('div', null, h('strong', null, d.rehearsal ? 'Próba generalna' : KIND_TEXT[d.kind]), d.minutes ? h('span', { class: 'muted' }, ` · ${d.minutes} min`) : null, sheetDone ? [h('span', { class: 'visually-hidden' }, ' (zrobione)'), ' ✓'] : null, h('ul', { class: 'plan-items small' }, d.kind === 'daily' ? items.map((it) => h('li', null, it.label.replace(/ \(\d+%\)$/, ''))) : items.map(itemRow)))
            );
          })
        )
      )
    )
  );
}

const bar = (r) => h('span', { class: 'progress thin', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.round(r * 100)}%` }));

function areaRow(a, drillable) {
  return h(
    'li',
    { class: 'weak-row' },
    h('div', { class: 'weak-name' }, h('strong', null, a.label), h('span', { class: 'muted' }, ` · ${a.n} ${plural(a.n, 'odpowiedź', 'odpowiedzi', 'odpowiedzi')}`)),
    bar(a.rate),
    h('span', { class: 'weak-pct' }, pct(a.rate)),
    drillable ? h('a', { class: 'btn quiet', href: `#/weak/${a.code}`, 'aria-label': `Ćwicz: ${a.label}` }, 'Ćwicz') : null
  );
}

function weakScreen() {
  const cards = store.get().cards;
  const stats = areaStats(DATA.questions, cards, DATA.requirements);
  const pool = practiceQuestions();
  const drillable = (code) => drillPool(pool, code).length >= DRILL_MIN;
  const kinds = kindStats(DATA.sheets.sheets, cards, KIND_LABELS);
  const cfg = DATA.subject.plan;
  const format = cfg ? formatById(cfg.sheetFormat) : null;
  const trend = sheetTrend(store.get().exams, DATA.subject.id, DATA.sheets.sheets.filter((s) => !cfg || s.format === cfg.sheetFormat).map((s) => s.id));
  const empty = !stats.skills.length && !stats.lexical.length && !kinds.length;
  const list = (items, n) => (items.length ? h('ul', { class: 'weak-list' }, items.slice(0, n).map((a) => areaRow(a, drillable(a.code)))) : h('p', { class: 'muted' }, 'Za mało odpowiedzi, żeby ocenić.'));
  return h(
    'div',
    null,
    h('a', { class: 'back', href: '#/' }, '← Ekran główny'),
    h('h1', null, 'Słabe miejsca'),
    h('p', { class: 'muted' }, `Skuteczność ze wszystkich Twoich odpowiedzi, od najsłabszych. Obszar oceniamy dopiero po ${MIN_ANSWERS} odpowiedziach.`),
    empty
      ? h('section', { class: 'card' }, h('h2', null, 'Jeszcze za mało danych'), h('p', null, 'Ranking powstaje z odpowiedzi w zatwierdzonych arkuszach wojewódzkich (pytania z arkuszy są oznaczone wymaganiami z zakresu konkursu). Rozwiąż i zatwierdź pierwszy arkusz, a tutaj pojawią się słabe obszary.'), h('a', { class: 'btn big', href: '#/sheets', html: withIcon('list', 'Arkusze konkursowe') }))
      : [
          h('div', { class: 'section-title' }, 'Gramatyka i umiejętności'),
          list(stats.skills, 12),
          h('div', { class: 'section-title' }, 'Słownictwo (obszary tematyczne)'),
          list(stats.lexical, 8),
          stats.unrated ? h('p', { class: 'muted' }, `Jeszcze nieoceniane (za mało odpowiedzi): ${stats.unrated} ${plural(stats.unrated, 'obszar', 'obszary', 'obszarów')}.`) : null,
          h('div', { class: 'section-title' }, 'Rodzaje zadań w arkuszach'),
          kinds.length ? h('ul', { class: 'weak-list' }, kinds.map((a) => areaRow({ ...a }, false))) : h('p', { class: 'muted' }, 'Za mało odpowiedzi, żeby ocenić.'),
          h('div', { class: 'section-title' }, `Wyniki arkuszy${format ? `: ${format.title.toLowerCase()}` : ''}`),
          trend.length ? h('ol', { class: 'weak-list' }, trend.map((t) => h('li', { class: 'weak-row' }, h('div', { class: 'weak-name' }, h('strong', null, sheetById(t.sheet) ? sheetById(t.sheet).title : t.sheet), h('span', { class: 'muted' }, ` · ${new Date(t.t).toLocaleDateString('pl-PL', { day: 'numeric', month: 'numeric' })}`)), bar(t.pct / 100), h('span', { class: 'weak-pct' }, `${t.pct}%`)))) : h('p', { class: 'muted' }, 'Jeszcze nie zatwierdzono żadnego arkusza.'),
        ]
  );
}

function drillScreen(code) {
  const dict = DATA.requirements;
  if (!Object.hasOwn(dict, code)) return notFound('Nie znaleziono obszaru.');
  const list = buildExtra(drillPool(practiceQuestions(), code), DRILL_SIZE);
  if (list.length < DRILL_MIN) return notFound('Za mało pytań w ćwiczeniach dla tego obszaru. Rozwiąż i zatwierdź kolejne arkusze.');
  const root = h('div');
  const start = (qs) => runQuiz(root, qs, { title: areaLabel(code, dict[code]), backHref: '#/weak', onRetryMissed: start });
  start(list);
  return h('div', null, h('a', { class: 'back', href: '#/weak' }, '← Słabe miejsca'), root);
}

export const routes = [
  [/^#\/plan$/, () => planScreen()],
  [/^#\/weak$/, () => weakScreen()],
  [/^#\/weak\/([\w-]+)$/, drillScreen],
];
