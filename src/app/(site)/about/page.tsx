import './about.css';
import type { Metadata } from 'next';
import { FinalCta } from '@/modules/requests/presentation/ui/widgets/FinalCta';
import { PageTitle } from '@/shared/presentation/widgets/PageTitle';
import { CompanyContacts } from '@/app/(site)/about/_components/CompanyContacts';
import { CompanyIntro } from '@/app/(site)/about/_components/CompanyIntro';
import { ProductionPrinciples } from '@/app/(site)/about/_components/ProductionPrinciples';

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
