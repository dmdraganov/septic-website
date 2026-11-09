import { useEffect, useState } from 'react';

export function ResendCodeButton({
  sending,
  disabled,
  onResend,
}: {
  sending: boolean;
  disabled: boolean;
  onResend: () => void;
}) {
  const [until] = useState(() => Date.now() + 60_000);
  const [seconds, setSeconds] = useState(60);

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
          : 'Отправить код ещё раз'}
    </button>
  );
}
