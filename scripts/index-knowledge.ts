import { readKnowledgeBase } from '@/modules/ai/infra/knowledge-files';
import { loadProjectEnv } from '@/shared/config/env-config';

loadProjectEnv();

async function indexKnowledge() {
  const started = Date.now();
  const { db } = await import('@/shared/infra/db/db');
  try {
    const { syncKnowledge } =
      await import('@/modules/ai/application/knowledge/sync-knowledge');
    const stats = await syncKnowledge(await readKnowledgeBase());
    // A restored database can already be current while its model volume is empty.
    if (!stats.added && !stats.updated) {
      const { prepareEmbeddingModel } =
        await import('@/modules/ai/infra/embedding-provider');
      await prepareEmbeddingModel();
    }
    console.log('Knowledge sync completed', {
      ...stats,
      durationMs: Date.now() - started,
    });
  } finally {
    await db.$client.end();
  }
}

void indexKnowledge().catch((error: unknown) => {
  console.error('Knowledge sync failed', error);
  process.exitCode = 1;
});
