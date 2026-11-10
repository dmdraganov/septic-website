import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { notFound } from 'next/navigation';
import { reviewRepository } from '@/modules/reviews/infra/repositories/review.repo';
import { ReviewForm } from '@/modules/reviews/presentation/widgets/ReviewForm';
import { profileAvatarPath } from '@/shared/domain/media/image';
import { serviceId } from '@/modules/service-account/domain/service-account';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { requireAccountUser } from '../../account-session';
import styles from '../../account-shell.module.css';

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
  const available = await reviewRepository.canReview(id.data, user.id);

  return (
    <div className={styles.subpage}>
      <Link
        className={`text-button ${styles.back}`}
        href={
          available
            ? `${accountSections.requests.href}#request-${id.data}`
            : accountSections.requests.href
        }
      >
        <ArrowLeft size={20} aria-hidden="true" />К обращениям
      </Link>
      <div className={styles.formPanel}>
        {available ? (
          <ReviewForm
            source={{ requestId: id.data }}
            name={user.name}
            avatarPath={profileAvatarPath(user.avatarPath)}
          />
        ) : (
          <>
            <h1>Отзыв недоступен</h1>
            <p className="muted">
              Оставить отзыв можно после выполнения своей заявки, если по ней
              ещё нет отзыва.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
