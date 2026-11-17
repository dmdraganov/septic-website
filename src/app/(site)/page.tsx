import './_home/hero.css';
import './_home/faq.css';
import { HomeHero } from './_home/HomeHero';
import { ProductsSection } from '@/modules/products/presentation/ui/widgets/ProductsSection';
import { FinalCta } from '@/modules/requests/presentation/ui/widgets/FinalCta';
import { ReviewsSection } from '@/modules/reviews/presentation/widgets/ReviewsSection';
import { ServicesSection } from '@/modules/services/presentation/widgets/ServicesSection';
import { FaqSection } from '@/app/(site)/_home/FaqSection';
import { StepsSection } from '@/shared/presentation/widgets/StepsSection';
import { Suspense } from 'react';

export default function Home() {
  return (
    <>
      <HomeHero />
      <Suspense>
        <ProductsSection />
      </Suspense>
      <ServicesSection />
      <StepsSection />
      <Suspense>
        <ReviewsSection />
      </Suspense>
      <FaqSection />
      <FinalCta />
    </>
  );
}
