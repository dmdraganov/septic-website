import { db, type DbClient } from '@/shared/infra/db/db';
import { productsTable } from '@/shared/infra/db/schema';
import { and, desc, eq, sql } from 'drizzle-orm';
import {
  catalogPageSize,
  type CatalogQuery,
  type PublicCatalogOverview,
} from '../domain/public-catalog';
import type { Product } from './models/product';
import {
  type FindProductOptions,
  type ProductFilters,
  productOrderBy,
  productWhere,
} from './product-query';
import { publicProduct } from './product-visibility';

const byPerformance = {
  field: 'performanceM3PerDay',
  direction: 'asc',
} as const;
const catalogSorts = {
  'price-asc': { field: 'price', direction: 'asc' },
  'price-desc': { field: 'price', direction: 'desc' },
  'name-asc': { field: 'name', direction: 'asc' },
} as const;

const publicWhere =
  (filters?: ProductFilters) => (product: typeof productsTable) =>
    and(publicProduct(product), productWhere(product, filters))!;

class ProductCatalogRepository {
  async findForSubmission(tx: DbClient, id: number) {
    const [product] = await tx
      .select({ id: productsTable.id })
      .from(productsTable)
      .where(and(eq(productsTable.id, id), publicProduct(productsTable)))
      .for('share');
    return product;
  }

  async findBySlug(
    slug: string,
    { includeArchived = false }: { includeArchived?: boolean } = {}
  ): Promise<Product | undefined> {
    return db.query.products.findFirst({
      columns: {
        publishedAt: false,
        officeRevision: false,
        recommended: false,
      },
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
        ...(includeArchived
          ? { publishedAt: { isNotNull: true } }
          : { RAW: publicProduct }),
      },
    });
  }

  findAll(options?: FindProductOptions) {
    return this.findProducts(db, options);
  }

  async readOverview(client: DbClient = db): Promise<PublicCatalogOverview> {
    const [overview] = await client
      .select({
        total: sql<number>`count(*)`.mapWith(Number),
        recommended: sql<number>`
          count(*) filter (where ${productsTable.recommended})
        `.mapWith(Number),
      })
      .from(productsTable)
      .where(publicProduct(productsTable));
    return overview;
  }

  findHomepage() {
    return db.transaction(
      async (tx) => {
        const overview = await this.readOverview(tx);
        const products = overview.recommended
          ? await this.findProducts(tx, {
              filters: { recommended: true },
              sort: byPerformance,
            })
          : [];
        return { products, overview };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' }
    );
  }

  async findPage(query: CatalogQuery) {
    const filters = {
      name: query.q,
      users: query.users === undefined ? undefined : Number(query.users),
      dischargeType: query.discharge,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
    };
    const pageSize = Number(query.pageSize ?? catalogPageSize);
    return db.transaction(
      async (tx) => {
        const total = await tx.$count(
          productsTable,
          publicWhere(filters)(productsTable)
        );
        const page = Math.min(
          Number(query.page ?? 1),
          Math.max(1, Math.ceil(total / pageSize))
        );
        const rows = total
          ? await this.findProducts(
              tx,
              {
                filters,
                pagination: { limit: pageSize, offset: (page - 1) * pageSize },
                sort: query.sort ? catalogSorts[query.sort] : byPerformance,
              },
              'asc'
            )
          : [];
        return { rows, total, page, pageSize };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' }
    );
  }

  private async findProducts(
    client: DbClient,
    {
      filters,
      pagination,
      sort = { field: 'id', direction: 'asc' },
    }: FindProductOptions = {},
    idDirection = sort.direction
  ): Promise<Product[]> {
    return client.query.products.findMany({
      columns: { recommended: false },
      with: {
        images: {
          orderBy: { sortOrder: 'asc', id: 'asc' },
          columns: {
            productId: false,
          },
        },
      },
      where: { RAW: publicWhere(filters) },
      orderBy: productOrderBy(sort, idDirection),
      ...pagination,
    });
  }

  async searchByName(productName: string) {
    return db.query.products.findFirst({
      where: {
        RAW: (t) => sql`${publicProduct(t)} and ${t.name} % ${productName}`,
      },
      orderBy: (t) => desc(sql`similarity(${t.name}, ${productName})`),
    });
  }
}

export const productCatalogRepository = new ProductCatalogRepository();
