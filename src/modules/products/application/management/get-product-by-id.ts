import { productManagementRepository } from '../../infra/product-management.repo';

export function getProductById(id: number) {
  return productManagementRepository.findById(id);
}
