const firstYear = 1900;
const lastYear = 9998;
const isoDayPattern = /^\d{4}-\d{2}-\d{2}$/;
const localDayPattern = /^\d{2}\.\d{2}\.(\d{4})$/;

export function isoDay(text: string | undefined) {
  return text &&
    text >= `${firstYear}-01-01` &&
    text <= `${lastYear}-12-31` &&
    isoDayPattern.test(text) &&
    !Number.isNaN(Date.parse(text)) &&
    new Date(text).toISOString().slice(0, 10) === text
    ? text
    : undefined;
}

export function parseOfficeDate(text: string | undefined) {
  const date = text?.trim();
  if (!date) return undefined;
  if (localDayPattern.test(date))
    return isoDay(date.split('.').reverse().join('-'));
  return isoDay(date);
}

export function officeDateInputError(raw: string | undefined) {
  const date = raw?.trim();
  if (!date || parseOfficeDate(date)) return;

  const year =
    localDayPattern.exec(date)?.[1] ??
    (isoDayPattern.test(date) ? date.slice(0, 4) : undefined);
  if (year === undefined) return 'Введите дату в формате ДД.ММ.ГГГГ.';
  if (Number(year) < firstYear || Number(year) > lastYear)
    return `Укажите год с ${firstYear} по ${lastYear}.`;
  return 'Такой даты нет. Проверьте число и месяц.';
}

export const moscowTime = (value: string) => new Date(value + '+03:00');
export const dayStart = (day: string) => moscowTime(day + 'T00:00:00');

export function officeDateRangeError(
  rawFrom: string | undefined,
  rawTo: string | undefined,
  from?: string,
  to?: string,
  maxDays?: number
): { field: 'from' | 'to'; message: string } | undefined {
  const fromError = officeDateInputError(rawFrom);
  if (fromError) return { field: 'from', message: fromError };
  const toError = officeDateInputError(rawTo);
  if (toError) return { field: 'to', message: toError };
  if (!from || !to) return;
  if (from > to)
    return { field: 'to', message: 'Укажите дату окончания не раньше начала.' };
  if (maxDays && to > addDays(from, maxDays - 1))
    return {
      field: 'to',
      message: `Выберите период до ${maxDays} дн. включительно.`,
    };
}

export function addDays(day: string, days: number) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function firstDayOfWeek(day: string) {
  const weekday = new Date(day + 'T12:00:00Z').getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}
