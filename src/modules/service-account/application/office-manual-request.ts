import { OfficeError } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { normalizePhone } from '@/shared/domain/phone';
import { type DbClient } from '@/shared/infra/db/db';
import { RequestRepository } from '@/modules/requests/infra/repositories/request.repo';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { requestsTable, requestTopicsTable } from '@/shared/infra/db/schema';
import { eq, sql } from 'drizzle-orm';
import { type OfficeCommand } from '../domain/office-command';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import { moscowTime } from '../domain/office-date';
import { equipmentForRequest, event } from './office-request-state';
import { ExistingOfficeRequest } from '../domain/office-request';
import { findOpenDuplicateRequests } from '../infra/office/requests.queries';

export async function createManualOfficeRequest(
  tx: DbClient,
  actorId: number,
  command: OfficeCommand<'manualRequest'>,
  now: Date
): Promise<OfficeCommandResult> {
  const phone = normalizePhone(command.phone);
  if (!phone)
    throw new OfficeError('Укажите корректный телефон.', false, 'phone');
  const consentAt = moscowTime(command.consentAt);
  if (consentAt > now)
    throw new OfficeError(
      'Время получения согласия не может быть в будущем.',
      false,
      'consentAt'
    );
  if (command.source === 'messenger' && !command.sourceContact)
    throw new OfficeError(
      'Укажите исходный контакт в мессенджере.',
      false,
      'sourceContact'
    );
  // Keep the duplicate check and insertion together when two staff members submit at once.
  await tx.execute(sql`select pg_advisory_xact_lock(6840123)`);
  const [duplicate] = await findOpenDuplicateRequests(
    tx,
    { ...command, phone },
    1
  );
  if (duplicate) throw new ExistingOfficeRequest(duplicate.id);
  const consent = await new ConsentDocumentRepository(tx).assertCurrentRevision(
    command.consentVersionId
  );
  if (
    !consent.publishedAt ||
    consent.publishedAt.getTime() >= consentAt.getTime() + 60_000
  )
    throw new OfficeError(
      'Эта редакция ещё не действовала в момент подтверждения. Получите согласие заново.'
    );
  const request = await new RequestRepository(tx).insertWithHistory(
    {
      name: command.name,
      phone,
      topicId: command.topicId,
      locality: command.locality,
      address: command.address || null,
      text: command.text || null,
      source: command.source,
      consentDocumentId: consent.id,
    },
    { changedBy: actorId }
  );
  if (!request) throw new Error('Manual request was not saved');
  if (command.equipmentId !== undefined) {
    const [topic] = await tx
      .select({ code: requestTopicsTable.code })
      .from(requestTopicsTable)
      .where(eq(requestTopicsTable.id, command.topicId));
    if (topic?.code !== REQUEST_TOPICS.maintenance) {
      throw new OfficeError(
        'Для заявки из карточки установки выберите обслуживание.',
        false,
        'topicId'
      );
    }
    const equipment = await equipmentForRequest(
      tx,
      { userId: null, phone },
      command.equipmentId
    );
    await tx
      .update(requestsTable)
      .set({ equipmentId: equipment.id, productId: equipment.productId })
      .where(eq(requestsTable.id, request.id));
    await event(
      tx,
      actorId,
      request.id,
      'equipment',
      `Установка №${equipment.id}`
    );
  }
  await event(tx, actorId, request.id, 'consent', command.evidence, {
    channel: command.source,
    version: consent.id,
    consentAt: new Date(
      Math.max(consentAt.getTime(), consent.publishedAt.getTime())
    ).toISOString(),
    sourceContact: command.sourceContact || phone,
    recordedAt: now.toISOString(),
  });
  await officeAudit(tx, actorId, command.operation, request.id, {
    to: {
      source: command.source,
      consentDocumentId: consent.id,
      equipmentId: command.equipmentId,
    },
  });
  return { id: request.id };
}
