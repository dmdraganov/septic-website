import { sql } from 'drizzle-orm';
import { index, snakeCase } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt } from '../../columns';
import { usersTable } from '../users/users.table';
import { requestsTable, requestStatusEnum } from './requests.table';

export const requestStatusHistoryTable = snakeCase.table(
  'request_status_history',
  (t) => ({
    id: ids.incremental,
    requestId: nonNullableInt().references(() => requestsTable.id, {
      onDelete: 'cascade',
    }),
    status: requestStatusEnum().notNull(),
    scheduledAt: t.timestamp({ withTimezone: true }),
    changedAt: t
      .timestamp({ withTimezone: true })
      .default(sql`clock_timestamp()`)
      .notNull(),
    changedBy: t.integer().references(() => usersTable.id),
  }),
  (table) => [
    index('request_status_history_request_id_id_idx').on(
      table.requestId,
      table.id
    ),
    index('request_status_history_changed_by_idx').on(table.changedBy),
  ]
);
