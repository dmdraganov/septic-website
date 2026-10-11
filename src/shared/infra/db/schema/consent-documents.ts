import { snakeCase } from 'drizzle-orm/pg-core';
import { ids, timestamps } from '@/shared/infra/db/schema/columns';

export const consentDocumentsTable = snakeCase.table(
  'consent_documents',
  (t) => ({
    id: ids.incremental,
    text: t.text().notNull().unique(),
    createdAt: timestamps.createdAt,
  })
);
