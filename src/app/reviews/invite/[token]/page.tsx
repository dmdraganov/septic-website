import type { Metadata } from 'next';
import { ReviewInvite } from '@/pages/Utility';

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
  return <ReviewInvite key={token} token={token} />;
}
