import { getAllProducts } from '../../application/catalog/get-all-products';
import { getProduct } from '../../application/catalog/get-product';
import { slugSchema } from '../../infra/models/slug';

class ProductCatalogController {
  async getProduct(slug: string) {
    const validatedSlug = slugSchema.parse(slug);
    return getProduct(validatedSlug);
  }

  async getAllProducts() {
    return getAllProducts();
  }
}

export const productCatalogController = new ProductCatalogController();
