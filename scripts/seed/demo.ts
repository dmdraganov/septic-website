import { readFileSync } from 'node:fs';
import { registrationSchema } from '@/modules/auth/domain/credentials';
import { loadProjectEnv } from '@/shared/config/env-config';

async function main() {
  loadProjectEnv(true);
  const args = process.argv.slice(2);
  const allowProduction = args.length === 1 && args[0] === '--allow-production';
  if (args.length > 0 && !allowProduction) {
    throw new Error('Неизвестный аргумент загрузки демоданных.');
  }
  if (process.env.NODE_ENV === 'production' && !allowProduction) {
    throw new Error(
      'Для загрузки демоданных в production используйте ./deploy demo.'
    );
  }
  const password = registrationSchema.shape.password.safeParse(
    allowProduction
      ? readFileSync(0, 'utf8').replace(/\r?\n$/, '')
      : process.env.DEMO_PASSWORD
  );
  if (!password.success) {
    throw new Error(
      allowProduction
        ? 'Передайте пароль длиной от 8 до 128 символов через stdin.'
        : 'Задайте DEMO_PASSWORD длиной от 8 до 128 символов.'
    );
  }

  const { db } = await import('@/shared/infra/db/db');
  try {
    const { seedDemo, demoAccounts } = await import('./demo/seed-demo');
    const { seedWithImages } = await import('./seed-images');
    const { invitation, paginationAdded } = await seedWithImages(
      db,
      (tx, writeImage) => seedDemo(tx, password.data, writeImage)
    );

    if (invitation) {
      console.log('Демоданные загружены.');
      console.log(`Приглашение для отзыва: /reviews/invite/${invitation}`);
      for (const { email, role } of demoAccounts) {
        console.log(`  ${email} (${role})`);
      }
    } else if (!paginationAdded) {
      console.log('Демоданные уже загружены.');
    }
    if (paginationAdded) console.log('Добавлены демоданные для пагинации.');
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
