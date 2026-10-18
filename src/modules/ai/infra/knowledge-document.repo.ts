import { db } from '@/shared/infra/db/db';
import { knowledgeChunksTable } from '@/shared/infra/db/schema/knowledge-chunks';
import { knowledgeDocumentsTable } from '@/shared/infra/db/schema/knowledge-documents';
import { eq } from 'drizzle-orm';

type CreateKnowledgeChunkInput = Omit<
  typeof knowledgeChunksTable.$inferInsert,
  'documentId'
>;

type CreateKnowledgeDocumentInput = Omit<
  typeof knowledgeDocumentsTable.$inferInsert,
  'createdAt' | 'updatedAt'
>;

type UpdateKnowledgeDocumentInput = Partial<CreateKnowledgeDocumentInput>;

export class KnowledgeDocumentRepository {
  createWithChunks(
    document: CreateKnowledgeDocumentInput,
    chunks: CreateKnowledgeChunkInput[]
  ) {
    return db.transaction(async (tx) => {
      const result = await tx
        .insert(knowledgeDocumentsTable)
        .values(document)
        .returning({ id: knowledgeDocumentsTable.id });
      if (result.length === 0) {
        throw new Error('Failed to create knowledge document');
      }
      const [{ id: documentId }] = result;
      const linkedChunks = chunks.map((chunk) => ({
        ...chunk,
        documentId,
      }));
      await tx.insert(knowledgeChunksTable).values(linkedChunks);
      return documentId;
    });
  }

  update(id: number, input: UpdateKnowledgeDocumentInput) {
    return db
      .update(knowledgeDocumentsTable)
      .set(input)
      .where(eq(knowledgeDocumentsTable.id, id))
      .returning();
  }

  findByPath(path: string) {
    return db.query.knowledgeDocuments.findFirst({
      where: {
        path,
      },
    });
  }

  delete(id: number) {
    return db
      .delete(knowledgeDocumentsTable)
      .where(eq(knowledgeDocumentsTable.id, id))
      .returning();
  }
}
