'use client';

import { usePathname } from 'next/navigation';
import { type ReactNode } from 'react';
import './styles/index.css';
import { AssistantChatWidget } from './components/AssistantChatWidget';
import { AssistantChatContext } from './hooks/useAssistantChat';
import { useAssistantChatState } from './hooks/useAssistantChatState';
import { useCatalog } from '@/modules/products/presentation/ui/hooks/useCatalog';

export function AssistantChatProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const products = useCatalog();
  const currentProduct = products.find(
    (product) => pathname === `/products/${product.slug}`
  );
  const chat = useAssistantChatState(currentProduct);
  const showWidget =
    !pathname.startsWith('/reviews/invite/') &&
    pathname !== '/login' &&
    pathname !== '/register' &&
    pathname !== '/forgot-password';

  return (
    <AssistantChatContext.Provider value={chat}>
      {children}
      {showWidget && <AssistantChatWidget inline={pathname === '/account'} />}
    </AssistantChatContext.Provider>
  );
}
