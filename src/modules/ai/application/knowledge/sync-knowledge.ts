import { createHash } from 'node:crypto';
import matter from 'gray-matter';
import z from 'zod';
import { knowledgeIndexVersion } from '../../infra/embedding-provider';
import { withKnowledgeLock } from '../../infra/knowledge-transaction';
import { KnowledgeDocumentRepository } from '../../infra/repositories/knowledge-document.repo';
import { KnowledgeChunkRepository } from '../../infra/repositories/knowledge-chunk.repo';
import { chunkKnowledge } from './chunk-knowledge';

const documentSchema = z.object({
  data: z.object({ title: z.string().trim().min(1).max(65) }),
  content: z.string().trim().min(1),
});

export async function syncKnowledge(
  files: { path: string; markdown: string }[]
) {
  if (!files.length) throw new Error('Empty knowledge directory');
  const paths = new Set<string>();
  const documents = files.map(({ path, markdown }) => {
    if (!path || path.length > 200 || paths.has(path))
      throw new Error(`Invalid or duplicate knowledge path: ${path}`);
    paths.add(path);
    const parsed = documentSchema.safeParse(matter(markdown));
    if (!parsed.success) throw new Error(`Invalid knowledge document: ${path}`);
    return {
      path,
      ...parsed.data,
      contentHash: createHash('sha256').update(markdown).digest('hex'),
    };
  });

  return withKnowledgeLock(async (session) => {
    const saved = await session.query.knowledgeDocuments.findMany();
    const byPath = new Map(saved.map((doc) => [doc.path, doc]));
    const removed = saved.filter((doc) => !paths.has(doc.path));
    const stats = { added: 0, updated: 0, skipped: 0, deleted: removed.length };
    const changes: {
      current?: (typeof saved)[number];
      document: {
        path: string;
        title: string;
        contentHash: string;
        indexVersion: string;
      };
      chunks: Awaited<ReturnType<typeof chunkKnowledge>>;
    }[] = [];
    for (const { path, content, data, contentHash } of documents) {
      const current = byPath.get(path);
      if (
        current?.contentHash === contentHash &&
        current.indexVersion === knowledgeIndexVersion
      ) {
        stats.skipped++;
        continue;
      }
      const chunks = await chunkKnowledge(content);
      if (!chunks.length) throw new Error(`No indexable text: ${path}`);
      changes.push({
        current,
        document: {
          path,
          title: data.title,
          contentHash,
          indexVersion: knowledgeIndexVersion,
        },
        chunks,
      });
      if (current) stats.updated++;
      else stats.added++;
    }
    if (!changes.length && !removed.length) return stats;

    await session.transaction(async (tx) => {
      const docs = new KnowledgeDocumentRepository(tx);
      const fragments = new KnowledgeChunkRepository(tx);
      for (const { current, document, chunks } of changes) {
        const [row] = current
          ? await docs.update(current.id, document)
          : await docs.create(document);
        if (!row) throw new Error(`Cannot save ${document.path}`);
        if (current) await fragments.deleteByDocument(row.id);
        await fragments.createMany(
          chunks.map((chunk) => ({ ...chunk, documentId: row.id }))
        );
      }
      for (const doc of removed) await docs.delete(doc.id);
    });
    return stats;
  });
}
