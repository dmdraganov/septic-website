import { ConsentRevisionChanged } from '@/modules/legal-documents/domain/consent-revision';
import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import z from 'zod';
import { db, type TransactionClient } from '@/shared/infra/db/db';
import { equipmentTable, requestTopicsTable } from '@/shared/infra/db/schema';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { RequestRepository } from '@/modules/requests/infra/repositories/request.repo';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import {
  repeatRequestData,
  repeatSubmissionSchema,
} from '../domain/repeat-request';

function lockSubmission(
  tx: TransactionClient,
  userId: number,
  submissionId: string
) {
  const key = `${userId}:${submissionId.toLowerCase()}`;
  return tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${key}, 6840124))`
  );
}

export function getRepeatRequestSubmission(
  userId: number,
  submissionId: string
) {
  return db.transaction(async (tx) => {
    await lockSubmission(tx, userId, submissionId);
    const existing = await new RequestRepository(tx).findAccountSubmission(
      userId,
      submissionId
    );
    return existing?.id ?? null;
  });
}

export async function createRepeatRequest(
  userId: number,
  input: z.infer<typeof repeatSubmissionSchema>
) {
  const data = repeatRequestData(input);
  const hash = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  const replay = (request: { id: number; hash: string | null }) => {
    if (request.hash === hash) return { ok: true, id: request.id } as const;
    return {
      ok: false,
      existingId: request.id,
      message: request.hash
        ? 'С этим номером отправки уже сохранена заявка с другими данными.'
        : 'Заявка была сохранена ранее. Совпадение данных проверить не удалось.',
    } as const;
  };
  return db
    .transaction(async (tx) => {
      await lockSubmission(tx, userId, input.submissionId);
      const requests = new RequestRepository(tx);
      const previous = await requests.findAccountSubmission(
        userId,
        input.submissionId
      );
      if (previous) return replay(previous);

      const [equipment] = await tx
        .select({ id: equipmentTable.id, productId: equipmentTable.productId })
        .from(equipmentTable)
        .where(
          and(
            eq(equipmentTable.id, input.equipmentId),
            eq(equipmentTable.userId, userId)
          )
        )
        .for('share');
      if (!equipment)
        return { ok: false, message: 'Оборудование недоступно.' } as const;

      const [topic] = await tx
        .select({ id: requestTopicsTable.id })
        .from(requestTopicsTable)
        .where(eq(requestTopicsTable.code, REQUEST_TOPICS.maintenance));
      if (!topic)
        return {
          ok: false,
          message: 'Форма временно недоступна. Попробуйте позже.',
        } as const;
      const consent = await new ConsentDocumentRepository(
        tx
      ).assertCurrentRevision(input.consentVersionId);
      const created = await requests.insertWithHistory(
        {
          name: data.name,
          phone: data.phone,
          locality: data.locality,
          address: data.address,
          text: data.text,
          topicId: topic.id,
          productId: equipment.productId,
          equipmentId: equipment.id,
          userId,
          submissionId: input.submissionId,
          consentDocumentId: consent.id,
        },
        { submissionHash: hash }
      );
      if (created) return { ok: true, id: created.id } as const;
      const concurrent = await requests.findAccountSubmission(
        userId,
        input.submissionId
      );
      if (!concurrent) throw new Error('Repeat request was not saved');
      return replay(concurrent);
    })
    .catch((error: unknown) => {
      if (!(error instanceof ConsentRevisionChanged)) throw error;
      if (error.currentConsentVersionId === null)
        return {
          ok: false,
          message: 'Форма временно недоступна. Попробуйте позже.',
        } as const;
      return {
        ok: false,
        message: error.message,
        consentVersionId: error.currentConsentVersionId,
      } as const;
    });
}
