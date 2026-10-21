import { db } from '@/shared/infra/db/db';
import { desc, sql } from 'drizzle-orm';

export class ProductCatalogRepository {
  async findBySlug(slug: string) {
    return db.query.products.findFirst({
      with: {
        images: {
          columns: {
            productId: false,
          },
        },
      },
      where: {
        slug,
        deletedAt: {
          isNull: true,
        },
      },
    });
  }

  async findAll() {
    return db.query.products.findMany({
      with: {
        images: true,
      },
      where: {
        deletedAt: {
          isNull: true,
        },
      },
    });
  }

  async searchByName(productName: string) {
    return db.query.products.findFirst({
      where: {
        RAW: (t) => sql`${t.name} % ${productName}`,
      },
      orderBy: (t) => desc(sql`similarity(${t.name}, ${productName})`),
    });
  }
}

export const productCatalogRepository = new ProductCatalogRepository();
