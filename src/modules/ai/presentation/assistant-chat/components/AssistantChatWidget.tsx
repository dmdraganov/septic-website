import { Modal } from '@/shared/presentation/components/Modal';
import { MessageCircle, Waves } from 'lucide-react';
import { useAssistantChat } from '../hooks/useAssistantChat';
import { useChatViewport } from '../hooks/chat-view';
import { AssistantChatComposer } from './AssistantChatComposer';
import { AssistantChatHistory } from './AssistantChatHistory';
import { AssistantChatToolbar } from './AssistantChatToolbar';
import shellStyles from '../styles/shell.module.css';

export function AssistantChatWidget() {
  const { open, close, panel, announcement, openAssistantChat } =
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
