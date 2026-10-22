import type { Metadata } from 'next';
import { NotFoundState } from '@/shared/presentation/widgets/NotFoundState';

export const metadata: Metadata = { title: 'Страница не найдена' };

export default function NotFound() {
  return <NotFoundState />;
}
