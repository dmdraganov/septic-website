import { readdir, readFile } from 'fs/promises';
import path from 'path';

const KNOWLEDGE_DIRNAME = 'knowledge';

export async function readKnowledgeBase() {
  const root = path.join(process.cwd(), KNOWLEDGE_DIRNAME);
  const filePaths = await readdir(root, { recursive: true });
  return Promise.all(
    filePaths
      .filter((filePath) => filePath.endsWith('.md'))
      .map(async (filePath) => ({
        path: filePath.split(path.sep).join('/'),
        markdown: await readFile(path.join(root, filePath), 'utf8'),
      }))
  );
}
