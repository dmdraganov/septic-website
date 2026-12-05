import { publicSubmissionFor } from '@/modules/requests/application/create-request';
import type { RequestTopicCode } from '@/modules/requests/domain/request-topic';
import type { DbClient } from '@/shared/infra/db/db';
import {
  requestsTable,
  requestStatusHistoryTable,
} from '@/shared/infra/db/schema';

export type SeedContact = { id?: number; name: string; phone: string };
type RequestValues = typeof requestsTable.$inferInsert;

export function createSeedRequestWriter(
  tx: DbClient,
  {
    topics,
    consentId,
    managerId,
    textPrefix = '',
  }: {
    topics: ReadonlyMap<string, number>;
    consentId: number;
    managerId?: number;
    textPrefix?: string;
  }
) {
  return async function request(
    code: RequestTopicCode,
    contact: SeedContact,
    text: string,
    createdAt: Date,
    values: Partial<RequestValues> = {}
  ) {
    const topicId = topics.get(code);
    if (!topicId) throw new Error(`Не найдена тема заявки ${code}.`);
    const input = {
      topicId,
      userId: contact.id,
      name: contact.name,
      phone: contact.phone,
      consentDocumentId: consentId,
      locality: values.locality ?? 'Истра',
      address: values.address,
      text: textPrefix + text,
    };
    const submission = values.publicSubmissionId
      ? publicSubmissionFor(values.publicSubmissionId, input)
      : undefined;
    const [row] = await tx
      .insert(requestsTable)
      .values({
        ...input,
        createdAt,
        ...values,
        publicSubmissionHash: submission?.hash,
      })
      .returning();
    await tx.insert(requestStatusHistoryTable).values({
      requestId: row.id,
      status: 'new',
      changedAt: createdAt,
    });
    if (row.status !== 'new') {
      await tx.insert(requestStatusHistoryTable).values({
        requestId: row.id,
        status: row.status,
        scheduledAt: row.scheduledAt,
        changedAt: row.closedAt ?? row.updatedAt ?? createdAt,
        changedBy: managerId,
      });
    }
    return row;
  };
}
