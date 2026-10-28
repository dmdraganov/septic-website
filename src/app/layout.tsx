import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SiteShell } from './SiteShell';
import { productCatalogController } from '@/modules/products/presentation/controllers/catalog.contoller';
import { CatalogProvider } from '@/modules/products/presentation/ui/providers/CatalogProvider';
import { requestTopicController } from '@/modules/requests/presentation/controllers/request-topic.controller';
import '@/shared/presentation/styles/index.css';
import '@/modules/products/presentation/ui/styles/index.css';
import '@/modules/reviews/presentation/styles/index.css';
import '@/modules/requests/presentation/ui/styles/index.css';
import '@/modules/services/presentation/styles/index.css';

export const metadata: Metadata = {
  title: {
    default: 'Септима — септики для загородного дома',
    template: '%s — Септима',
  },
  description:
    'Производство, монтаж и обслуживание септиков в Москве и Московской области. Подбор оборудования для вашего дома и участка.',
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [products, requestTopics] = await Promise.all([
    productCatalogController.getAllProducts(),
    requestTopicController.getAll(),
  ]);
  return (
    <html lang="ru" data-scroll-behavior="smooth">
      <body>
        <CatalogProvider products={products}>
          <SiteShell requestTopics={requestTopics}>{children}</SiteShell>
        </CatalogProvider>
      </body>
    </html>
  );
}
