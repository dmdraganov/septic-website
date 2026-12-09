import { eq, inArray } from 'drizzle-orm';
import { hashPassword } from '@/modules/auth/infra/password';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { createProductSchema } from '@/modules/products/infra/models/product';
import { REQUEST_TOPICS as topic } from '@/modules/requests/domain/request-topic';
import { addDays } from '@/modules/service-account/domain/office-date';
import { moscowDate } from '@/modules/service-account/domain/service-account';
import type { DbClient } from '@/shared/infra/db/db';
import { officeAudit } from '@/shared/infra/db/office-operation';
import {
  equipmentTable,
  manualContactsTable,
  productDraftsTable,
  productsTable,
  remindersTable,
  requestsTable,
  requestTopicsTable,
  reviewsTable,
  rolesTable,
  usersTable,
  visitsTable,
} from '@/shared/infra/db/schema';
import { PRODUCTS, PRODUCT_SLUGS } from '../data/products';
import type { WriteSeedImage } from '../seed-images';
import { createSeedRequestWriter } from '../seed-request';

const examples = [
  {
    name: 'Ольга',
    locality: 'Истра',
    productSlug: PRODUCT_SLUGS.tanos3,
    source: 'site',
    avatar: 'olga.webp',
    review: 'Подсказали, как подготовить участок к монтажу.',
  },
  {
    name: 'Александр',
    locality: 'Клин',
    productSlug: PRODUCT_SLUGS.tanos5,
    source: 'phone',
    avatar: 'alexander.webp',
    review: 'Объяснили, какой объём нужен для постоянного проживания.',
  },
] as const;

const demoCases = Array.from({ length: 36 }, (_, index) => {
  const number = String(index + 1).padStart(3, '0');
  return {
    ...examples[index % examples.length],
    index,
    number,
    email: `client-${number}@septima-demo.test`,
    phone: `+7 (000) 000-1${number[0]}-${number.slice(1)}`,
    address: `Демонстрационная улица, ${100 + index}`,
    submissionId: `ffc7af2b-a8b5-48ed-81df-9d9cfed04${number}`,
  };
});

