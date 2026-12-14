import { snakeCase } from 'drizzle-orm/pg-core';
import { ids, timestamps } from '../../columns';

export const knowledgeDocumentsTable = snakeCase.table(
  'knowledge_documents',
  (t) => ({
    id: ids.incremental,
    title: t.varchar({ length: 65 }).notNull(),
    path: t.varchar({ length: 200 }).unique().notNull(),
    contentHash: t.varchar({ length: 64 }).notNull(),
    indexVersion: t.text(),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
  })
);
