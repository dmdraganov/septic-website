import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { siteMetadata } from '@/shared/config/public-page-metadata';
import { HistoryTraversalListener } from '@/shared/presentation/components/forms/HistoryTraversalListener';
import '@/shared/presentation/styles/index.css';

export const metadata: Metadata = {
  title: {
    default: siteMetadata.title,
    template: `%s — ${siteMetadata.name}`,
  },
  description: siteMetadata.description,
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
