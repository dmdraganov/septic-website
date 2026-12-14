import { index, snakeCase } from 'drizzle-orm/pg-core';
import { ids, timestamps } from '@/shared/infra/db/columns';
import { usersTable } from '../users/users.table';

export const reviewPublicationDocumentsTable = snakeCase.table(
  'review_publication_documents',
  (t) => ({
    id: ids.incremental,
    text: t.text().notNull(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
    publishedAt: t.timestamp({ withTimezone: true }),
    publisherId: t.integer().references(() => usersTable.id),
  }),
  (t) => [
    index('review_publication_documents_publication_idx').on(
      t.publishedAt,
      t.id
    ),
  ]
);
