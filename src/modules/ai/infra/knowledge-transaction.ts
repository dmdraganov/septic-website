import { WithTransaction } from '@/shared/infra/db/with-transaction';
import { KnowledgeDocumentRepository } from './repositories/knowledge-document.repo';
import { KnowledgeChunkRepository } from './repositories/knowledge-chunk.repo';

export const knowledgeTransaction = new WithTransaction((tx) => ({
  documentRepository: new KnowledgeDocumentRepository(tx),
  chunkRepository: new KnowledgeChunkRepository(tx),
}));
