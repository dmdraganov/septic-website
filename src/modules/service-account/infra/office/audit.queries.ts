import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lt,
  or,
  sql,
} from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import { serviceAuditTable, usersTable } from '@/shared/infra/db/schema';
import { integer, type Search } from '@/shared/domain/office-search';
import {
  totalRows,
  paginateOffice,
  rowTotal,
} from '@/shared/infra/db/office-pagination';
import { escapeSearch } from './search-sql';
import { addDays, dayStart, parseOfficeDate } from '../../domain/office-date';
import { auditOperations } from '../../domain/office-audit';

export function auditRows(search: Search) {
  const query = search.q?.trim().slice(0, 100);
  const operation = search.operation?.slice(0, 60);
  const entityOperations = Object.entries(auditOperations)
    .filter(([, item]) => item.entity === search.auditEntity)
    .map(([value]) => value);
  const objectId = search.objectId;
  const eventId = integer(search.eventId);
  const directObject = and(
    search.auditEntity
      ? inArray(serviceAuditTable.operation, entityOperations)
      : undefined,
    objectId ? eq(serviceAuditTable.targetId, objectId) : undefined
  );
  const requestVisitOperations = Object.entries(auditOperations)
    .filter(([, item]) => item.entity === 'visit')
    .map(([value]) => value);
  const objectFilter =
    search.auditEntity === 'request' && objectId
      ? or(
          directObject,
          and(
            inArray(serviceAuditTable.operation, requestVisitOperations),
            sql`${serviceAuditTable.change}->'to'->>'requestId' = ${objectId}`
          )
        )
      : directObject;
  const from = parseOfficeDate(search.from);
  const to = parseOfficeDate(search.to);
  const direction = search.sort === 'oldest' ? asc : desc;
  const load = (limit: number, offset: number) =>
    db
      .select({
        entry: {
          id: serviceAuditTable.id,
          operation: serviceAuditTable.operation,
          targetId: serviceAuditTable.targetId,
          createdAt: serviceAuditTable.createdAt,
          change: sql<Record<string, unknown>>`case
            when ${serviceAuditTable.operation} = 'documentDraft' then
              jsonb_build_object(
                'kind', ${serviceAuditTable.change}->'kind',
                'fromLength', char_length(${serviceAuditTable.change}->>'from'),
                'toLength', char_length(${serviceAuditTable.change}->>'to')
              )
            else ${serviceAuditTable.change}
          end`,
        },
        actor: {
          id: usersTable.id,
          name: usersTable.name,
          email: usersTable.email,
        },
        total: totalRows,
      })
      .from(serviceAuditTable)
      .leftJoin(usersTable, eq(usersTable.id, serviceAuditTable.actorId))
      .where(
        and(
          operation ? eq(serviceAuditTable.operation, operation) : undefined,
          objectFilter,
          eventId ? eq(serviceAuditTable.id, eventId) : undefined,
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
      .orderBy(
        direction(serviceAuditTable.createdAt),
        direction(serviceAuditTable.id)
      )
      .limit(limit)
      .offset(offset);
  return paginateOffice(search, load, rowTotal);
}
