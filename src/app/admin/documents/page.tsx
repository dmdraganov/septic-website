import { OfficeLegalDocuments } from '@/modules/legal-documents/presentation/office/OfficeLegalDocuments';
import { requireOfficePage, type OfficePageProps } from '../office-page';

export default async function DocumentsPage({ searchParams }: OfficePageProps) {
  await requireOfficePage(['documents'], searchParams, 'admin');
  return <OfficeLegalDocuments search={{}} />;
}
