import { index, pgEnum, snakeCase } from 'drizzle-orm/pg-core';
import { ids, timestamps } from '../../columns';
import { productsTable } from '@/shared/infra/db/schema/products/products.table';
import { reviewInvitesTable } from '@/shared/infra/db/schema/reviews/review-invites.table';
import { consentDocumentsTable } from '../legal-documents/consent-documents';
import { usersTable } from '../users/users.table';

import { requestsTable } from '../requests/requests.table';

export const REVIEW_STATUSES = {
  new: 'new',
  rejected: 'rejected',
  accepted: 'accepted',
} as const;

export const reviewStatusEnum = pgEnum('review_status', REVIEW_STATUSES);

export const reviewsTable = snakeCase.table(
  'reviews',
  (t) => ({
    id: ids.uuid,
    userId: t
      .integer()
      .references(() => usersTable.id, { onDelete: 'set null' }),
    text: t.varchar({ length: 400 }),
    status: reviewStatusEnum().default(REVIEW_STATUSES.new).notNull(),
    name: t.varchar({ length: 100 }),
    avatarPath: t.varchar({ length: 200 }).notNull().unique(),
    publicationConsentAt: t.timestamp({ withTimezone: true }),
    publicationConsentVersion: t.varchar({ length: 40 }),
    publicationRevokedAt: t.timestamp({ withTimezone: true }),
    publishedAt: t.timestamp({ withTimezone: true }),
    consentTokenHash: t.varchar({ length: 64 }).unique(),
    productId: t.integer().references(() => productsTable.id), // Возможно стоит переместить в review invites
    inviteId: t
      .integer()
      .references(() => reviewInvitesTable.id)
      .unique(),
    requestId: t
      .integer()
      .notNull()
      .references(() => requestsTable.id)
      .unique(),
    consentDocumentId: t.integer().references(() => consentDocumentsTable.id),
    createdAt: timestamps.createdAt,
  }),
  (t) => [
    index('reviews_user_id_idx').on(t.userId),
    index('reviews_consent_document_id_idx').on(t.consentDocumentId),
  ]
);
