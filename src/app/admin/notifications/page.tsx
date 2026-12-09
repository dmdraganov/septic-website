import { redirect } from 'next/navigation';
import { OfficeNotifications } from '@/modules/service-account/presentation/office/notifications/OfficeNotifications';
import { officeHref } from '@/modules/service-account/presentation/office/office-ui';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../office-page';

export default async function NotificationsPage({
  searchParams,
}: OfficePageProps) {
  const { query } = await requireOfficePage(['notifications'], searchParams);
  const search = parseOfficeSearch(query);
  if (search.delivery !== undefined || search.deliveryPage) {
    const delivery =
      search.delivery ?? (search.view === 'failed' ? 'failed' : undefined);
    redirect(
      officeHref('/admin/notifications/deliveries', {
        delivery,
        page: search.deliveryPage ?? search.page,
        pageSize: search.pageSize,
        sort: search.sort,
      })
    );
  }
  return <OfficeNotifications search={search} />;
}
