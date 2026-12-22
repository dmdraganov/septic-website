import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';
import { onTestFinished, vi } from 'vitest';

export async function prepareTestDatabase(connectionString: string) {
  const schema = `vitest_${randomUUID().replaceAll('-', '')}`;
  const admin = new Client({ connectionString });
  onTestFinished(() => admin.end());
  await admin.connect();
  await admin.query(`CREATE SCHEMA "${schema}"`);
  onTestFinished(async () => {
    await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  });

  const url = new URL(connectionString);
  url.searchParams.set('options', `-csearch_path=${schema},public`);
  vi.stubEnv('DB_URL', url.href);
  const { db } = await import('../db/db');
  onTestFinished(() => db.$client.end());
  await migrate(db, {
    migrationsFolder: fileURLToPath(
      new URL('../../../../drizzle/', import.meta.url)
    ),
    migrationsSchema: schema,
  });
  return db;
}
