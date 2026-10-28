'use client';

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AssistantChatProvider } from '@/modules/ai/presentation/assistant-chat';
import { RequestProvider } from '@/modules/requests/presentation/ui/providers/RequestProvider';
import { useRequest } from '@/modules/requests/presentation/ui/hooks/useRequest';
import { Layout } from '@/shared/presentation/layouts/Layout';
import type { RequestTopic } from '@/modules/requests/infra/models/request-topic';

function SiteLayout({ children }: { children: ReactNode }) {
  const { openRequest } = useRequest();
  return <Layout onRequest={() => openRequest()}>{children}</Layout>;
}

export function SiteShell({
  children,
  requestTopics,
}: {
  children: ReactNode;
  requestTopics: RequestTopic[];
}) {
  const pathname = usePathname() ?? '/';
  const invitation = pathname.startsWith('/reviews/invite/');

  return (
    <RequestProvider topics={requestTopics}>
      <AssistantChatProvider key={invitation ? 'invitation' : 'site'}>
        <SiteLayout>{children}</SiteLayout>
      </AssistantChatProvider>
    </RequestProvider>
  );
}
