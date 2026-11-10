import { moscowDateTime } from './service-account';

export function reminderMessage(
  kind:
    | 'visit_scheduled'
    | 'visit_due'
    | 'service_due'
    | 'visit_changed'
    | 'visit_cancelled',
  date: Date,
  end?: Date | null
) {
  const time = end
    ? moscowDateTime.formatRange(date, end)
    : moscowDateTime.format(date);
  if (kind === 'visit_scheduled') return `Согласованное время визита: ${time}.`;
  if (kind === 'visit_changed') return `Новое время визита: ${time}.`;
  if (kind === 'visit_cancelled') return `Визит на ${time} отменён.`;
  if (kind === 'visit_due') return `Напоминаем о визите специалиста: ${time}.`;
  const day = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    dateStyle: 'long',
  }).format(date);
  return `Следующее обслуживание запланировано на ${day}.`;
}
