import { defineRelationsPart } from 'drizzle-orm';
import { productImagesTable, productsTable } from '../schema';

export const productsRelations = defineRelationsPart(
  {
    products: productsTable,
    productImages: productImagesTable,
  },
  (r) => ({
    products: {
      images: r.many.productImages(),
    },
    productImages: {
      product: r.one.products({
        from: r.productImages.productId,
        to: r.products.id,
      }),
    },
  })
);
