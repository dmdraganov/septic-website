import { useEffect, useState } from 'react';
import { emailCodeResendDelayMs } from '../../domain/email-challenge';

export function ResendCodeButton({
  sending,
  disabled,
  sentAt,
  label = 'Отправить код ещё раз',
  onResend,
}: {
  sending: boolean;
  disabled: boolean;
  sentAt?: number;
  label?: string;
  onResend: () => void;
}) {
  const [until] = useState(
    () => (sentAt ?? Date.now()) + emailCodeResendDelayMs
  );
  const [seconds, setSeconds] = useState(() =>
    Math.max(0, Math.ceil((until - Date.now()) / 1000))
  );

  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);

  return (
    <button
      className="text-button"
      type="button"
      disabled={disabled || sending || seconds > 0}
      aria-busy={sending}
      onClick={onResend}
    >
      {sending
        ? 'Отправляем код…'
        : seconds > 0
          ? `Повторить отправку через ${seconds} с`
          : label}
    </button>
  );
}
