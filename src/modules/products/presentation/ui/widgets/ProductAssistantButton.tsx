'use client';

import { useAssistantChat } from '@/modules/ai/presentation/assistant-chat';
import { MessageCircle } from 'lucide-react';
import type { Product } from '@/modules/products/infra/models/product';
import productDetailsStyles from '../styles/product-details.module.css';

export function ProductAssistantButton({ product }: { product: Product }) {
  const { openAssistantChat } = useAssistantChat();
  return (
    <button
      className={`text-button ${productDetailsStyles.productAssistantTrigger}`}
      onClick={(event) => openAssistantChat(product, event.currentTarget)}
    >
      <MessageCircle size={20} aria-hidden="true" />
      <span>Спросить ИИ об этой модели</span>
    </button>
  );
}
