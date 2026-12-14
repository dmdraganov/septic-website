import { defineRelationsPart } from 'drizzle-orm';
import { knowledgeDocumentsTable } from '../schema/knowledge/knowledge-documents';
import { knowledgeChunksTable } from '../schema/knowledge/knowledge-chunks';

export const knowledgeRelations = defineRelationsPart(
  {
    knowledgeDocuments: knowledgeDocumentsTable,
    knowledgeChunks: knowledgeChunksTable,
  },
  (r) => ({
    knowledgeChunks: {
      document: r.one.knowledgeDocuments({
        from: r.knowledgeChunks.documentId,
        to: r.knowledgeDocuments.id,
        optional: false,
      }),
    },
    knowledgeDocuments: {
      chunks: r.many.knowledgeChunks(),
    },
  })
);
