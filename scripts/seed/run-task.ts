import { loadProjectEnv } from '@/shared/config/env-config';
import type { DbClient } from '@/shared/infra/db/db';

type SeedTask = (db: DbClient) => Promise<void>;

export async function runSeedTask(
  taskName: string,
  loadTask: () => Promise<SeedTask>
) {
  try {
    loadProjectEnv();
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
