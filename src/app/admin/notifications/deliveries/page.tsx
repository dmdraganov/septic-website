import { OfficeNotificationDeliveries } from '@/modules/service-account/presentation/office/notifications/OfficeNotifications';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from '../../office-page';

export default async function NotificationDeliveriesPage({
  searchParams,
}: OfficePageProps) {
  const { query } = await requireOfficePage(
    ['notifications', 'deliveries'],
    searchParams
  );
  return <OfficeNotificationDeliveries search={parseOfficeSearch(query)} />;
}
