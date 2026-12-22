import { ChevronRight, Star } from 'lucide-react';
import Link from 'next/link';
import { accountSections } from '@/shared/presentation/data/account-sections';
import styles from './service-dashboard.module.css';

export function AccountReviewPrompt({
  id,
  topic,
}: {
  id: number;
  topic: string;
}) {
  return (
    <Link
      className={styles.reviewPrompt}
      href={`${accountSections.reviews.href}/${id}`}
    >
      <Star size={20} aria-hidden="true" />
      <span>
        <strong>Оставить отзыв о работе</strong>
        <span className="caption">
          <span className="inline-meta">
            <span>{topic}</span>
            <span>Заявка № {id}</span>
          </span>
        </span>
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </Link>
  );
}
