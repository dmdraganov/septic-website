import type { Metadata } from 'next';
import { ReviewInvitation } from '@/modules/reviews/presentation/widgets/ReviewInvitation';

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
    <section key={token} className="review-page container">
      <div className="review-panel">
        <ReviewInvitation token={token} />
      </div>
    </section>
  );
}
