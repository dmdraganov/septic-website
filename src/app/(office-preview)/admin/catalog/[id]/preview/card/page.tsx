import { redirect } from 'next/navigation';
import { parseOfficeSearch } from '@/modules/service-account/presentation/office/search-params';
import { officeHref } from '@/shared/domain/office-search';
import {
  requireOfficeId,
  requireOfficePage,
  type OfficeItemPageProps,
} from '@/app/admin/office-page';

export default async function ProductCardPreviewRedirect({
  params,
  searchParams,
}: OfficeItemPageProps<{ id: string }>) {
  const { id } = await params;
  const { query } = await requireOfficePage(
    ['catalog', id, 'preview', 'card'],
    searchParams,
    'admin'
  );
  const { back } = parseOfficeSearch(query, ['back']);
  redirect(
    officeHref(`/admin/catalog/${requireOfficeId(id)}/preview`, {
      back,
      catalogPreview: 'card',
    })
  );
}
