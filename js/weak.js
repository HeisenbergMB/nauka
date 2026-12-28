// Słabe miejsca: skuteczność per kod wymagania (`req`) i per rodzaj zadania arkusza.
// Czyste funkcje bez DOM – liczą z kart (`store.cards`: ok/bad per pytanie), nic nie zapisują.

export const MIN_ANSWERS = 5; // poniżej tylu odpowiedzi obszaru nie oceniamy (jedna pomyłka to nie słabość)
export const DRILL_MIN = 3; // tyle pytań w ćwiczeniach musi być, żeby pokazać „Ćwicz ten obszar”
export const DRILL_SIZE = 12;

/** Obszary leksykalne (L1–L14) mierzymy osobno: to temat słownictwa, nie umiejętność, i dublowałyby się z umiejętnościami. */
export const isLexical = (code) => /^L\d+$/.test(code);

/** Krótka nazwa do wyświetlenia: bez odwołań do PDF („S-II.1.19 ”) i bez dopisku „(łączy …)”. */
const LABELS = {
  S2: 'So + przymiotnik, such + a/an + rzeczownik',
  S9: 'Rzeczowniki złożone; rzeczownik od przymiotnika i czasownika',
  R11: 'Rzeczowniki tylko w liczbie pojedynczej',
};

export function areaLabel(code, text) {
  if (LABELS[code]) return LABELS[code];
  const t = String(text || code)
    .replace(/\s*\(łączy[^)]*\)\s*$/, '')
    .replace(/\s+–\s+tylko\b.*$/, '') // wewnętrzne uwagi do tagowania pytań nie są dla ucznia
    .replace(/^obszar leksykalny \d+:\s*/, '')
    .replace(/^[A-Z]-[IVX]+\.[\w.]+\s+/, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const rateOf = (ok, bad) => (ok + bad ? ok / (ok + bad) : null);

/**
 * Statystyki per kod wymagania. Wejście: pytania (z polem `req`), karty `{id: {ok, bad}}`, słownik kodów.
 * Zwraca { skills, lexical, unrated } – tablice posortowane od najsłabszych (najniższa skuteczność, potem więcej odpowiedzi);
 * `unrated` = liczba kodów z odpowiedziami poniżej progu `minAnswers`.
 */
export function areaStats(questions, cards, dict, minAnswers = MIN_ANSWERS) {
  const acc = new Map();
  for (const q of questions) {
    if (!Array.isArray(q.req)) continue;
    const c = cards[q.id];
    for (const code of q.req) {
      if (!Object.hasOwn(dict, code)) continue;
      let a = acc.get(code);
      if (!a) acc.set(code, (a = { code, label: areaLabel(code, dict[code]), ok: 0, bad: 0, questions: 0 }));
      a.questions++;
      if (c) {
        a.ok += c.ok || 0;
        a.bad += c.bad || 0;
      }
    }
  }
  const rated = [];
  let unrated = 0;
  for (const a of acc.values()) {
    a.n = a.ok + a.bad;
    a.rate = rateOf(a.ok, a.bad);
    if (a.n >= minAnswers) rated.push(a);
    else if (a.n > 0) unrated++;
  }
  const order = (x, y) => x.rate - y.rate || y.n - x.n || x.code.localeCompare(y.code);
  return { skills: rated.filter((a) => !isLexical(a.code)).sort(order), lexical: rated.filter((a) => isLexical(a.code)).sort(order), unrated };
}

/** Skuteczność per rodzaj zadania arkusza (`tasks[].kind`), z kart pytań tego zadania. Zwraca tablicę od najsłabszych. */
export function kindStats(sheets, cards, labels = {}, minAnswers = MIN_ANSWERS) {
  const acc = new Map();
  for (const sh of sheets)
    for (const t of sh.tasks) {
      let a = acc.get(t.kind);
      if (!a) acc.set(t.kind, (a = { kind: t.kind, label: labels[t.kind] || t.kind, ok: 0, bad: 0 }));
      for (const id of t.items) {
        const c = cards[id];
        if (c) {
          a.ok += c.ok || 0;
          a.bad += c.bad || 0;
        }
      }
    }
  return [...acc.values()]
    .map((a) => ({ ...a, n: a.ok + a.bad, rate: rateOf(a.ok, a.bad) }))
    .filter((a) => a.n >= minAnswers)
    .sort((x, y) => x.rate - y.rate || y.n - x.n);
}

/** Pytania do ćwiczenia obszaru: tylko z podanej puli (praktycznej, bez ukrytych arkuszy). */
export const drillPool = (pool, code) => pool.filter((q) => Array.isArray(q.req) && q.req.includes(code));

/** Wyniki zatwierdzonych arkuszy danego formatu w kolejności czasu: [{ sheet, t, pct }]. */
export function sheetTrend(exams, subjectId, sheetIds) {
  const ids = new Set(sheetIds);
  return exams
    .filter((e) => e.subject === subjectId && typeof e.scope === 'string' && e.scope.startsWith('sheet:') && ids.has(e.scope.slice('sheet:'.length)))
    .sort((a, b) => a.t - b.t)
    .map((e) => ({ sheet: e.scope.slice('sheet:'.length), t: e.t, pct: e.pct }));
}
