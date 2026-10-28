import type { Metadata } from 'next';
import { FinalCta } from '@/modules/requests/presentation/ui/widgets/FinalCta';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';
import { CompanyContacts } from '@/shared/presentation/widgets/company/CompanyContacts';
import { CompanyIntro } from '@/shared/presentation/widgets/company/CompanyIntro';
import { ProductionPrinciples } from '@/shared/presentation/widgets/company/ProductionPrinciples';

export const metadata: Metadata = { title: 'О компании' };

export default function About() {
  return (
    <>
      <PageTitle
        title="О компании"
        intro="Производим, устанавливаем и обслуживаем септики для загородных домов в Москве и Московской области."
      />
      <CompanyIntro />
      <ProductionPrinciples />
      <CompanyContacts />
      <FinalCta />
    </>
  );
}
