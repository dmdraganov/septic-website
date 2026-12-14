import { startResource } from '@/shared/infra/start-resource';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  requestsTable,
  requestTopicsTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { type Search, integer } from '@/shared/domain/office-search';
import { phoneDigits } from '@/shared/infra/db/phone';
import { escapeSearch } from './search-sql';
import {
  totalRows,
  paginateOffice,
  rowTotal,
} from '@/shared/infra/db/office-pagination';
import { normalizePhone } from '@/shared/domain/phone';
import { CLOSED_REQUEST_STATUSES } from '@/modules/requests/domain/request-status';

function clientRows(search: Search, section: 'lookup' | 'clients' | 'access') {
  const query = search.q?.trim().slice(0, 100);
  const needle = query ? `%${escapeSearch(query)}%` : undefined;
  const accountId = integer(query?.replace(/^[№#]\s*/, ''));
  const explicitAccountId = query && /^[№#]/u.test(query);
  const digits = query?.replace(/\D/g, '') ?? '';
  const phone =
    query && /^[+\d\s().-]+$/.test(query) && digits.length >= 3
      ? ilike(phoneDigits(usersTable.phone), `%${digits.slice(-10)}%`)
      : undefined;
  const nameOrder =
    search.sort === 'name-desc'
      ? sql`${desc(usersTable.name)} nulls last`
      : asc(usersTable.name);
  const openRequestsForAccount = and(
    eq(requestsTable.userId, usersTable.id),
    notInArray(requestsTable.status, [...CLOSED_REQUEST_STATUSES])
  );
  const nameSearch =
    section === 'lookup'
      ? usersTable.name
      : sql`concat_ws(' ', btrim(${usersTable.name}), nullif(btrim(${usersTable.surname}), ''))`;
  return db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      surname: usersTable.surname,
      email: usersTable.email,
      phone: usersTable.phone,
      role: rolesTable.name,
      openRequests:
        section === 'clients'
          ? db.$count(requestsTable, openRequestsForAccount).as('open_requests')
          : sql<number>`0`,
      total: totalRows,
    })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(
      and(
        section === 'access'
          ? search.accessRole === 'all'
            ? undefined
            : !search.accessRole || search.accessRole === 'staff'
              ? inArray(rolesTable.name, ['manager', 'admin'])
              : eq(rolesTable.name, search.accessRole)
          : eq(rolesTable.name, 'user'),
        section === 'clients' && search.withOpenRequests === 'yes'
          ? exists(
              db
                .select({ id: requestsTable.id })
                .from(requestsTable)
                .where(openRequestsForAccount)
            )
          : undefined,
        explicitAccountId
          ? eq(usersTable.id, accountId ?? 0)
          : needle
            ? or(
                ilike(usersTable.email, needle),
                ilike(nameSearch, needle),
                ilike(usersTable.phone, needle),
                accountId ? eq(usersTable.id, accountId) : undefined,
                phone
              )
            : undefined
      )
    )
    .orderBy(({ openRequests }) => {
      if (section === 'clients' && search.sort === 'open-requests-desc') {
        return [desc(openRequests), desc(usersTable.id)];
      }
      if (section === 'clients' && search.sort === 'open-requests-asc') {
        return [asc(openRequests), desc(usersTable.id)];
      }
      if (search.sort === 'name' || search.sort === 'name-desc') {
        return [nameOrder, asc(usersTable.id)];
      }
      return search.sort === 'oldest'
        ? asc(usersTable.id)
        : desc(usersTable.id);
    });
}

export function clientList(search: Search, limit: number) {
  return clientRows(search, 'lookup').limit(limit);
}

export async function clientAccountsByPhone(phone: string) {
  const normalized = normalizePhone(phone);
  if (!normalized) return [];
  const accounts = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
    })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(
      and(
        eq(rolesTable.name, 'user'),
        eq(phoneDigits(usersTable.phone), normalized.slice(-10))
      )
    );
  return accounts.filter(
    (account) => normalizePhone(account.phone) === normalized
  );
}

export function pagedClientList(search: Search, includeStaff = false) {
  return paginateOffice(
    search,
    (limit, offset) =>
      clientRows(search, includeStaff ? 'access' : 'clients')
        .limit(limit)
        .offset(offset),
    rowTotal
  );
}

export async function hasAnotherAdmin(accountId: number) {
  const [other] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(
      and(eq(rolesTable.name, 'admin'), sql`${usersTable.id} <> ${accountId}`)
    )
    .limit(1);
  return Boolean(other);
}

export function openAssignmentCount(id: number) {
  return startResource(
    db.$count(
      requestsTable,
      and(
        eq(requestsTable.assigneeId, id),
        notInArray(requestsTable.status, [...CLOSED_REQUEST_STATUSES])
      )
    )
  ).catch(() => null);
}

export async function clientDetailResources(id: number) {
  const [user] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      surname: usersTable.surname,
      email: usersTable.email,
      phone: usersTable.phone,
      role: rolesTable.name,
    })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(eq(usersTable.id, id));
  if (!user) return null;
  return {
    user,
    requests: startResource(
      db
        .select({
          id: requestsTable.id,
          status: requestsTable.status,
          topic: requestTopicsTable.name,
          locality: requestsTable.locality,
          address: requestsTable.address,
          closedAt: requestsTable.closedAt,
          closeReason: requestsTable.closeReason,
          outcome: requestsTable.outcome,
          nextContactAt: requestsTable.nextContactAt,
          assignee: usersTable.name,
          assigneeEmail: usersTable.email,
        })
        .from(requestsTable)
        .leftJoin(usersTable, eq(usersTable.id, requestsTable.assigneeId))
        .innerJoin(
          requestTopicsTable,
          eq(requestTopicsTable.id, requestsTable.topicId)
        )
        .where(eq(requestsTable.userId, id))
        .orderBy(
          sql`${requestsTable.closedAt} desc nulls last`,
          sql`${requestsTable.nextContactAt} asc nulls last`,
          desc(requestsTable.id)
        )
    ),
  };
}
