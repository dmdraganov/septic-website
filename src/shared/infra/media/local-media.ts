import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { getMediaConfig } from '@/shared/config/env-config';
import {
  mediaFilename,
  mediaPath,
  type MediaKind,
} from '@/shared/domain/media/image';

function mediaDirectory(kind: MediaKind) {
  return resolve(getMediaConfig().MEDIA_STORAGE_DIR, kind);
}

function diskPath(kind: MediaKind, path: string) {
  const filename = mediaFilename(kind, path);
  return filename ? join(mediaDirectory(kind), filename) : null;
}

function isMissing(error: unknown) {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

export const localMedia = {
  async write(kind: MediaKind, bytes: Buffer) {
    const filename = `${randomUUID()}.webp`;
    const directory = mediaDirectory(kind);
    const destination = join(directory, filename);
    await mkdir(directory, { recursive: true });
    const temporary = `${destination}.tmp`;
    try {
      await writeFile(temporary, bytes, { flag: 'wx' });
      await rename(temporary, destination);
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => undefined);
      throw error;
    }
    return mediaPath(kind, filename);
  },

  async read(kind: MediaKind, path: string) {
    const source = diskPath(kind, path);
    if (!source) return null;
    try {
      return await readFile(source);
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  },

  async remove(kind: MediaKind, path: string) {
    const source = diskPath(kind, path);
    if (source) await rm(source, { force: true });
  },
};
