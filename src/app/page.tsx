import { Hero } from '@/modules/products/presentation/ui/widgets/Hero';
import { ProductsSection } from '@/modules/products/presentation/ui/widgets/ProductsSection';
import { FinalCta } from '@/modules/requests/presentation/ui/widgets/FinalCta';
import { ReviewsSection } from '@/modules/reviews/presentation/widgets/ReviewsSection';
import { ServicesSection } from '@/modules/services/presentation/widgets/ServicesSection';
import { FaqSection } from '@/shared/presentation/widgets/FaqSection';
import { StepsSection } from '@/shared/presentation/widgets/StepsSection';

export default function Home() {
  return (
    <>
      <Hero />
      <ProductsSection />
      <ServicesSection />
      <StepsSection />
      <ReviewsSection />
      <FaqSection />
      <FinalCta />
    </>
  );
}
