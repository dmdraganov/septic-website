'use client';

import { usePathname } from 'next/navigation';
import { type ReactNode } from 'react';
import { AssistantChatWidget } from './components/AssistantChatWidget';
import { AssistantChatContext } from './hooks/useAssistantChat';
import { useAssistantChatState } from './hooks/useAssistantChatState';

export function AssistantChatProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const chat = useAssistantChatState(pathname);
  const available =
    !pathname.startsWith('/reviews/invite/') &&
    pathname !== '/login' &&
    pathname !== '/register' &&
    pathname !== '/forgot-password';

  return (
    <AssistantChatContext.Provider value={chat}>
      {children}
      {available && <AssistantChatWidget />}
    </AssistantChatContext.Provider>
  );
}
