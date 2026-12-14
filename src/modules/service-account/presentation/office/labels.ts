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
  completed: 'Выполнена',
  cancelled: 'Закрыта без результата',
} as const satisfies Record<RequestStatus, string>;

export const requestQueueLabels = {
  overdue: 'Просрочен контакт',
  unassigned: 'Без ответственного',
} as const;
