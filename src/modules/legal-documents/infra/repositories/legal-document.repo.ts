import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import type { DbClient } from '@/shared/infra/db/db';
import type { Search } from '@/shared/domain/office-search';
import { totalRows } from '@/shared/infra/db/office-pagination';
import {
  consentDocumentsTable,
  privacyDocumentsTable,
  reviewPublicationDocumentsTable,
  usersTable,
} from '@/shared/infra/db/schema';
import type { LegalDocumentKind } from '../../domain/legal-document-kind';

const documentTables = {
  consent: consentDocumentsTable,
  privacy: privacyDocumentsTable,
  'review-publication': reviewPublicationDocumentsTable,
};

export class LegalDocumentRepository {
  private readonly table;

  constructor(
    private readonly client: DbClient,
    private readonly kind: LegalDocumentKind
  ) {
    this.table = documentTables[kind];
  }

  async lockForPublication() {
    const key = 'legal-document-publication:' + this.kind;
    await this.client.execute(
      sql`select pg_advisory_xact_lock(hashtext(${key}))`
    );
    // Take the write lock before reading the baseline so consent readers and
    // the seed runner cannot hold their table locks during publication.
    await this.client.execute(
      sql`lock table ${this.table} in row exclusive mode`
    );
  }

  async findCurrent(lock = false) {
    const table = this.table;
    if (lock) await this.client.execute(sql`lock table ${table} in share mode`);
    const documents = await this.client
      .select()
      .from(table)
      .where(isNotNull(table.publishedAt))
      .orderBy(...this.latestPublicationOrder())
      .limit(1);
    return documents.at(0);
  }

  private latestPublicationOrder() {
    return [desc(this.table.publishedAt), desc(this.table.id)];
  }

  private currentIdQuery() {
    const table = this.table;
    return this.client
      .select({ id: table.id })
      .from(table)
      .where(isNotNull(table.publishedAt))
      .orderBy(...this.latestPublicationOrder())
      .limit(1);
  }

  listRevisionOptions(summaryOnly = false) {
    const table = this.table;
    return this.client
      .select({ id: table.id, publishedAt: table.publishedAt })
      .from(table)
      .where(
        summaryOnly
          ? or(isNull(table.publishedAt), eq(table.id, this.currentIdQuery()))
          : undefined
      )
      .orderBy(...this.latestPublicationOrder());
  }

  listRevisions({ sort, revisionStatus }: Search, currentId?: number) {
    const table = this.table;
    const lastChange =
      sql`coalesce(${table.publishedAt}, ${table.updatedAt}, ${table.createdAt})`.mapWith(
        table.createdAt
      );
    const order =
      sort === 'oldest'
        ? [asc(table.publishedAt), asc(table.id)]
        : sort === 'changed-desc'
          ? [desc(lastChange), desc(table.id)]
          : sort === 'changed-asc'
            ? [asc(lastChange), asc(table.id)]
            : this.latestPublicationOrder();
    const statusFilter =
      revisionStatus === 'current'
        ? currentId === undefined
          ? sql`false`
          : eq(table.id, currentId)
        : revisionStatus === 'archived'
          ? and(
              isNotNull(table.publishedAt),
              currentId === undefined ? undefined : ne(table.id, currentId)
            )
          : revisionStatus === 'draft'
            ? isNull(table.publishedAt)
            : undefined;
    return this.client
      .select({
        document: {
          id: table.id,
          publishedAt: table.publishedAt,
        },
        lastChange,
        publisher: usersTable.name,
        total: totalRows,
      })
      .from(table)
      .leftJoin(usersTable, eq(table.publisherId, usersTable.id))
      .where(statusFilter)
      .orderBy(...order);
  }

  async findOfficeRevision(id: number, restoredFromId?: number) {
    const table = this.table;
    const current = this.currentIdQuery();
    const restoredFrom =
      restoredFromId && restoredFromId !== id
        ? this.client
            .select({ id: table.id })
            .from(table)
            .where(
              and(eq(table.id, restoredFromId), isNotNull(table.publishedAt))
            )
        : sql`null`;
    const [revision] = await this.client
      .select({
        id: table.id,
        text: table.text,
        publisher: usersTable.name,
        publishedAt: table.publishedAt,
        currentId: sql<number | null>`${current}`,
        restoredFromId: sql<number | null>`${restoredFrom}`,
      })
      .from(table)
      .leftJoin(usersTable, eq(table.publisherId, usersTable.id))
      .where(eq(table.id, id));
    return revision;
  }

  findPublishedTexts(ids: [number, number]) {
    const table = this.table;
    return this.client
      .select({ id: table.id, text: table.text })
      .from(table)
      .where(and(inArray(table.id, ids), isNotNull(table.publishedAt)));
  }

  async find(id: number, lock = false) {
    const table = this.table;
    const query = this.client.select().from(table).where(eq(table.id, id));
    const [document] = await (lock ? query.for('update') : query);
    return document;
  }

  async findDraftByText(text: string) {
    const table = this.table;
    const [draft] = await this.client
      .select({ id: table.id })
      .from(table)
      .where(and(isNull(table.publishedAt), eq(table.text, text)))
      .orderBy(desc(table.id))
      .limit(1);
    return draft;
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

  async deleteDraft(id: number, expectedText: string) {
    const table = this.table;
    const [draft] = await this.client
      .delete(table)
      .where(
        and(
          eq(table.id, id),
          isNull(table.publishedAt),
          eq(table.text, expectedText)
        )
      )
      .returning({ id: table.id });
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
