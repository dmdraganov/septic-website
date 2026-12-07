'use client';

import { OfficeDateField } from '../OfficeDateField';
import { useEffect, useState } from 'react';
import { addDays, isoDay } from '../../../domain/office-date';
import { officeVisitAvailability } from './visit-actions';

const dateLabel = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'long',
  timeZone: 'Europe/Moscow',
});
const dateTime = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Moscow',
});

function VisitAvailability({
  day,
  endDay,
  visitId,
}: {
  day: string;
  endDay: string;
  visitId?: number;
}) {
  const [intervals, setIntervals] = useState<
    Awaited<ReturnType<typeof officeVisitAvailability>> | 'error' | null
  >(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    officeVisitAvailability(day, visitId, endDay).then(
      (result) => {
        if (current) setIntervals(result);
      },
      () => {
        if (current) setIntervals('error');
      }
    );
    return () => {
      current = false;
    };
  }, [day, endDay, visitId, retry]);

  return (
    <div className="office-availability" aria-live="polite">
      <strong>
        Занятые интервалы на{' '}
        {dateLabel.formatRange(
          new Date(day + 'T12:00:00+03:00'),
          new Date(endDay + 'T12:00:00+03:00')
        )}
      </strong>
      {intervals === null ? (
        <p>Загружаем интервалы…</p>
      ) : intervals === 'error' ? (
        <div className="action-row">
          <p>Не удалось загрузить расписание.</p>
          <button
            type="button"
            className="action-button action-secondary"
            onClick={() => {
              setIntervals(null);
              setRetry((attempt) => attempt + 1);
            }}
          >
            Повторить
          </button>
        </div>
      ) : intervals.length ? (
        <ul>
          {intervals.map(({ id, startsAt, endsAt }) => (
            <li key={id}>
              {dateTime.formatRange(new Date(startsAt), new Date(endsAt))}
            </li>
          ))}
        </ul>
      ) : (
        <p>В выбранные дни нет занятых интервалов.</p>
      )}
    </div>
  );
}

export function OfficeVisitTiming({
  startsAt,
  endsAt,
  visitId,
}: {
  startsAt: string;
  endsAt: string;
  visitId?: number;
}) {
  const [day, setDay] = useState(isoDay(startsAt.slice(0, 10)));
  const [end, setEnd] = useState(isoDay(endsAt.slice(0, 10)));
  const endDay =
    day && end && end >= day && end <= addDays(day, 30) ? end : day;
  return (
    <>
      <div className="office-grid office-grid-two">
        <OfficeDateField
          name="startsAt"
          label="Начало, МСК"
          withTime
          initial={startsAt}
          required
          onDayChange={setDay}
          hint="Введите дату, чтобы проверить занятость до выбора времени."
        />
        <OfficeDateField
          name="endsAt"
          label="Окончание, МСК"
          withTime
          initial={endsAt}
          onDayChange={setEnd}
          required
        />
      </div>
      {day && endDay ? (
        <VisitAvailability
          key={[day, endDay].join(':')}
          day={day}
          endDay={endDay}
          visitId={visitId}
        />
      ) : null}
    </>
  );
}
