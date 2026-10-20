import { readKnowledgeBase } from '@/modules/ai/application/knowledge/read-knowledge';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

async function indexKnowledge() {
  const { syncKnowledge } =
    await import('@/modules/ai/application/knowledge/sync-knowledge');

  console.log('Indexing start');
  const documents = await readKnowledgeBase();
  await syncKnowledge(documents);
  console.log('Indexing is successful');
}

indexKnowledge();
