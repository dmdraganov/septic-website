import { runSeedTask } from './run-task';

void runSeedTask('Database seed', async () => {
  const [{ seedRequestTopics }, { seedLegalDocuments }, { seedProducts }] =
    await Promise.all([
      import('./tasks/seed-request-topics'),
      import('./tasks/seed-legal-documents'),
      import('./tasks/seed-products'),
    ]);

  return async (db) => {
    await seedRequestTopics(db);
    await seedLegalDocuments(db);
    await seedProducts(db);
  };
});
