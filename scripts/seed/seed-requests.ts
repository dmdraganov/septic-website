import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

async function seed() {
  const { db } = await import('@/shared/infra/db/db');
  try {
    const { seedRequestData } = await import('./request-data');
    await db.transaction(seedRequestData);
    console.log('Request topics and consent document seeded');
  } finally {
    await db.$client.end();
  }
}

seed().catch(() => {
  console.error('Failed to seed request topics and consent document');
  process.exitCode = 1;
});
