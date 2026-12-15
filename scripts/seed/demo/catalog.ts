import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { PRODUCT_DISCHARGE_TYPES } from '@/modules/products/domain/discharge-type';
import { createProductSchema } from '@/modules/products/infra/models/product';
import type { DbClient } from '@/shared/infra/db/db';
import {
  productDraftsTable,
  productImagesTable,
  productsTable,
} from '@/shared/infra/db/schema';
import { PRODUCTS, PRODUCT_SLUGS } from '../data/products';
import {
  isOriginalProductSeedImage,
  type WriteSeedImage,
} from '../seed-images';

const capacities = [4, 6, 7, 9, 10, 12, 14, 16, 18, 20, 24];
const photoAlt = 'Корпус септика ТАНОС';

function demoCover(usersMax: number) {
  if (usersMax <= 6) return 'demo-compact.webp';
  if (usersMax <= 10) return 'demo-standard.webp';
  if (usersMax <= 16) return 'demo-wide.webp';
  return 'demo-extended.webp';
}

const variants = [
  {
    dischargeType: PRODUCT_DISCHARGE_TYPES.gravity,
    name: 'Самотёчный',
    summary: 'Для участков с отводом воды по уклону',
    outlet: 'Очищенная вода отводится самотёком по трубе с уклоном.',
    priceDelta: 0,
  },
  {
    dischargeType: PRODUCT_DISCHARGE_TYPES.forced,
    name: 'Принудительный',
    summary: 'С насосом для отвода очищенной воды',
    outlet:
      'Встроенный насос отводит очищенную воду, если точка сброса выше выходного патрубка.',
    priceDelta: 12000,
  },
] as const;

function catalogTemplate(slug: string) {
  const template = PRODUCTS.find((product) => product.slug === slug);
  if (!template) throw new Error(`В исходном каталоге отсутствует ${slug}.`);
  return template;
}

export async function seedPublicCatalog(
  tx: DbClient,
  writeImage: WriteSeedImage
) {
  const template = catalogTemplate(PRODUCT_SLUGS.tanos5);

  const publishedAt = new Date();
  const models = capacities.flatMap((usersMax) =>
    variants.map(({ dischargeType, name, summary, outlet, priceDelta }) =>
      createProductSchema.parse({
        ...template,
        slug: `tanos-${usersMax}-${dischargeType}`,
        name: `ТАНОС ${usersMax} ${name}`,
        summary,
        description: `Станция рассчитана на объект, где регулярно проживает до ${usersMax} человек. ${outlet} Перед монтажом проверяют глубину подводящей трубы и фактический расход воды.`,
        price: String(72000 + 8000 * usersMax + priceDelta),
        widthMm: 1000 + 50 * usersMax,
        lengthMm: 1000 + 100 * usersMax,
        usersMin: Math.max(1, usersMax - 3),
        usersMax,
        weightKg: 80 + 10 * usersMax,
        performanceM3PerDay: usersMax / 5,
        peakFlowL: 50 * usersMax,
        dischargeType,
        energyConsumptionKwtPerDay: (10 + usersMax) / 10,
      })
    )
  );
  const inserted = await tx
    .insert(productsTable)
    .values(
      models.map((model) => ({ ...model, publishedAt, recommended: false }))
    )
    .onConflictDoNothing({ target: productsTable.slug })
    .returning({ id: productsTable.id, usersMax: productsTable.usersMax });

  const images = [];
  for (const { id, usersMax } of inserted) {
    images.push({
      productId: id,
      path: await writeImage('products', demoCover(usersMax)),
      alt: photoAlt,
      sortOrder: 0,
    });
  }

  const previousCovers = await tx
    .select({
      id: productImagesTable.id,
      path: productImagesTable.path,
      usersMax: productsTable.usersMax,
    })
    .from(productImagesTable)
    .innerJoin(
      productsTable,
      eq(productImagesTable.productId, productsTable.id)
    )
    .where(
      and(
        inArray(
          productsTable.slug,
          models.map(({ slug }) => slug)
        ),
        isNull(productsTable.deletedAt),
        eq(productImagesTable.sortOrder, 0),
        eq(productImagesTable.alt, photoAlt)
      )
    )
    .for('update');
  for (const { id, path, usersMax } of previousCovers) {
    if (!(await isOriginalProductSeedImage(path))) continue;
    await tx
      .update(productImagesTable)
      .set({ path: await writeImage('products', demoCover(usersMax)) })
      .where(eq(productImagesTable.id, id));
  }

  if (images.length) await tx.insert(productImagesTable).values(images);
  return inserted.length > 0;
}

export async function seedCatalogDrafts(tx: DbClient) {
  const legacySummary = 'Демонстрационный черновик карточки';
  const legacyProducts = await tx
    .select({ id: productsTable.id })
    .from(productsTable)
    .where(
      and(
        sql`${productsTable.slug} ~ '^demo-catalog-(00[1-9]|0[12][0-9]|03[0-6])$'`,
        eq(productsTable.summary, legacySummary),
        eq(productsTable.officeRevision, 0),
        isNull(productsTable.publishedAt),
        isNull(productsTable.deletedAt)
      )
    )
    .orderBy(productsTable.id)
    .for('update');
  const removedDrafts = legacyProducts.length
    ? await tx
        .delete(productDraftsTable)
        .where(
          and(
            inArray(
              productDraftsTable.productId,
              legacyProducts.map(({ id }) => id)
            ),
            eq(productDraftsTable.version, 1),
            sql`${productDraftsTable.data}->>'summary' = ${legacySummary}`,
            sql`${productDraftsTable.images} = '[]'::jsonb`
          )
        )
        .returning({ id: productDraftsTable.productId })
    : [];
  if (removedDrafts.length) {
    await tx
      .update(productsTable)
      .set({ deletedAt: new Date(), officeRevision: 2 })
      .where(
        inArray(
          productsTable.id,
          removedDrafts.map(({ id }) => id)
        )
      );
  }

  const drafts = [
    createProductSchema.parse({
      ...catalogTemplate(PRODUCT_SLUGS.tanos5),
      slug: 'tanos-5-long',
      name: 'ТАНОС 5 Лонг',
      summary: 'Для дома с глубоко проложенной канализацией',
      description:
        'Удлинённая горловина позволяет подключить подводящую трубу на глубине до 100 см.',
      price: '127000',
      heightMm: 2600,
      depthInflowCm: 100,
      weightKg: 150,
    }),
    createProductSchema.parse({
      ...catalogTemplate(PRODUCT_SLUGS.tanos3),
      slug: 'tanos-3-pr',
      name: 'ТАНОС 3 ПР',
      summary: 'Компактная станция с насосом для отвода очищенной воды',
      description:
        'Модель для дачи или небольшого дома. Насос подаёт очищенную воду в точку отвода, когда самотёк невозможен.',
      price: '101000',
      weightKg: 105,
      dischargeType: PRODUCT_DISCHARGE_TYPES.forced,
    }),
  ];
  const products = await tx
    .insert(productsTable)
    .values(
      drafts.map((draft) => ({
        ...draft,
        publishedAt: null,
        recommended: false,
      }))
    )
    .onConflictDoNothing({ target: productsTable.slug })
    .returning({ id: productsTable.id, slug: productsTable.slug });
  if (products.length) {
    const draftBySlug = new Map(drafts.map((draft) => [draft.slug, draft]));
    await tx.insert(productDraftsTable).values(
      products.map(({ id, slug }) => ({
        productId: id,
        data: draftBySlug.get(slug)!,
        images: [],
      }))
    );
  }
  return removedDrafts.length > 0 || products.length > 0;
}
