import { ConsentRevisionChanged } from '@/modules/legal-documents/domain/consent-revision';
import { and, eq } from 'drizzle-orm';
import z from 'zod';
import { db, type DbClient } from '@/shared/infra/db/db';
import {
  equipmentTable,
  requestsTable,
  requestTopicsTable,
} from '@/shared/infra/db/schema';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { RequestRepository } from '@/modules/requests/infra/repositories/request.repo';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { repeatSubmissionSchema } from '../domain/repeat-request';

function findSubmission(tx: DbClient, userId: number, submissionId: string) {
  return tx
    .select({ id: requestsTable.id })
    .from(requestsTable)
    .where(
      and(
        eq(requestsTable.userId, userId),
        eq(requestsTable.submissionId, submissionId)
      )
    );
}

export async function createRepeatRequest(
  userId: number,
  input: z.infer<typeof repeatSubmissionSchema>
) {
  return db
    .transaction(async (tx) => {
      const [previous] = await findSubmission(tx, userId, input.submissionId);
      if (previous) return { ok: true, id: previous.id } as const;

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
      const created = await new RequestRepository(tx).insertWithHistory({
        name: input.name,
        phone: input.phone,
        locality: input.locality,
        address: input.address,
        text: input.text,
        topicId: topic.id,
        productId: equipment.productId,
        equipmentId: equipment.id,
        userId,
        submissionId: input.submissionId,
        consentDocumentId: consent.id,
      });
      const result =
        created ?? (await findSubmission(tx, userId, input.submissionId))[0];
      return { ok: true, id: result.id } as const;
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
