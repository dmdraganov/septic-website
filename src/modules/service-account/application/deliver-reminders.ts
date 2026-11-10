import {
  and,
  asc,
  eq,
  inArray,
  isNull,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { db, type DbClient } from '@/shared/infra/db/db';
import {
  equipmentTable,
  reminderPreferencesTable,
  remindersTable,
  requestsTable,
  usersTable,
  visitsTable,
  serviceWorkerTable,
} from '@/shared/infra/db/schema';
import { postResendEmail } from '@/shared/infra/email/resend';
import { REQUEST_STATUSES } from '@/modules/requests/domain/request-status';
import {
  defaultReminderPreferences,
  moscowDate,
} from '../domain/service-account';
import {
  queueManualContact,
  queueServiceContact,
  serviceJobIsCurrent,
} from '../infra/reminder-queue';
import { reminderMessage } from '../domain/reminder-message';

type Job = typeof remindersTable.$inferSelect;
const leaseMs = 60_000;
const maxAttempts = 8;

function pending(job: Job) {
  return and(
    eq(remindersTable.id, job.id),
    eq(remindersTable.attempts, job.attempts),
    sql`${remindersTable.visitVersion} is not distinct from ${job.visitVersion}::int`,
    sql`${remindersTable.leaseUntil} is not distinct from ${job.leaseUntil?.toISOString() ?? null}::timestamptz`,
    isNull(remindersTable.sentAt),
    isNull(remindersTable.failedAt),
    isNull(remindersTable.cancelledAt)
  );
}

async function claim(now: Date, limit: number) {
  return db.transaction(async (tx) => {
    const jobs = await tx
      .select({ id: remindersTable.id })
      .from(remindersTable)
      .where(
        and(
          isNull(remindersTable.sentAt),
          isNull(remindersTable.failedAt),
          isNull(remindersTable.cancelledAt),
          lte(remindersTable.availableAt, now),
          or(
            isNull(remindersTable.leaseUntil),
            lte(remindersTable.leaseUntil, now)
          )
        )
      )
      .orderBy(asc(remindersTable.availableAt), asc(remindersTable.id))
      .limit(limit)
      .for('update', { skipLocked: true });
    if (!jobs.length) return [];
    return tx
      .update(remindersTable)
      .set({ leaseUntil: new Date(now.getTime() + leaseMs) })
      .where(
        inArray(
          remindersTable.id,
          jobs.map(({ id }) => id)
        )
      )
      .returning();
  });
}

async function destination(job: Job, client: DbClient = db) {
  const [row] = await client
    .select({
      email: usersTable.email,
      verifiedAt: usersTable.emailVerifiedAt,
      account: reminderPreferencesTable.account,
      emailEnabled: reminderPreferencesTable.email,
      requestOwner: requestsTable.userId,
      visitStatus: visitsTable.status,
      visitVersion: visitsTable.version,
      endsAt: visitsTable.endsAt,
      requestStatus: requestsTable.status,
      scheduledAt: requestsTable.scheduledAt,
      equipmentOwner: equipmentTable.userId,
      nextServiceOn: equipmentTable.nextServiceOn,
    })
    .from(remindersTable)
    .innerJoin(usersTable, eq(usersTable.id, remindersTable.userId))
    .leftJoin(
      reminderPreferencesTable,
      eq(reminderPreferencesTable.userId, remindersTable.userId)
    )
    .leftJoin(requestsTable, eq(requestsTable.id, remindersTable.requestId))
    .leftJoin(equipmentTable, eq(equipmentTable.id, remindersTable.equipmentId))
    .leftJoin(visitsTable, eq(visitsTable.id, remindersTable.visitId))
    .where(pending(job));
  if (!row) return null;
  if (job.requestId !== null) {
    if (row.requestOwner !== job.userId) return null;
    if (job.visitId !== null) {
      if (row.visitVersion !== job.visitVersion) return null;
      if (job.kind === 'visit_cancelled') {
        if (row.visitStatus !== 'cancelled' && row.visitStatus !== 'missed')
          return null;
      } else if (
        row.visitStatus !== 'scheduled' &&
        row.visitStatus !== 'confirmed'
      )
        return null;
    } else if (
      row.requestStatus !== REQUEST_STATUSES.scheduled ||
      row.scheduledAt?.getTime() !== job.eventAt.getTime()
    )
      return null;
  } else if (
    row.equipmentOwner !== job.userId ||
    row.nextServiceOn !== moscowDate(job.eventAt)
  ) {
    return null;
  }
  return {
    ...row,
    canSend:
      job.channel === 'account'
        ? (row.account ?? defaultReminderPreferences.account)
        : Boolean(row.emailEnabled && row.verifiedAt),
  };
}

async function updateDelivery(
  job: Job,
  condition: SQL | undefined,
  values: Parameters<
    ReturnType<typeof db.update<typeof remindersTable>>['set']
  >[0],
  fallback?: string
) {
  if (fallback && job.equipmentId !== null) {
    const equipmentId = job.equipmentId;
    return db.transaction(async (tx) => {
      const [equipment] = await tx
        .select()
        .from(equipmentTable)
        .where(eq(equipmentTable.id, equipmentId))
        .for('update');
      const [updated] = await tx
        .update(remindersTable)
        .set(values)
        .where(condition)
        .returning();
      if (!updated) return false;
      if (equipment && serviceJobIsCurrent(equipment, job))
        await queueServiceContact(tx, equipment, fallback);
      return true;
    });
  }
  if (!fallback || job.visitId === null || job.requestId === null) {
    const [updated] = await db
      .update(remindersTable)
      .set(values)
      .where(condition)
      .returning({ id: remindersTable.id });
    return Boolean(updated);
  }
  const visitId = job.visitId;
  const requestId = job.requestId;
  return db.transaction(async (tx) => {
    const [request] = await tx
      .select({ userId: requestsTable.userId })
      .from(requestsTable)
      .where(eq(requestsTable.id, requestId))
      .for('update');
    const [visit] = await tx
      .select()
      .from(visitsTable)
      .where(eq(visitsTable.id, visitId))
      .for('update');
    const [updated] = await tx
      .update(remindersTable)
      .set(values)
      .where(condition)
      .returning();
    if (!updated) return false;
    if (
      request?.userId !== updated.userId ||
      !visit ||
      visit.version !== updated.visitVersion
    )
      return true;
    if (job.channel === 'account') {
      const [email] = await tx
        .select({ id: remindersTable.id })
        .from(remindersTable)
        .where(
          and(
            eq(remindersTable.visitId, visit.id),
            eq(remindersTable.visitVersion, visit.version),
            eq(remindersTable.channel, 'email'),
            isNull(remindersTable.cancelledAt),
            isNull(remindersTable.failedAt)
          )
        )
        .limit(1);
      if (email) return true;
    }
    await queueManualContact(tx, visit, fallback);
    return true;
  });
}

async function sendCurrentEmail(
  job: Job,
  now: Date,
  accountUrl: string,
  send: typeof postResendEmail,
  liveClock: boolean
) {
  return db.transaction(async (tx) => {
    // Hold the same source row used by rescheduling and ownership changes
    // until the provider has accepted the message and the result is recorded.
    await tx
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, job.userId))
      .for('share');
    if (job.requestId !== null) {
      await tx
        .select({ id: requestsTable.id })
        .from(requestsTable)
        .where(eq(requestsTable.id, job.requestId))
        .for('update');
    } else if (job.equipmentId !== null) {
      await tx
        .select({ id: equipmentTable.id })
        .from(equipmentTable)
        .where(eq(equipmentTable.id, job.equipmentId))
        .for('update');
    }
    const [leased] = await tx
      .select({ id: remindersTable.id })
      .from(remindersTable)
      .where(pending(job))
      .for('update');
    if (!leased) return { stale: true } as const;
    const row = await destination(job, tx);
    if (!row?.canSend) return { stale: true } as const;
    if (
      job.kind !== 'visit_cancelled' &&
      job.eventAt <= (liveClock ? new Date() : now)
    )
      return { expired: true } as const;
    try {
      const response = await send({
        to: row.email,
        subject:
          job.kind === 'service_due'
            ? 'Обслуживание септика — Септима'
            : 'Визит специалиста — Септима',
        text: `${reminderMessage(job.kind, job.eventAt, row.endsAt)}\n\nЛичный кабинет: ${accountUrl}`,
        key: `reminder/${job.id}`,
        tags: [{ name: 'reminder_id', value: String(job.id) }],
      });
      if (!response.ok)
        return {
          permanent:
            response.status < 500 &&
            ![408, 409, 425, 429].includes(response.status),
        };
    } catch {
      return { permanent: false };
    }
    await tx
      .update(remindersTable)
      .set({
        sentAt: liveClock ? new Date() : now,
        attempts: job.attempts + 1,
        leaseUntil: null,
      })
      .where(pending(job));
    return { sent: true } as const;
  });
}

