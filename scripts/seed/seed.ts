import { runSeedTask } from './run-task';

void runSeedTask('Database seed', async () => {
  const [
    { seedRoles },
    { seedRequestTopics },
    { seedLegalDocuments },
    { seedProducts },
  ] = await Promise.all([
    import('./tasks/seed-roles'),
    import('./tasks/seed-request-topics'),
    import('./tasks/seed-legal-documents'),
    import('./tasks/seed-products'),
  ]);

  return async (db) => {
    await seedRoles(db);
    await seedRequestTopics(db);
    await seedLegalDocuments(db);
    await seedProducts(db);
  };
});
