import { createHash } from 'crypto';
import { chunkKnowledge } from './chunk-knowledge';
import matter from 'gray-matter';
import z from 'zod';
import { knowledgeDocumentRepository } from '../../infra/repositories/knowledge-document.repo';
import { knowledgeTransaction } from '../../infra/knowledge-transaction';

const knowledgeDocumentSchema = z.object({
  data: z.object({
    title: z.string().min(1),
  }),
  content: z.string().min(1),
});

export async function syncKnowledge(
  documents: {
    path: string;
    markdown: string;
  }[]
) {
  const documentPaths = new Set<string>();

  await Promise.all(
    documents.map(async ({ path, markdown }) => {
      await syncKnowledgeDocument(path, markdown);
      documentPaths.add(path);
      console.log(`${path}`);
    })
  );

  const result = await knowledgeDocumentRepository.findAll();
  if (result.length === 0) return;

  for (const savedDocument of result) {
    if (documentPaths.has(savedDocument.path)) continue;
    await knowledgeDocumentRepository.delete(savedDocument.id);
  }
}

export async function syncKnowledgeDocument(
  documentPath: string,
  markdown: string
) {
  const document = await knowledgeDocumentRepository.findByPath(documentPath);
  const contentHash = createHash('sha256').update(markdown).digest('hex');
  if (document?.contentHash === contentHash) return;

  const {
    content,
    data: { title },
  } = knowledgeDocumentSchema.parse(matter(markdown));
  const chunks = await chunkKnowledge(content);

  await knowledgeTransaction.execute(
    async ({ documentRepository, chunkRepository }) => {
      const [savedDocument] = await (document
        ? documentRepository.update(document.id, {
            title,
            contentHash,
          })
        : documentRepository.create({
            title,
            path: documentPath,
            contentHash,
          }));
      if (!savedDocument) {
        throw new Error('Failed to create or update knowledge document');
      }
      if (document) await chunkRepository.deleteByDocument(savedDocument.id);
      if (chunks.length === 0) return savedDocument.id;
      await chunkRepository.createMany(
        chunks.map((chunk) => ({
          ...chunk,
          documentId: savedDocument.id,
        }))
      );
      return savedDocument.id;
    }
  );
  console.log(`${documentPath} is successfully indexed`);
}
