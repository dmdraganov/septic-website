import z from 'zod';
import { REQUEST_STATUSES } from '@/modules/requests/domain/request-status';
import type { RequestStatus } from '@/modules/requests/domain/request-status';

export const serviceId = z.number().int().positive().max(2_147_483_647);

export const requestStatusLabels: Record<RequestStatus, string> = {
  new: 'Получена',
  in_progress: 'В работе',
  completed: 'Выполнена',
  cancelled: 'Закрыта без выполнения',
};

export type ClientRequestFilter = 'all' | 'active' | 'closed';

export function isReviewable(status: RequestStatus) {
  return status === REQUEST_STATUSES.completed;
}

export const moscowDateTime = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const accountDate = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeZone: 'Europe/Moscow',
});

export function moscowDate(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format(
    date
  );
}
