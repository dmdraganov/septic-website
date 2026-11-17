import { desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  equipmentTable,
  requestsTable,
  requestTopicsTable,
  rolesTable,
  serviceRecordsTable,
  usersTable,
} from '@/shared/infra/db/schema';
import {
  type Search,
  integer,
} from '@/modules/service-account/domain/office-search';
import { escapeSearch, phoneDigits } from './search-sql';
import { totalRows, paginateOffice, rowTotal } from './pagination';
import { equipmentRows } from './equipment.queries';

function clientRows(search: Search) {
  const query = search.q?.trim().slice(0, 100);
  const needle = query ? `%${escapeSearch(query)}%` : undefined;
  const accountId = integer(query?.replace(/^[№#]\s*/, ''));
  const digits = query?.replace(/\D/g, '') ?? '';
  const phone =
    query && /^[+\d\s().-]+$/.test(query) && digits.length >= 3
      ? ilike(phoneDigits(sql`${usersTable.phone}`), `%${digits.slice(-10)}%`)
      : undefined;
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
      needle
        ? or(
            ilike(usersTable.email, needle),
            ilike(usersTable.name, needle),
            ilike(usersTable.phone, needle),
            accountId ? eq(usersTable.id, accountId) : undefined,
            phone
          )
        : undefined
    )
    .orderBy(desc(usersTable.id));
}

export function clientList(search: Search, limit = 100) {
  return clientRows(search).limit(limit);
}

export function pagedClientList(search: Search) {
  return paginateOffice(
    search,
    (limit, offset) => clientRows(search).limit(limit).offset(offset),
    rowTotal
  );
}

export async function clientDetail(id: number) {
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
  const [requests, equipment, records] = await Promise.all([
    db
      .select({
        id: requestsTable.id,
        status: requestsTable.status,
        topic: requestTopicsTable.name,
      })
      .from(requestsTable)
      .innerJoin(
        requestTopicsTable,
        eq(requestTopicsTable.id, requestsTable.topicId)
      )
      .where(eq(requestsTable.userId, id))
      .orderBy(desc(requestsTable.id)),
    equipmentRows({ customer: String(id) }),
    db
      .select()
      .from(serviceRecordsTable)
      .innerJoin(
        equipmentTable,
        eq(equipmentTable.id, serviceRecordsTable.equipmentId)
      )
      .where(eq(equipmentTable.userId, id))
      .orderBy(desc(serviceRecordsTable.performedOn)),
  ]);
  return { user, requests, equipment, records };
}
