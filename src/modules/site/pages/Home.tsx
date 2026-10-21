import {
  Hero,
  ProductsSection,
  ServicesSection,
  StepsSection,
  FaqSection,
  FinalCta,
} from '../components/Sections';
import { ReviewsSection } from '../components/Reviews';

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
