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
import { sendEmail } from '@/shared/infra/email/smtp';
import { defaultReminderPreferences } from '../domain/service-account';
import { reminderSourceIsCurrent } from '../infra/reminder-source';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import {
  queueManualContact,
  queueServiceContact,
  serviceJobIsCurrent,
} from '../infra/reminder-queue';
import { reminderEmail } from '../infra/reminder-email';

type Job = typeof remindersTable.$inferSelect;
const leaseMs = 60_000;
const maxAttempts = 8;

function sameLease(job: Job) {
  return and(
    eq(remindersTable.id, job.id),
    eq(remindersTable.attempts, job.attempts),
    sql`${remindersTable.leaseUntil} is not distinct from ${job.leaseUntil?.toISOString() ?? null}::timestamptz`
  );
}

function pending(job: Job) {
  return and(
    sameLease(job),
    sql`${remindersTable.visitVersion} is not distinct from ${job.visitVersion}::int`,
    isNull(remindersTable.sentAt),
    isNull(remindersTable.failedAt),
    isNull(remindersTable.cancelledAt)
  );
}

function currentPending(job: Job) {
  return and(pending(job), reminderSourceIsCurrent(remindersTable));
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
      endsAt: visitsTable.endsAt,
    })
    .from(remindersTable)
    .innerJoin(usersTable, eq(usersTable.id, remindersTable.userId))
    .leftJoin(
      reminderPreferencesTable,
      eq(reminderPreferencesTable.userId, remindersTable.userId)
    )
    .leftJoin(visitsTable, eq(visitsTable.id, remindersTable.visitId))
    .where(currentPending(job));
  if (!row) return null;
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
  send: typeof sendEmail,
  liveClock: boolean
) {
  // A committed preflight authorizes this attempt. Office changes can commit
  // immediately afterwards, including while SMTP is processing the message.
  const prepared = await db.transaction(async (tx) => {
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
    const checkedAt = liveClock ? new Date() : now;
    if (job.kind !== 'visit_cancelled' && job.eventAt <= checkedAt)
      return { expired: true } as const;
    if (!job.leaseUntil || job.leaseUntil <= checkedAt)
      return { stale: true } as const;
    const leaseUntil = new Date(checkedAt.getTime() + leaseMs);
    await tx.update(remindersTable).set({ leaseUntil }).where(pending(job));
    return {
      ready: true,
      job: { ...job, leaseUntil },
      email: row.email,
      endsAt: row.endsAt,
    } as const;
  });
  if (!prepared.ready) return prepared;

  try {
    await send({
      to: prepared.email,
      ...reminderEmail({
        kind: job.kind,
        date: job.eventAt,
        end: prepared.endsAt,
        accountUrl,
      }),
      messageKey: `reminder-${job.id}`,
    });
  } catch (error) {
    return {
      job: prepared.job,
      permanent:
        error instanceof Error &&
        'permanent' in error &&
        error.permanent === true,
    };
  }

  try {
    // Keep an acceptance record if the source was cancelled in flight.
    const [accepted] = await db
      .update(remindersTable)
      .set({
        sentAt: liveClock ? new Date() : now,
        attempts: job.attempts + 1,
        leaseUntil: null,
      })
      .where(and(sameLease(prepared.job), isNull(remindersTable.sentAt)))
      .returning({ id: remindersTable.id });
    if (!accepted)
      logUnexpectedError(
        'reminders.record_acceptance',
        new Error('Reminder lease changed')
      );
  } catch (error) {
    logUnexpectedError('reminders.record_acceptance', error);
    throw error;
  }
  return { sent: true } as const;
}

export async function deliverReminders({
  now: requestedTime,
  send = sendEmail,
  limit = 50,
  accountUrl,
}: {
  now?: Date;
  send?: typeof sendEmail;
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
            currentPending(job),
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
        delivery.job,
        currentPending(delivery.job),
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
