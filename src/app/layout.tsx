import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SiteShell } from './SiteShell';
import { AuthError } from '@/modules/auth/domain/auth-error';
import { getSessionUser } from '@/modules/auth/presentation/session';
import { productCatalogController } from '@/modules/products/presentation/controllers/catalog.contoller';
import { CatalogProvider } from '@/modules/products/presentation/ui/providers/CatalogProvider';
import { requestTopicController } from '@/modules/requests/presentation/controllers/request-topic.controller';
import { formatPhoneInput } from '@/shared/presentation/lib/phone-input';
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
  const [products, requestTopics, user] = await Promise.all([
    productCatalogController.getAllProducts(),
    requestTopicController.getAll(),
    getSessionUser().catch((error: unknown) => {
      if (
        error instanceof AuthError &&
        error.code === 'session_store_unavailable'
      ) {
        return null;
      }
      throw error;
    }),
  ]);
  return (
    <html lang="ru" data-scroll-behavior="smooth">
      <body>
        <CatalogProvider products={products}>
          <SiteShell
            requestTopics={requestTopics}
            requestContact={
              user
                ? {
                    id: user.id,
                    name: user.name,
                    phone: formatPhoneInput(user.phone),
                  }
                : null
            }
          >
            {children}
          </SiteShell>
        </CatalogProvider>
      </body>
    </html>
  );
}
