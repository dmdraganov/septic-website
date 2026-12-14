import Link from 'next/link';

export const chatPrivacyNotice = 'Историю диалога получает поставщик ИИ.';

export function AssistantChatPrivacyNotice({ id }: { id?: string }) {
  return (
    <p id={id} className="caption muted">
      {chatPrivacyNotice} Для черновика опишите задачу и укажите населённый
      пункт или СНТ без точного адреса. Имя и телефон укажите в форме заявки.{' '}
      <Link
        className="underline"
        href="/privacy"
        target="_blank"
        rel="noopener noreferrer"
      >
        Политика обработки данных
      </Link>
    </p>
  );
}
