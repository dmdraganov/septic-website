import { pgEnum, snakeCase } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt, timestamps } from './columns';
import { usersTable } from './users.table';
import { productsTable } from '@/shared/infra/db/schema/products.table';
import { reviewInvitesTable } from '@/shared/infra/db/schema/review-invites.table';

export const REVIEW_STATUSES = {
  new: 'new',
  rejected: 'rejected',
  accepted: 'accepted',
} as const;

export const reviewStatusEnum = pgEnum('review_status', REVIEW_STATUSES);

export const reviewsTable = snakeCase.table('reviews', (t) => ({
  id: ids.uuid,
  text: t.varchar({ length: 400 }),
  status: reviewStatusEnum().default(REVIEW_STATUSES.new).notNull(),
  name: t.varchar({ length: 100 }), // Надо решить что оставить или как совместить два метода
  avatarPath: t.varchar({ length: 200 }).notNull().unique(), // Надо решить что оставить или как совместить два метода
  userId: t.integer().references(() => usersTable.id), // Надо решить что оставить или как совместить два метода
  productId: t.integer().references(() => productsTable.id), // Возможно стоит переместить в review invites
  inviteId: nonNullableInt()
    .references(() => reviewInvitesTable.id)
    .unique(),
  createdAt: timestamps.createdAt,
}));
