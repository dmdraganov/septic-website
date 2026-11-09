import { productCatalogRepository } from '../../infra/product-catalog.repo';
import type { ProductFilters } from '../../infra/product-query';

type SuitableProductFilters = Pick<
  ProductFilters,
  'dischargeType' | 'maxPrice' | 'minPeakFlowL'
> & {
  users: number;
  minPerformanceM3PerDay: number;
};

export async function findSuitableProduct(filters: SuitableProductFilters) {
  const [product] = await productCatalogRepository.findAll({
    filters,
    sort: { field: 'price', direction: 'asc' },
    pagination: { limit: 1, offset: 0 },
  });
  return product;
}
