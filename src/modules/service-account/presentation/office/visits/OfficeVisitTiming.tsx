'use client';

import { OfficeDateField } from '../OfficeDateField';
import { useEffect, useState } from 'react';
import { addDays, isoDay } from '../../../domain/office-date';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { officeCrewAvailability } from '../office-actions';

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

function CrewAvailability({
  day,
  endDay,
  crew,
  visitId,
}: {
  day: string;
  endDay: string;
  crew: string;
  visitId?: number;
}) {
  const [intervals, setIntervals] = useState<
    Awaited<ReturnType<typeof officeCrewAvailability>> | 'error' | null
  >(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    officeCrewAvailability(day, crew, visitId, endDay).then(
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
  }, [day, endDay, crew, visitId, retry]);

  return (
    <div className="office-availability" aria-live="polite">
      <strong>
        Занятость на{' '}
        {dateLabel.formatRange(
          new Date(day + 'T12:00:00+03:00'),
          new Date(endDay + 'T12:00:00+03:00')
        )}
      </strong>
      {intervals === null ? (
        <p>Загружаем интервалы…</p>
      ) : intervals === 'error' ? (
        <div className="action-row">
          <p>Не удалось загрузить занятость бригады.</p>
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
        <p>У бригады нет занятых интервалов в выбранные дни.</p>
      )}
    </div>
  );
}

export function OfficeVisitTiming({
  startsAt,
  endsAt,
  crew,
  crews,
  visitId,
}: {
  startsAt: string;
  endsAt: string;
  crew: string;
  crews: { value: number | string; label: string }[];
  visitId?: number;
}) {
  const [day, setDay] = useState(isoDay(startsAt.slice(0, 10)));
  const [end, setEnd] = useState(isoDay(endsAt.slice(0, 10)));
  const [selectedCrew, setSelectedCrew] = useState(crew);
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
        <Field
          name="crewId"
          label="Бригада"
          initial={crew}
          options={crews}
          required
          onChange={(event) => setSelectedCrew(event.currentTarget.value)}
        />
      </div>
      {day && endDay && selectedCrew ? (
        <CrewAvailability
          key={[day, endDay, selectedCrew].join(':')}
          day={day}
          endDay={endDay}
          crew={selectedCrew}
          visitId={visitId}
        />
      ) : (
        <p className="office-muted">
          Укажите дату начала и бригаду, чтобы увидеть занятые интервалы.
        </p>
      )}
    </>
  );
}
