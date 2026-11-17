import { db, type DbClient } from '@/shared/infra/db/db';

export class PrivacyDocumentRepository {
  constructor(private readonly db: DbClient) {}

  async findCurrent() {
    return this.db.query.privacyDocuments.findFirst({
      where: { publishedAt: { isNotNull: true } },
      orderBy: { publishedAt: 'desc', id: 'desc' },
    });
  }
}

export const privacyDocumentRepository = new PrivacyDocumentRepository(db);
