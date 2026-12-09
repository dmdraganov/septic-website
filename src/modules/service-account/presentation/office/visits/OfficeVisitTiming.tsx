'use client';

import { OfficeDateField } from '../OfficeDateField';
import { useEffect, useId, useState } from 'react';
import {
  ActionField,
  useActionFieldError,
} from '@/shared/presentation/components/forms/ActionForm';
import { addDays, dayStart, isoDay } from '../../../domain/office-date';
import { officeVisitAvailability } from './visit-actions';
import { freeVisitWindows } from './free-visit-windows';
import styles from './visits.module.css';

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
const time = new Intl.DateTimeFormat('ru-RU', {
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
  const [availability, setAvailability] = useState<
    | {
        intervals: Awaited<ReturnType<typeof officeVisitAvailability>>;
        checkedAt: Date;
      }
    | 'error'
    | null
  >(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    officeVisitAvailability(day, visitId, endDay).then(
      (result) => {
        if (current)
          setAvailability({ intervals: result, checkedAt: new Date() });
      },
      () => {
        if (current) setAvailability('error');
      }
    );
    return () => {
      current = false;
    };
  }, [day, endDay, visitId, retry]);
  const free =
    availability && availability !== 'error' && day === endDay
      ? freeVisitWindows(day, availability.intervals, availability.checkedAt)
      : undefined;

  return (
    <div className="office-availability" aria-live="polite">
      <strong>
        Занятые интервалы на{' '}
        {dateLabel.formatRange(
          new Date(day + 'T12:00:00+03:00'),
          new Date(endDay + 'T12:00:00+03:00')
        )}
      </strong>
      {availability === null ? (
        <p>Загружаем интервалы…</p>
      ) : availability === 'error' ? (
        <div className="action-row">
          <p>Не удалось загрузить расписание.</p>
          <button
            type="button"
            className="action-button action-secondary"
            onClick={() => {
              setAvailability(null);
              setRetry((attempt) => attempt + 1);
            }}
          >
            Повторить
          </button>
        </div>
      ) : availability.intervals.length ? (
        <ul>
          {availability.intervals.map(({ id, startsAt, endsAt }) => (
            <li key={id}>
              {dateTime.formatRange(new Date(startsAt), new Date(endsAt))}
            </li>
          ))}
        </ul>
      ) : (
        <p>В выбранные дни нет занятых интервалов.</p>
      )}
      {free && (
        <div className={styles.freeWindows}>
          <strong>Свободное время по календарю</strong>
          {free.length ? (
            <ul>
              {free.map(({ start, end }) => (
                <li key={start.toISOString()}>
                  {time.formatRange(start, end)}
                </li>
              ))}
            </ul>
          ) : (
            <p>На эту дату свободного времени нет. Выберите другой день.</p>
          )}
        </div>
      )}
    </div>
  );
}

export function OfficeVisitTiming({
  startsAt,
  endsAt,
  visitId,
  selectedDay,
  today,
}: {
  startsAt: string;
  endsAt: string;
  visitId?: number;
  selectedDay?: string;
  today: string;
}) {
  const separateDayId = useId();
  const startError = useActionFieldError('startsAt');
  const [initial] = useState(() => {
    const originalStart = isoDay(startsAt.slice(0, 10));
    const originalEnd = isoDay(endsAt.slice(0, 10));
    const date = isoDay(selectedDay) ?? originalStart ?? today;
    const days =
      originalStart && originalEnd
        ? (dayStart(originalEnd).getTime() -
            dayStart(originalStart).getTime()) /
          86_400_000
        : 0;
    return {
      date,
      endDate: addDays(date, days),
      separateEndDay: days > 0,
    };
  });
  const [day, setDay] = useState<string | undefined>(initial.date);
  const [end, setEnd] = useState<string | undefined>(initial.endDate);
  const [endInitial, setEndInitial] = useState(initial.endDate);
  const [separateEndDay, setSeparateEndDay] = useState(initial.separateEndDay);
  const endDay = separateEndDay ? end : day;
  const rangeValid =
    day && endDay && endDay >= day && endDay <= addDays(day, 30);
  return (
    <>
      <OfficeDateField
        name="visitDate"
        label="Дата выезда, МСК"
        initial={initial.date}
        required
        min={today}
        onDayChange={setDay}
      />
      {rangeValid && (
        <VisitAvailability
          key={[day, endDay, visitId, startError].join(':')}
          day={day}
          endDay={endDay}
          visitId={visitId}
        />
      )}
      <label className={styles.separateDay} htmlFor={separateDayId}>
        <input
          id={separateDayId}
          name="separateEndDay"
          type="checkbox"
          checked={separateEndDay}
          onChange={(event) => {
            const checked = event.currentTarget.checked;
            if (checked) {
              const date = day && (!end || end <= day) ? addDays(day, 1) : end;
              if (date) {
                setEndInitial(date);
                setEnd(date);
              }
            }
            setSeparateEndDay(checked);
          }}
        />
        Окончание в другой день
      </label>
      {separateEndDay && (
        <OfficeDateField
          name="visitEndDate"
          label="Дата окончания, МСК"
          initial={endInitial}
          onDayChange={setEnd}
          min={day ? addDays(day, 1) : today}
          required
        />
      )}
      <div className="office-grid office-grid-two">
        <ActionField
          name="startsAt"
          label="Время начала, МСК"
          type="time"
          initial={startsAt.slice(11)}
          required
        />
        <ActionField
          name="endsAt"
          label="Время окончания, МСК"
          type="time"
          initial={endsAt.slice(11)}
          required
        />
      </div>
    </>
  );
}
