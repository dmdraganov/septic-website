'use client';

import { useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AssistantChatProvider } from '@/modules/ai/presentation/assistant-chat';
import { RequestProvider } from '@/modules/requests/presentation/ui/providers/RequestProvider';
import { SiteLayout } from './SiteLayout';
import { useSiteSession } from './useSiteSession';

export function SiteShell({
  children,
  catalogHref,
}: {
  children: ReactNode;
  catalogHref: string;
}) {
  const pathname = usePathname() ?? '/';
  const invitation = pathname.startsWith('/reviews/invite/');
  const session = useSiteSession();
  const accountId = session.contact?.id ?? null;
  const [scope, setScope] = useState({
    accountId: undefined as number | null | undefined,
    generation: 0,
  });
  if (session.status === 'ready' && scope.accountId !== accountId) {
    setScope({
      accountId,
      generation:
        scope.accountId === undefined ? scope.generation : scope.generation + 1,
    });
  }

  return (
    <RequestProvider key={scope.generation} contact={session.contact}>
      <AssistantChatProvider key={invitation ? 'invitation' : 'site'}>
        <SiteLayout
          signedIn={session.contact !== null}
          showOfficeLink={session.contact?.showOfficeLink ?? false}
          sessionStatus={session.status}
          retrySession={session.retry}
          pathname={pathname}
          invitation={invitation}
          catalogHref={catalogHref}
        >
          {children}
        </SiteLayout>
      </AssistantChatProvider>
    </RequestProvider>
  );
}
