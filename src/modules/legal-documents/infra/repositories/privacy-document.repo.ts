import { and, eq, isNull, sql } from 'drizzle-orm';
import { db, type DbClient } from '@/shared/infra/db/db';
import { privacyDocumentsTable } from '@/shared/infra/db/schema';
import type {
  CreatePrivacyDocumentDto,
  FindPrivacyDocumentOptions,
} from '../models/privacy-document';

export class PrivacyDocumentRepository {
  constructor(private readonly db: DbClient) {}

  async create(input: CreatePrivacyDocumentDto, publisherId?: number) {
    return this.db
      .insert(privacyDocumentsTable)
      .values({
        ...input,
        publishedAt: sql`clock_timestamp()`,
        publisherId,
      })
      .returning();
  }

  async createDraft(text: string) {
    const [draft] = await this.db
      .insert(privacyDocumentsTable)
      .values({ text })
      .returning();
    return draft;
  }

  async updateDraft(id: number, text: string) {
    const [draft] = await this.db
      .update(privacyDocumentsTable)
      .set({ text })
      .where(
        and(
          eq(privacyDocumentsTable.id, id),
          isNull(privacyDocumentsTable.publishedAt)
        )
      )
      .returning();
    return draft;
  }

  async publishDraft(id: number, publisherId: number) {
    const [document] = await this.db
      .update(privacyDocumentsTable)
      .set({ publishedAt: sql`clock_timestamp()`, publisherId })
      .where(
        and(
          eq(privacyDocumentsTable.id, id),
          isNull(privacyDocumentsTable.publishedAt)
        )
      )
      .returning();
    return document;
  }

  async findById(id: number) {
    return this.db.query.privacyDocuments.findFirst({ where: { id } });
  }

  async findCurrent() {
    return this.db.query.privacyDocuments.findFirst({
      where: { publishedAt: { isNotNull: true } },
      orderBy: { publishedAt: 'desc', id: 'desc' },
    });
  }

  async findAll({ filters, pagination, sort }: FindPrivacyDocumentOptions) {
    const orderBy =
      sort?.field === 'id'
        ? { id: sort.direction }
        : {
            [sort?.field ?? 'createdAt']: sort?.direction ?? 'desc',
            id: 'desc' as const,
          };

    return this.db.query.privacyDocuments.findMany({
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

export const privacyDocumentRepository = new PrivacyDocumentRepository(db);
