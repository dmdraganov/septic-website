import { ChevronRight, ClipboardList, type LucideIcon } from 'lucide-react';
import { startChoices } from '../data/start-choices';
import { useAssistantChat } from '../hooks/useAssistantChat';

function StarterButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick}>
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
      <ChevronRight size={20} aria-hidden="true" />
    </button>
  );
}

export function AssistantChatWelcome() {
  const { currentProduct, openAssistantChat, send } = useAssistantChat();

  return (
    <div className="assistant-chat-welcome">
      <h3>Выберите тему или задайте вопрос</h3>
      <div className="assistant-chat-starters">
        {currentProduct && (
          <StarterButton
            icon={ClipboardList}
            label={`Вопрос о модели ${currentProduct.name}`}
            onClick={() => openAssistantChat(currentProduct)}
          />
        )}
        {startChoices.map((choice) => (
          <StarterButton
            key={choice.topic}
            icon={choice.icon}
            label={choice.label}
            onClick={() => send(choice.label, choice.topic)}
          />
        ))}
      </div>
      <p className="assistant-chat-welcome-note">
        Подбор модели и технические решения подтвердит специалист.
      </p>
    </div>
  );
}
