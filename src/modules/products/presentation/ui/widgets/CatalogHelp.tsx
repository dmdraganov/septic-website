'use client';
import { MessageCircle } from 'lucide-react';
import { useAssistantChat } from '@/modules/ai/presentation/assistant-chat';
import { RequestButton } from '@/modules/requests/presentation/ui/components/RequestButton';
import catalogStyles from '../styles/catalog.module.css';

export function CatalogHelp({
  withRequest = false,
}: {
  withRequest?: boolean;
}) {
  const { openAssistantChat, preloadAssistantChat } = useAssistantChat();
  const ask = (
    <button
      type="button"
      className="text-button"
      onMouseEnter={preloadAssistantChat}
      onFocus={preloadAssistantChat}
      onClick={(event) => openAssistantChat(undefined, event.currentTarget)}
    >
      <MessageCircle size={20} aria-hidden="true" />
      Спросить ИИ-консультанта
    </button>
  );
  return withRequest ? (
    <section
      className={catalogStyles.helpPanel}
      aria-labelledby="catalog-help-title"
    >
      <h2 id="catalog-help-title">Не знаете, какая модель подойдёт?</h2>
      <div className="button-row">
        <RequestButton arrow={false} />
        {ask}
      </div>
    </section>
  ) : (
    <p className={catalogStyles.catalogHelp}>
      Не знаете, какая модель подойдёт? {ask}
    </p>
  );
}
