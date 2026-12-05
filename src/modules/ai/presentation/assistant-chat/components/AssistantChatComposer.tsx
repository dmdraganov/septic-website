import { ArrowUp, Headset, Square } from 'lucide-react';
import Link from 'next/link';
import { useAssistantChat } from '../hooks/useAssistantChat';
import composerStyles from '../styles/composer.module.css';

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
  const inputField = messageForm.register('input');
  const submit = messageForm.handleSubmit(({ input }) => send(input));

  return (
    <footer className={composerStyles.assistantChatFooter}>
      <p
        className={composerStyles.assistantChatPrivacy}
        id="assistant-chat-privacy"
      >
        Историю диалога получает поставщик ИИ. Для черновика опишите задачу и
        укажите населённый пункт или СНТ без точного адреса. Имя и телефон
        укажите в форме заявки.{' '}
        <Link href="/privacy" target="_blank" rel="noopener noreferrer">
          Политика обработки данных
        </Link>
      </p>
      {hasMessages && (
        <button
          className={composerStyles.assistantChatHandoff}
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
            rows={2}
            disabled={isPreparingHandoff}
            placeholder="Например, что учесть при монтаже…"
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
    </footer>
  );
}
