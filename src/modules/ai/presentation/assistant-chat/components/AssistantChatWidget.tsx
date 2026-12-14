import { Modal } from '@/shared/presentation/components/Modal';
import { MessageCircle, Waves } from 'lucide-react';
import { catchError } from 'next/error';
import { lazy, Suspense } from 'react';
import { useAssistantChat } from '../hooks/useAssistantChat';
import { useChatViewport } from '../hooks/chat-view';
import { loadAssistantChatContent } from '../lib/load-chat-content';
import shellStyles from '../styles/shell.module.css';
import { AssistantChatReset } from './AssistantChatReset';
import { AssistantChatSkeleton } from './AssistantChatSkeleton';

const AssistantChatContent = lazy(loadAssistantChatContent);
const AssistantChatBoundary = catchError(() => (
  <p className="p-6" role="alert">
    Не удалось загрузить чат. Обновите страницу и попробуйте снова.
  </p>
));

export function AssistantChatWidget() {
  const { open, close, panel, openAssistantChat, preloadAssistantChat } =
    useAssistantChat();
  useChatViewport(open, panel);

  return (
    <>
      <button
        type="button"
        className={`icon-button ${shellStyles.assistantChatLauncher}`}
        data-assistant-chat-launcher
        aria-label="ИИ-консультант"
        title="ИИ-консультант"
        aria-haspopup="dialog"
        aria-expanded={open}
        onMouseEnter={preloadAssistantChat}
        onFocus={preloadAssistantChat}
        onClick={(event) => openAssistantChat(undefined, event.currentTarget)}
      >
        <MessageCircle size={22} aria-hidden="true" />
      </button>
      <Modal
        open={open}
        onClose={close}
        title="Консультант по септикам"
        descriptionId="assistant-chat-description"
        className={shellStyles.assistantChatModal}
      >
        <div className={shellStyles.assistantChatPanel} ref={panel}>
          <header className={shellStyles.assistantChatHeader}>
            <span className={shellStyles.assistantChatMark}>
              <Waves aria-hidden="true" />
            </span>
            <div className={shellStyles.assistantChatHeading}>
              <h2 tabIndex={-1} data-initial-focus>
                Консультант по септикам
              </h2>
              <p id="assistant-chat-description" className="sr-only">
                ИИ-помощник по выбору септика
              </p>
            </div>
            <AssistantChatReset />
          </header>
          <AssistantChatBoundary>
            <Suspense fallback={<AssistantChatSkeleton />}>
              <AssistantChatContent />
            </Suspense>
          </AssistantChatBoundary>
        </div>
      </Modal>
    </>
  );
}
