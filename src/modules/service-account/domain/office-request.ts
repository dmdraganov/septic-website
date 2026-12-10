import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { OfficeError } from '@/shared/domain/office-operation';
import type { Search } from '@/shared/domain/office-search';

export const officeClientPath = /^\/admin\/(?:clients|access)\/[1-9]\d*$/u;

export class ExistingOfficeRequest extends OfficeError {
  constructor(readonly requestId: number) {
    super(
      'Найдена открытая заявка с совпадающими данными. Сверьте её тему и объект.'
    );
  }
}

export const closeReasons = {
  declined: 'Отказ клиента',
  duplicate: 'Дубль',
  unreachable: 'Нет связи',
  other: 'Другая причина',
} as const;

export const requestSources = ['site', 'phone', 'messenger'] as const;

export function isOpenRequestQueue(view: Search['view']) {
  return view === 'mine' || view === 'unassigned' || view === 'overdue';
}

export function normalizeRequestQueueFilters(search: Search): Search {
  if (search.sort === 'contact-desc' && search.view !== 'overdue') {
    search = { ...search, sort: undefined };
  }
  if (!isOpenRequestQueue(search.view)) return search;
  return {
    ...search,
    ...(search.view !== 'overdue' ? { assignee: undefined } : {}),
    status:
      search.status === 'open' || isClosedRequest(search.status)
        ? undefined
        : search.status,
    closedFrom: undefined,
    closedTo: undefined,
    reason: undefined,
  };
}
