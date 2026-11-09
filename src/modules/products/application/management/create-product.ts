import type { CreateProductDto } from '../../infra/models/product';
import { productManagementRepository } from '../../infra/product-management.repo';

export function createProduct(input: CreateProductDto) {
  return productManagementRepository.create(input);
}
