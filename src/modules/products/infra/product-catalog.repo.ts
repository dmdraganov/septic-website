import { db } from '@/shared/infra/db/db';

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
    db.query.products.findMany({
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
}

export const productCatalogRepository = new ProductCatalogRepository();
