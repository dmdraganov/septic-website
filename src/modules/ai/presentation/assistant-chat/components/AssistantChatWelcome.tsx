import { availableProducts } from '@/modules/products/presentation/data/products';
import {
  ChevronRight,
  ClipboardList,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { usePathname } from 'next/navigation';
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
    <button onClick={onClick}>
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
      <ChevronRight size={20} aria-hidden="true" />
    </button>
  );
}

export function AssistantChatWelcome() {
  const pathname = usePathname() ?? '/';
  const { openAssistantChat, send } = useAssistantChat();
  const currentProduct = availableProducts.find(
    (product) => pathname === `/products/${product.slug}`
  );

  return (
    <div className="assistant-chat-welcome">
      <span className="assistant-chat-welcome-icon">
        <Waves size={24} aria-hidden="true" />
      </span>
      <h3>
        Помогу разобраться
        <br />с выбором септика
      </h3>
      <p>Расскажите о доме и участке или выберите тему. Телефон не нужен.</p>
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
