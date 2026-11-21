import { publicPageMetadata } from '@/shared/config/public-page-metadata';
import { getSiteOrigin } from '@/shared/config/site-origin';
import { FinalCta } from '@/modules/requests/presentation/ui/widgets/FinalCta';
import { serviceStructuredData } from '@/modules/services/presentation/service-structured-data';
import { ServiceDetails } from '@/modules/services/presentation/widgets/ServiceDetails';
import { ServiceNavigation } from '@/modules/services/presentation/widgets/ServiceNavigation';
import { breadcrumbList } from '@/shared/presentation/structured-data/breadcrumbs';
import { JsonLd } from '@/shared/presentation/structured-data/JsonLd';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';
import { StepsSection } from '@/shared/presentation/widgets/StepsSection';

const path = '/services';
const title = 'Монтаж и обслуживание септиков';

export const metadata = publicPageMetadata(path, {
  title,
  description:
    'Установка и обслуживание септиков Септима в Москве и Московской области. Этапы работ и помощь с эксплуатацией.',
});

export default function Services() {
  const origin = getSiteOrigin();
  const url = origin && new URL(path, origin);

  return (
    <>
      {url && (
        <JsonLd
          nodes={[breadcrumbList(url, title), ...serviceStructuredData(url)]}
        />
      )}
      <PageTitle
        title={title}
        intro="Берём на себя установку и помогаем с дальнейшей эксплуатацией. Работаем в Москве и Московской области."
      />
      <ServiceNavigation />
      <ServiceDetails />
      <StepsSection />
      <FinalCta />
    </>
  );
}
