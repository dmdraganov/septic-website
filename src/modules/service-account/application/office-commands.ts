import { isClosedRequest } from '@/modules/requests/domain/request-status';
import { OfficeError, staffRoles } from '@/shared/domain/office-operation';
import { runOfficeCommandOnce } from '@/shared/infra/db/office-operation';
import { eq, sql } from 'drizzle-orm';
import { AuthError } from '@/modules/auth/domain/auth-error';
import { requireRole } from '@/modules/auth/application/require-role';
import { db, type DbClient } from '@/shared/infra/db/db';
import {
  requestsTable,
  requestTopicsTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';
import {
  officeCommandSchema,
  type OfficeCommand,
} from '../domain/office-command';
import type { OfficeCommandResult } from '@/shared/domain/office-operation';

import { createManualOfficeRequest } from './office-manual-request';
import { processStaffCommand } from './office-staff-commands';
import { processEquipmentCommand } from './office-equipment-commands';
import { processRequestAccessCommand } from './office-request-access';
import { processRequestDetailsCommand } from './office-request-details';
import { processRequestOutcomeCommand } from './office-request-outcome';
import { processRequestVisitCommand } from './office-request-visits';
import { checkRevision } from './office-request-state';

async function processCommand(
  tx: DbClient,
  actorId: number,
  command: OfficeCommand,
  now: Date
): Promise<OfficeCommandResult> {
  switch (command.operation) {
    case 'manualRequest':
      return createManualOfficeRequest(tx, actorId, command, now);
    case 'role':
      return processStaffCommand(tx, actorId, command, now);
    case 'resolveServiceContact':
    case 'editEquipment':
    case 'linkEquipmentAccount':
    case 'setService':
    case 'clearService':
      return processEquipmentCommand(tx, actorId, command, now);
  }
  const [row] = await tx
    .select({ request: requestsTable, topic: requestTopicsTable.code })
    .from(requestsTable)
    .innerJoin(
      requestTopicsTable,
      eq(requestsTable.topicId, requestTopicsTable.id)
    )
    .where(eq(requestsTable.id, command.requestId))
    .for('update', { of: requestsTable });
  if (!row) throw new OfficeError('Заявка не найдена.');
  const { request, topic } = row;
  checkRevision(request.revision, command.revision);
  const context = { tx, actorId, now, request, topic };
  switch (command.operation) {
    case 'linkAccount':
    case 'unlink':
    case 'relinkAccount':
      return processRequestAccessCommand(context, command);
    case 'note':
    case 'correct':
    case 'reopen':
      return processRequestOutcomeCommand(context, command);
    case 'changeObject':
    case 'unlinkDuplicate':
    case 'duplicate':
    case 'estimate':
    case 'contact':
      return processRequestDetailsCommand(context, command);
  }
  if (isClosedRequest(request.status)) {
    if (command.operation === 'finish' && request.status === 'completed')
      throw new OfficeError('Заявка уже завершена.');
    throw new OfficeError('Заявка закрыта.');
  }
  switch (command.operation) {
    case 'assign':
    case 'linkEquipment':
      return processRequestDetailsCommand(context, command);
    case 'scheduleVisit':
    case 'editVisitDetails':
    case 'visitStatus':
      return processRequestVisitCommand(context, command);
    case 'close':
    case 'finish':
      return processRequestOutcomeCommand(context, command);
  }
}

export async function executeOfficeCommand(
  token: string | null | undefined,
  input: unknown
): Promise<OfficeCommandResult> {
  const command = officeCommandSchema.parse(input);
  const admin = [
    'role',
    'unlink',
    'relinkAccount',
    'correct',
    'unlinkDuplicate',
    'reopen',
  ].includes(command.operation);
  const allowed = admin ? ['admin'] : staffRoles;
  const actor = await requireRole(token, allowed);
  return db.transaction(async (tx) => {
    if (
      [
        'unlink',
        'linkAccount',
        'relinkAccount',
        'finish',
        'linkEquipment',
        'correct',
        'editEquipment',
        'linkEquipmentAccount',
      ].includes(command.operation) ||
      (command.operation === 'manualRequest' && command.equipmentId)
    ) {
      await tx.execute(sql`select pg_advisory_xact_lock(6840119)`);
    }
    if (
      command.operation === 'duplicate' ||
      command.operation === 'unlinkDuplicate'
    ) {
      await tx.execute(sql`select pg_advisory_xact_lock(6840120)`);
    }
    if (
      command.operation === 'assign' ||
      command.operation === 'role' ||
      ((command.operation === 'contact' ||
        command.operation === 'resolveServiceContact') &&
        command.manualAssigneeId)
    ) {
      await tx.execute(sql`select pg_advisory_xact_lock(6840117)`);
    }
    if (command.operation === 'scheduleVisit') {
      // Check and reserve time in the shared calendar in one transaction.
      await tx.execute(sql`select pg_advisory_xact_lock(6840122)`);
    }
    const [current] = await tx
      .select({ role: rolesTable.name, authVersion: usersTable.authVersion })
      .from(usersTable)
      .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
      .where(eq(usersTable.id, actor.id))
      .for('share', { of: usersTable });
    if (
      !current ||
      current.authVersion !== actor.authVersion ||
      !allowed.some((role) => role === current.role)
    )
      throw new AuthError('forbidden');
    const now = new Date();
    return runOfficeCommandOnce(
      tx,
      actor.id,
      'key' in command ? command.key : undefined,
      command,
      () => processCommand(tx, actor.id, command, now)
    );
  });
}
