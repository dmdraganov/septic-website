import type { Product } from '@/modules/products/infra/models/product';
import { FinalCta } from '@/modules/requests/presentation/ui/widgets/FinalCta';
import { ReviewsSection } from '@/modules/reviews/presentation/widgets/ReviewsSection';
import productDetailsStyles from '../styles/product-details.module.css';
import { ProductAssistantButton } from './ProductAssistantButton';
import { ProductCharacteristics } from './ProductCharacteristics';
import { ProductDescription } from './ProductDescription';
import { ProductGallery } from './ProductGallery';
import { ProductNavigation } from './ProductNavigation';
import { ProductOverview } from './ProductOverview';

export function ProductPageContent({
  product,
  catalogHref,
  returnHref,
  preview = false,
}: {
  product: Omit<Product, 'images'> & {
    images: Pick<Product['images'][number], 'path' | 'alt'>[];
  };
  catalogHref: string;
  returnHref?: string;
  preview?: boolean;
}) {
  return (
    <>
      <div className={`${productDetailsStyles.productPage} container`}>
        <ProductNavigation
          name={product.name}
          catalogHref={catalogHref}
          returnHref={returnHref}
        />
        <div className={productDetailsStyles.productDetailGrid}>
          <ProductGallery name={product.name} images={product.images} />
          <div className={productDetailsStyles.productPrimary}>
            <ProductOverview product={product} preview={preview} />
            <ProductAssistantButton
              product={{
                id: product.id,
                slug: product.slug,
                name: product.name,
              }}
              preview={preview}
            />
          </div>
        </div>
        <ProductDescription description={product.description} />
        <ProductCharacteristics product={product} />
      </div>
      <ReviewsSection productSlug={product.slug} productName={product.name} />
      <FinalCta preview={preview} />
    </>
  );
}
