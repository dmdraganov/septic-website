import { closeReasons } from '../../../domain/office-request';
import { requestLabels, sources } from '../labels';
import { datetimeField, Status, when } from '../office-ui';

const requestTones = {
  new: 'attention',
  in_progress: 'info',
  completed: 'good',
  cancelled: 'neutral',
} as const;

export function RequestBadge({
  status,
}: {
  status: keyof typeof requestLabels;
}) {
  return <Status tone={requestTones[status]}>{requestLabels[status]}</Status>;
}

export const blank = { value: '', label: 'Выберите' };
export const reasonOptions = Object.entries(closeReasons).map(
  ([value, label]) => ({
    value,
    label,
  })
);
export const sourceLabel = (source: string) =>
  Object.hasOwn(sources, source)
    ? sources[source as keyof typeof sources]
    : source;

const overdueUnits = [
  {
    minutes: 1440,
    format: new Intl.NumberFormat('ru-RU', {
      style: 'unit',
      unit: 'day',
      unitDisplay: 'long',
    }),
  },
  {
    minutes: 60,
    format: new Intl.NumberFormat('ru-RU', {
      style: 'unit',
      unit: 'hour',
      unitDisplay: 'long',
    }),
  },
  {
    minutes: 1,
    format: new Intl.NumberFormat('ru-RU', {
      style: 'unit',
      unit: 'minute',
      unitDisplay: 'long',
    }),
  },
];

export function ContactDeadline({
  date,
  now,
  active,
}: {
  date: Date | null;
  now: Date;
  active: boolean;
}) {
  if (!date) return 'Не запланирован';
  const minutes = (now.getTime() - date.getTime()) / 60_000;
  const unit = overdueUnits.find((unit) => minutes >= unit.minutes);
  const local = datetimeField(date);
  const today = local.slice(0, 10) === datetimeField(now).slice(0, 10);
  return (
    <div className="office-deadline">
      <time dateTime={date.toISOString()} title={when.format(date) + ' МСК'}>
        {today ? `Сегодня, ${local.slice(11)}` : when.format(date)}
      </time>
      {active && minutes > 0 && (
        <Status tone="attention">
          {unit
            ? 'Просрочено на ' +
              unit.format.format(Math.floor(minutes / unit.minutes))
            : 'Просрочено менее минуты назад'}
        </Status>
      )}
    </div>
  );
}
