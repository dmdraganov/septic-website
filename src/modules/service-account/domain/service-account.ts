import z from 'zod';
import { REQUEST_STATUSES } from '@/modules/requests/domain/request-status';
import type { RequestStatus } from '@/modules/requests/domain/request-status';

export const serviceId = z.number().int().positive().max(2_147_483_647);
export const serviceAddress = z
  .string()
  .trim()
  .min(1, 'Укажите адрес')
  .max(255);
export const serviceLocality = z
  .string()
  .trim()
  .min(1, 'Укажите населённый пункт')
  .max(50);

export const requestStatusLabels: Record<RequestStatus, string> = {
  new: 'Получена',
  in_progress: 'Согласовываем детали',
  scheduled: 'Работы назначены',
  completed: 'Выполнена',
  cancelled: 'Отменена',
};

export function isReviewable(status: RequestStatus) {
  return status === REQUEST_STATUSES.completed;
}

export const reminderPreferencesSchema = z.object({
  account: z.boolean(),
  email: z.boolean(),
});

export const defaultReminderPreferences = { account: true, email: false };

export const moscowDateTime = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function moscowDate(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format(
    date
  );
}
