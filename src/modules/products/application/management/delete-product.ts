import { productManagementRepository } from '../../infra/product-management.repo';

export function deleteProduct(id: number) {
  return productManagementRepository.delete(id);
}
