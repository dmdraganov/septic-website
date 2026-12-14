import { Modal } from '@/shared/presentation/components/Modal';
import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useWatch } from 'react-hook-form';
import { useAssistantChat } from '../hooks/useAssistantChat';
import shellStyles from '../styles/shell.module.css';

export function AssistantChatReset() {
  const { messageForm, hasMessages, reset, isPreparingHandoff } =
    useAssistantChat();
  const input = useWatch({ control: messageForm.control, name: 'input' });
  const [confirmReset, setConfirmReset] = useState(false);

  if (!hasMessages && !input && !confirmReset) return null;

  return (
    <>
      <button
        type="button"
        className={`icon-button ${shellStyles.assistantChatReset}`}
        aria-label="Начать заново"
        title="Начать заново"
        aria-haspopup="dialog"
        disabled={isPreparingHandoff}
        onClick={(event) => {
          event.currentTarget.focus();
          setConfirmReset(true);
        }}
      >
        <RotateCcw size={20} aria-hidden="true" />
      </button>
      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Начать новый диалог?"
        showHeading
        descriptionId="assistant-chat-reset-description"
        className="compact-modal"
      >
        <p id="assistant-chat-reset-description" className="muted">
          История диалога и черновик вопроса будут удалены.
        </p>
        <div className="button-row">
          <button
            type="button"
            className="button"
            onClick={() => setConfirmReset(false)}
          >
            Сохранить диалог
          </button>
          <button
            type="button"
            className="button secondary"
            onClick={async () => {
              await reset();
              setConfirmReset(false);
            }}
          >
            Начать новый диалог
          </button>
        </div>
      </Modal>
    </>
  );
}
