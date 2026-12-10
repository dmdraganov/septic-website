import { useAssistantChat } from '../hooks/useAssistantChat';
import { AssistantChatComposer } from './AssistantChatComposer';
import { AssistantChatHistory } from './AssistantChatHistory';

export function AssistantChatContent() {
  const { announcement } = useAssistantChat();

  return (
    <>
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
    </>
  );
}
