import { db } from '@/shared/infra/db/db';
import type { Search } from '@/shared/domain/office-search';
import { paginateOffice, rowTotal } from '@/shared/infra/db/office-pagination';
import {
  checkActorRole,
  type RoleActor,
} from '@/modules/auth/application/check-actor-role';
import { OfficeError } from '@/shared/domain/office-operation';
import {
  officeAudit,
  runOfficeCommandOnce,
} from '@/shared/infra/db/office-operation';
import {
  legalDocuments,
  type LegalDocumentKind,
} from '../domain/legal-document-kind';
import { assertDocumentText } from '../domain/assert-document-text';
import { compareMarkdown } from '../domain/compare-markdown';
import { LegalDocumentRepository } from '../infra/repositories/legal-document.repo';

export function listOfficeDocumentSummaries() {
  return Promise.all(
    (Object.keys(legalDocuments) as LegalDocumentKind[]).map(async (kind) => {
      const rows = await new LegalDocumentRepository(
        db,
        kind
      ).listRevisionOptions(true);
      return {
        kind,
        current: rows.find((row) => row.publishedAt),
        drafts: rows.filter((row) => !row.publishedAt).map((row) => row.id),
      };
    })
  );
}

export function listOfficeDocumentRevisions(
  kind: LegalDocumentKind,
  search: Search
) {
  return db.transaction(
    async (tx) => {
      const documents = new LegalDocumentRepository(tx, kind);
      const options = await documents.listRevisionOptions();
      const published = options.filter(
        ({ publishedAt }) => publishedAt !== null
      );
      const currentId = published[0]?.id;
      const drafts = options
        .filter(({ publishedAt }) => publishedAt === null)
        .map(({ id }) => id);
      const list = await paginateOffice(
        search,
        (limit, offset) =>
          documents
            .listRevisions(search, currentId)
            .limit(limit)
            .offset(offset),
        rowTotal
      );
      return { ...list, published, currentId, drafts };
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' }
  );
}

export async function getOfficeDocumentSource(kind: LegalDocumentKind) {
  const document = await new LegalDocumentRepository(db, kind).findCurrent();
  return { id: document?.id ?? null, text: document?.text ?? '' };
}

export function getOfficeDocumentRevision(
  kind: LegalDocumentKind,
  id: number,
  restoredFromId?: number
) {
  return new LegalDocumentRepository(db, kind).findOfficeRevision(
    id,
    restoredFromId
  );
}

export async function compareOfficeDocumentRevisions(
  kind: LegalDocumentKind,
  fromId: number,
  toId: number
) {
  const texts = await new LegalDocumentRepository(db, kind).findPublishedTexts([
    fromId,
    toId,
  ]);
  const before = texts.find(({ id }) => id === fromId);
  const after = texts.find(({ id }) => id === toId);
  if (!before || !after) return undefined;
  return compareMarkdown(before.text, after.text);
}

export async function compareOfficeDraft(
  kind: LegalDocumentKind,
  currentId: number,
  savedText: string
) {
  const current = await new LegalDocumentRepository(db, kind).find(currentId);
  if (!current?.publishedAt) return undefined;
  return compareMarkdown(current.text, savedText);
}

export async function saveOfficeDocument(
  actor: RoleActor,
  kind: LegalDocumentKind,
  text: string,
  {
    id,
    previousText,
    key,
  }: { id?: number; previousText?: string; key?: string }
) {
  assertDocumentText(text);
  return db.transaction(async (tx) => {
    await checkActorRole(tx, actor, ['admin']);
    const documents = new LegalDocumentRepository(tx, kind);
    if (!id) {
      const result = await runOfficeCommandOnce(
        tx,
        actor.id,
        key,
        { operation: 'newDocument', kind, text },
        async () => {
          const draft = await documents.createDraft(text);
          await officeAudit(tx, actor.id, 'documentDraft', draft.id, {
            kind,
            from: null,
            to: text,
          });
          return draft;
        }
      );
      return documents.find(result.id);
    }
    const document = await documents.updateDraft(id, text, previousText ?? '');
    if (!document)
      throw new OfficeError(
        'Редакция изменилась. Загрузите актуальный черновик.',
        true
      );
    if (previousText !== text)
      await officeAudit(tx, actor.id, 'documentDraft', document.id, {
        kind,
        from: previousText ?? null,
        to: text,
      });
    return document;
  });
}

export async function deleteOfficeDocumentDraft(
  actor: RoleActor,
  kind: LegalDocumentKind,
  id: number,
  expectedText: string
) {
  await db.transaction(async (tx) => {
    await checkActorRole(tx, actor, ['admin']);
    const documents = new LegalDocumentRepository(tx, kind);
    const deleted = await documents.deleteDraft(id, expectedText);
    if (!deleted) {
      if (await documents.find(id))
        throw new OfficeError(
          'Редакция изменилась. Загрузите актуальные данные перед удалением.',
          true
        );
      return;
    }

    await officeAudit(tx, actor.id, 'deleteDocumentDraft', deleted.id, {
      kind,
    });
  });
}

export async function publishOfficeDocument(
  actor: RoleActor,
  kind: LegalDocumentKind,
  id: number,
  expectedText: string,
  restore: boolean,
  key?: string,
  expectedCurrentId?: number | null
) {
  return db.transaction(async (tx) => {
    await checkActorRole(tx, actor, ['admin']);
    const documents = new LegalDocumentRepository(tx, kind);
    const operation = restore ? 'restoreDocument' : 'publishDocument';
    const result = await runOfficeCommandOnce(
      tx,
      actor.id,
      key,
      { operation, kind, id, previewText: expectedText, expectedCurrentId },
      async () => {
        await documents.lockForPublication();
        if (expectedCurrentId !== undefined) {
          const current = await documents.findCurrent();
          if ((current?.id ?? null) !== expectedCurrentId)
            throw new OfficeError(
              'Действующая редакция изменилась. Загрузите актуальные данные и снова проверьте отличия.',
              true
            );
        }
        const selected = await documents.find(id, true);
        if (
          !selected ||
          (restore && id === expectedCurrentId) ||
          selected.text !== expectedText ||
          Boolean(selected.publishedAt) !== restore
        ) {
          throw new OfficeError(
            'Редакция изменилась. Загрузите актуальные данные.',
            true
          );
        }
        const document = restore
          ? await documents.createPublished(selected.text, actor.id)
          : await documents.publishDraft(id, actor.id);
        await officeAudit(tx, actor.id, operation, document.id, {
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
