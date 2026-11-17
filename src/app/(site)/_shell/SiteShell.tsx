'use client';

import { useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AssistantChatProvider } from '@/modules/ai/presentation/assistant-chat';
import { RequestProvider } from '@/modules/requests/presentation/ui/providers/RequestProvider';
import type { RequestContact } from '@/modules/requests/presentation/ui/model/request-contact-context';
import { SiteLayout } from './SiteLayout';

export function SiteShell({
  children,
  requestContact,
  sessionUnavailable,
}: {
  children: ReactNode;
  requestContact: (RequestContact & { id: number }) | null;
  sessionUnavailable: boolean;
}) {
  const pathname = usePathname() ?? '/';
  const invitation = pathname.startsWith('/reviews/invite/');
  const accountId = requestContact?.id ?? null;
  const [session, setSession] = useState({
    accountId: sessionUnavailable ? undefined : accountId,
    generation: 0,
  });
  if (!sessionUnavailable && session.accountId !== accountId) {
    setSession({
      accountId,
      generation:
        session.accountId === undefined
          ? session.generation
          : session.generation + 1,
    });
  }

  return (
    <RequestProvider key={session.generation} contact={requestContact}>
      <AssistantChatProvider key={invitation ? 'invitation' : 'site'}>
        <SiteLayout
          signedIn={requestContact !== null}
          sessionUnavailable={sessionUnavailable}
          pathname={pathname}
          invitation={invitation}
        >
          {children}
        </SiteLayout>
      </AssistantChatProvider>
    </RequestProvider>
  );
}
