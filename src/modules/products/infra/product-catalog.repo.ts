import { db } from '@/shared/infra/db/db';

export class AdminProductRepository {
  async findBySlug(slug: string) {
    return db.query.products.findFirst({
      with: {
        images: true,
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
