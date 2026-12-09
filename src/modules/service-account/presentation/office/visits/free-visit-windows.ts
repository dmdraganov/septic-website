import { dayStart } from '../../../domain/office-date';

const minute = 60_000;

export function freeVisitWindows(
  day: string,
  occupied: ReadonlyArray<{ startsAt: string; endsAt: string }>,
  now: Date
): { start: Date; end: Date }[] {
  const midnight = dayStart(day).getTime();
  const latestEnd = midnight + 1_439 * minute;
  const windows: { start: Date; end: Date }[] = [];
  let nextStart = Math.max(
    midnight,
    (Math.floor(now.getTime() / minute) + 1) * minute
  );
  const sorted = occupied
    .map(({ startsAt, endsAt }) => ({
      start: Math.floor(Date.parse(startsAt) / minute) * minute,
      end: Math.ceil(Date.parse(endsAt) / minute) * minute,
    }))
    .sort((first, second) => first.start - second.start);

  for (const interval of sorted) {
    const end = Math.min(interval.start, latestEnd);
    if (end > nextStart)
      windows.push({ start: new Date(nextStart), end: new Date(end) });
    nextStart = Math.max(nextStart, interval.end);
    if (nextStart >= latestEnd) return windows;
  }
  if (latestEnd > nextStart)
    windows.push({ start: new Date(nextStart), end: new Date(latestEnd) });
  return windows;
}
