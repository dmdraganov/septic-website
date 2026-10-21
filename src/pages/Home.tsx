import {
  Hero,
  ProductsSection,
  ServicesSection,
  StepsSection,
  FaqSection,
  FinalCta,
} from '../modules/site/components/Sections';
import { ReviewsSection } from '../modules/site/components/Reviews';

export function Home() {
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
