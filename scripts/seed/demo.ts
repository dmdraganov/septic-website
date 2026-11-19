import { registrationSchema } from '@/modules/auth/domain/credentials';
import { loadProjectEnv } from '@/shared/config/env-config';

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
    const { seedWithImages } = await import('./seed-images');
    const { invitation, addedReviews } = await seedWithImages(
      db,
      (tx, writeImage) => seedDemo(tx, password.data, writeImage)
    );

    if (invitation) {
      console.log('Демоданные загружены.');
      console.log(`Приглашение для отзыва: /reviews/invite/${invitation}`);
      for (const { email, role } of demoAccounts) {
        console.log(`  ${email} (${role})`);
      }
    } else if (addedReviews) {
      console.log(`Добавлено опубликованных демоотзывов: ${addedReviews}.`);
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
