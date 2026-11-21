import { setTimeout as delay } from 'node:timers/promises';
import { sql } from 'drizzle-orm';
import {
  getSiteConfig,
  getSmtpConfig,
  loadProjectEnv,
} from '@/shared/config/env-config';

const intervalMs = 5 * 60_000;

async function main() {
  loadProjectEnv();
  if (process.env.REMINDERS_DATABASE_HOST && process.env.DB_URL) {
    const url = new URL(process.env.DB_URL);
    url.hostname = process.env.REMINDERS_DATABASE_HOST;
    url.port = '5432';
    process.env.DB_URL = url.href;
  }
  const watch = process.argv.includes('--watch');
  const stop = new AbortController();
  process.once('SIGTERM', () => stop.abort());
  process.once('SIGINT', () => stop.abort());

  const { db } = await import('@/shared/infra/db/db');
  try {
    if (process.argv.includes('--health')) {
      const { rows } = await db.execute<{ healthy: boolean }>(sql`
        select exists (
          select 1 from service_worker
          where name = 'reminders' and last_success_at >= now() - interval '15 minutes'
        ) and not exists (
          select 1 from reminders
          where sent_at is null and failed_at is null and cancelled_at is null
            and available_at < now() - interval '10 minutes'
        ) as healthy
      `);
      if (!rows[0]?.healthy)
        throw new Error('Reminder worker or queue is overdue');
      return;
    }
    const { APP_BASE_URL } = getSiteConfig();
    if (!APP_BASE_URL)
      throw new Error('APP_BASE_URL is required for reminders');
    if (watch) {
      try {
        getSmtpConfig();
      } catch {
        throw new Error(
          'Set valid SMTP_HOST, SMTP_PORT and SMTP_FROM_EMAIL. Set SMTP_USER and SMTP_PASSWORD together when authentication is required.'
        );
      }
    }
    const accountUrl = new URL('/account', APP_BASE_URL).href;
    const { deliverReminders } =
      await import('@/modules/service-account/application/deliver-reminders');
    let consecutiveErrors = 0;
    do {
      const nextTick = Date.now() + intervalMs;
      try {
        console.log(await deliverReminders({ accountUrl }));
        consecutiveErrors = 0;
      } catch (error) {
        if (!watch || ++consecutiveErrors >= 3) throw error;
        console.error('Could not process service reminders');
      }
      if (!watch || stop.signal.aborted) break;
      await delay(Math.max(0, nextTick - Date.now()), undefined, {
        signal: stop.signal,
      }).catch((error: unknown) => {
        if (!stop.signal.aborted) throw error;
      });
    } while (!stop.signal.aborted);
  } finally {
    await db.$client.end();
  }
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error && error.constructor === Error && !error.cause
      ? error.message
      : 'Could not process service reminders'
  );
  process.exitCode = 1;
});
