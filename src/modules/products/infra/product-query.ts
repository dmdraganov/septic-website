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
};

type ProductQueryOptions = DbQueryOptions<
  ProductFilters,
  'id' | 'name' | 'price' | 'performanceM3PerDay' | 'createdAt' | 'updatedAt'
>;

export type FindProductOptions = Omit<ProductQueryOptions, 'pagination'> & {
  pagination?: ProductQueryOptions['pagination'];
};

export type FindManagedProductOptions = FindProductOptions & {
  filters?: ProductFilters & { status?: 'active' | 'archived' };
};

export function productWhere(filters: ProductFilters = {}) {
  const {
    name,
    dischargeType,
    users,
    minPrice,
    maxPrice,
    minPerformanceM3PerDay,
    minPeakFlowL,
  } = filters;
  const search = name?.trim().replace(/[\\%_]/g, '\\$&');
  const price = {
    ...(minPrice !== undefined && { gte: minPrice }),
    ...(maxPrice !== undefined && { lte: maxPrice }),
  };

  return {
    ...(search && { name: { ilike: `%${search}%` } }),
    ...(dischargeType !== undefined && { dischargeType }),
    ...(users !== undefined && {
      usersMin: { lte: users },
      usersMax: { gte: users },
    }),
    ...((minPrice !== undefined || maxPrice !== undefined) && { price }),
    ...(minPerformanceM3PerDay !== undefined && {
      performanceM3PerDay: { gte: minPerformanceM3PerDay },
    }),
    ...(minPeakFlowL !== undefined && { peakFlowL: { gte: minPeakFlowL } }),
  };
}

export function productOrderBy(sort: NonNullable<FindProductOptions['sort']>) {
  return { [sort.field]: sort.direction, id: sort.direction };
}
