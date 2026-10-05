import { pgEnum, snakeCase } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt, timestamps } from './columns';
import { usersTable } from './users.table';

export const REVIEW_STATUSES = {
  new: 'new',
  rejected: 'rejected',
  accepted: 'accepted',
} as const;

const reviewStatusEnum = pgEnum('review_status', REVIEW_STATUSES);

export const reviewsTable = snakeCase.table('reviews', (t) => ({
  id: ids.uuid,
  text: t.varchar({ length: 400 }),
  status: reviewStatusEnum().default(REVIEW_STATUSES.new).notNull(),
  userId: nonNullableInt.references(() => usersTable.id),
  createdAt: timestamps.createdAt,
}));
