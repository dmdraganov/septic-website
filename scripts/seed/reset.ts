import { runSeedTask } from './run-task';

void runSeedTask('Seeded product reset', async () => {
  const { resetSeedProducts } = await import('./tasks/seed-products');
  return resetSeedProducts;
});
