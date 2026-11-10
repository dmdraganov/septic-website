import { db } from '@/shared/infra/db/db';
import { desc, sql } from 'drizzle-orm';
import type { Product } from './models/product';
import {
  type FindProductOptions,
  productOrderBy,
  productWhere,
} from './product-query';

export class ProductCatalogRepository {
  async findBySlug(slug: string): Promise<Product | undefined> {
    return db.query.products.findFirst({
      with: {
        images: {
          orderBy: { sortOrder: 'asc', id: 'asc' },
          columns: {
            productId: false,
          },
        },
      },
      where: {
        slug,
        publishedAt: { isNotNull: true },
        deletedAt: {
          isNull: true,
        },
      },
    });
  }

  async findAll({
    filters,
    pagination,
    sort = { field: 'id', direction: 'asc' },
  }: FindProductOptions = {}): Promise<Product[]> {
    return db.query.products.findMany({
      with: {
        images: {
          orderBy: { sortOrder: 'asc', id: 'asc' },
          columns: {
            productId: false,
          },
        },
      },
      where: {
        ...productWhere(filters),
        publishedAt: { isNotNull: true },
        deletedAt: {
          isNull: true,
        },
      },
      orderBy: productOrderBy(sort),
      ...pagination,
    });
  }

  async searchByName(productName: string) {
    return db.query.products.findFirst({
      where: {
        publishedAt: { isNotNull: true },
        deletedAt: { isNull: true },
        RAW: (t) => sql`${t.name} % ${productName}`,
      },
      orderBy: (t) => desc(sql`similarity(${t.name}, ${productName})`),
    });
  }
}

export const productCatalogRepository = new ProductCatalogRepository();
