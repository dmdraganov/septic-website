import type { DbQueryOptions } from '@/shared/infra/db/model/query-options';
import type { ProductDischargeType } from '../domain/discharge-type';

export type ProductFilters = {
  name?: string;
  dischargeType?: ProductDischargeType;
  users?: number;
  minPrice?: string;
  maxPrice?: string;
  minPerformanceM3PerDay?: number;
  minPeakFlowL?: number;
  recommended?: boolean;
};

type ProductQueryOptions = DbQueryOptions<
  ProductFilters,
  'id' | 'name' | 'price' | 'performanceM3PerDay' | 'createdAt' | 'updatedAt'
>;

export type FindProductOptions = Omit<ProductQueryOptions, 'pagination'> & {
  pagination?: ProductQueryOptions['pagination'];
};

export function productWhere(
  product: typeof productsTable,
  filters: ProductFilters = {}
) {
  const {
    name,
    dischargeType,
    users,
    minPrice,
    maxPrice,
    minPerformanceM3PerDay,
    minPeakFlowL,
    recommended,
  } = filters;
  const search = name?.trim().replace(/[\\%_]/g, '\\$&');
  return and(
    search ? ilike(product.name, `%${search}%`) : undefined,
    dischargeType === undefined
      ? undefined
      : eq(product.dischargeType, dischargeType),
    users === undefined ? undefined : lte(product.usersMin, users),
    users === undefined ? undefined : gte(product.usersMax, users),
    minPrice === undefined ? undefined : gte(product.price, minPrice),
    maxPrice === undefined ? undefined : lte(product.price, maxPrice),
    minPerformanceM3PerDay === undefined
      ? undefined
      : gte(product.performanceM3PerDay, minPerformanceM3PerDay),
    minPeakFlowL === undefined
      ? undefined
      : gte(product.peakFlowL, minPeakFlowL),
    recommended === undefined ? undefined : eq(product.recommended, recommended)
  );
}

export function productOrderBy(
  sort: NonNullable<FindProductOptions['sort']>,
  idDirection = sort.direction
) {
  return {
    [sort.field]: sort.direction,
    ...(sort.field !== 'id' && { id: idDirection }),
  };
}
import { and, gte, ilike, lte, eq } from 'drizzle-orm';
import type { productsTable } from '@/shared/infra/db/schema';
