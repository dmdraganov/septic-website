import { renderEmail } from '@/shared/infra/email/render-email';
import { reminderDetails, type ReminderKind } from '../domain/reminder-message';

const titles = {
  visit_scheduled: 'Визит специалиста согласован',
  visit_due: 'Напоминание о визите специалиста',
  visit_changed: 'Время визита изменилось',
  visit_cancelled: 'Визит специалиста отменён',
  service_due: 'Плановое обслуживание септика',
} satisfies Record<ReminderKind, string>;

export function reminderEmail({
  kind,
  date,
  end,
  accountUrl,
}: {
  kind: ReminderKind;
  date: Date;
  end?: Date | null;
  accountUrl: string;
}) {
  const { when, message } = reminderDetails(kind, date, end);
  const service = kind === 'service_due';

  return {
    subject: service
      ? 'Обслуживание септика — Септима'
      : 'Визит специалиста — Септима',
    text: `${message}\n\nЛичный кабинет: ${accountUrl}`,
    html: renderEmail({
      title: titles[kind],
      highlight: {
        label: service ? 'Дата обслуживания' : 'Дата и время визита',
        value: when,
      },
      action: { label: 'Открыть личный кабинет', href: accountUrl },
    }),
  };
}
