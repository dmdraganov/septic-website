import { db } from '@/shared/infra/db/db';
import { OfficeError } from '@/shared/domain/office-operation';
import {
  officeAudit,
  runOfficeCommandOnce,
} from '@/shared/infra/db/office-operation';
import type { LegalDocumentKind } from '../domain/legal-document-kind';
import {
  assertDocumentText,
  hasMissingDocumentDetails,
} from '../domain/assert-document-text';
import { LegalDocumentRepository } from '../infra/repositories/legal-document.repo';

export function officeDocumentRows(kind: LegalDocumentKind) {
  return new LegalDocumentRepository(db, kind).list();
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
  return db.transaction(async (tx) => {
    const documents = new LegalDocumentRepository(tx, kind);
    if (!id && actorId) {
      const result = await runOfficeCommandOnce(
        tx,
        actorId,
        key,
        { operation: 'newDocument', kind, text },
        async () => {
          const draft = await documents.createDraft(text);
          await officeAudit(tx, actorId, 'documentDraft', draft.id, {
            kind,
            from: null,
            to: text,
          });
          return draft;
        }
      );
      return documents.find(result.id);
    }
    const document = id
      ? await documents.updateDraft(id, text, previousText ?? '')
      : await documents.createDraft(text);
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
  expectedText: string,
  restore: boolean,
  key?: string
) {
  return db.transaction(async (tx) => {
    const documents = new LegalDocumentRepository(tx, kind);
    const operation = restore ? 'restoreDocument' : 'publishDocument';
    const result = await runOfficeCommandOnce(
      tx,
      actorId,
      key,
      { operation, kind, id, previewText: expectedText },
      async () => {
        const selected = await documents.find(id, true);
        if (
          !selected ||
          selected.text !== expectedText ||
          Boolean(selected.publishedAt) !== restore
        ) {
          throw new OfficeError(
            'Редакция изменилась. Загрузите актуальные данные.',
            true
          );
        }
        if (hasMissingDocumentDetails(selected.text))
          throw new OfficeError(
            'Заполните реквизиты и остальные поля в квадратных скобках перед публикацией.'
          );
        const document = restore
          ? await documents.createPublished(selected.text, actorId)
          : await documents.publishDraft(id, actorId);
        await officeAudit(tx, actorId, operation, document.id, {
          kind,
          from: id,
          to: document.id,
        });
        return document;
      }
    );
    return documents.find(result.id);
  });
}
