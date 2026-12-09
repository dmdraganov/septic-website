import { createHash } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import {
  OfficeError,
  type OfficeCommandResult,
} from '@/shared/domain/office-operation';
import type { DbClient } from './db';
import { officeCommandsTable, serviceAuditTable } from './schema';

export function officeAudit(
  tx: DbClient,
  actorId: number,
  operation: string,
  id: number | string,
  change: object
) {
  return tx
    .insert(serviceAuditTable)
    .values({ actorId, operation, targetId: String(id), change });
}

export async function runOfficeCommandOnce(
  tx: DbClient,
  actorId: number,
  key: string | undefined,
  input: object,
  execute: () => Promise<OfficeCommandResult>
): Promise<OfficeCommandResult> {
  if (!key) return execute();
  const fingerprint = createHash('sha256')
    .update(JSON.stringify(input))
    .digest('hex');
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${key}, 6840118))`
  );
  const [old] = await tx
    .select()
    .from(officeCommandsTable)
    .where(eq(officeCommandsTable.id, key));
  if (old) {
    if (old.actorId !== actorId || old.fingerprint !== fingerprint)
      throw new OfficeError(
        'Этот запрос уже использован. Загрузите актуальную форму.',
        true
      );
    return { ...old.result, replayed: true };
  }
  const result = await execute();
  // Bearer links are deliberately returned only to their issuer.
  await tx.insert(officeCommandsTable).values({
    id: key,
    actorId,
    fingerprint,
    result: {
      id: result.id,
      equipmentId: result.equipmentId,
      nextContactAt: result.nextContactAt,
      manualRetryAt: result.manualRetryAt,
    },
  });
  return result;
}
