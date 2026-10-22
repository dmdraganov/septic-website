import { db, DbClient } from '@/shared/infra/db/db';
import { knowledgeDocumentsTable } from '@/shared/infra/db/schema/knowledge/knowledge-documents';
import { eq } from 'drizzle-orm';

type CreateKnowledgeDocumentInput = Omit<
  typeof knowledgeDocumentsTable.$inferInsert,
  'createdAt' | 'updatedAt'
>;

type UpdateKnowledgeDocumentInput = Partial<CreateKnowledgeDocumentInput>;

export class KnowledgeDocumentRepository {
  constructor(private readonly db: DbClient) {}

  async create(document: CreateKnowledgeDocumentInput) {
    return this.db.insert(knowledgeDocumentsTable).values(document).returning();
  }

  async update(id: number, input: UpdateKnowledgeDocumentInput) {
    return this.db
      .update(knowledgeDocumentsTable)
      .set(input)
      .where(eq(knowledgeDocumentsTable.id, id))
      .returning();
  }

  async findByPath(path: string) {
    return this.db.query.knowledgeDocuments.findFirst({
      where: {
        path,
      },
    });
  }

  async findAll() {
    return this.db.query.knowledgeDocuments.findMany();
  }

  async delete(id: number) {
    return this.db
      .delete(knowledgeDocumentsTable)
      .where(eq(knowledgeDocumentsTable.id, id))
      .returning();
  }
}

export const knowledgeDocumentRepository = new KnowledgeDocumentRepository(db);
