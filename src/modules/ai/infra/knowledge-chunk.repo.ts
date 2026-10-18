import { db } from '@/shared/infra/db/db';
import { knowledgeChunksTable } from '@/shared/infra/db/schema/knowledge-chunks';
import { cosineDistance, eq } from 'drizzle-orm';

export class KnowledgeChunkRepository {
  deleteByDocument(documentId: number) {
    return db
      .delete(knowledgeChunksTable)
      .where(eq(knowledgeChunksTable.documentId, documentId))
      .returning({ id: knowledgeChunksTable.id });
  }

  findByDocument(documentId: number) {
    return db.query.knowledgeChunks.findFirst({
      where: {
        documentId,
      },
      orderBy: {
        chunkIndex: 'asc',
      },
    });
  }

  findSimilar(embedding: number[], limit: number = 5) {
    return db.query.knowledgeChunks.findMany({
      orderBy: (table) => cosineDistance(table.embedding, embedding),
      limit,
    });
  }
}
