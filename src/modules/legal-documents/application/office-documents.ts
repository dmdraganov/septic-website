import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  consentDocumentsTable,
  privacyDocumentsTable,
  usersTable,
} from '@/shared/infra/db/schema';
import {
  officeAudit,
  runOfficeCommandOnce,
  OfficeError,
} from '@/modules/service-account/application/office-commands';
import type { LegalDocumentKind } from '../domain/legal-document-kind';
import { assertDocumentText } from '../domain/assert-document-text';

const tableFor = (kind: LegalDocumentKind) =>
  kind === 'consent' ? consentDocumentsTable : privacyDocumentsTable;

export function officeDocumentRows(kind: LegalDocumentKind) {
  const table = tableFor(kind);
  return db
    .select({ document: table, publisher: usersTable.name })
    .from(table)
    .leftJoin(usersTable, eq(table.publisherId, usersTable.id))
    .orderBy(desc(table.publishedAt), desc(table.id));
}

export async function saveOfficeDocument(
  kind: LegalDocumentKind,
  text: string,
  id?: number,
  previousText?: string,
  actorId?: number,
  key?: string
) {
  assertDocumentText(text);
  const table = tableFor(kind);
  return db.transaction(async (tx) => {
    if (!id && actorId) {
      const result = await runOfficeCommandOnce(
        tx,
        actorId,
        key,
        { operation: 'newDocument', kind, text },
        async () => {
          const [draft] = await tx.insert(table).values({ text }).returning();
          await officeAudit(tx, actorId, 'documentDraft', draft.id, {
            kind,
            from: null,
            to: text,
          });
          return draft;
        }
      );
      const [draft] = await tx
        .select()
        .from(table)
        .where(eq(table.id, result.id));
      return draft;
    }
    const [document] = await (id
      ? tx
          .update(table)
          .set({ text })
          .where(
            and(
              eq(table.id, id),
              isNull(table.publishedAt),
              eq(table.text, previousText ?? '')
            )
          )
          .returning()
      : tx.insert(table).values({ text }).returning());
    if (!document)
      throw new OfficeError(
        'Редакция изменилась. Загрузите актуальный черновик.',
        true
      );
    if (actorId && previousText !== text)
      await officeAudit(tx, actorId, 'documentDraft', document.id, {
        kind,
        from: previousText ?? null,
        to: text,
      });
    return document;
  });
}

export async function publishOfficeDocument(
  actorId: number,
  kind: LegalDocumentKind,
  id: number,
  previewText: string,
  restore: boolean,
  key?: string
) {
  const table = tableFor(kind);
  return db.transaction(async (tx) => {
    const result = await runOfficeCommandOnce(
      tx,
      actorId,
      key,
      {
        operation: restore ? 'restoreDocument' : 'publishDocument',
        kind,
        id,
        previewText,
      },
      async () => {
        const [selected] = await tx
          .select()
          .from(table)
          .where(eq(table.id, id))
          .for('update');
        if (
          !selected ||
          selected.text !== previewText ||
          Boolean(selected.publishedAt) !== restore
        ) {
          throw new OfficeError(
            'Редакция изменилась. Снова откройте предпросмотр.'
          );
        }
        const publishedAt = new Date();
        const [document] = await (restore
          ? tx
              .insert(table)
              .values({
                text: selected.text,
                publishedAt,
                publisherId: actorId,
              })
              .returning()
          : tx
              .update(table)
              .set({ publishedAt, publisherId: actorId })
              .where(eq(table.id, id))
              .returning());
        await officeAudit(
          tx,
          actorId,
          restore ? 'restoreDocument' : 'publishDocument',
          document.id,
          { kind, from: id, to: document.id }
        );
        return document;
      }
    );
    const [document] = await tx
      .select()
      .from(table)
      .where(eq(table.id, result.id));
    return document;
  });
}
