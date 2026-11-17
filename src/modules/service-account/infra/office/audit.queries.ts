import { and, desc, eq, gte, ilike, lt, or, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import { serviceAuditTable, usersTable } from '@/shared/infra/db/schema';
import { type Search } from '@/modules/service-account/domain/office-search';
import { totalRows, paginateOffice, rowTotal } from './pagination';
import { escapeSearch } from './search-sql';
import { addDays, dayStart, parseOfficeDate } from '../../domain/office-date';

export function auditRows(search: Search) {
  const query = search.q?.trim().slice(0, 100);
  const operation = search.operation?.slice(0, 60);
  const from = parseOfficeDate(search.from);
  const to = parseOfficeDate(search.to);
  const load = (limit: number, offset: number) =>
    db
      .select({
        entry: serviceAuditTable,
        actor: sql<
          string | null
        >`coalesce(${usersTable.name}, ${usersTable.email})`,
        total: totalRows,
      })
      .from(serviceAuditTable)
      .leftJoin(usersTable, eq(usersTable.id, serviceAuditTable.actorId))
      .where(
        and(
          operation ? eq(serviceAuditTable.operation, operation) : undefined,
          from ? gte(serviceAuditTable.createdAt, dayStart(from)) : undefined,
          to
            ? lt(serviceAuditTable.createdAt, dayStart(addDays(to, 1)))
            : undefined,
          query
            ? or(
                eq(serviceAuditTable.targetId, query),
                ilike(usersTable.name, `%${escapeSearch(query)}%`),
                ilike(usersTable.email, `%${escapeSearch(query)}%`)
              )
            : undefined
        )
      )
      .orderBy(desc(serviceAuditTable.id))
      .limit(limit)
      .offset(offset);
  return paginateOffice(search, load, rowTotal);
}
