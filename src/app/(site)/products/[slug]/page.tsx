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
import { mediaFilename } from '@/shared/domain/media/image';
import { breadcrumbList } from '@/shared/presentation/structured-data/breadcrumbs';
import { JsonLd } from '@/shared/presentation/structured-data/JsonLd';
import {
  catalogReturnHref,
  type CatalogSearchParams,
} from '@/modules/products/domain/public-catalog';
import { readPublicCatalogHref } from '@/modules/products/presentation/public-catalog-data';
import { catalogLabel } from '@/shared/presentation/data/navigation';
import productDetailsStyles from '@/modules/products/presentation/ui/styles/product-details.module.css';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<CatalogSearchParams>;
};

const unavailableTitle = 'Модель сейчас недоступна в каталоге';

const getProduct = cache(async (slug: string) => {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) notFound();
  const result = await productCatalogController.getProduct(parsed.data);
  if (!result) notFound();
  if (slug !== result.slug) permanentRedirect(`/products/${result.slug}`);
  return result;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await getProduct(slug);
  if (result.status === 'archived') {
    return publicPageMetadata(
      `/products/${result.slug}`,
      { title: unavailableTitle, robots: { index: false, follow: true } },
      false
    );
  }
  const { product } = result;
  const photo = product.images.find(({ path }) =>
    mediaFilename('products', path)
  );

  return publicPageMetadata(
    `/products/${product.slug}`,
    {
      title: `Септик «${product.name}», цена и характеристики`,
      description: product.description,
    },
    {
      description:
        product.description?.trim() ||
        `Характеристики и описание модели «${product.name}» от Септимы.`,
      image: photo && {
        path: photo.path.replace(/\.webp$/, '.jpg'),
        alt: photo.alt?.trim() || `Септик «${product.name}»`,
      },
    }
  );
}

export default async function Product({ params, searchParams }: Props) {
  const { slug } = await params;
  const [result, catalogHref, { from }] = await Promise.all([
    getProduct(slug),
    readPublicCatalogHref(),
    searchParams,
  ]);
  const returnHref = catalogReturnHref(from);
  if (result.status === 'archived') {
    return (
      <>
        <div className={`${productDetailsStyles.productPage} container`}>
          <ProductNavigation
            name={result.name}
            catalogHref={catalogHref}
            returnHref={returnHref}
          />
          <h1>{unavailableTitle}</h1>
        </div>
        <FinalCta />
      </>
    );
  }
  const { product } = result;
  const origin = getSiteOrigin();
  const url = origin && new URL(`/products/${product.slug}`, origin);

  return (
    <Fragment key={slug}>
      {url && (
        <JsonLd
          nodes={[
            productStructuredData(url, product),
            breadcrumbList(url, product.name, {
              href: catalogHref,
              label: catalogLabel,
            }),
          ]}
        />
      )}
      <div className={`${productDetailsStyles.productPage} container`}>
        <ProductNavigation
          name={product.name}
          catalogHref={catalogHref}
          returnHref={returnHref}
        />
        <div className={productDetailsStyles.productDetailGrid}>
          <ProductGallery name={product.name} images={product.images} />
          <div className={productDetailsStyles.productPrimary}>
            <ProductOverview product={product} />
            <ProductAssistantButton product={product} />
          </div>
        </div>
        <ProductDescription description={product.description} />
        <ProductCharacteristics product={product} />
      </div>
      <ReviewsSection productSlug={product.slug} productName={product.name} />
      <FinalCta />
    </Fragment>
  );
}
