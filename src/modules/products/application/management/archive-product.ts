import { productManagementRepository } from '../../infra/product-management.repo';

export function archiveProduct(id: number) {
  return productManagementRepository.softDelete(id);
}
