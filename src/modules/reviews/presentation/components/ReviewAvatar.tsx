'use client';

import { type Review } from '../../domain/review';
import { mediaFilename } from '@/shared/domain/media/image';
import Image from 'next/image';
import reviewsStyles from '../styles/reviews.module.css';

export function ReviewAvatar({
  review,
  lazy = false,
  previewSrc,
}: {
  review: Review;
  lazy?: boolean;
  previewSrc?: string;
}) {
  if (!mediaFilename('reviews', review.avatar)) return null;

  return (
    <Image
      sizes="48px"
      className={reviewsStyles.reviewAvatar}
      src={previewSrc ?? review.avatar}
      alt={`Фото автора: ${review.author}`}
      width={48}
      height={48}
      unoptimized
      loading={lazy ? 'lazy' : undefined}
    />
  );
}
