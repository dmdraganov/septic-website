import { index, snakeCase, uniqueIndex } from 'drizzle-orm/pg-core';
import { ids, nonNullableInt } from '../../columns';
import { knowledgeDocumentsTable } from './knowledge-documents';

export const knowledgeChunksTable = snakeCase.table(
  'knowledge_chunks',
  (t) => ({
    id: ids.incremental,
    chunkIndex: nonNullableInt(),
    content: t.text().notNull(),
    documentId: nonNullableInt().references(() => knowledgeDocumentsTable.id, {
      onDelete: 'cascade',
    }),
    embedding: t.vector({ dimensions: 384 }).notNull(),
  }),
  (table) => [
    uniqueIndex('knowledge_chunk_position_idx').on(
      table.documentId,
      table.chunkIndex
    ),
    index('knowledge_embedding_idx').using(
      'hnsw',
      table.embedding.op('vector_cosine_ops')
    ),
  ]
);
