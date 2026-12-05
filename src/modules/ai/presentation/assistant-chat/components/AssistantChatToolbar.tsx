import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { useAssistantChat } from '../hooks/useAssistantChat';
import toolbarStyles from '../styles/toolbar.module.css';

export function AssistantChatToolbar() {
  const { model, messageForm, hasMessages, reset, isPreparingHandoff } =
    useAssistantChat();
  const input = useWatch({ control: messageForm.control, name: 'input' });
  const [confirmReset, setConfirmReset] = useState(false);
  const canReset = hasMessages || Boolean(input);
  const resetTrigger = useRef<HTMLButtonElement>(null);
  const resetCancel = useRef<HTMLButtonElement>(null);
  const wasConfirmingReset = useRef(false);

  useEffect(() => {
    if (confirmReset) resetCancel.current?.focus({ preventScroll: true });
    else if (wasConfirmingReset.current)
      resetTrigger.current?.focus({ preventScroll: true });
    wasConfirmingReset.current = confirmReset;
  }, [confirmReset]);

  if (confirmReset) {
    return (
      <div
        className={toolbarStyles.assistantChatResetConfirm}
        role="group"
        aria-label="Начать новый диалог?"
      >
        <p>Удалить историю и начать новый диалог?</p>
        <div>
          <button
            ref={resetCancel}
            className="text-button"
            onClick={() => setConfirmReset(false)}
          >
            Сохранить диалог
          </button>
          <button
            className="text-button"
            onClick={async () => {
              await reset();
              setConfirmReset(false);
            }}
          >
            Начать новый
          </button>
        </div>
      </div>
    );
  }

  if (!model && !canReset) return null;

  return (
    <div className={toolbarStyles.assistantChatToolbar}>
      {model && <span>О модели {model.name}</span>}
      <button
        ref={resetTrigger}
        className={toolbarStyles.assistantChatReset}
        aria-hidden={!canReset}
        disabled={!canReset || isPreparingHandoff}
        onClick={() => setConfirmReset(true)}
      >
        <RotateCcw size={20} aria-hidden="true" />
        Начать заново
      </button>
    </div>
  );
}
