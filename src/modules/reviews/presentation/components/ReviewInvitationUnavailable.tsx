'use client';

import Link from 'next/link';

export function ReviewInvitationUnavailable({ token }: { token: string }) {
  const stateText =
    token === 'used'
      ? 'По этому приглашению отзыв уже отправлен'
      : token === 'expired'
        ? 'Срок действия ссылки истёк'
        : token === 'error'
          ? 'Не удалось проверить приглашение'
          : 'Ссылка для отзыва недействительна';
  return (
    <>
      <h1>{stateText}</h1>
      <p className="muted">
        Свяжитесь с нами, чтобы уточнить возможность оставить отзыв.
      </p>
      <Link className="button" href="/contacts" referrerPolicy="no-referrer">
        Связаться с нами
      </Link>
    </>
  );
}
