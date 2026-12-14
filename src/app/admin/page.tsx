import { OfficeDashboard } from '@/modules/service-account/presentation/office/OfficeDashboard';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { requireOfficePage, type OfficePageProps } from './office-page';

export default async function DashboardPage({ searchParams }: OfficePageProps) {
  const { actorId, admin, query } = await requireOfficePage([], searchParams);
  const search = parseOfficeSearch(query);

  return (
    <>
      {!admin && search.roleChanged === '1' && (
        <p className="action-message" role="status">
          Ваша роль изменена на «Менеджер». Здесь доступны рабочие разделы
          панели.
        </p>
      )}
      <OfficeDashboard search={search} actorId={actorId} />
    </>
  );
}
