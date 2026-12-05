import type { ReactNode } from 'react';
import { SiteShell } from './_shell/SiteShell';

export default function PublicSiteLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <SiteShell>{children}</SiteShell>;
}
