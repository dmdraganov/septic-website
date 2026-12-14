import type { ReactNode } from 'react';
import { SiteShell } from './_shell/SiteShell';
import { readPublicCatalogHref } from '@/modules/products/presentation/public-catalog-data';

export default async function PublicSiteLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <SiteShell catalogHref={await readPublicCatalogHref()}>
      {children}
    </SiteShell>
  );
}
