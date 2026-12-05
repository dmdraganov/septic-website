import { sql } from 'drizzle-orm';
import { db, type DbClient } from '@/shared/infra/db/db';
import { consentDocumentsTable } from '@/shared/infra/db/schema';
import { assertConsentRevision } from '../../domain/consent-revision';
import { hasMissingDocumentDetails } from '../../domain/assert-document-text';
import { PrivacyDocumentRepository } from './privacy-document.repo';

export class ConsentDocumentRepository {
  constructor(private readonly db: DbClient) {}

  async findCurrent() {
    return this.db.query.consentDocuments.findFirst({
      where: { publishedAt: { isNotNull: true } },
      orderBy: { publishedAt: 'desc', id: 'desc' },
    });
  }

  async findAvailable() {
    const current = await this.findCurrent();
    if (process.env.NODE_ENV !== 'production') return current;
    if (!current || hasMissingDocumentDetails(current.text)) return undefined;

    const privacy = await new PrivacyDocumentRepository(this.db).findCurrent();
    return privacy && !hasMissingDocumentDetails(privacy.text)
      ? current
      : undefined;
  }

  async assertCurrentRevision(id: number | null | undefined) {
    // A transaction can hold this lock alongside other readers, but not writers.
    await this.db.execute(
      sql`lock table ${consentDocumentsTable} in share mode`
    );
    return assertConsentRevision(await this.findAvailable(), id);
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
