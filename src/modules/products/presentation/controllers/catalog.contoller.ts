import { getAllProducts } from '../../application/catalog/get-all-products';
import { getProduct } from '../../application/catalog/get-product';
import { slugSchema } from '../../infra/models/slug';
import type { FindProductOptions } from '../../infra/product-query';

class ProductCatalogController {
  async getProduct(slug: string) {
    const validatedSlug = slugSchema.parse(slug);
    return getProduct(validatedSlug);
  }

  async getAllProducts(options?: FindProductOptions) {
    return getAllProducts(options);
  }
}

export const productCatalogController = new ProductCatalogController();
