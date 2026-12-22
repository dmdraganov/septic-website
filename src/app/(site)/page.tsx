import { HomeHero } from './_home/HomeHero';
import { ProductsSection } from '@/modules/products/presentation/ui/widgets/ProductsSection';
import { FinalCta } from '@/modules/requests/presentation/ui/widgets/FinalCta';
import { ReviewsSection } from '@/modules/reviews/presentation/widgets/ReviewsSection';
import { ServicesSection } from '@/modules/services/presentation/widgets/ServicesSection';
import { FaqSection } from '@/app/(site)/_home/FaqSection';
import { StepsSection } from '@/shared/presentation/widgets/StepsSection';
import { publicPageMetadata } from '@/shared/config/public-page-metadata';
import { getSiteOrigin } from '@/shared/config/site-origin';
import { JsonLd } from '@/shared/presentation/structured-data/JsonLd';
import { siteStructuredData } from '@/shared/presentation/structured-data/site';
import { readPublicCatalogHref } from '@/modules/products/presentation/public-catalog-data';

export const dynamic = 'force-dynamic';

export const metadata = publicPageMetadata('/', {
  title: {
    absolute: 'Септики для дома и дачи в Москве и области — Новый горизонт',
  },
  description:
    'Подберите септик для частного дома или дачи в Москве и Московской области. Сравните модели по числу пользователей, способу отвода воды и цене.',
});

export default async function Home() {
  const origin = getSiteOrigin();

  return (
    <>
      {origin && <JsonLd nodes={siteStructuredData(origin)} />}
      <HomeHero catalogHref={await readPublicCatalogHref()} />
      <ProductsSection />
      <ServicesSection />
      <StepsSection />
      <ReviewsSection />
      <FaqSection />
      <FinalCta />
    </>
  );
}
