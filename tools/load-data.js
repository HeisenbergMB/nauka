// Wczytuje i składa dane z dysku (dla narzędzi i testów) tą samą funkcją, której używa aplikacja.

import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SUBJECT, SUBJECTS_PATH, activeSubjects, curriculumPath, subjectPath, topicPackPath, packTopics, assemble } from '../js/curriculum.js';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Dane jednego przedmiotu. Zwraca { curriculum, packs, data, sheets, problems } – problems to błędy wczytywania (brak pliku, zły JSON). */
export function loadData(subjectId = DEFAULT_SUBJECT) {
  const problems = [];
  const readJson = (rel) => {
    const p = join(root, rel);
    if (!existsSync(p)) return void problems.push(`${rel}: brak pliku`);
    try {
      return JSON.parse(readFileSync(p, 'utf8'));
    } catch (e) {
      problems.push(`${rel}: niepoprawny JSON (${e.message})`);
    }
  };
  const curriculum = readJson(curriculumPath(subjectId));
  const packs = {};
  if (curriculum && Array.isArray(curriculum.modules)) {
    for (const t of packTopics(curriculum)) {
      packs[t.id] = { theory: readJson(topicPackPath(subjectId, t.id, 'theory')), questions: readJson(topicPackPath(subjectId, t.id, 'questions')) };
    }
  } else if (curriculum) problems.push(`${curriculumPath(subjectId)}: brak tablicy modules`);
  const data = curriculum && Array.isArray(curriculum.modules) ? assemble(curriculum, packs) : null;
  const sheetsPath = subjectPath(subjectId, 'sheets.json');
  const sheets = existsSync(join(root, sheetsPath)) ? readJson(sheetsPath) : null; // opcjonalne (cecha „sheets”)
  return { curriculum, packs, data, sheets, problems };
}

/** Lista przedmiotów z data/subjects.json: { subjects, active, problems }. */
export function loadSubjects() {
  const p = join(root, SUBJECTS_PATH);
  if (!existsSync(p)) return { subjects: [], active: [], problems: [`${SUBJECTS_PATH}: brak pliku`] };
  try {
    const { subjects } = JSON.parse(readFileSync(p, 'utf8'));
    if (!Array.isArray(subjects)) return { subjects: [], active: [], problems: [`${SUBJECTS_PATH}: brak tablicy subjects`] };
    return { subjects, active: activeSubjects(subjects), problems: [] };
  } catch (e) {
    return { subjects: [], active: [], problems: [`${SUBJECTS_PATH}: niepoprawny JSON (${e.message})`] };
  }
}

/** Słownik kodów wymagań przedmiotu (`data/<przedmiot>/requirements.json`) albo null. Czyta go też aplikacja (cecha `plan`: słabe miejsca). */
export function loadRequirements(subjectId) {
  const p = join(root, 'data', subjectId, 'requirements.json');
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, 'utf8'));
}

/** Błędy pola `req` pytania (pole opcjonalne): niepusta tablica kodów ze słownika, bez powtórzeń. Brak słownika = każde `req` jest błędem. */
export function reqErrors(q, dict) {
  if (q.req === undefined) return [];
  if (!dict) return ['pole req jest niedozwolone (przedmiot nie ma słownika data/<przedmiot>/requirements.json)'];
  if (!Array.isArray(q.req) || !q.req.length) return ['req musi być niepustą tablicą kodów'];
  const out = [];
  for (const c of q.req) if (typeof c !== 'string' || !Object.hasOwn(dict, c)) out.push(`nieznany kod wymagania „${c}” w req`);
  if (new Set(q.req).size !== q.req.length) out.push('powtórzony kod w req');
  return out;
}

/** Kształt słownika: obiekt, wartości to niepuste napisy. Zwraca komunikat błędu albo null. */
export function dictError(dict) {
  if (dict == null) return null;
  if (typeof dict !== 'object' || Array.isArray(dict) || !Object.keys(dict).length) return 'słownik musi być niepustym obiektem kod → opis';
  const bad = Object.entries(dict).find(([, v]) => typeof v !== 'string' || !v.trim());
  return bad ? `opis kodu „${bad[0]}” musi być niepustym napisem` : null;
}
