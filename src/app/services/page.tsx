import type { Metadata } from 'next';
import { FinalCta } from '@/modules/requests/presentation/ui/widgets/FinalCta';
import { ServiceDetails } from '@/modules/services/presentation/widgets/ServiceDetails';
import { ServiceNavigation } from '@/modules/services/presentation/widgets/ServiceNavigation';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';
import { StepsSection } from '@/shared/presentation/widgets/StepsSection';

export const metadata: Metadata = { title: 'Монтаж и обслуживание септиков' };

export default function Services() {
  return (
    <>
      <PageTitle
        title="Монтаж и обслуживание септиков"
        intro="Берём на себя установку и помогаем с дальнейшей эксплуатацией. Работаем в Москве и Московской области."
      />
      <ServiceNavigation />
      <ServiceDetails />
      <StepsSection />
      <FinalCta />
    </>
  );
}
