import { notFound } from 'next/navigation';
import { OfficeReviewDetail } from '@/modules/service-account/presentation/office/reviews/OfficeReviews';
import {
  isOfficeReviewId,
  parseOfficeSearch,
} from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficeItemPageProps } from '../../office-page';

export default async function ReviewPage({
  params,
  searchParams,
}: OfficeItemPageProps<{ id: string }>) {
  const { id } = await params;
  const { admin, query } = await requireOfficePage(
    ['reviews', id],
    searchParams
  );
  if (!isOfficeReviewId(id)) notFound();
  return (
    <OfficeReviewDetail
      id={id}
      search={parseOfficeSearch(query)}
      admin={admin}
    />
  );
}
