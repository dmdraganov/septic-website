import { officeHref, type Search } from '@/shared/domain/office-search';
import { closeReasons } from '../../../domain/office-request';
import { officeRoleLabels } from '../labels';

export function accessFilters(search: Search) {
  const role = search.accessRole || 'staff';
  const scope = role === 'all' || role === 'user' ? 'all' : 'staff';
  const href = (accessRole: string) =>
    officeHref('/admin/access', {
      accessRole,
      q: search.q,
      sort: search.sort,
      pageSize: search.pageSize,
    });
  return {
    role,
    scope,
    reset: href(scope),
    tabs: [
      { href: href('staff'), label: 'Сотрудники', current: scope === 'staff' },
      { href: href('all'), label: 'Все аккаунты', current: scope === 'all' },
    ],
  };
}

export function closureSummary(item: {
  status: string;
  outcome: string | null;
  closeReason: string | null;
}) {
  if (item.status === 'cancelled')
    return item.closeReason && Object.hasOwn(closeReasons, item.closeReason)
      ? closeReasons[item.closeReason as keyof typeof closeReasons]
      : 'Причина не указана';
  const text = item.outcome?.trim() || 'Итог не указан';
  return text.length > 120 ? text.slice(0, 119).trimEnd() + '…' : text;
}

export function assignmentWarning(count: number | null) {
  return count === null
    ? 'Открытые заявки вернутся в общую очередь. Их количество сейчас недоступно.'
    : `Открытые заявки вернутся в общую очередь: ${count}. Число предварительное.`;
}

export function roleChangeResult(
  role: string,
  ownRoleChanged?: boolean,
  affectedAssignments?: number
) {
  if (ownRoleChanged)
    return {
      href: officeHref(role === 'manager' ? '/admin' : '/account', {
        roleChanged: '1',
        affectedAssignments: affectedAssignments?.toString(),
      }),
    };
  const change = `Назначена роль «${officeRoleLabels[role]}».`;
  return {
    message:
      affectedAssignments === undefined
        ? change
        : `${change} Возвращено в общую очередь заявок: ${affectedAssignments}.`,
  };
}
