import cronstrue from 'cronstrue/i18n';
import { isValidCron } from 'cron-validator';

export const CRON_FIELD_NAMES = ['minute', 'hour', 'dayOfMonth', 'month', 'dayOfWeek'] as const;
export type CronFieldName = (typeof CRON_FIELD_NAMES)[number];

export const DEFAULT_CRON_PARTS = ['*', '*', '*', '*', '*'] as const;

/** Une expression cron standard comporte exactement 5 champs. */
export function isValidCronExpression(expression: string): boolean {
  const trimmed = expression.trim();
  if (trimmed.length === 0) return false;
  if (trimmed.split(/\s+/).length !== 5) return false;
  return isValidCron(trimmed, { allowSevenAsSunday: true });
}

/** Traduction lisible en français, ou `null` si l'expression est invalide. */
export function describeCron(expression: string): string | null {
  if (!isValidCronExpression(expression)) return null;
  try {
    return cronstrue.toString(expression.trim(), { locale: 'fr', use24HourTimeFormat: true });
  } catch {
    return null;
  }
}

type ParsedCron = {
  minutes: Set<number>;
  hours: Set<number>;
  daysOfMonth: Set<number>;
  months: Set<number>;
  daysOfWeek: Set<number>;
  dayOfMonthRestricted: boolean;
  dayOfWeekRestricted: boolean;
};

function parseField(source: string, min: number, max: number): Set<number> | null {
  const values = new Set<number>();

  for (const chunk of source.split(',')) {
    if (chunk.length === 0) return null;

    const [rangePart = '', stepPart] = chunk.split('/');
    const step = stepPart === undefined ? 1 : Number(stepPart);
    if (!Number.isInteger(step) || step <= 0) return null;

    let start = min;
    let end = max;

    if (rangePart !== '*') {
      if (rangePart.includes('-')) {
        const [from, to] = rangePart.split('-');
        start = Number(from);
        end = Number(to);
      } else {
        start = Number(rangePart);
        end = stepPart === undefined ? start : max;
      }
      if (!Number.isInteger(start) || !Number.isInteger(end)) return null;
    }

    if (start < min || end > max || start > end) return null;
    for (let value = start; value <= end; value += step) values.add(value);
  }

  return values;
}

function parseCron(expression: string): ParsedCron | null {
  if (!isValidCronExpression(expression)) return null;
  const [minute = '*', hour = '*', dayOfMonth = '*', month = '*', dayOfWeek = '*'] =
    expression.trim().split(/\s+/);

  const minutes = parseField(minute, 0, 59);
  const hours = parseField(hour, 0, 23);
  const daysOfMonth = parseField(dayOfMonth, 1, 31);
  const months = parseField(month, 1, 12);
  const daysOfWeek = parseField(dayOfWeek.replace(/7/g, '0'), 0, 6);

  if (!minutes || !hours || !daysOfMonth || !months || !daysOfWeek) return null;

  return {
    minutes,
    hours,
    daysOfMonth,
    months,
    daysOfWeek,
    dayOfMonthRestricted: dayOfMonth !== '*',
    dayOfWeekRestricted: dayOfWeek !== '*',
  };
}

function matches(parsed: ParsedCron, date: Date): boolean {
  if (!parsed.minutes.has(date.getMinutes())) return false;
  if (!parsed.hours.has(date.getHours())) return false;
  if (!parsed.months.has(date.getMonth() + 1)) return false;

  const dayOfMonthOk = parsed.daysOfMonth.has(date.getDate());
  const dayOfWeekOk = parsed.daysOfWeek.has(date.getDay());

  // Sémantique cron : si jour-du-mois et jour-de-semaine sont restreints,
  // l'un OU l'autre suffit.
  if (parsed.dayOfMonthRestricted && parsed.dayOfWeekRestricted) {
    return dayOfMonthOk || dayOfWeekOk;
  }
  return dayOfMonthOk && dayOfWeekOk;
}

const MAX_MINUTES_AHEAD = 60 * 24 * 366 * 4;

/** Les `count` prochaines exécutions (heure locale), sans dépendance externe. */
export function nextCronRuns(expression: string, count = 3, from: Date = new Date()): Date[] {
  const parsed = parseCron(expression);
  if (!parsed || count <= 0) return [];

  const cursor = new Date(from.getTime());
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);

  const runs: Date[] = [];
  for (let index = 0; index < MAX_MINUTES_AHEAD && runs.length < count; index += 1) {
    if (matches(parsed, cursor)) runs.push(new Date(cursor.getTime()));
    cursor.setMinutes(cursor.getMinutes() + 1);
  }

  return runs;
}
