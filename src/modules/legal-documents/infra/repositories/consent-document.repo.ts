import { sql } from 'drizzle-orm';
import { db, type DbClient } from '@/shared/infra/db/db';
import { consentDocumentsTable } from '@/shared/infra/db/schema';

export class ConsentRevisionChanged extends Error {
  constructor(readonly currentConsentVersionId: number | null) {
    super(
      'Согласие обновилось. Ознакомьтесь с новой редакцией и подтвердите его заново.'
    );
  }
}

export class ConsentDocumentRepository {
  constructor(private readonly db: DbClient) {}

  async findCurrent() {
    return this.db.query.consentDocuments.findFirst({
      where: { publishedAt: { isNotNull: true } },
      orderBy: { publishedAt: 'desc', id: 'desc' },
    });
  }

  async findCurrentWithPublicationLock() {
    // A transaction can hold this lock alongside other readers, but not writers.
    await this.db.execute(
      sql`lock table ${consentDocumentsTable} in share mode`
    );
    return this.findCurrent();
  }

  async assertCurrentRevision(id: number | null | undefined) {
    const current = await this.findCurrentWithPublicationLock();
    if (!current || current.id !== id)
      throw new ConsentRevisionChanged(current?.id ?? null);
    return current;
  }

  async findByRequest(requestId: number) {
    const request = await this.db.query.requests.findFirst({
      columns: {},
      where: { id: requestId },
      with: { consentDocument: true },
    });
    return request?.consentDocument;
  }
}

export const consentDocumentRepository = new ConsentDocumentRepository(db);
