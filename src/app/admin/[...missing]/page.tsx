import { notFound } from 'next/navigation';
import { requireOfficePage, type OfficeItemPageProps } from '../office-page';

export default async function MissingOfficePage({
  params,
  searchParams,
}: OfficeItemPageProps<{ missing: string[] }>) {
  const { missing } = await params;
  await requireOfficePage(missing, searchParams);
  notFound();
}
