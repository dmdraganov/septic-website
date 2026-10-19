import { readKnowledgeBase } from '@/modules/ai/application/read-knowledge';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

async function indexKnowledge() {
  const { syncKnowledge } =
    await import('@/modules/ai/application/sync-knowledge');

  console.log('Indexing start');
  const documents = await readKnowledgeBase();
  await syncKnowledge(documents);
  console.log('Indexing is successful');
}

indexKnowledge();