export async function seedDemoPagination(
  tx: DbClient,
  password: string,
  managerEmail: string,
  writeImage: WriteSeedImage
) {
  const catalogAdded = await seedCatalogDrafts(tx);
  const seeded = await tx
    .select({ id: requestsTable.publicSubmissionId })
    .from(requestsTable)
    .where(
      inArray(
        requestsTable.publicSubmissionId,
        demoCases.map(({ submissionId }) => submissionId)
      )
    );
  const seededIds = new Set(seeded.map(({ id }) => id));
  const pending = demoCases.filter(
    ({ submissionId }) => !seededIds.has(submissionId)
  );
  if (!pending.length) return catalogAdded;

  const consent = await new ConsentDocumentRepository(tx).findCurrent();
  const [manager] = await tx
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, managerEmail));
  const [clientRole] = await tx
    .select({ id: rolesTable.id })
    .from(rolesTable)
    .where(eq(rolesTable.name, 'user'));
  if (!consent || !manager || !clientRole)
    throw new Error(
      'Для демопагинации нужны согласие, менеджер и роль клиента.'
    );

  const topics = await tx.select().from(requestTopicsTable);
  const products = await tx
    .select({
      slug: productsTable.slug,
      id: productsTable.id,
      price: productsTable.price,
    })
    .from(productsTable)
    .where(
      inArray(
        productsTable.slug,
        examples.map(({ productSlug }) => productSlug)
      )
    );
  const productBySlug = new Map(
    products.map((product) => [product.slug, product])
  );
  const request = createSeedRequestWriter(tx, {
    topics: new Map(topics.map(({ code, id }) => [code, id])),
    consentId: consent.id,
    managerId: manager.id,
    textPrefix: 'Демо · ',
  });
  const now = new Date();
  const today = moscowDate(now);
  const day = (offset: number) => addDays(today, offset);
  const at = (offset: number) => new Date(`${day(offset)}T12:00:00+03:00`);

  for (const example of pending) {
    const { index, number, email, phone, locality, address, submissionId } =
      example;
    const product = productBySlug.get(example.productSlug);
    if (!product)
      throw new Error(`В каталоге отсутствует ${example.productSlug}.`);
    const name = `${example.name} (демо ${number})`;
    const [client] = await tx
      .insert(usersTable)
      .values({
        name,
        phone,
        email,
        passwordHash: await hashPassword(password),
        roleId: clientRole.id,
        consentDocumentId: consent.id,
        createdAt: at(-150 - index),
        emailVerifiedAt: at(-150 - index),
      })
      .onConflictDoNothing()
      .returning({ id: usersTable.id });
    if (!client) throw new Error(`Демоадрес уже используется: ${email}.`);

    const contact = { id: client.id, name, phone };
    const object = { locality, address, productId: product.id };
    const assigneeId = manager.id;
    const installedOn = day(-100 - index);
    const closedAt = at(-100 - index);
    const purchase = await request(
      topic.purchase,
      contact,
      'Покупка септика для загородного дома',
      at(-110 - index),
      {
        ...object,
        publicSubmissionId: submissionId,
        assigneeId,
        status: 'completed',
        closedAt,
        performedOn: installedOn,
        outcome: 'Оборудование установлено, клиенту передана инструкция.',
        estimateEquipment: product.price,
      }
    );
    const [equipment] = await tx
      .insert(equipmentTable)
      .values({
        ...object,
        userId: client.id,
        purchaseRequestId: purchase.id,
        serialNumber: `DEMO-PAGE-${number}`,
        installedOn,
        nextServiceOn: day(2 + index),
        createdAt: closedAt,
      })
      .returning({ id: equipmentTable.id });
    await tx
      .update(requestsTable)
      .set({ equipmentId: equipment.id, updatedAt: closedAt })
      .where(eq(requestsTable.id, purchase.id));

    const startsAt = at(2 + index);
    const scheduledAt = at(-5 - index);
    const service = await request(
      topic.maintenance,
      contact,
      'Плановое обслуживание: уточнить длительность выезда',
      at(-6 - index),
      {
        ...object,
        source: example.source,
        assigneeId,
        equipmentId: equipment.id,
        status: 'scheduled',
        updatedAt: scheduledAt,
        scheduledAt: startsAt,
      }
    );
    const [visit] = await tx
      .insert(visitsTable)
      .values({
        requestId: service.id,
        startsAt,
        address,
        contact: `${name}, ${phone}`,
        createdAt: scheduledAt,
      })
      .returning();
    const visitEvent = {
      requestId: service.id,
      visitId: visit.id,
      visitVersion: visit.version,
    };
    await tx.insert(manualContactsTable).values({
      ...visitEvent,
      reason: 'Демо · согласовать длительность выезда с клиентом',
      createdAt: scheduledAt,
    });
    await tx.insert(remindersTable).values({
      ...visitEvent,
      userId: client.id,
      kind: 'visit_scheduled',
      channel: 'account',
      eventAt: startsAt,
      availableAt: scheduledAt,
      sentAt: scheduledAt,
    });
    await officeAudit(tx, assigneeId, 'scheduleVisit', visit.id, {
      from: null,
      to: visit,
    });
    await tx.insert(reviewsTable).values({
      userId: client.id,
      name,
      requestId: purchase.id,
      consentDocumentId: consent.id,
      avatarPath: await writeImage('reviews', example.avatar),
      text: `Демо · ${example.review}`,
      isExample: true,
      createdAt: at(-99 - index),
    });
  }
  return true;
}

async function seedCatalogDrafts(tx: DbClient) {
  const drafts = demoCases.map(({ index, number }) => {
    const template = PRODUCTS[index % PRODUCTS.length];
    return createProductSchema.parse({
      ...template,
      slug: `demo-catalog-${number}`,
      name: `Демо ${number} · ${template.name}`,
      summary: 'Демонстрационный черновик карточки',
    });
  });
  const existing = await tx
    .select({ slug: productsTable.slug })
    .from(productsTable)
    .where(
      inArray(
        productsTable.slug,
        drafts.map(({ slug }) => slug)
      )
    );
  const seededSlugs = new Set(existing.map(({ slug }) => slug));
  const data = drafts.filter(({ slug }) => !seededSlugs.has(slug));
  if (!data.length) return false;

  const products = await tx
    .insert(productsTable)
    .values(data.map((draft) => ({ ...draft, publishedAt: null })))
    .onConflictDoNothing({ target: productsTable.slug })
    .returning({ id: productsTable.id, slug: productsTable.slug });
  if (!products.length) return false;
  const draftBySlug = new Map(data.map((draft) => [draft.slug, draft]));
  await tx.insert(productDraftsTable).values(
    products.map(({ id, slug }) => ({
      productId: id,
      data: draftBySlug.get(slug)!,
      images: [],
    }))
  );
  return true;
}
