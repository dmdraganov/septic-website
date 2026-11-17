import type { RequestStatus } from '@/modules/requests/domain/request-status';
import type { requestSources } from '../../domain/office-request';

export const officeRoleLabels: Record<string, string> = {
  user: 'Клиент',
  manager: 'Менеджер',
  admin: 'Администратор',
};

export const sources = {
  site: 'Сайт',
  phone: 'Телефон',
  messenger: 'Мессенджер',
} as const satisfies Record<(typeof requestSources)[number], string>;

export const requestLabels = {
  new: 'Новая',
  in_progress: 'В работе',
  scheduled: 'В работе',
  completed: 'Завершена',
  cancelled: 'Закрыта без результата',
} as const satisfies Record<RequestStatus, string>;

export const visitLabels = {
  scheduled: 'Ждёт подтверждения',
  confirmed: 'Подтверждён',
  completed: 'Выполнен',
  cancelled: 'Отменён',
  missed: 'Не состоялся',
} as const;
