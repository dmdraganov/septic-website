import { pgEnum, snakeCase } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt, timestamps } from './columns';
import { usersTable } from './users.table';

const reviewStatusEnum = pgEnum('review_status', [
  'new',
  'rejected',
  'accepted',
]);

export const reviewsTable = snakeCase.table('reviews', (t) => ({
  id: ids.uuid,
  text: t.varchar({ length: 400 }),
  status: reviewStatusEnum().default('new').notNull(),
  userId: nonNullableInt.references(() => usersTable.id),
  createdAt: timestamps.createdAt,
}));
