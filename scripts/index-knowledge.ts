import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readKnowledgeBase } from '@/modules/ai/infra/knowledge-files';
import {
  knowledgeIndexVersion,
  prepareEmbeddingModel,
} from '@/modules/ai/infra/embedding-provider';
import { loadProjectEnv } from '@/shared/config/env-config';

loadProjectEnv();

async function checkKnowledgeStatus() {
  const files = await readKnowledgeBase();
  if (!files.length) {
    console.error('Индекс ИИ: каталог базы знаний не содержит документов.');
    process.exitCode = 1;
    return;
  }

  const { db } = await import('@/shared/infra/db/db');
  try {
    const saved = await db.query.knowledgeDocuments.findMany({
      columns: { path: true, contentHash: true, indexVersion: true },
      with: {
        chunks: { columns: { id: true }, where: { chunkIndex: 0 } },
      },
    });
    const byPath = new Map(saved.map((doc) => [doc.path, doc]));
    let missing = 0;
    let stale = 0;
    let withoutChunks = 0;
    for (const { path, markdown } of files) {
      const doc = byPath.get(path);
      if (!doc) {
        missing++;
        continue;
      }
      byPath.delete(path);
      const contentHash = createHash('sha256').update(markdown).digest('hex');
      if (
        doc.contentHash !== contentHash ||
        doc.indexVersion !== knowledgeIndexVersion
      ) {
        stale++;
      }
      if (!doc.chunks.length) withoutChunks++;
    }

    const extra = byPath.size;
    const cacheDir = process.env.MODEL_CACHE_DIR;
    const cachedVersion =
      cacheDir &&
      (await readFile(join(cacheDir, '.knowledge-model-version'), 'utf8').catch(
        () => undefined
      ));
    if (missing || stale || withoutChunks || extra) {
      console.error(
        `Индекс ИИ: отсутствуют документы — ${missing}, устарели — ${stale}, без первого фрагмента — ${withoutChunks}, лишние — ${extra}.`
      );
      process.exitCode = 1;
    }
    if (cacheDir && cachedVersion !== knowledgeIndexVersion) {
      console.error('Индекс ИИ: нет актуальной отметки о подготовке модели.');
      process.exitCode = 1;
    }
    if (!process.exitCode) {
      console.log(`Индекс ИИ актуален: документов — ${files.length}.`);
    }
  } finally {
    await db.$client.end();
  }
}

async function indexKnowledge() {
  const args = process.argv.slice(2);
  const automatic = args[0] === '--if-enabled';
  const status = args[0] === '--status';
  if (args.length > 0) {
    if (args.length !== 1 || (!automatic && !status)) {
      throw new Error('Unknown knowledge sync argument');
    }
    if (!process.env.AI_API_KEY?.trim()) {
      console.log(
        status
          ? 'ИИ-помощник не настроен: проверка индекса пропущена.'
          : 'ИИ-помощник не настроен: индексация пропущена.'
      );
      return;
    }
    if (status) {
      await checkKnowledgeStatus().catch(() => {
        console.error('Индекс ИИ: не удалось прочитать базу знаний или БД.');
        process.exitCode = 1;
      });
      return;
    }
  }

  const started = Date.now();
  const { db } = await import('@/shared/infra/db/db');
  try {
    const { syncKnowledge } =
      await import('@/modules/ai/application/knowledge/sync-knowledge');
    const stats = await syncKnowledge(await readKnowledgeBase());
    const cacheDir = process.env.MODEL_CACHE_DIR;
    const marker = cacheDir && join(cacheDir, '.knowledge-model-version');
    const cachedVersion =
      automatic && marker
        ? await readFile(marker, 'utf8').catch(() => undefined)
        : undefined;
    // A restored database can already be current while its model volume is empty.
    if (
      !stats.added &&
      !stats.updated &&
      cachedVersion !== knowledgeIndexVersion
    ) {
      await prepareEmbeddingModel();
    }
    if (marker && cachedVersion !== knowledgeIndexVersion) {
      await writeFile(marker, knowledgeIndexVersion);
    }
    console.log('Knowledge sync completed', {
      ...stats,
      durationMs: Date.now() - started,
    });
  } finally {
    await db.$client.end();
  }
}

void indexKnowledge().catch((error: unknown) => {
  console.error('Knowledge sync failed', error);
  process.exitCode = 1;
});
