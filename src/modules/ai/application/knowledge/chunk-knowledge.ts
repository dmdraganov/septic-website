import { MDocument } from '@mastra/rag';
import { embeddingService } from '../../infra/embedding-provider';

export async function chunkKnowledge(markdown: string) {
  const chunks = await MDocument.fromMarkdown(markdown).chunk({
    strategy: 'semantic-markdown',
    joinThreshold: 250,
  });
  const textChunks = chunks.map((chunk) => chunk.text);
  const embeddings = await embeddingService.embedChunks(textChunks);
  return textChunks.map((content, i) => ({
    chunkIndex: i,
    content,
    embedding: embeddings[i],
  }));
}
