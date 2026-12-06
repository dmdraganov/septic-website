import { type UIMessage } from 'ai';
import { Streamdown } from 'streamdown';
import { useAssistantChat } from '../hooks/useAssistantChat';
import { messageText, PREPARING_REPLY } from '../lib/messages';
import { AssistantChatWelcome } from './AssistantChatWelcome';
import historyStyles from '../styles/history.module.css';

function AssistantChatMessage({
  message,
  isAnimating,
}: {
  message: UIMessage;
  isAnimating: boolean;
}) {
  const text = messageText(message);
  if (!text) return null;

  const isAssistant = message.role === 'assistant';
  return (
    <article
      className={historyStyles.assistantChatMessage}
      data-role={message.role}
      aria-label={message.role === 'user' ? 'Вы' : 'ИИ-консультант'}
    >
      {isAssistant && (
        <span className={historyStyles.assistantChatMessageAuthor}>
          ИИ-консультант
        </span>
      )}
      {isAssistant ? (
        <Streamdown
          className={historyStyles.assistantChatMarkdown}
          controls={false}
          tableMaxHeight={0}
          isAnimating={isAnimating}
          skipHtml
        >
          {text}
        </Streamdown>
      ) : (
        <p>{text}</p>
      )}
    </article>
  );
}

export function AssistantChatHistory() {
  const {
    model,
    messages,
    status,
    isBusy,
    error,
    scroll,
    onHistoryScroll,
    retry,
    reset,
  } = useAssistantChat();
  const lastMessageId = messages.at(-1)?.id;
  const errorStatus =
    error && 'statusCode' in error ? error.statusCode : undefined;
  const errorMessage =
    errorStatus === 413
      ? 'Диалог слишком длинный. Начните новый диалог.'
      : errorStatus === 429 || errorStatus === 503
        ? 'ИИ-консультант временно недоступен. Попробуйте позже или обратитесь к специалисту.'
        : 'Не удалось получить ответ. Попробуйте ещё раз.';

  return (
    <div
      className={historyStyles.assistantChatHistory}
      ref={scroll}
      onScroll={onHistoryScroll}
      role="region"
      aria-label="История диалога"
      tabIndex={0}
    >
      {model && (
        <p className={historyStyles.assistantChatContext}>
          О модели {model.name}
        </p>
      )}
      {!messages.length ? (
        <AssistantChatWelcome />
      ) : (
        messages.map((message) => (
          <AssistantChatMessage
            key={message.id}
            message={message}
            isAnimating={status === 'streaming' && message.id === lastMessageId}
          />
        ))
      )}
      {isBusy && (
        <p className={historyStyles.assistantChatHistoryNote} role="status">
          {status === 'submitted' ? PREPARING_REPLY : 'Пишу ответ…'}
        </p>
      )}
      {error && (
        <div className={historyStyles.assistantChatError}>
          <p role="alert">{errorMessage}</p>
          <button
            className="text-button"
            type="button"
            onClick={errorStatus === 413 ? reset : retry}
          >
            {errorStatus === 413 ? 'Начать новый диалог' : 'Повторить запрос'}
          </button>
        </div>
      )}
    </div>
  );
}
