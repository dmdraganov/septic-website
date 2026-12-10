import { eq, inArray } from 'drizzle-orm';
import { hashPassword } from '@/modules/auth/infra/password';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { REQUEST_TOPICS as topic } from '@/modules/requests/domain/request-topic';
import { addDays } from '@/modules/service-account/domain/office-date';
import { moscowDate } from '@/modules/service-account/domain/service-account';
import type { DbClient } from '@/shared/infra/db/db';
import { officeAudit } from '@/shared/infra/db/office-operation';
import {
  equipmentTable,
  manualContactsTable,
  productsTable,
  remindersTable,
  requestsTable,
  requestTopicsTable,
  reviewsTable,
  rolesTable,
  usersTable,
  visitsTable,
} from '@/shared/infra/db/schema';
import { PRODUCT_SLUGS } from '../data/products';
import type { WriteSeedImage } from '../seed-images';
import { createSeedRequestWriter } from '../seed-request';
import { seedCatalogDrafts, seedPublicCatalog } from './catalog';

const examples = [
  {
    name: 'Ольга Крылова',
    locality: 'Истра',
    street: 'Полевая улица',
    productSlug: PRODUCT_SLUGS.tanos3,
    source: 'site',
    avatar: 'olga.webp',
    purchase:
      'На даче живём с мая по сентябрь. Нужен септик для троих и монтаж до начала сезона.',
    service:
      'Станция всю зиму была отключена. Хотим проверить компрессор и почистить фильтр.',
    review:
      'Перед монтажом предупредили, что нужно освободить проезд. За день всё установили и показали, как запустить станцию.',
  },
  {
    name: 'Александр Беляев',
    locality: 'Клин',
    street: 'Лесная улица',
    productSlug: PRODUCT_SLUGS.tanos5,
    source: 'phone',
    avatar: 'alexander.webp',
    purchase:
      'Переезжаем в дом на постоянное проживание. Нужна станция на пятерых с установкой под ключ.',
    service:
      'Станция работает штатно. Прошу провести плановое обслуживание и проверить уровень осадка.',
    review:
      'В смете отдельно указали станцию, доставку и земляные работы. После монтажа итоговая сумма совпала со сметой.',
  },
  {
    name: 'Марина Волкова',
    locality: 'Руза',
    street: 'Садовая улица',
    productSlug: PRODUCT_SLUGS.tanos8,
    source: 'messenger',
    avatar: 'marina.webp',
    purchase:
      'В доме две ванные, а летом приезжают гости. Нужна станция с запасом и насосом для отвода воды.',
    service:
      'Просьба проверить поплавок насоса: сброс воды стал срабатывать реже.',
    review:
      'На участке не хватало уклона, поэтому поставили модель с насосом. Место сброса согласовали до начала земляных работ.',
  },
  {
    name: 'Дмитрий Орлов',
    locality: 'Дедовск',
    street: 'Берёзовая улица',
    productSlug: PRODUCT_SLUGS.tanos5,
    source: 'site',
    avatar: 'dmitry.webp',
    purchase:
      'Меняем старый накопитель. Подводящая труба уже проложена, нужно проверить её глубину перед заказом.',
    service:
      'Нужно очистить камеры и проверить аэрацию. В будни могу открыть ворота после обеда.',
    review:
      'На замере нашли старую трубу и предложили сохранить её. Двор после работ привели в порядок.',
  },
] as const;

const demoCases = Array.from({ length: 36 }, (_, index) => {
  const number = String(index + 1).padStart(3, '0');
  const example = examples[index % examples.length];
  return {
    ...example,
    index,
    number,
    email: `client-${number}@septima.test`,
    phone: `+7 (000) 000-1${number[0]}-${number.slice(1)}`,
    address: `${example.street}, ${8 + 3 * Math.floor(index / examples.length)}`,
    submissionId: `ffc7af2b-a8b5-48ed-81df-9d9cfed04${number}`,
  };
});

export async function seedDemoPagination(
  tx: DbClient,
  password: string,
  managerEmail: string,
  writeImage: WriteSeedImage
) {
  const productsAdded = await seedPublicCatalog(tx, writeImage);
  const draftsAdded = await seedCatalogDrafts(tx);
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
  if (!pending.length) return productsAdded || draftsAdded;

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
  });
  const now = new Date();
  const today = moscowDate(now);
  const day = (offset: number) => addDays(today, offset);
  const at = (offset: number) => new Date(`${day(offset)}T12:00:00+03:00`);

  for (const example of pending) {
    const {
      index,
      number,
      name,
      email,
      phone,
      locality,
      address,
      submissionId,
    } = example;
    const product = productBySlug.get(example.productSlug);
    if (!product)
      throw new Error(`В каталоге отсутствует ${example.productSlug}.`);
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
      example.purchase,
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
        serialNumber: `TN-${product.slug.slice('tanos-'.length)}-24${number}`,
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
      example.service,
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
      reason: 'Подтвердить время визита и уточнить, как попасть на участок',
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
      text: example.review,
      isExample: true,
      createdAt: at(-99 - index),
    });
  }
  return true;
}
