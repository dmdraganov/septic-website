import { publicPageMetadata } from '@/shared/config/public-page-metadata';
import { getSiteOrigin } from '@/shared/config/site-origin';
import { breadcrumbList } from '@/shared/presentation/structured-data/breadcrumbs';
import { JsonLd } from '@/shared/presentation/structured-data/JsonLd';
import { FinalCta } from '@/modules/requests/presentation/ui/widgets/FinalCta';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';
import { CompanyContacts } from '@/app/(site)/about/_components/CompanyContacts';
import { CompanyIntro } from '@/app/(site)/about/_components/CompanyIntro';
import { ProductionPrinciples } from '@/app/(site)/about/_components/ProductionPrinciples';

const path = '/about';
const title = 'О компании «Новый горизонт»';

export const metadata = publicPageMetadata(path, {
  title: 'Производство септиков для загородных домов',
  description:
    'Как компания «Новый горизонт» производит, устанавливает и обслуживает септики для загородных домов в Москве и Московской области.',
});

export default function About() {
  const origin = getSiteOrigin();

  return (
    <>
      {origin && (
        <JsonLd nodes={[breadcrumbList(new URL(path, origin), title)]} />
      )}
      <PageTitle
        title={title}
        intro="Производим, устанавливаем и обслуживаем септики для загородных домов в Москве и Московской области."
      />
      <CompanyIntro />
      <ProductionPrinciples />
      <CompanyContacts />
      <FinalCta />
    </>
  );
}
