import { transformersJS } from '@browser-ai/transformers-js';
import { embed, embedMany } from 'ai';

class EmbeddingService {
  private readonly embeddingModel = transformersJS.embeddingModel(
    'Xenova/multilingual-e5-small',
    {
      dtype: 'q8',
      pooling: 'mean',
      normalize: true,
    }
  );

  async embedChunks(chunks: string[]): Promise<number[][]> {
    const { embeddings } = await embedMany({
      model: this.embeddingModel,
      values: chunks.map((content) => `passage: ${content}`),
    });
    return embeddings;
  }

  async embedQuery(query: string, signal?: AbortSignal): Promise<number[]> {
    const { embedding } = await embed({
      model: this.embeddingModel,
      value: `query: ${query}`,
      abortSignal: signal,
    });
    return embedding;
  }
}

export const embeddingService = new EmbeddingService();
