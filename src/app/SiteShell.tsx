'use client';

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AssistantChatProvider } from '@/modules/ai/presentation/assistant-chat';
import { RequestProvider } from '@/modules/requests/presentation/providers/RequestProvider';
import { useRequest } from '@/modules/requests/presentation/hooks/useRequest';
import { Layout } from '@/shared/presentation/layouts/Layout';

function SiteLayout({ children }: { children: ReactNode }) {
  const { openRequest } = useRequest();
  return <Layout onRequest={() => openRequest()}>{children}</Layout>;
}

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const invitation = pathname.startsWith('/reviews/invite/');

  return (
    <RequestProvider>
      <AssistantChatProvider key={invitation ? 'invitation' : 'site'}>
        <SiteLayout>{children}</SiteLayout>
      </AssistantChatProvider>
    </RequestProvider>
  );
}
