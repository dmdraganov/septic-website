import { knowledgeChunkRepository } from '../../infra/repositories/knowledge-chunk.repo';
import { embeddingService } from '../../infra/embedding-provider';

export async function searchKnowledge(query: string, signal?: AbortSignal) {
  const embedding = await embeddingService.embedQuery(query, signal);
  signal?.throwIfAborted();
  return knowledgeChunkRepository.findSimilar(embedding);
}
