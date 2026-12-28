// Plan nauki do egzaminu: harmonogram wyliczany z dat (start planu, data egzaminu) i liczby arkuszy – nic nie jest zapisywane.
// Czyste funkcje; „dzisiaj” zawsze wstrzykiwane (testy). Klucz dnia to lokalna data RRRR-MM-DD (nie toISOString – strefa czasowa).

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
/** Różnica w dniach kalendarzowych (bez wpływu zmiany czasu). */
export const daysBetween = (fromKey, toKey) => {
  const [a, b] = [fromKey, toKey].map((k) => k.split('-').map(Number));
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
};

export const REVIEW_MINUTES = 30; // przegląd i samoocena po arkuszu
export const LIGHT_MINUTES = 30;

/**
 * Harmonogram od `start` do dnia egzaminu włącznie. Rodzaje dni:
 * - `daily` (pn–pt): powtórka + słaby obszar + fiszki, `minutes` z planu;
 * - `sheet` (sob–nd): jeden pełny arkusz; 3 dni przed egzaminem to próba generalna (`rehearsal`);
 * - `review` (2 dni przed): przegląd błędów z arkuszy; `light` (dzień przed): krótka powtórka; `exam` – dzień egzaminu.
 * Arkusze (`sheetIds`, w kolejności) przydzielane są kolejnym dniom arkuszowym; gdy ich zabraknie, dzień arkuszowy jest zwykłym `daily`.
 */
export function buildPlan({ start, exam, minutes = 60, sheetIds = [], sheetMinutes = 120 }) {
  const total = daysBetween(start, exam);
  if (!(total > 0)) return [];
  const out = [];
  let sheetNo = 0;
  for (let i = 0; i <= total; i++) {
    const date = new Date(parseKey(start).getFullYear(), parseKey(start).getMonth(), parseKey(start).getDate() + i);
    const key = dayKey(date);
    const left = total - i; // dni do egzaminu
    const wd = date.getDay(); // 0 = niedziela
    const phase = i < 7 ? 'start' : left <= 8 ? 'finisz' : 'trening';
    let kind;
    if (left === 0) kind = 'exam';
    else if (left === 1) kind = 'light';
    else if (left === 2) kind = 'review';
    else if (left === 3 || wd === 0 || wd === 6) kind = 'sheet';
    else kind = 'daily';
    const day = { key, index: i, left, weekday: wd, phase, kind, minutes: kind === 'light' ? LIGHT_MINUTES : kind === 'exam' ? 0 : kind === 'sheet' ? sheetMinutes + REVIEW_MINUTES : minutes };
    if (kind === 'sheet') {
      if (sheetNo < sheetIds.length) {
        day.sheet = sheetIds[sheetNo++];
        day.rehearsal = left === 3;
      } else {
        day.kind = 'daily';
        day.minutes = minutes;
      }
    }
    out.push(day);
  }
  return out;
}

/** Podsumowanie harmonogramu: liczba dni, arkuszy i godzin. */
export function planSummary(days) {
  const minutes = days.reduce((n, d) => n + d.minutes, 0);
  return { days: days.length, sheets: days.filter((d) => d.sheet).length, hours: Math.round(minutes / 6) / 10 };
}

/** Dzień planu dla `todayKey` albo { before: n } (przed startem, n dni do startu) / { after: true } (po egzaminie). */
export function dayFor(days, todayKey) {
  if (!days.length) return null;
  const d = days.find((x) => x.key === todayKey);
  if (d) return { day: d };
  if (todayKey < days[0].key) return { before: daysBetween(todayKey, days[0].key) };
  return { after: true };
}

/** Ile różnych pytań odpowiedziano w danym dniu (lokalnym) – z `cards[id].last`. */
export const answeredOn = (cards, key) => Object.values(cards).filter((c) => c && c.last && dayKey(new Date(c.last)) === key).length;

/** Polska odmiana: 1 → one, 2–4 (poza 12–14) → few, reszta → many. */
export function plural(n, one, few, many) {
  const a = Math.abs(n);
  if (a === 1) return one;
  const t = a % 10;
  return t >= 2 && t <= 4 && !(a % 100 >= 12 && a % 100 <= 14) ? few : many;
}

export const DAILY_TARGET = 25; // orientacyjnie: tyle pytań to ok. godzina powtórek i ćwiczeń
