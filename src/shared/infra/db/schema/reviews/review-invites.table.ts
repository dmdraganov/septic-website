import { snakeCase } from 'drizzle-orm/pg-core';
import { ids } from '../../columns';
import { sql } from 'drizzle-orm';

const REVIEW_INVITE_TTL_DAYS: number = 30;

export const reviewInvitesTable = snakeCase.table('review_invites', (t) => ({
  id: ids.incremental,
  tokenHash: t.varchar({ length: 64 }).notNull().unique(),
  expiresAt: t
    .timestamp({ withTimezone: true })
    .default(sql`now() + interval '${REVIEW_INVITE_TTL_DAYS} days'`)
    .notNull(),
  consumedAt: t.timestamp({ withTimezone: true }),
}));
