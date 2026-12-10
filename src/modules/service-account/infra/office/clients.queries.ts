import { startResource } from '@/shared/infra/start-resource';
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  equipmentTable,
  productsTable,
  requestsTable,
  requestTopicsTable,
  rolesTable,
  serviceRecordsTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { type Search, integer } from '@/shared/domain/office-search';
import { escapeSearch, phoneDigits } from './search-sql';
import {
  totalRows,
  paginateOffice,
  rowTotal,
} from '@/shared/infra/db/office-pagination';
import { equipmentModel, equipmentRows } from './equipment.queries';

function clientRows(search: Search, includeStaff = true) {
  const query = search.q?.trim().slice(0, 100);
  const needle = query ? `%${escapeSearch(query)}%` : undefined;
  const accountId = integer(query?.replace(/^[№#]\s*/, ''));
  const explicitAccountId = query && /^[№#]/u.test(query);
  const digits = query?.replace(/\D/g, '') ?? '';
  const phone =
    query && /^[+\d\s().-]+$/.test(query) && digits.length >= 3
      ? ilike(phoneDigits(sql`${usersTable.phone}`), `%${digits.slice(-10)}%`)
      : undefined;
  const nameOrder =
    search.sort === 'name-desc'
      ? sql`${desc(usersTable.name)} nulls last`
      : asc(usersTable.name);
  const sort =
    search.sort === 'name' || search.sort === 'name-desc'
      ? [nameOrder, asc(usersTable.id)]
      : [search.sort === 'oldest' ? asc(usersTable.id) : desc(usersTable.id)];
  return db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      phone: usersTable.phone,
      role: rolesTable.name,
      total: totalRows,
    })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(
      and(
        includeStaff
          ? search.accessRole === 'staff'
            ? inArray(rolesTable.name, ['manager', 'admin'])
            : search.accessRole
              ? eq(rolesTable.name, search.accessRole)
              : undefined
          : eq(rolesTable.name, 'user'),
        explicitAccountId
          ? eq(usersTable.id, accountId ?? 0)
          : needle
            ? or(
                ilike(usersTable.email, needle),
                ilike(usersTable.name, needle),
                ilike(usersTable.phone, needle),
                accountId ? eq(usersTable.id, accountId) : undefined,
                phone
              )
            : undefined
      )
    )
    .orderBy(...sort);
}

export function clientList(search: Search, limit = 100) {
  return clientRows(search).limit(limit);
}

export function pagedClientList(search: Search, includeStaff = false) {
  return paginateOffice(
    search,
    (limit, offset) =>
      clientRows(search, includeStaff).limit(limit).offset(offset),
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

export async function clientDetailResources(id: number) {
  const [user] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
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
          nextContactAt: requestsTable.nextContactAt,
        })
        .from(requestsTable)
        .innerJoin(
          requestTopicsTable,
          eq(requestTopicsTable.id, requestsTable.topicId)
        )
        .where(eq(requestsTable.userId, id))
        .orderBy(
          sql`${requestsTable.nextContactAt} asc nulls last`,
          desc(requestsTable.id)
        )
    ),
    equipment: startResource(equipmentRows({ customer: String(id) })),
    records: startResource(
      db
        .select({
          item: serviceRecordsTable,
          address: equipmentTable.address,
          product: equipmentModel,
        })
        .from(serviceRecordsTable)
        .innerJoin(
          equipmentTable,
          eq(equipmentTable.id, serviceRecordsTable.equipmentId)
        )
        .leftJoin(productsTable, eq(productsTable.id, equipmentTable.productId))
        .where(eq(equipmentTable.userId, id))
        .orderBy(desc(serviceRecordsTable.performedOn))
    ),
  };
}
export async function clientDetail(id: number) {
  const r = await clientDetailResources(id);
  if (!r) return null;
  const [requests, equipment, records] = await Promise.all([
    r.requests,
    r.equipment,
    r.records,
  ]);
  return { user: r.user, requests, equipment, records };
}
