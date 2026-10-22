import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { products } from '@/modules/products/presentation/data/products';
import { ProductAssistantButton } from '@/modules/products/presentation/widgets/ProductAssistantButton';
import { ProductCharacteristics } from '@/modules/products/presentation/widgets/ProductCharacteristics';
import { ProductDescription } from '@/modules/products/presentation/widgets/ProductDescription';
import { ProductGallery } from '@/modules/products/presentation/widgets/ProductGallery';
import { ProductNavigation } from '@/modules/products/presentation/widgets/ProductNavigation';
import { ProductOverview } from '@/modules/products/presentation/widgets/ProductOverview';
import { ProductUnavailableState } from '@/modules/products/presentation/widgets/ProductUnavailableState';
import { FinalCta } from '@/modules/requests/presentation/widgets/FinalCta';
import { ReviewsSection } from '@/modules/reviews/presentation/widgets/ReviewsSection';
import { Fragment } from 'react';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return products.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = products.find((item) => item.slug === slug);
  return {
    title: product?.name ?? 'Модель не найдена',
    description: product?.summary,
  };
}

export default async function Product({ params }: Props) {
  const { slug } = await params;
  const product = products.find((item) => item.slug === slug);
  if (!product) notFound();
  if (!product.visible) return <ProductUnavailableState />;
  return (
    <Fragment key={slug}>
      <div className="product-page container">
        <ProductNavigation name={product.name} />
        <div className="product-detail-grid">
          <ProductGallery name={product.name} />
          <ProductOverview product={product} />
          <ProductAssistantButton product={product} />
        </div>
        <ProductCharacteristics product={product} />
        <ProductDescription description={product.description} />
      </div>
      <ReviewsSection productSlug={product.slug} />
      <FinalCta />
    </Fragment>
  );
}
