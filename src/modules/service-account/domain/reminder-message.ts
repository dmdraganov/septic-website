import { moscowDateTime } from './service-account';

export type ReminderKind =
  | 'visit_scheduled'
  | 'visit_due'
  | 'service_due'
  | 'visit_changed'
  | 'visit_cancelled';

const serviceDate = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  dateStyle: 'long',
});

export function reminderDetails(
  kind: ReminderKind,
  date: Date,
  end?: Date | null
) {
  if (kind === 'service_due') {
    const when = serviceDate.format(date);
    return {
      when,
      message: `Следующее обслуживание запланировано на ${when}.`,
    };
  }

  const when = end
    ? moscowDateTime.formatRange(date, end)
    : moscowDateTime.format(date);

  switch (kind) {
    case 'visit_scheduled':
      return { when, message: `Согласованное время визита: ${when}.` };
    case 'visit_changed':
      return { when, message: `Новое время визита: ${when}.` };
    case 'visit_cancelled':
      return { when, message: `Визит на ${when} отменён.` };
    case 'visit_due':
      return { when, message: `Напоминаем о визите специалиста: ${when}.` };
  }
}

export function reminderMessage(
  kind: ReminderKind,
  date: Date,
  end?: Date | null
) {
  return reminderDetails(kind, date, end).message;
}
