import Link from 'next/link';
import type { ReviewInviteUnavailable } from '../../domain/review-invite';

export function ReviewInvitationUnavailable({
  state,
}: {
  state: ReviewInviteUnavailable;
}) {
  const stateText =
    state === 'used'
      ? 'По этому приглашению отзыв уже отправлен'
      : state === 'expired'
        ? 'Срок действия ссылки истёк'
        : state === 'error'
          ? 'Не удалось проверить приглашение'
          : 'Ссылка для отзыва недействительна';
  return (
    <div className="review-invitation-status">
      <h1>{stateText}</h1>
      <p className="muted">
        Свяжитесь с нами, чтобы уточнить возможность оставить отзыв.
      </p>
      <Link className="button" href="/contacts" referrerPolicy="no-referrer">
        Связаться с нами
      </Link>
    </div>
  );
}
