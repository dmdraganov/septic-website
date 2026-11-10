import {
  and,
  eq,
  isNotNull,
  isNull,
  ne,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { moscowDate } from '../domain/service-account';
import type { DbClient } from '@/shared/infra/db/db';
import {
  manualContactsTable,
  reminderPreferencesTable,
  remindersTable,
  usersTable,
  visitsTable,
} from '@/shared/infra/db/schema';

const dayMs = 24 * 60 * 60 * 1000;
const channels = ['account', 'email'] as const;
type Delivery = typeof remindersTable.$inferInsert;

async function cancelSourceReminders(
  tx: DbClient,
  source: SQL,
  now: Date,
  cancelReason = 'Изменилось состояние записи'
) {
  await tx
    .update(remindersTable)
    .set({ cancelledAt: now, cancelReason })
    .where(
      and(
        source,
        or(
          isNull(remindersTable.sentAt),
          eq(remindersTable.channel, 'account')
        ),
        isNull(remindersTable.cancelledAt),
        isNull(remindersTable.failedAt)
      )
    );
}

export async function replaceVisitReminders(
  tx: DbClient,
  request: { id: number; userId: number | null; scheduledAt: Date | null },
  now: Date
) {
  await cancelSourceReminders(
    tx,
    eq(remindersTable.requestId, request.id),
    now
  );
  if (!request.userId || !request.scheduledAt || request.scheduledAt <= now)
    return;

  const eventAt = request.scheduledAt;
  const reminderAt = new Date(eventAt.getTime() - dayMs);
  const deliveries: Delivery[] = [];
  for (const channel of channels) {
    const source = {
      requestId: request.id,
      userId: request.userId,
      eventAt,
      channel,
    };
    deliveries.push({ ...source, kind: 'visit_scheduled', availableAt: now });
    if (reminderAt > now) {
      deliveries.push({
        ...source,
        kind: 'visit_due',
        availableAt: reminderAt,
      });
    }
  }
  await tx.insert(remindersTable).values(deliveries);
}

export async function replaceServiceReminders(
  tx: DbClient,
  equipment: {
    id: number;
    userId: number | null;
    nextServiceOn: string | null;
    purchaseRequestId?: number | null;
  },
  now: Date
) {
  await cancelSourceReminders(
    tx,
    eq(remindersTable.equipmentId, equipment.id),
    now
  );
  await tx
    .update(manualContactsTable)
    .set({ resolvedAt: now, resolution: 'Изменился срок или получатель' })
    .where(
      and(
        eq(manualContactsTable.equipmentId, equipment.id),
        isNull(manualContactsTable.resolvedAt)
      )
    );
  if (!equipment.nextServiceOn) return;
  if (!equipment.userId) {
    await queueServiceContact(
      tx,
      equipment,
      'У установки нет привязанного аккаунта. Свяжитесь с клиентом.',
      true
    );
    return;
  }
  const userId = equipment.userId;

  const eventAt = new Date(`${equipment.nextServiceOn}T09:00:00+03:00`);
  if (eventAt <= now) return;
  const availableAt = new Date(
    Math.max(now.getTime(), eventAt.getTime() - 7 * dayMs)
  );
  await tx.insert(remindersTable).values(
    channels.map<Delivery>((channel) => ({
      userId,
      equipmentId: equipment.id,
      kind: 'service_due',
      channel,
      eventAt,
      availableAt,
    }))
  );
}

export async function cancelVisitReminders(
  tx: DbClient,
  requestId: number,
  now: Date,
  reason: string,
  keepCancellation = false
) {
  await cancelSourceReminders(
    tx,
    and(
      eq(remindersTable.requestId, requestId),
      keepCancellation ? ne(remindersTable.kind, 'visit_cancelled') : undefined
    )!,
    now,
    reason
  );
  await tx
    .update(manualContactsTable)
    .set({ resolvedAt: now, resolution: reason })
    .where(
      and(
        eq(manualContactsTable.requestId, requestId),
        isNotNull(manualContactsTable.visitId),
        isNull(manualContactsTable.resolvedAt),
        keepCancellation
          ? notInArray(
              manualContactsTable.visitId,
              tx
                .select({ id: visitsTable.id })
                .from(visitsTable)
                .where(
                  and(
                    eq(visitsTable.requestId, requestId),
                    or(
                      eq(visitsTable.status, 'cancelled'),
                      eq(visitsTable.status, 'missed')
                    )
                  )
                )
            )
          : undefined
      )
    );
}

export function queueManualContact(
  tx: DbClient,
  visit: { id: number; requestId: number; version: number },
  reason: string,
  reopen = false
) {
  const insert = tx.insert(manualContactsTable).values({
    requestId: visit.requestId,
    visitId: visit.id,
    visitVersion: visit.version,
    reason,
  });
  const target = [
    manualContactsTable.visitId,
    manualContactsTable.visitVersion,
  ];
  return reopen
    ? insert.onConflictDoUpdate({
        target,
        set: { reason, resolvedAt: null, resolution: null },
      })
    : insert.onConflictDoNothing({ target });
}

export async function queueVisitChange(
  tx: DbClient,
  request: { id: number; userId: number | null },
  visit: typeof visitsTable.$inferSelect,
  kind: 'visit_scheduled' | 'visit_changed' | 'visit_cancelled',
  now: Date
) {
  await cancelVisitReminders(
    tx,
    request.id,
    now,
    'Изменилось расписание выезда'
  );
  if (!request.userId) {
    await queueManualContact(
      tx,
      visit,
      'Сообщите об изменении выезда по исходному контакту.',
      true
    );
    return;
  }
  const userId = request.userId;
  const [preferences] = await tx
    .select({
      account: reminderPreferencesTable.account,
      email: reminderPreferencesTable.email,
      verifiedAt: usersTable.emailVerifiedAt,
    })
    .from(usersTable)
    .leftJoin(
      reminderPreferencesTable,
      eq(reminderPreferencesTable.userId, usersTable.id)
    )
    .where(eq(usersTable.id, userId));
  const available = channels.filter((channel) =>
    channel === 'account'
      ? (preferences?.account ?? true)
      : preferences?.email && preferences.verifiedAt
  );
  if (!available.length) {
    await queueManualContact(
      tx,
      visit,
      'У клиента нет доступного канала уведомлений.',
      true
    );
  }
  const due = new Date(visit.startsAt.getTime() - dayMs);
  await tx.insert(remindersTable).values(
    channels.flatMap<Delivery>((channel) => {
      const source = {
        channel,
        userId,
        requestId: request.id,
        visitId: visit.id,
        visitVersion: visit.version,
        eventAt: visit.startsAt,
      };
      return [
        { ...source, kind, availableAt: now },
        ...(kind !== 'visit_cancelled' && due > now
          ? [{ ...source, kind: 'visit_due' as const, availableAt: due }]
          : []),
      ];
    })
  );
}

export function queueServiceContact(
  tx: DbClient,
  equipment: {
    id: number;
    nextServiceOn: string | null;
    purchaseRequestId?: number | null;
  },
  reason: string,
  reopen = false
) {
  if (!equipment.nextServiceOn) return;
  const insert = tx.insert(manualContactsTable).values({
    equipmentId: equipment.id,
    requestId: equipment.purchaseRequestId,
    serviceOn: equipment.nextServiceOn,
    reason,
  });
  const target = [
    manualContactsTable.equipmentId,
    manualContactsTable.serviceOn,
  ];
  return reopen
    ? insert.onConflictDoUpdate({
        target,
        set: { reason, resolvedAt: null, resolution: null },
      })
    : insert.onConflictDoNothing({ target });
}

export function serviceJobIsCurrent(
  equipment: { userId: number | null; nextServiceOn: string | null },
  job: { userId: number; eventAt: Date }
) {
  return (
    equipment.userId === job.userId &&
    equipment.nextServiceOn === moscowDate(job.eventAt)
  );
}

export async function reenableReminderChannels(
  tx: DbClient,
  userId: number,
  enabled: readonly ('account' | 'email')[]
) {
  for (const channel of enabled) {
    await tx.execute(sql`
      update reminders r
      set cancelled_at = null, cancel_reason = null, lease_until = null
      where r.user_id = ${userId} and r.channel = ${channel}::reminder_channel
        and r.cancel_reason = 'Канал недоступен'
        and (r.event_at > now() or r.kind = 'visit_cancelled')
        and (
          exists (
            select 1 from service_visits v join requests q on q.id = v.request_id
            where v.id = r.visit_id and v.version = r.visit_version and q.user_id = r.user_id
              and (v.status in ('scheduled', 'confirmed') or (r.kind = 'visit_cancelled' and v.status in ('cancelled','missed')))
          ) or exists (
            select 1 from equipment e where e.id = r.equipment_id and e.user_id = r.user_id
              and e.next_service_on = (r.event_at at time zone 'Europe/Moscow')::date
          )
        )
    `);
    // Visits created before both channels were queued can lack a row entirely.
    await tx.execute(sql`
      insert into reminders (user_id, request_id, visit_id, visit_version, kind, channel, event_at, available_at)
      select distinct on (r.visit_id, r.visit_version, r.kind)
        r.user_id, r.request_id, r.visit_id, r.visit_version, r.kind, ${channel}::reminder_channel, r.event_at, greatest(r.available_at, now())
      from reminders r
      join service_visits v on v.id = r.visit_id and v.version = r.visit_version
      join requests q on q.id = r.request_id and q.user_id = r.user_id
      where r.user_id = ${userId} and r.channel <> ${channel}::reminder_channel
        and (v.status in ('scheduled', 'confirmed') or (r.kind = 'visit_cancelled' and v.status in ('cancelled','missed')))
        and (r.event_at > now() or r.kind = 'visit_cancelled')
        and not exists (
          select 1 from reminders existing where existing.user_id = r.user_id and existing.visit_id = r.visit_id
          and existing.visit_version = r.visit_version and existing.kind = r.kind and existing.channel = ${channel}::reminder_channel
        )
      order by r.visit_id, r.visit_version, r.kind, r.id desc
    `);
    // Older visits without any available channel only have a manual contact task.
    await tx.execute(sql`
      insert into reminders (user_id, request_id, visit_id, visit_version, kind, channel, event_at, available_at)
      select q.user_id, q.id, v.id, v.version, job.kind::reminder_kind, ${channel}::reminder_channel, v.starts_at, job.available_at
      from service_visits v
      join requests q on q.id = v.request_id
      join service_manual_contacts m on m.visit_id = v.id and m.visit_version = v.version
      cross join lateral (values
        (case when v.status in ('cancelled','missed') then 'visit_cancelled'
          when v.reason is not null and v.version > 1 then 'visit_changed' else 'visit_scheduled' end, now()),
        ('visit_due', v.starts_at - interval '1 day')
      ) job(kind, available_at)
      where q.user_id = ${userId} and m.resolved_at is null
        and m.reason = 'У клиента нет доступного канала уведомлений.'
        and ((v.status in ('scheduled','confirmed') and v.starts_at > now())
          or (job.kind = 'visit_cancelled' and v.status in ('cancelled','missed')))
        and (job.kind <> 'visit_due' or job.available_at > now())
        and not exists (
          select 1 from reminders r
          where r.user_id = q.user_id and r.visit_id = v.id and r.visit_version = v.version
        )
    `);
  }
}
