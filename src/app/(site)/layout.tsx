import type { ReactNode } from 'react';
import { SiteShell } from './_shell/SiteShell';
import './_shell/header.css';
import './_shell/footer.css';

export default function PublicSiteLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <SiteShell>{children}</SiteShell>;
}
