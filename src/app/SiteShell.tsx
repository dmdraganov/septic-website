'use client';

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AssistantChatProvider } from '@/modules/ai/presentation/assistant-chat';
import { EnquiryProvider } from '@/modules/requests/presentation/providers/EnquiryProvider';
import { useEnquiry } from '@/modules/requests/presentation/hooks/useEnquiry';
import { Layout } from '@/shared/presentation/layouts/Layout';

function SiteLayout({ children }: { children: ReactNode }) {
  const { openEnquiry } = useEnquiry();
  return <Layout onEnquiry={() => openEnquiry()}>{children}</Layout>;
}

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const invitation = pathname.startsWith('/reviews/invite/');

  return (
    <EnquiryProvider>
      <AssistantChatProvider key={invitation ? 'invitation' : 'site'}>
        <SiteLayout>{children}</SiteLayout>
      </AssistantChatProvider>
    </EnquiryProvider>
  );
}
