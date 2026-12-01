import { knowledgeChunkRepository } from '../../infra/repositories/knowledge-chunk.repo';
import { knowledgeDocumentRepository } from '../../infra/repositories/knowledge-document.repo';
import {
  embeddingService,
  knowledgeIndexVersion,
} from '../../infra/embedding-provider';

export async function searchKnowledge(query: string, signal?: AbortSignal) {
  const unavailable = { error: 'База знаний пока недоступна.' };
  if (
    !(await knowledgeDocumentRepository.hasIndexVersion(knowledgeIndexVersion))
  )
    return unavailable;
  const embedding = await embeddingService.embedQuery(query, signal);
  signal?.throwIfAborted();
  const hits = await knowledgeChunkRepository.findSimilar(
    embedding,
    knowledgeIndexVersion
  );
  return hits.length ? hits : unavailable;
}
