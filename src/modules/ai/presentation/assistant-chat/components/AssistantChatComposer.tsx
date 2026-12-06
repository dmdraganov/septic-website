import { Modal } from '@/shared/presentation/components/Modal';
import { ArrowUp, Headset, Square } from 'lucide-react';
import { useState } from 'react';
import { useAssistantChat } from '../hooks/useAssistantChat';
import composerStyles from '../styles/composer.module.css';
import {
  AssistantChatPrivacyNotice,
  chatPrivacyNotice,
} from './AssistantChatPrivacyNotice';

export function AssistantChatComposer() {
  const {
    messageForm,
    isBusy,
    isPreparingHandoff,
    hasMessages,
    field: fieldRef,
    send,
    stopResponse,
    handoff,
  } = useAssistantChat();
  const [showPrivacy, setShowPrivacy] = useState(false);
  const inputField = messageForm.register('input');
  const submit = messageForm.handleSubmit(({ input }) => send(input));

  return (
    <footer className={composerStyles.assistantChatFooter}>
      <p hidden id="assistant-chat-privacy">
        {chatPrivacyNotice}
      </p>
      <form noValidate onSubmit={submit}>
        <label htmlFor="assistant-chat-question">Ваш вопрос</label>
        <div className={composerStyles.assistantChatComposer}>
          <textarea
            {...inputField}
            ref={(element) => {
              inputField.ref(element);
              fieldRef.current = element;
            }}
            id="assistant-chat-question"
            aria-describedby="assistant-chat-privacy"
            autoComplete="off"
            rows={1}
            disabled={isPreparingHandoff}
            placeholder="Например, какой объём?"
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void submit();
              }
            }}
          />
          {isBusy ? (
            <button
              type="button"
              onClick={stopResponse}
              aria-label="Остановить ответ"
            >
              <Square size={16} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={isPreparingHandoff || !messageForm.formState.isValid}
              aria-label="Отправить вопрос"
            >
              <ArrowUp size={20} aria-hidden="true" />
            </button>
          )}
        </div>
      </form>
      <div className={composerStyles.assistantChatActions}>
        {hasMessages && (
          <button
            type="button"
            className={`text-button ${composerStyles.assistantChatHandoff}`}
            disabled={isBusy || isPreparingHandoff}
            aria-busy={isPreparingHandoff}
            onClick={handoff}
          >
            <Headset size={20} aria-hidden="true" />
            {isPreparingHandoff
              ? 'Подготавливаем заявку…'
              : 'Обсудить со специалистом'}
          </button>
        )}
        <button
          type="button"
          className={`text-button ${composerStyles.assistantChatPrivacy}`}
          aria-haspopup="dialog"
          onClick={(event) => {
            event.currentTarget.focus();
            setShowPrivacy(true);
          }}
        >
          О данных
        </button>
      </div>
      <Modal
        open={showPrivacy}
        onClose={() => setShowPrivacy(false)}
        title="Как используются данные"
        showHeading
        descriptionId="assistant-chat-privacy-details"
        className="compact-modal"
      >
        <AssistantChatPrivacyNotice id="assistant-chat-privacy-details" />
      </Modal>
    </footer>
  );
}
