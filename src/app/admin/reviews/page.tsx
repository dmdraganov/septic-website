import { redirect } from 'next/navigation';
import { OfficeReviews } from '@/modules/service-account/presentation/office/reviews/OfficeReviews';
import { officeHref } from '@/modules/service-account/presentation/office/office-ui';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../office-page';

export default async function ReviewsPage({ searchParams }: OfficePageProps) {
  const { admin, query } = await requireOfficePage(['reviews'], searchParams);
  const search = parseOfficeSearch(query);
  if (search.review) {
    redirect(
      officeHref('/admin/reviews/' + search.review, { back: search.back })
    );
  }
  return <OfficeReviews search={search} admin={admin} />;
}
