import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { HistoryTraversalListener } from '@/shared/presentation/components/forms/HistoryTraversalListener';
import '@/shared/presentation/styles/index.css';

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
        <HistoryTraversalListener />
        {children}
      </body>
    </html>
  );
}
