import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { DbClient } from '@/shared/infra/db/db';
import {
  consentDocumentsTable,
  privacyDocumentsTable,
  usersTable,
} from '@/shared/infra/db/schema';
import type { LegalDocumentKind } from '../../domain/legal-document-kind';

export class LegalDocumentRepository {
  private readonly table;

  constructor(
    private readonly client: DbClient,
    kind: LegalDocumentKind
  ) {
    this.table =
      kind === 'consent' ? consentDocumentsTable : privacyDocumentsTable;
  }

  list() {
    const table = this.table;
    return this.client
      .select({ document: table, publisher: usersTable.name })
      .from(table)
      .leftJoin(usersTable, eq(table.publisherId, usersTable.id))
      .orderBy(desc(table.publishedAt), desc(table.id));
  }

  async find(id: number, lock = false) {
    const table = this.table;
    const query = this.client.select().from(table).where(eq(table.id, id));
    const [document] = await (lock ? query.for('update') : query);
    return document;
  }

  async createDraft(text: string) {
    const [draft] = await this.client
      .insert(this.table)
      .values({ text })
      .returning();
    return draft;
  }

  async updateDraft(id: number, text: string, previousText: string) {
    const table = this.table;
    const [draft] = await this.client
      .update(table)
      .set({ text })
      .where(
        and(
          eq(table.id, id),
          isNull(table.publishedAt),
          eq(table.text, previousText)
        )
      )
      .returning();
    return draft;
  }

  async createPublished(text: string, publisherId?: number) {
    const [document] = await this.client
      .insert(this.table)
      .values({ text, publisherId, publishedAt: sql`clock_timestamp()` })
      .returning();
    return document;
  }

  async publishDraft(id: number, publisherId: number | null) {
    const table = this.table;
    const [document] = await this.client
      .update(table)
      .set({ publishedAt: sql`clock_timestamp()`, publisherId })
      .where(eq(table.id, id))
      .returning();
    return document;
  }
}
