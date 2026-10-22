'use client';

import { createContext, useContext } from 'react';
import { type AssistantChatState } from './useAssistantChatState';

export const AssistantChatContext = createContext<AssistantChatState | null>(
  null
);

export function useAssistantChat() {
  const value = useContext(AssistantChatContext);
  if (!value) throw new Error('AssistantChatProvider is required');
  return value;
}
