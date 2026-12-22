import { isClosedRequest } from '@/modules/requests/domain/request-status';
import type { Search } from '@/shared/domain/office-search';

export const officeClientPath = /^\/admin\/(?:clients|access)\/[1-9]\d*$/u;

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

export function switchRequestQueue(search: Search, view: string) {
  const sort =
    search.sort || (search.view === 'overdue' ? 'contact-asc' : 'newest');
  return normalizeRequestQueueFilters({
    ...search,
    view,
    sort,
    page: undefined,
  });
}

export function showsRequestClosure(search: Search) {
  return (
    search.status === 'closed' ||
    isClosedRequest(search.status) ||
    search.view === 'confirmed-purchase' ||
    Boolean(search.closedFrom || search.closedTo)
  );
}

export function showsRequestCloseReason(status: Search['status']) {
  return status === 'cancelled';
}

export function normalizeRequestQueueFilters(search: Search): Search {
  if (search.view === 'overdue' && search.contactPeriod === 'upcoming-today') {
    search = { ...search, contactPeriod: undefined };
  }
  if (isOpenRequestQueue(search.view)) {
    search = {
      ...search,
      ...(search.view !== 'overdue' ? { assignee: undefined } : {}),
      status:
        search.status === 'open' ||
        search.status === 'closed' ||
        isClosedRequest(search.status)
          ? undefined
          : search.status,
      closedFrom: undefined,
      closedTo: undefined,
    };
  }
  if (search.reason && !showsRequestCloseReason(search.status)) {
    search = { ...search, reason: undefined };
  }
  const { sort } = search;
  if (showsRequestClosure(search)) {
    if (search.contactPeriod) search = { ...search, contactPeriod: undefined };
    if (sort === 'contact-asc' || sort === 'contact-desc') {
      return { ...search, sort: undefined };
    }
  } else if (sort === 'closed-asc' || sort === 'closed-desc') {
    return { ...search, sort: undefined };
  }
  if (
    (sort === 'contact-asc' && search.view === 'overdue') ||
    (sort === 'newest' && search.view !== 'overdue')
  ) {
    return { ...search, sort: undefined };
  }
  return search;
}
