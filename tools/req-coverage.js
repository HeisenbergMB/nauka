// Raport pokrycia kodów wymagań (pole `req` pytań) przez arkusze wojewódzkie `s-en-woj-*`.
//   node tools/req-coverage.js [przedmiot] [--strict]   (albo: npm run req)
// --strict: kod wyjścia 1, gdy któryś kod ze słownika tools/requirements-<przedmiot>.json nie jest pokryty.

import { fileURLToPath } from 'node:url';
import { loadData, loadRequirements } from './load-data.js';

const SHEET_PREFIX = 's-en-woj-';

/** Czysta funkcja: pokrycie kodów przez arkusze o id z danym prefiksem; total = liczba unikalnych pytań na kod. */
export function coverageOf(dict, data, sheets, prefix = SHEET_PREFIX) {
  const byId = new Map(data.questions.map((q) => [q.id, q]));
  const perSheet = new Map();
  const ids = new Map(); // kod -> Set id pytań
  for (const sh of sheets.sheets.filter((s) => s.id.startsWith(prefix))) {
    const m = new Map();
    for (const id of new Set(sh.tasks.flatMap((t) => t.items))) {
      for (const c of (byId.get(id) || {}).req || []) {
        m.set(c, (m.get(c) || 0) + 1);
        if (!ids.has(c)) ids.set(c, new Set());
        ids.get(c).add(id);
      }
    }
    perSheet.set(sh.id, m);
  }
  const total = new Map([...ids].map(([c, set]) => [c, set.size]));
  return { dict, perSheet, total, missing: Object.keys(dict).filter((c) => !total.has(c)) };
}

export function coverage(subjectId = 'angielski', prefix = SHEET_PREFIX) {
  const dict = loadRequirements(subjectId);
  if (!dict) throw new Error(`brak słownika tools/requirements-${subjectId}.json`);
  const { data, sheets, problems } = loadData(subjectId);
  if (problems.length || !data || !sheets) throw new Error(`błąd wczytywania danych: ${problems.join('; ')}`);
  return coverageOf(dict, data, sheets, prefix);
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const subject = args.find((a) => !a.startsWith('--')) || 'angielski';
  let res;
  try { res = coverage(subject); } catch (e) { console.error(`req-coverage: ${e.message}`); process.exit(1); }
  const { dict, perSheet, total, missing } = res;
  console.log(`Pokrycie wymagań (${subject}, arkusze ${SHEET_PREFIX}*): ${Object.keys(dict).length - missing.length} z ${Object.keys(dict).length} kodów`);
  for (const [id, m] of perSheet) console.log(`  ${id}: ${m.size} kodów, ${[...m.values()].reduce((a, b) => a + b, 0)} oznaczeń`);
  const rows = Object.keys(dict).map((c) => `${c}=${total.get(c) || 0}`);
  console.log(`Razem (kod=liczba pytań): ${rows.join(' ')}`);
  if (missing.length) {
    console.log(`Niepokryte (${missing.length}):`);
    for (const c of missing) console.log(`  ${c}  ${dict[c]}`);
    if (strict) process.exit(1);
  } else console.log('Wszystkie kody pokryte.');
}
