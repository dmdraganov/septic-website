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
import {
  productsTable,
  requestsTable,
  reviewsTable,
  serviceAuditTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { LegalDocumentRepository } from '@/modules/legal-documents/infra/repositories/legal-document.repo';
import {
  isLegalDocumentKind,
  type LegalDocumentKind,
} from '@/modules/legal-documents/domain/legal-document-kind';
import { integer, type Search } from '@/shared/domain/office-search';
import {
  totalRows,
  paginateOffice,
  rowTotal,
} from '@/shared/infra/db/office-pagination';
import { escapeSearch } from './search-sql';
import { addDays, dayStart, parseOfficeDate } from '../../domain/office-date';
import { auditOperations } from '../../domain/office-audit';

type AuditEntry = {
  id: number;
  operation: string;
  targetId: string;
  change: Record<string, unknown>;
};

async function auditReferences(rows: { entry: AuditEntry }[]) {
  const people = new Set<number>();
  const products = new Set<number>();
  const requests = new Set<number>();
  const reviews = new Set<string>();
  const kinds = new Set<LegalDocumentKind>();
  for (const {
    entry: { operation, targetId, change },
  } of rows) {
    const entity = auditOperations[operation]?.entity;
    const id = integer(targetId);
    if (entity === 'account' && id) people.add(id);
    if (entity === 'product' && id) products.add(id);
    if (entity === 'request' && id) requests.add(id);
    if (
      entity === 'review' &&
      /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(targetId)
    )
      reviews.add(targetId.toLowerCase());
    if (entity === 'document' && isLegalDocumentKind(change.kind))
      kinds.add(change.kind);
    for (const value of [change.from, change.to]) {
      const assignee =
        value && typeof value === 'object' && 'assigneeId' in value
          ? value.assigneeId
          : operation === 'assign'
            ? value
            : null;
      const employeeId = integer(String(assignee));
      if (employeeId) people.add(employeeId);
    }
  }
  const [accounts, models, tickets, feedback, documents] = await Promise.all([
    people.size
      ? db
          .select({ id: usersTable.id, name: usersTable.name })
          .from(usersTable)
          .where(inArray(usersTable.id, [...people]))
      : [],
    products.size
      ? db
          .select({ id: productsTable.id })
          .from(productsTable)
          .where(inArray(productsTable.id, [...products]))
      : [],
    requests.size
      ? db
          .select({ id: requestsTable.id })
          .from(requestsTable)
          .where(inArray(requestsTable.id, [...requests]))
      : [],
    reviews.size
      ? db
          .select({ id: reviewsTable.id, requestId: reviewsTable.requestId })
          .from(reviewsTable)
          .where(inArray(reviewsTable.id, [...reviews]))
      : [],
    Promise.all(
      [...kinds].map(
        async (kind) =>
          [
            kind,
            await new LegalDocumentRepository(db, kind).listRevisionOptions(),
          ] as const
      )
    ),
  ]);
  const names = new Map(accounts.map(({ id, name }) => [id, name]));
  const reviewRequestIds = new Map(
    feedback.map(({ id, requestId }) => [id, requestId])
  );
  const revisions = new Map(documents);
  const available = new Set<number>();
  const comparable = new Set<number>();
  for (const {
    entry: { id, operation, targetId, change },
  } of rows) {
    const entity = auditOperations[operation]?.entity;
    const target = integer(targetId);
    if (entity === 'document' && isLegalDocumentKind(change.kind)) {
      const options = revisions.get(change.kind);
      if (options?.some((item) => item.id === target)) available.add(id);
      if (
        (operation === 'restoreDocument' || operation === 'publishDocument') &&
        change.to === target &&
        change.from !== change.to &&
        [change.from, change.to].every((version) =>
          options?.some((item) => item.id === version && item.publishedAt)
        )
      )
        comparable.add(id);
    } else if (
      (entity === 'account' && target && names.has(target)) ||
      (entity === 'request' && tickets.some((item) => item.id === target)) ||
      (entity === 'product' && models.some((item) => item.id === target)) ||
      (entity === 'review' && reviewRequestIds.has(targetId.toLowerCase()))
    )
      available.add(id);
  }
  return { names, available, comparable, reviewRequestIds };
}

const reviewOperations = Object.entries(auditOperations)
  .filter(([, item]) => item.entity === 'review')
  .map(([operation]) => operation);

function auditTargetMatches(value: string) {
  const target = eq(serviceAuditTable.targetId, value);
  const requestId = integer(value);
  if (!requestId) return target;
  return or(
    target,
    and(
      inArray(serviceAuditTable.operation, reviewOperations),
      sql`exists (
        select 1 from ${reviewsTable}
        where ${reviewsTable.requestId} = ${requestId}
          and ${reviewsTable.id}::text = lower(${serviceAuditTable.targetId})
      )`
    )
  );
}

export async function auditRows(search: Search) {
  const eventId = integer(search.eventId);
  if (eventId) search = { eventId: String(eventId) };
  const query = search.q?.trim().slice(0, 100);
  const operation = search.operation?.slice(0, 60);
  const entityOperations = Object.entries(auditOperations)
    .filter(([, item]) => item.entity === search.auditEntity)
    .map(([value]) => value);
  const objectId = search.objectId;
  const objectFilter = and(
    search.auditEntity
      ? inArray(serviceAuditTable.operation, entityOperations)
      : undefined,
    objectId ? auditTargetMatches(objectId) : undefined
  );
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
                auditTargetMatches(query.replace(/^[№#]\s*/, '')),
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
  const list = await paginateOffice(search, load, rowTotal);
  return { ...list, ...(await auditReferences(list.rows)) };
}
