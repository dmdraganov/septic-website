import type { DbClient } from '@/shared/infra/db/db';
import { requestTopicsTable } from '@/shared/infra/db/schema';
import { sql } from 'drizzle-orm';
import { REQUEST_TOPIC_SEEDS } from '../data/request-topics';

export async function seedRequestTopics(db: DbClient) {
  await db
    .insert(requestTopicsTable)
    .values(REQUEST_TOPIC_SEEDS)
    .onConflictDoUpdate({
      target: requestTopicsTable.code,
      set: { name: sql`excluded.name` },
    });
}
