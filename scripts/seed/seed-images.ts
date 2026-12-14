import { readFile } from 'node:fs/promises';
import type { DbClient } from '@/shared/infra/db/db';
import { removeUnreferencedMedia } from '@/shared/infra/media/media-bindings';
import { localMedia } from '@/shared/infra/media/local-media';

type SeedImageKind = 'products' | 'reviews';

export type WriteSeedImage = (
  kind: SeedImageKind,
  file: string
) => Promise<string>;

export async function seedWithImages<T>(
  db: DbClient,
  seed: (tx: DbClient, writeImage: WriteSeedImage) => Promise<T>
) {
  const created: { kind: SeedImageKind; path: string }[] = [];
  try {
    return await db.transaction((tx) =>
      seed(tx, async (kind, file) => {
        const source = new URL(
          `./data/images/${kind}/${file}`,
          import.meta.url
        );
        const path = await localMedia.write(kind, await readFile(source));
        created.push({ kind, path });
        return path;
      })
    );
  } catch (error) {
    await Promise.all(
      created.map(({ kind, path }) => removeUnreferencedMedia(kind, path))
    );
    throw error;
  }
}
