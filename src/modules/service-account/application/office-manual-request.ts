import { OfficeError } from '@/shared/domain/office-operation';
import { officeAudit } from '@/shared/infra/db/office-operation';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { normalizePhone } from '@/shared/domain/phone';
import { type DbClient } from '@/shared/infra/db/db';
import { RequestRepository } from '@/modules/requests/infra/repositories/request.repo';
import { type OfficeCommand } from '../domain/office-command';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';
import { event, moscowTime } from './office-request-state';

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
    to: { source: command.source, consentDocumentId: consent.id },
  });
  return { id: request.id };
}
