import { productManagementRepository } from '../../infra/product-management.repo';

export function restoreProduct(id: number) {
  return productManagementRepository.restore(id);
}
