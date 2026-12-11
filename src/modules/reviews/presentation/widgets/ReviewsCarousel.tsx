import { CardCarousel } from '@/shared/presentation/components/CardCarousel';
import type { Review } from '../../domain/review';
import { ReviewCard } from '../components/ReviewCard';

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
