'use client';

import { useAssistantChat } from '@/modules/ai/presentation/assistant-chat';
import { MessageCircle } from 'lucide-react';
import { useEffect } from 'react';
import type { CatalogOption } from '../model/catalog-context';
import productDetailsStyles from '../styles/product-details.module.css';

const className = `text-button ${productDetailsStyles.productAssistantTrigger}`;
const content = (
  <>
    <MessageCircle size={20} aria-hidden="true" />
    <span>Спросить ИИ об этой модели</span>
  </>
);

export function ProductAssistantButton({
  product,
  preview = false,
}: {
  product: CatalogOption;
  preview?: boolean;
}) {
  if (preview) {
    return (
      <span className={className} role="button" aria-disabled="true">
        {content}
      </span>
    );
  }
  return <InteractiveAssistantButton product={product} />;
}

function InteractiveAssistantButton({ product }: { product: CatalogOption }) {
  const { openAssistantChat, preloadAssistantChat, registerProduct } =
    useAssistantChat();
  useEffect(() => registerProduct(product), [product, registerProduct]);

  return (
    <button
      className={className}
      onMouseEnter={preloadAssistantChat}
      onFocus={preloadAssistantChat}
      onClick={(event) => openAssistantChat(product, event.currentTarget)}
    >
      {content}
    </button>
  );
}
