import { pgEnum, snakeCase } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt, timestamps } from '../../columns';
import { requestTopicsTable } from './request-topic.table';
import { productsTable } from '@/shared/infra/db/schema/products/products.table';
import { consentDocumentsTable } from '@/shared/infra/db/schema/consent-documents';

export const REQUEST_STATUSES = {
  new: 'new',
  inProgress: 'in_progress',
  closed: 'closed',
} as const;

export const requestStatusEnum = pgEnum('request_status', REQUEST_STATUSES);

export const requestsTable = snakeCase.table('requests', (t) => ({
  id: ids.incremental,
  name: t.varchar({ length: 100 }).notNull(),
  phone: t.varchar({ length: 30 }).notNull(),
  status: requestStatusEnum().default(REQUEST_STATUSES.new).notNull(),
  topicId: nonNullableInt().references(() => requestTopicsTable.id),
  locality: t.varchar({ length: 50 }).notNull(),
  text: t.varchar({ length: 255 }),
  productId: t.integer().references(() => productsTable.id),
  consentDocumentId: nonNullableInt().references(
    () => consentDocumentsTable.id
  ),
  createdAt: timestamps.createdAt,
}));
