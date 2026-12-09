import { createHash } from 'node:crypto';
import { and, eq, notInArray } from 'drizzle-orm';
import { CLOSED_REQUEST_STATUSES } from '@/modules/requests/domain/request-status';
import { db } from '@/shared/infra/db/db';
import { requestsTable } from '@/shared/infra/db/schema';

export function openStaffAssignments(userId: number) {
  return and(
    eq(requestsTable.assigneeId, userId),
    notInArray(requestsTable.status, [...CLOSED_REQUEST_STATUSES])
  );
}

export function staffAssignmentsSnapshot(rows: readonly { id: number }[]) {
  const ids = rows.map(({ id }) => id).sort((a, b) => a - b);
  return {
    count: ids.length,
    signature: createHash('sha256').update(ids.join(',')).digest('hex'),
  };
}

export async function previewStaffAssignments(userId: number) {
  const rows = await db
    .select({ id: requestsTable.id })
    .from(requestsTable)
    .where(openStaffAssignments(userId));
  return staffAssignmentsSnapshot(rows);
}
