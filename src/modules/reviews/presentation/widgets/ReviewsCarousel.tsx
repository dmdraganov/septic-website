import { CardCarousel } from '@/shared/presentation/components/CardCarousel';
import type { Review } from '../../domain/review';
import { ReviewCard } from '../components/ReviewCard';
import styles from '../styles/reviews.module.css';

export function ReviewsCarousel({
  reviews,
  titleId,
}: {
  reviews: Review[];
  titleId: string;
}) {
  return (
    <CardCarousel
      titleId={titleId}
      trackClassName={styles.reviewsTrack}
      controlsClassName={styles.reviewsControls}
      groupStep
      labels={{
        navigation: 'Навигация по отзывам',
        counter: 'Отзывы',
        slide: 'Отзыв',
        previous: 'Предыдущие отзывы',
        next: 'Следующие отзывы',
      }}
      items={reviews.map((review) => ({
        key: review.id,
        content: <ReviewCard review={review} />,
      }))}
    />
  );
}
