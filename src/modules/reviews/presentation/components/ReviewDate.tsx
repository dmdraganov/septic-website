'use client';

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function ReviewDate({ date }: { date: string }) {
  return (
    <time className="caption" dateTime={date}>
      {dateFormatter.format(new Date(date))}
    </time>
  );
}
