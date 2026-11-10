'use client';

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AssistantChatProvider } from '@/modules/ai/presentation/assistant-chat';
import { RequestProvider } from '@/modules/requests/presentation/ui/providers/RequestProvider';
import type { RequestContact } from '@/modules/requests/presentation/ui/model/request-contact-context';
import { useOpenRequest } from '@/modules/requests/presentation/ui/hooks/useRequest';
import { Layout } from '@/shared/presentation/layouts/Layout';
import type { HeaderProps } from '@/shared/presentation/model/layout';
import type { RequestTopic } from '@/modules/requests/infra/models/request-topic';

function SiteLayout({
  children,
  ...header
}: Omit<HeaderProps, 'onRequest'> & { children: ReactNode }) {
  const openRequest = useOpenRequest();
  return (
    <Layout onRequest={() => openRequest()} {...header}>
      {children}
    </Layout>
  );
}

export function SiteShell({
  children,
  requestTopics,
  requestContact,
}: {
  children: ReactNode;
  requestTopics: RequestTopic[];
  requestContact: (RequestContact & { id: number }) | null;
}) {
  const pathname = usePathname() ?? '/';
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return children;
  const invitation = pathname.startsWith('/reviews/invite/');

  return (
    <RequestProvider
      key={requestContact?.id ?? 'guest'}
      topics={requestTopics}
      contact={requestContact}
    >
      <AssistantChatProvider key={invitation ? 'invitation' : 'site'}>
        <SiteLayout signedIn={requestContact !== null}>{children}</SiteLayout>
      </AssistantChatProvider>
    </RequestProvider>
  );
}
