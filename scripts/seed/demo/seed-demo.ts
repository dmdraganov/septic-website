import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { hashPassword } from '@/modules/auth/infra/password';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { PrivacyDocumentRepository } from '@/modules/legal-documents/infra/repositories/privacy-document.repo';
import { LegalDocumentRepository } from '@/modules/legal-documents/infra/repositories/legal-document.repo';
import { reviewRepository } from '@/modules/reviews/infra/repositories/review.repo';
import {
  reviewConsentVersion,
  standardReviewPublication,
} from '@/modules/reviews/domain/review-consent';
import type { DbClient } from '@/shared/infra/db/db';
import {
  productsTable,
  requestsTable,
  requestTopicsTable,
  reviewsTable,
  rolesTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { PRODUCT_SLUGS } from '../data/products';
import { seedLegalDocuments } from '../tasks/seed-legal-documents';
import { seedProducts } from '../tasks/seed-products';
import { seedRequestTopics } from '../tasks/seed-request-topics';
import { seedRoles } from '../tasks/seed-roles';
import type { WriteSeedImage } from '../seed-images';
import {
  refreshLegacyProductDraft,
  seedDemoDocuments,
  seedDemoProductDraft,
} from './content';
import { seedDemoPagination } from './pagination';
import { seedDemoRequests, demoSubmissionId } from './requests';

const managerEmail = 'manager@septima.test';
const demoReviewEmail = 'review-demo@example.test';
const demoReviewFullNames = {
  Александр: 'Беляев Александр Викторович',
  'Александр Беляев': 'Беляев Александр Викторович',
  Андрей: 'Соколов Андрей Олегович',
  Анна: 'Смирнова Анна Сергеевна',
  Дмитрий: 'Орлов Дмитрий Павлович',
  'Дмитрий Орлов': 'Орлов Дмитрий Павлович',
  Илья: 'Морозов Илья Андреевич',
  Марина: 'Волкова Марина Александровна',
  'Марина Волкова': 'Волкова Марина Александровна',
  Ольга: 'Крылова Ольга Николаевна',
  'Ольга Крылова': 'Крылова Ольга Николаевна',
};

export const demoAccounts = [
  {
    role: 'admin',
    name: 'Алексей',
    email: 'admin@septima.test',
    phone: '+7 (000) 000-00-01',
  },
  {
    role: 'manager',
    name: 'Мария',
    email: managerEmail,
    phone: '+7 (000) 000-00-02',
  },
  {
    role: 'user',
    name: 'Анна',
    email: 'client@septima.test',
    phone: '+7 (000) 000-00-03',
  },
  {
    role: 'user',
    name: 'Илья',
    email: 'client2@septima.test',
    phone: '+7 (000) 000-00-04',
  },
] as const;

export async function seedDemo(
  tx: DbClient,
  password: string,
  writeImage: WriteSeedImage
) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${demoSubmissionId}, 0))`
  );
  const [seeded] = await tx
    .select({ id: requestsTable.id })
    .from(requestsTable)
    .where(eq(requestsTable.publicSubmissionId, demoSubmissionId));
  if (!seeded) {
    await seedRoles(tx);
    await seedRequestTopics(tx, { updateNames: false });
  }
  await seedLegalDocuments(tx);
  await seedProducts(tx, writeImage);
  const invitation = seeded ? undefined : await seedInitialDemo(tx, password);
  if (seeded) {
    for (const { email, phone } of demoAccounts) {
      const legacyEmail = email.replace('@septima.test', '@septima-demo.test');
      await tx
        .update(usersTable)
        .set({ email })
        .where(eq(usersTable.email, legacyEmail));
      await tx
        .update(usersTable)
        .set({ phone })
        .where(
          and(
            eq(usersTable.email, email),
            eq(usersTable.phone, phone.replace(/[ ()-]/g, ''))
          )
        );
    }
    await refreshLegacyProductDraft(tx);
  }
  const paginationAdded = await seedDemoPagination(
    tx,
    password,
    managerEmail,
    writeImage
  );
  const publicationDocument = await new LegalDocumentRepository(
    tx,
    'review-publication'
  ).findCurrent();
  if (!publicationDocument)
    throw new Error('Не найдено опубликованное согласие на отзыв.');

  const fullName = sql<string>`coalesce(
    ${JSON.stringify(demoReviewFullNames)}::jsonb ->> ${reviewsTable.name},
    ${reviewsTable.name}
  )`;
  await tx
    .update(reviewsTable)
    .set({
      publicationConsentAt: sql`coalesce(${reviewsTable.publicationConsentAt}, clock_timestamp())`,
      publicationConsentVersion: reviewConsentVersion,
      publicationConsentDocumentId: publicationDocument.id,
      publicationConsent: sql`jsonb_build_object(
        'author', ${JSON.stringify(standardReviewPublication)}::jsonb
          || jsonb_build_object('fullName', ${fullName}, 'email', ${demoReviewEmail}::text)
      )`,
    })
    .where(
      and(
        eq(reviewsTable.isExample, true),
        isNull(reviewsTable.publicationConsent),
        isNull(reviewsTable.publicationRevokedAt),
        sql`${reviewsTable.name} ~ '[^[:space:]]'`
      )
    );

  await tx
    .update(reviewsTable)
    .set({
      publicationConsent: sql`jsonb_set(
        ${reviewsTable.publicationConsent}, '{author,fullName}', to_jsonb(${fullName})
      )`,
    })
    .where(
      and(
        eq(reviewsTable.isExample, true),
        sql`${reviewsTable.publicationConsent}->'author'->>'email' = ${demoReviewEmail}`,
        sql`${reviewsTable.publicationConsent}->'author'->>'fullName' = ${reviewsTable.name}`,
        sql`${reviewsTable.name} <> ${fullName}`
      )
    );
  return { invitation, paginationAdded };
}

async function seedInitialDemo(tx: DbClient, password: string) {
  const now = new Date();
  const consent = await new ConsentDocumentRepository(tx).findCurrent();
  const privacy = await new PrivacyDocumentRepository(tx).findCurrent();
  const reviewPublication = await new LegalDocumentRepository(
    tx,
    'review-publication'
  ).findCurrent();
  if (!consent || !privacy || !reviewPublication)
    throw new Error('Не найдены действующие документы.');

  const roles = new Map(
    (await tx.select().from(rolesTable)).map(({ name, id }) => [name, id])
  );
  const topics = new Map(
    (await tx.select().from(requestTopicsTable)).map(({ code, id }) => [
      code,
      id,
    ])
  );
  const [existingAccount] = await tx
    .select({ email: usersTable.email })
    .from(usersTable)
    .where(
      inArray(
        sql`lower(${usersTable.email})`,
        demoAccounts.map(({ email }) => email)
      )
    );
  if (existingAccount) {
    throw new Error(`Демоадрес уже используется: ${existingAccount.email}.`);
  }

  const accounts = [];
  for (const { role, ...account } of demoAccounts) {
    const roleId = roles.get(role);
    if (!roleId) throw new Error(`Не найдена роль ${role}.`);
    const [created] = await tx
      .insert(usersTable)
      .values({
        ...account,
        roleId,
        passwordHash: await hashPassword(password),
        emailVerifiedAt: now,
        consentDocumentId: consent.id,
      })
      .onConflictDoNothing()
      .returning({
        id: usersTable.id,
        name: usersTable.name,
        phone: usersTable.phone,
      });
    if (!created)
      throw new Error(`Демоадрес уже используется: ${account.email}.`);
    accounts.push(created);
  }
  const [admin, manager, client, client2] = accounts;

  const products = await tx
    .select({ id: productsTable.id, slug: productsTable.slug })
    .from(productsTable)
    .where(
      inArray(productsTable.slug, [PRODUCT_SLUGS.tanos3, PRODUCT_SLUGS.tanos5])
    );
  const tanos3Id = products.find(
    ({ slug }) => slug === PRODUCT_SLUGS.tanos3
  )?.id;
  const tanos5Id = products.find(
    ({ slug }) => slug === PRODUCT_SLUGS.tanos5
  )?.id;
  if (!tanos3Id || !tanos5Id)
    throw new Error('В каталоге отсутствует ТАНОС 3 или ТАНОС 5.');

  await seedDemoProductDraft(tx, admin.id, tanos3Id);
  const guestRequestId = await seedDemoRequests(tx, {
    now,
    topics,
    consentId: consent.id,
    tanos3Id,
    tanos5Id,
    managerId: manager.id,
    client,
    client2,
  });
  await seedDemoDocuments(
    tx,
    admin.id,
    consent.text,
    privacy.text,
    reviewPublication.text
  );
  const invitation = await reviewRepository.createForCompletedRequest(
    tx,
    guestRequestId,
    0
  );
  if (!invitation)
    throw new Error('Не удалось создать приглашение для отзыва.');
  return invitation.token;
}
