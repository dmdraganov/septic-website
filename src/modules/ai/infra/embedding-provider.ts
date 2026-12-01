import type { FeatureExtractionPipeline } from '@huggingface/transformers';

const model = 'Xenova/multilingual-e5-small';
const revision = '761b726dd34fb83930e26aab4e9ac3899aa1fa78';
// Bump the format revision when changing chunking, pooling or input prefixes.
export const knowledgeIndexVersion = `${model}@${revision}:v1`;

let extractor: Promise<FeatureExtractionPipeline> | undefined;

async function loadExtractor() {
  const { AutoModel, AutoTokenizer, FeatureExtractionPipeline, env } =
    await import('@huggingface/transformers');
  if (process.env.MODEL_CACHE_DIR) env.cacheDir = process.env.MODEL_CACHE_DIR;
  const options = {
    revision,
    cache_dir: process.env.MODEL_CACHE_DIR,
    local_files_only: process.env.MODEL_OFFLINE === '1',
  };
  // Explicit components avoid the pipeline factory's online file discovery.
  const [tokenizer, encoder] = await Promise.all([
    AutoTokenizer.from_pretrained(model, options),
    AutoModel.from_pretrained(model, {
      ...options,
      device: 'cpu',
      dtype: 'q8',
    }),
  ]);
  return new FeatureExtractionPipeline({
    task: 'feature-extraction',
    tokenizer,
    model: encoder,
  });
}

export function prepareEmbeddingModel() {
  extractor ??= loadExtractor().catch((error: unknown) => {
    extractor = undefined;
    throw error;
  });
  return extractor;
}

async function vectorize(text: string) {
  const extract = await prepareEmbeddingModel();
  const output = await extract(text, { pooling: 'mean', normalize: true });
  return Array.from(output.data, Number);
}

export const embeddingService = {
  async embedChunks(chunks: string[]) {
    const vectors: number[][] = [];
    for (const content of chunks) {
      vectors.push(await vectorize(`passage: ${content}`));
    }
    return vectors;
  },

  async embedQuery(query: string, signal?: AbortSignal) {
    signal?.throwIfAborted();
    return vectorize(`query: ${query}`);
  },
};
