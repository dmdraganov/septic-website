import { productManagementRepository } from '../../infra/product-management.repo';
import type { FindManagedProductOptions } from '../../infra/product-query';

export function getManagedProducts(options?: FindManagedProductOptions) {
  return productManagementRepository.findAll(options);
}
