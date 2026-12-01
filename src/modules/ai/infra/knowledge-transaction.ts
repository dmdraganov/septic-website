import { drizzle } from 'drizzle-orm/node-postgres';
import { db } from '@/shared/infra/db/db';
import { relations } from '@/shared/infra/db/relations';

export async function withKnowledgeLock<T>(
  work: (session: ReturnType<typeof knowledgeSession>) => Promise<T>
) {
  const client = await db.$client.connect();
  try {
    await client.query(
      "SELECT pg_advisory_lock(hashtextextended('septic:knowledge-sync', 0))"
    );
    return await work(knowledgeSession(client));
  } finally {
    // Closing this specific connection releases the lock, including on failure.
    client.release(true);
  }
}

function knowledgeSession(client: import('pg').PoolClient) {
  return drizzle({ client, relations });
}
