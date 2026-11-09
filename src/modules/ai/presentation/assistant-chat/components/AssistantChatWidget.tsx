import { Modal } from '@/shared/presentation/components/Modal';
import clsx from 'clsx';
import { MessageCircle, Waves } from 'lucide-react';
import { useAssistantChat } from '../hooks/useAssistantChat';
import { useChatViewport } from '../hooks/chat-view';
import { AssistantChatComposer } from './AssistantChatComposer';
import { AssistantChatHistory } from './AssistantChatHistory';
import { AssistantChatToolbar } from './AssistantChatToolbar';

export function AssistantChatWidget({ inline }: { inline: boolean }) {
  const {
    open,
    close,
    hasMessages,
    launcher,
    panel,
    announcement,
    openAssistantChat,
  } = useAssistantChat();
  useChatViewport(open, panel);

  return (
    <>
      <div
        className={clsx(
          'assistant-chat-dock',
          inline && 'assistant-chat-dock-inline'
        )}
      >
        <button
          ref={launcher}
          className="assistant-chat-launcher"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={(event) => openAssistantChat(undefined, event.currentTarget)}
        >
          <span className="assistant-chat-launcher-icon">
            <MessageCircle size={24} aria-hidden="true" />
          </span>
          <span>
            <strong>ИИ-консультант</strong>
            <span>
              {hasMessages ? 'Продолжить диалог' : 'Помощь с выбором септика'}
            </span>
          </span>
        </button>
      </div>
      <Modal
        open={open}
        onClose={close}
        title="Консультант по септикам"
        descriptionId="assistant-chat-description"
        className="assistant-chat-modal"
      >
        <div className="assistant-chat-panel" ref={panel}>
          <header className="assistant-chat-header">
            <span className="assistant-chat-mark">
              <Waves aria-hidden="true" />
            </span>
            <div>
              <h2 tabIndex={-1} data-initial-focus>
                Консультант по септикам
              </h2>
              <p id="assistant-chat-description">
                ИИ-помощник по выбору септика
              </p>
            </div>
          </header>
          <AssistantChatToolbar />
          <AssistantChatHistory />
          <div
            className="sr-only"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {announcement}
          </div>
          <AssistantChatComposer />
        </div>
      </Modal>
    </>
  );
}
