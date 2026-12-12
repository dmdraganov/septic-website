import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import { index, snakeCase } from 'drizzle-orm/pg-core';
import { ids, timestamps } from '../../columns';
import { requestsTable } from '../requests/requests.table';
import { usersTable } from '../users/users.table';

export const requestEventsTable = snakeCase.table(
  'request_office_events',
  (t) => ({
    id: ids.incremental,
    requestId: t
      .integer()
      .notNull()
      .references(() => requestsTable.id),
    actorId: t
      .integer()
      .references(() => usersTable.id, { onDelete: 'set null' }),
    kind: t.varchar({ length: 40 }).notNull(),
    text: t.text().notNull(),
    details: t.jsonb().$type<Record<string, unknown>>(),
    createdAt: timestamps.createdAt,
  }),
  (t) => [
    index('request_office_events_request_idx').on(t.requestId, t.createdAt),
  ]
);

export const officeCommandsTable = snakeCase.table('office_commands', (t) => ({
  id: t.uuid().primaryKey(),
  actorId: t
    .integer()
    .notNull()
    .references(() => usersTable.id),
  fingerprint: t.text().notNull(),
  result: t
    .jsonb()
    .$type<Pick<OfficeCommandResult, 'id' | 'nextContactAt'>>()
    .notNull(),
  createdAt: timestamps.createdAt,
}));
