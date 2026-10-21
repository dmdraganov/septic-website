import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Layout } from '@/modules/site/components/Layout';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Септима — септики для загородного дома',
    template: '%s — Септима',
  },
  description:
    'Производство, монтаж и обслуживание септиков в Москве и Московской области. Подбор оборудования для вашего дома и участка.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" data-scroll-behavior="smooth">
      <body>
        <Layout>{children}</Layout>
      </body>
    </html>
  );
}
