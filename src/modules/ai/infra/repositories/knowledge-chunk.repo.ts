import { db, DbClient } from '@/shared/infra/db/db';
import { knowledgeChunksTable } from '@/shared/infra/db/schema/knowledge/knowledge-chunks';
import { cosineDistance, eq } from 'drizzle-orm';

type CreateKnowledgeChunkInput = typeof knowledgeChunksTable.$inferInsert;

export class KnowledgeChunkRepository {
  constructor(private readonly db: DbClient) {}

  async createMany(chunks: CreateKnowledgeChunkInput[]) {
    return this.db
      .insert(knowledgeChunksTable)
      .values(chunks)
      .returning({ id: knowledgeChunksTable.id });
  }

  async deleteByDocument(documentId: number) {
    return this.db
      .delete(knowledgeChunksTable)
      .where(eq(knowledgeChunksTable.documentId, documentId))
      .returning({ id: knowledgeChunksTable.id });
  }

  async findByDocument(documentId: number) {
    return this.db.query.knowledgeChunks.findFirst({
      where: {
        documentId,
      },
      orderBy: {
        chunkIndex: 'asc',
      },
    });
  }

  async findSimilar(embedding: number[], indexVersion: string, limit = 5) {
    return this.db.query.knowledgeChunks.findMany({
      columns: {
        id: true,
        content: true,
      },
      where: { document: { indexVersion } },
      orderBy: (table) => cosineDistance(table.embedding, embedding),
      limit,
      with: {
        document: {
          columns: {
            title: true,
          },
        },
      },
    });
  }
}

export const knowledgeChunkRepository = new KnowledgeChunkRepository(db);
