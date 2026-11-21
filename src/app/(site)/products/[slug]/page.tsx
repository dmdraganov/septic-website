import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { ProductAssistantButton } from '@/modules/products/presentation/ui/widgets/ProductAssistantButton';
import { ProductCharacteristics } from '@/modules/products/presentation/ui/widgets/ProductCharacteristics';
import { ProductDescription } from '@/modules/products/presentation/ui/widgets/ProductDescription';
import { ProductGallery } from '@/modules/products/presentation/ui/widgets/ProductGallery';
import { ProductNavigation } from '@/modules/products/presentation/ui/widgets/ProductNavigation';
import { ProductOverview } from '@/modules/products/presentation/ui/widgets/ProductOverview';
import { FinalCta } from '@/modules/requests/presentation/ui/widgets/FinalCta';
import { ReviewsSection } from '@/modules/reviews/presentation/widgets/ReviewsSection';
import { cache, Fragment } from 'react';
import { productCatalogController } from '@/modules/products/presentation/controllers/catalog.controller';
import { productStructuredData } from '@/modules/products/presentation/product-structured-data';
import { slugSchema } from '@/modules/products/infra/models/slug';
import { publicPageMetadata } from '@/shared/config/public-page-metadata';
import { getSiteOrigin } from '@/shared/config/site-origin';
import { breadcrumbList } from '@/shared/presentation/structured-data/breadcrumbs';
import { JsonLd } from '@/shared/presentation/structured-data/JsonLd';

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 3600;

const getProduct = cache(async (slug: string) => {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) notFound();
  const product = await productCatalogController.getProduct(parsed.data);
  if (!product) notFound();
  if (slug !== product.slug) permanentRedirect(`/products/${product.slug}`);
  return product;
});

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  return publicPageMetadata(`/products/${product.slug}`, {
    title: product.name,
    description: product.description,
  });
}

export default async function Product({ params }: Props) {
  const { slug } = await params;
  const product = await getProduct(slug);
  const origin = getSiteOrigin();
  const url = origin && new URL(`/products/${product.slug}`, origin);

  return (
    <Fragment key={slug}>
      {url && (
        <JsonLd
          nodes={[
            productStructuredData(url, product),
            breadcrumbList(url, product.name),
          ]}
        />
      )}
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
      <ReviewsSection productSlug={product.slug} productName={product.name} />
      <FinalCta />
    </Fragment>
  );
}
