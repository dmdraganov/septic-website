import { index, snakeCase } from 'drizzle-orm/pg-core';
import { ids } from '../../columns';
import { sql } from 'drizzle-orm';

import { requestsTable } from '../requests/requests.table';

export const reviewInvitesTable = snakeCase.table(
  'review_invites',
  (t) => ({
    id: ids.incremental,
    requestId: t
      .integer()
      .notNull()
      .references(() => requestsTable.id),
    tokenHash: t.varchar({ length: 64 }).notNull().unique(),
    expiresAt: t
      .timestamp({ withTimezone: true })
      .default(sql`now() + interval '30 days'`)
      .notNull(),
    consumedAt: t.timestamp({ withTimezone: true }),
    revokedAt: t.timestamp({ withTimezone: true }),
  }),
  (t) => [index('review_invites_request_id_idx').on(t.requestId)]
);
