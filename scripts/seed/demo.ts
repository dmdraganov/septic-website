import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { registrationSchema } from '@/modules/auth/domain/credentials';
import { loadProjectEnv } from '@/shared/config/env-config';
import type { MediaKind } from '@/shared/domain/media/image';

async function main() {
  loadProjectEnv(true);
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Демоданные предназначены для базы разработки.');
  }
  const password = registrationSchema.shape.password.safeParse(
    process.env.DEMO_PASSWORD
  );
  if (!password.success) {
    throw new Error('Задайте DEMO_PASSWORD длиной от 8 до 128 символов.');
  }

  const { db } = await import('@/shared/infra/db/db');
  try {
    const { seedDemo, demoAccounts } = await import('./demo/seed-demo');
    const { localMedia } = await import('@/shared/infra/media/local-media');
    const { removeUnreferencedMedia } =
      await import('@/shared/infra/media/media-bindings');
    const createdMedia: { kind: MediaKind; path: string }[] = [];
    const invitation = await db
      .transaction((tx) =>
        seedDemo(tx, password.data, async (kind, file) => {
          const bytes = await readFile(join(process.cwd(), 'public', file));
          const path = await localMedia.write(kind, bytes);
          createdMedia.push({ kind, path });
          return path;
        })
      )
      .catch(async (error: unknown) => {
        await Promise.all(
          createdMedia.map(({ kind, path }) =>
            removeUnreferencedMedia(kind, path)
          )
        );
        throw error;
      });

    if (invitation) {
      console.log('Демоданные загружены.');
      console.log(`Приглашение для отзыва: /reviews/invite/${invitation}`);
      for (const { email, role } of demoAccounts) {
        console.log(`  ${email} (${role})`);
      }
    } else {
      console.log('Демоданные уже загружены.');
    }
  } finally {
    await db.$client.end();
  }
}

void main().catch((error: unknown) => {
  const cause = error instanceof Error ? (error.cause ?? error) : error;
  console.error(
    'Не удалось загрузить демоданные.',
    cause instanceof Error ? cause.message : 'Неизвестная ошибка.'
  );
  process.exitCode = 1;
});
