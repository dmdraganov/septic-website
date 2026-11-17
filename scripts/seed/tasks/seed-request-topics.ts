import type { DbClient } from '@/shared/infra/db/db';
import { requestTopicsTable } from '@/shared/infra/db/schema';
import { sql } from 'drizzle-orm';
import { REQUEST_TOPIC_SEEDS } from '../data/request-topics';

export async function seedRequestTopics(
  db: DbClient,
  { updateNames = true } = {}
) {
  const insert = db.insert(requestTopicsTable).values(REQUEST_TOPIC_SEEDS);
  const target = requestTopicsTable.code;
  await (updateNames
    ? insert.onConflictDoUpdate({ target, set: { name: sql`excluded.name` } })
    : insert.onConflictDoNothing({ target }));
}
