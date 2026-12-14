import type { Metadata } from 'next';
import { ReviewInvitation } from '@/modules/reviews/presentation/widgets/ReviewInvitation';
import reviewInviteStyles from '@/modules/reviews/presentation/styles/review-invite.module.css';

export const metadata: Metadata = {
  title: 'Оставить отзыв',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function Invitation({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <section
      key={token}
      className={`${reviewInviteStyles.reviewPage} container`}
    >
      <div className={reviewInviteStyles.reviewPanel}>
        <ReviewInvitation token={token} />
      </div>
    </section>
  );
}
