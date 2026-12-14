import { AccountRequestReview } from '@/modules/reviews/presentation/widgets/AccountRequestReview';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { serviceId } from '@/modules/service-account/domain/service-account';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { requireAccountUser } from '../../../account-session';

export const metadata: Metadata = {
  title: 'Оставить отзыв',
};

export default async function RequestReviewPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const { requestId } = await params;
  if (!/^[1-9]\d*$/.test(requestId)) notFound();
  const id = serviceId.safeParse(Number(requestId));
  if (!id.success) notFound();
  const user = await requireAccountUser(
    `${accountSections.reviews.href}/${id.data}`
  );
  return <AccountRequestReview requestId={id.data} user={user} />;
}
