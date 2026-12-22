import type { TestContext } from 'vitest';

export async function workflowStep(
  { annotate }: TestContext,
  name: string,
  run: () => Promise<void>
) {
  try {
    await run();
  } catch (error) {
    await annotate(name);
    throw error;
  }
}
