import { ArrowUp, Headset, Square } from 'lucide-react';
import { useAssistantChat } from '../hooks/useAssistantChat';

export function AssistantChatComposer() {
  const {
    input,
    isBusy,
    hasMessages,
    field,
    setInput,
    send,
    stopResponse,
    handoff,
  } = useAssistantChat();
  const submit = () => send(input);

  return (
    <footer className="assistant-chat-footer">
      {hasMessages && (
        <button
          className="assistant-chat-handoff"
          disabled={isBusy}
          onClick={handoff}
        >
          <Headset size={20} aria-hidden="true" />
          Обсудить со специалистом
        </button>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label htmlFor="assistant-chat-question">Ваш вопрос</label>
        <div className="assistant-chat-composer">
          <textarea
            ref={field}
            id="assistant-chat-question"
            name="assistant-chat-question"
            autoComplete="off"
            rows={2}
            value={input}
            placeholder="Например, что учесть при монтаже…"
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                submit();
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
              disabled={!input.trim()}
              aria-label="Отправить вопрос"
            >
              <ArrowUp size={20} aria-hidden="true" />
            </button>
          )}
        </div>
      </form>
      <p>
        Не указывайте личные данные в чате.{' '}
        <span>Ответы не заменяют консультацию специалиста.</span>
      </p>
    </footer>
  );
}
