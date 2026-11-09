import type { UpdateProductDto } from '../../infra/models/product';
import { productManagementRepository } from '../../infra/product-management.repo';

export function updateProduct(id: number, input: UpdateProductDto) {
  return productManagementRepository.update(id, input);
}
