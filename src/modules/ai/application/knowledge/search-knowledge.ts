import { knowledgeChunkRepository } from '../../infra/repositories/knowledge-chunk.repo';
import { embeddingService } from '../embedding.service';

export async function searchKnowledge(query: string) {
  const embedding = await embeddingService.embedQuery(query);
  return knowledgeChunkRepository.findSimilar(embedding);
}
