import { db } from '@/shared/infra/db/db';

export class AdminProductRepository {
  findBySlug(slug: string) {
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

  findAll() {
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
