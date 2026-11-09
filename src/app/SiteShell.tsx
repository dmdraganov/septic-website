'use client';

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AssistantChatProvider } from '@/modules/ai/presentation/assistant-chat';
import { RequestProvider } from '@/modules/requests/presentation/ui/providers/RequestProvider';
import { useOpenRequest } from '@/modules/requests/presentation/ui/hooks/useRequest';
import { Layout } from '@/shared/presentation/layouts/Layout';
import type { RequestTopic } from '@/modules/requests/infra/models/request-topic';

function SiteLayout({
  children,
  signedIn,
}: {
  children: ReactNode;
  signedIn: boolean;
}) {
  const openRequest = useOpenRequest();
  return (
    <Layout onRequest={() => openRequest()} signedIn={signedIn}>
      {children}
    </Layout>
  );
}

export function SiteShell({
  children,
  requestTopics,
  signedIn,
}: {
  children: ReactNode;
  requestTopics: RequestTopic[];
  signedIn: boolean;
}) {
  const pathname = usePathname() ?? '/';
  const invitation = pathname.startsWith('/reviews/invite/');

  return (
    <RequestProvider topics={requestTopics}>
      <AssistantChatProvider key={invitation ? 'invitation' : 'site'}>
        <SiteLayout signedIn={signedIn}>{children}</SiteLayout>
      </AssistantChatProvider>
    </RequestProvider>
  );
}
