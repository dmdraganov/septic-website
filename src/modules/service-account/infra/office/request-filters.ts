import {
  and,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lt,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import {
  requestEventsTable,
  requestsTable,
  requestTopicsTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import {
  CLOSED_REQUEST_STATUSES,
  requestStatusSchema,
} from '@/modules/requests/domain/request-status';
import { isoDay, dayStart, addDays } from '../../domain/office-date';
import { moscowDate } from '../../domain/service-account';
import {
  normalizeRequestQueueFilters,
  requestSources,
} from '../../domain/office-request';
import { type Search, integer } from '@/shared/domain/office-search';
import { internationalPhonePrefix } from '@/shared/domain/phone';
import { allPhoneDigits, phoneDigits } from '@/shared/infra/db/phone';
import { escapeSearch } from './search-sql';

const open = notInArray(requestsTable.status, [...CLOSED_REQUEST_STATUSES]);

export function exactRequestPhone(normalizedPhone: string) {
  const digits = allPhoneDigits(requestsTable.phone);
  const local = normalizedPhone.slice(2);
  return or(
    eq(digits, normalizedPhone.slice(1)),
    and(
      sql`${requestsTable.phone} !~ ${internationalPhonePrefix.source}`,
      inArray(digits, ['8' + local, local])
    )
  );
}

export const unassigned = and(open, isNull(requestsTable.assigneeId));

export const overdue = (now: Date) =>
  and(open, lt(requestsTable.nextContactAt, now));

export function requestFilters(input: Search, actorId: number, now: Date) {
  const search = normalizeRequestQueueFilters(input);
  const query = search.q?.trim().slice(0, 100);
  const source = requestSources.find((value) => value === search.source);
  const topic = integer(search.topic);
  const assignee = integer(search.assignee);
  const tab = search.view;
  const status = requestStatusSchema.options.find(
    (value) => value === search.status
  );
  const from = isoDay(search.from);
  const to = isoDay(search.to);
  const closedFrom = isoDay(search.closedFrom);
  const closedTo = isoDay(search.closedTo);
  const upcoming = search.contactPeriod === 'upcoming-today';
  const contactDay =
    upcoming || search.contactPeriod === 'today' ? moscowDate(now) : undefined;
  const reason = search.reason;
  const contactRecorded = sql`exists (select 1 from ${requestEventsTable} where ${requestEventsTable.requestId} = ${requestsTable.id} and ${requestEventsTable.kind} = 'contact')`;
  const reviewExists = sql`exists (select 1 from ${reviewsTable} where ${reviewsTable.requestId} = ${requestsTable.id})`;
  const filters: (SQL | undefined)[] = [
    search.exactPhone ? exactRequestPhone(search.exactPhone) : undefined,
    tab === 'confirmed-purchase'
      ? and(
          eq(requestsTable.status, 'completed'),
          eq(requestTopicsTable.code, REQUEST_TOPICS.purchase)
        )
      : undefined,
    tab === 'uncontacted'
      ? sql`not ${contactRecorded}`
      : tab === 'contacted'
        ? contactRecorded
        : undefined,
    tab === 'unassigned'
      ? unassigned
      : tab === 'overdue'
        ? overdue(now)
        : tab === 'mine'
          ? and(open, eq(requestsTable.assigneeId, actorId))
          : undefined,
    search.status === 'open'
      ? open
      : search.status === 'closed'
        ? inArray(requestsTable.status, [...CLOSED_REQUEST_STATUSES])
        : status
          ? eq(requestsTable.status, status)
          : undefined,
    source ? eq(requestsTable.source, source) : undefined,
    assignee ? eq(requestsTable.assigneeId, assignee) : undefined,
    topic ? eq(requestsTable.topicId, topic) : undefined,
    from ? gte(requestsTable.createdAt, dayStart(from)) : undefined,
    to ? lt(requestsTable.createdAt, dayStart(addDays(to, 1))) : undefined,
    closedFrom ? gte(requestsTable.closedAt, dayStart(closedFrom)) : undefined,
    closedTo
      ? lt(requestsTable.closedAt, dayStart(addDays(closedTo, 1)))
      : undefined,
    reason ? eq(requestsTable.closeReason, reason) : undefined,
    search.reviewPresence === 'yes'
      ? reviewExists
      : search.reviewPresence === 'no'
        ? sql`not ${reviewExists}`
        : undefined,
    contactDay
      ? and(
          open,
          gte(
            requestsTable.nextContactAt,
            upcoming ? now : dayStart(contactDay)
          ),
          lt(requestsTable.nextContactAt, dayStart(addDays(contactDay, 1)))
        )
      : undefined,
  ];
  if (query) {
    const requestId = integer(query.replace(/^№\s*/, ''));
    const digits = query.replace(/\D/g, '');
    const needle = `%${escapeSearch(query)}%`;
    filters.push(
      or(
        requestId ? eq(requestsTable.id, requestId) : undefined,
        /^[+\d\s().-]+$/.test(query) && digits.length >= 3
          ? ilike(phoneDigits(requestsTable.phone), `%${digits.slice(-10)}%`)
          : undefined,
        ilike(requestsTable.name, needle),
        ilike(
          sql`concat_ws(' ', ${requestsTable.locality}, ${requestsTable.address})`,
          needle
        )
      )
    );
  }
  return and(...filters);
}
