import type { Search } from './office-search';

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
  if (!isOpenRequestQueue(search.view)) return search;
  return {
    ...search,
    ...(search.view !== 'overdue' ? { assignee: undefined } : {}),
    status:
      search.status === 'open' ||
      search.status === 'completed' ||
      search.status === 'cancelled'
        ? undefined
        : search.status,
    closedFrom: undefined,
    closedTo: undefined,
    reason: undefined,
  };
}
