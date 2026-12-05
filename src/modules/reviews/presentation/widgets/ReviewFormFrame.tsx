import type { ReactNode } from 'react';
import reviewInviteStyles from '../styles/review-invite.module.css';
export function ReviewFormFrame({
  accountReview = false,
  children,
}: {
  accountReview?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={reviewInviteStyles.reviewFormFrame}>
      <header className={reviewInviteStyles.reviewStaticHeading}>
        <h1>{accountReview ? 'Оставить отзыв' : 'Поделитесь впечатлениями'}</h1>
        <p className="muted">
          Расскажите о выборе септика, монтаже или обслуживании.
        </p>
      </header>
      {children}
    </div>
  );
}
