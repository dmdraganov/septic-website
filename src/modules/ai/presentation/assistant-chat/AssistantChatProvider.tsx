'use client';

import { usePathname } from 'next/navigation';
import { type ReactNode } from 'react';
import './styles/index.css';
import { AssistantChatWidget } from './components/AssistantChatWidget';
import { AssistantChatContext } from './hooks/useAssistantChat';
import { useAssistantChatState } from './hooks/useAssistantChatState';

export function AssistantChatProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const chat = useAssistantChatState();
  const invitation = pathname.startsWith('/reviews/invite/');

  return (
    <AssistantChatContext.Provider value={chat}>
      {children}
      {!invitation && <AssistantChatWidget />}
    </AssistantChatContext.Provider>
  );
}
