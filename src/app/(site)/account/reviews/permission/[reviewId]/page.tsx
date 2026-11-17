import { notFound } from 'next/navigation';
import z from 'zod';
import { ReviewPermission } from '@/modules/reviews/presentation/widgets/ReviewPermission';
import { AccountSection } from '../../../AccountSection';
import { requireAccountUser } from '../../../account-session';

export default async function AccountPermissionPage({
  params,
}: {
  params: Promise<{ reviewId: string }>;
}) {
  const { reviewId } = await params;
  if (!z.uuid().safeParse(reviewId).success) notFound();
  const user = await requireAccountUser(
    '/account/reviews/permission/' + reviewId
  );
  return (
    <AccountSection title="Публикация отзыва">
      <ReviewPermission owner={{ reviewId, userId: user.id }} />
    </AccountSection>
  );
}
