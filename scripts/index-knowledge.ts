import { readKnowledgeBase } from '@/modules/ai/application/knowledge/read-knowledge';
import { loadProjectEnv } from '@/shared/config/env-config';

loadProjectEnv();

async function indexKnowledge() {
  const { syncKnowledge } =
    await import('@/modules/ai/application/knowledge/sync-knowledge');

  console.log('Indexing start');
  const documents = await readKnowledgeBase();
  await syncKnowledge(documents);
  console.log('Indexing is successful');
}

indexKnowledge();
