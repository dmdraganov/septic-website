import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductAssistantButton } from '@/modules/products/presentation/ui/widgets/ProductAssistantButton';
import { ProductCharacteristics } from '@/modules/products/presentation/ui/widgets/ProductCharacteristics';
import { ProductDescription } from '@/modules/products/presentation/ui/widgets/ProductDescription';
import { ProductGallery } from '@/modules/products/presentation/ui/widgets/ProductGallery';
import { ProductNavigation } from '@/modules/products/presentation/ui/widgets/ProductNavigation';
import { ProductOverview } from '@/modules/products/presentation/ui/widgets/ProductOverview';
import { FinalCta } from '@/modules/requests/presentation/ui/widgets/FinalCta';
import { ReviewsSection } from '@/modules/reviews/presentation/widgets/ReviewsSection';
import { cache, Fragment, Suspense } from 'react';
import { productCatalogController } from '@/modules/products/presentation/controllers/catalog.controller';

type Props = { params: Promise<{ slug: string }> };

const getProduct = cache((slug: string) =>
  productCatalogController.getProduct(slug)
);

export async function generateStaticParams() {
  const products = await productCatalogController.getAllProducts();
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  return {
    title: product?.name ?? 'Модель не найдена',
    description: product?.description,
  };
}

export default async function Product({ params }: Props) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  return (
    <Fragment key={slug}>
      <div className="product-page container">
        <ProductNavigation name={product.name} />
        <div className="product-detail-grid">
          <ProductGallery name={product.name} images={product.images} />
          <ProductOverview product={product} />
          <ProductAssistantButton product={product} />
        </div>
        <ProductCharacteristics product={product} />
        <ProductDescription description={product.description} />
      </div>
      <Suspense>
        <ReviewsSection productSlug={product.slug} />
      </Suspense>
      <FinalCta />
    </Fragment>
  );
}
