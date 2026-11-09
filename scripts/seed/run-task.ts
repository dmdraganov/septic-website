import { loadEnvConfig } from '@next/env';
import type { DbClient } from '@/shared/infra/db/db';

type SeedTask = (db: DbClient) => Promise<void>;

export async function runSeedTask(
  taskName: string,
  loadTask: () => Promise<SeedTask>
) {
  try {
    loadEnvConfig(process.cwd());
    const { db } = await import('@/shared/infra/db/db');
    try {
      const task = await loadTask();
      await db.transaction(task);
    } finally {
      await db.$client.end();
    }
    console.log(`${taskName} completed`);
  } catch (error) {
    console.error(`${taskName} failed`, error);
    process.exitCode = 1;
  }
}
