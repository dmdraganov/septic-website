import { and, eq, isNull, sql } from 'drizzle-orm';
import { db, type DbClient } from '@/shared/infra/db/db';
import { consentDocumentsTable } from '@/shared/infra/db/schema';
import type {
  CreateConsentDocumentDto,
  FindConsentDocumentOptions,
} from '../models/consent-document';

export class ConsentRevisionChanged extends Error {
  constructor(readonly currentConsentVersionId: number | null) {
    super(
      'Согласие обновилось. Ознакомьтесь с новой редакцией и подтвердите его заново.'
    );
  }
}

export class ConsentDocumentRepository {
  constructor(private readonly db: DbClient) {}

  async create(input: CreateConsentDocumentDto, publisherId?: number) {
    return this.db
      .insert(consentDocumentsTable)
      .values({
        ...input,
        publishedAt: sql`clock_timestamp()`,
        publisherId,
      })
      .returning();
  }

  async createDraft(text: string) {
    const [draft] = await this.db
      .insert(consentDocumentsTable)
      .values({ text })
      .returning();
    return draft;
  }

  async updateDraft(id: number, text: string) {
    const [draft] = await this.db
      .update(consentDocumentsTable)
      .set({ text })
      .where(
        and(
          eq(consentDocumentsTable.id, id),
          isNull(consentDocumentsTable.publishedAt)
        )
      )
      .returning();
    return draft;
  }

  async publishDraft(id: number, publisherId: number) {
    const [document] = await this.db
      .update(consentDocumentsTable)
      .set({ publishedAt: sql`clock_timestamp()`, publisherId })
      .where(
        and(
          eq(consentDocumentsTable.id, id),
          isNull(consentDocumentsTable.publishedAt)
        )
      )
      .returning();
    return document;
  }

  async findById(id: number) {
    return this.db.query.consentDocuments.findFirst({ where: { id } });
  }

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

  async findAll({ filters, pagination, sort }: FindConsentDocumentOptions) {
    const orderBy =
      sort?.field === 'id'
        ? { id: sort.direction }
        : {
            [sort?.field ?? 'createdAt']: sort?.direction ?? 'desc',
            id: 'desc' as const,
          };

    return this.db.query.consentDocuments.findMany({
      with: { publisher: { columns: { id: true, name: true, surname: true } } },
      where: {
        ...(filters?.id !== undefined && { id: filters.id }),
        ...(filters?.text !== undefined && { text: filters.text }),
        ...(filters?.status && {
          publishedAt:
            filters.status === 'draft' ? { isNull: true } : { isNotNull: true },
        }),
      },
      orderBy,
      ...pagination,
    });
  }
}

export const consentDocumentRepository = new ConsentDocumentRepository(db);
