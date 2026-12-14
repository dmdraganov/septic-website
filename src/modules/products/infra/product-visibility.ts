import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import {
  productDraftsTable,
  productImagesTable,
  productsTable,
} from '@/shared/infra/db/schema';

export function publicProduct(
  product: Pick<typeof productsTable, 'publishedAt' | 'deletedAt'>
) {
  return sql`(${isNotNull(product.publishedAt)} and ${isNull(product.deletedAt)})`;
}

export async function productImageIsBound(path: string, publicOnly: boolean) {
  const [image] = await db
    .select({ id: productImagesTable.id })
    .from(productImagesTable)
    .innerJoin(
      productsTable,
      eq(productsTable.id, productImagesTable.productId)
    )
    .where(
      and(
        eq(productImagesTable.path, path),
        publicOnly ? publicProduct(productsTable) : undefined
      )
    )
    .limit(1);
  if (image || publicOnly) return Boolean(image);
  const [draft] = await db
    .select({ id: productDraftsTable.productId })
    .from(productDraftsTable)
    .where(
      sql`${productDraftsTable.images} @> ${JSON.stringify([{ path }])}::jsonb`
    )
    .limit(1);
  return Boolean(draft);
}
