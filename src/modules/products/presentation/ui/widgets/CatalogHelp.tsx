'use client';
import { MessageCircle } from 'lucide-react';
import { useAssistantChat } from '@/modules/ai/presentation/assistant-chat';
import catalogStyles from '../styles/catalog.module.css';
export function CatalogHelp() {
  const { openAssistantChat } = useAssistantChat();
  return (
    <p className={catalogStyles.catalogHelp}>
      Не знаете, какая модель подойдёт?{' '}
      <button
        className="text-button"
        onClick={(event) => openAssistantChat(undefined, event.currentTarget)}
      >
        <MessageCircle size={20} aria-hidden="true" />
        Спросить ИИ-консультанта
      </button>
    </p>
  );
}