export async function deliverReminders({
  now: requestedTime,
  send = postResendEmail,
  limit = 50,
  accountUrl,
}: {
  now?: Date;
  send?: typeof postResendEmail;
  limit?: number;
  accountUrl: string;
}) {
  const now = requestedTime ?? new Date();

  const result = { sent: 0, cancelled: 0, retried: 0, failed: 0 };
  async function processJob(job: Job) {
    const row = await destination(job);
    if (row?.canSend && job.kind !== 'visit_cancelled' && job.eventAt <= now) {
      if (
        await updateDelivery(
          job,
          pending(job),
          {
            failedAt: now,
            failureReason: 'Истёк срок отправки',
            leaseUntil: null,
          },
          'Срок отправки истёк. Уточните с клиентом, состоялся ли выезд.'
        )
      )
        result.failed++;
      return;
    }
    if (!row || !row.canSend) {
      if (
        await updateDelivery(
          job,
          pending(job),
          {
            cancelledAt: now,
            cancelReason: row
              ? 'Канал недоступен'
              : 'Уведомление потеряло актуальность',
            leaseUntil: null,
          },
          row &&
            !(row.account ?? defaultReminderPreferences.account) &&
            !(row.emailEnabled && row.verifiedAt)
            ? 'У клиента нет доступного канала уведомлений.'
            : undefined
        )
      )
        result.cancelled++;
      return;
    }
    if (job.channel === 'email') {
      const delivery = await sendCurrentEmail(
        job,
        now,
        accountUrl,
        send,
        !requestedTime
      );
      if ('sent' in delivery) {
        result.sent++;
        return;
      }
      if ('expired' in delivery) {
        if (
          await updateDelivery(
            job,
            pending(job),
            {
              failedAt: now,
              failureReason: 'Истёк срок отправки',
              leaseUntil: null,
            },
            'Срок отправки истёк. Свяжитесь с клиентом.'
          )
        )
          result.failed++;
        return;
      }
      if ('stale' in delivery) {
        return;
      }
      const permanent = delivery.permanent;
      const attempts = job.attempts + 1;
      const availableAt = new Date(
        now.getTime() + 5 * 60_000 * 2 ** (attempts - 1)
      );
      const retry =
        !permanent &&
        attempts < maxAttempts &&
        (job.kind === 'visit_cancelled' || availableAt < job.eventAt);
      const failed = await updateDelivery(
        job,
        pending(job),
        {
          attempts,
          availableAt,
          leaseUntil: null,
          failedAt: retry ? null : now,
          failureReason: retry
            ? null
            : permanent
              ? 'Почтовый сервис отклонил сообщение'
              : 'Исчерпаны попытки отправки',
        },
        retry
          ? undefined
          : 'Не удалось отправить письмо. Свяжитесь с клиентом вручную.'
      );
      if (failed) {
        if (retry) result.retried++;
        else result.failed++;
      }
      return;
    }
    if (
      await updateDelivery(job, pending(job), {
        sentAt: now,
        attempts: job.attempts + 1,
        leaseUntil: null,
      })
    )
      result.sent++;
  }
  for (let remaining = limit; remaining > 0;) {
    const jobs = await claim(
      requestedTime ?? new Date(),
      Math.min(4, remaining)
    );
    if (!jobs.length) break;
    await Promise.all(jobs.map(processJob));
    remaining -= jobs.length;
  }
  await db
    .insert(serviceWorkerTable)
    .values({ name: 'reminders', lastSuccessAt: now })
    .onConflictDoUpdate({
      target: serviceWorkerTable.name,
      set: {
        lastSuccessAt: sql`greatest(${serviceWorkerTable.lastSuccessAt}, excluded.last_success_at)`,
      },
    });
  return result;
}

export async function recordReminderReceipt(
  id: number,
  type:
    'email.delivered' | 'email.failed' | 'email.bounced' | 'email.suppressed',
  at: Date
) {
  const reason =
    type === 'email.bounced'
      ? 'Почтовый сервер получателя отклонил письмо'
      : type === 'email.suppressed'
        ? 'Почтовый сервис заблокировал отправку на этот адрес'
        : 'Почтовый сервис не доставил письмо';
  const condition = and(
    eq(remindersTable.id, id),
    eq(remindersTable.channel, 'email'),
    isNull(remindersTable.cancelledAt),
    isNull(remindersTable.deliveredAt),
    isNull(remindersTable.failedAt)
  );
  const [job] = await db.select().from(remindersTable).where(condition);
  if (!job) return;
  if (type === 'email.delivered') {
    await updateDelivery(job, condition, {
      deliveredAt: at,
      sentAt: sql`coalesce(${remindersTable.sentAt}, ${at.toISOString()}::timestamptz)`,
      attempts: sql`greatest(${remindersTable.attempts}, 1)`,
      leaseUntil: null,
    });
  } else {
    await updateDelivery(
      job,
      condition,
      { failedAt: at, failureReason: reason, leaseUntil: null },
      reason
    );
  }
}
