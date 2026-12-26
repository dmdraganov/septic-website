import { loadProjectEnv } from '@/shared/config/env-config';
import type { DbClient } from '@/shared/infra/db/db';
import type { WriteSeedImage } from './seed-images';

const seedGroups: {
  name: string;
  load: () => Promise<
    (tx: DbClient, writeImage: WriteSeedImage) => Promise<void>
  >;
}[] = [
  {
    name: 'roles',
    load: async () => (await import('./tasks/seed-roles')).seedRoles,
  },
  {
    name: 'request-topics',
    load: async () => {
      const { seedRequestTopics } = await import('./tasks/seed-request-topics');
      return (tx) => seedRequestTopics(tx);
    },
  },
  {
    name: 'legal-documents',
    load: async () =>
      (await import('./tasks/seed-legal-documents')).seedLegalDocuments,
  },
  {
    name: 'products',
    load: async () => (await import('./tasks/seed-products')).seedProducts,
  },
  {
    name: 'reviews',
    load: async () => (await import('./tasks/seed-reviews')).seedReviews,
  },
];

const reviewDependencies = ['request-topics', 'legal-documents', 'products'];
const systemGroups = ['roles', 'request-topics'];

async function main(args: string[]) {
  const groupNames = seedGroups.map(({ name }) => name);
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    console.log(
      [
        'Usage:',
        '  npm run db:seed                     Seed roles and request topics',
        '  npm run db:seed -- <group> [...]    Seed the selected groups',
        '  npm run db:seed -- --help           Show this help',
        '',
        `Groups: ${groupNames.join(', ')}`,
        'The reviews group includes request-topics, legal-documents and products and publishes accepted examples.',
      ].join('\n')
    );
    return;
  }

  const unknownGroups = args.filter((arg) => !groupNames.includes(arg));
  if (unknownGroups.length > 0) {
    console.error(
      `Unknown seed group(s): ${unknownGroups.join(', ')}. Choose from: ${groupNames.join(', ')}.`
    );
    process.exitCode = 1;
    return;
  }

  const groups = args.length > 0 ? args : systemGroups;
  const selectedNames = groups.includes('reviews')
    ? [...groups, ...reviewDependencies]
    : groups;
  const selectedGroups = seedGroups.filter(({ name }) =>
    selectedNames.includes(name)
  );
  loadProjectEnv();
  const { db } = await import('@/shared/infra/db/db');
  try {
    const { seedWithImages } = await import('./seed-images');
    const tasks = await Promise.all(selectedGroups.map(({ load }) => load()));
    await seedWithImages(db, async (tx, writeImage) => {
      for (const task of tasks) {
        await task(tx, writeImage);
      }
    });
  } finally {
    await db.$client.end();
  }

  console.log(
    `Database seed completed: ${selectedGroups.map(({ name }) => name).join(', ')}`
  );
}

void main(process.argv.slice(2)).catch((error: unknown) => {
  console.error('Database seed failed', error);
  process.exitCode = 1;
});
