import { knowledgeChunkRepository } from '../../infra/repositories/knowledge-chunk.repo';
import { embeddingService } from '../../infra/embedding-provider';

export async function searchKnowledge(query: string) {
  const embedding = await embeddingService.embedQuery(query);
  return knowledgeChunkRepository.findSimilar(embedding);
}
