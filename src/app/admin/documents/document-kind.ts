import { notFound } from 'next/navigation';
import { isLegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';

export function requireDocumentKind(value: string) {
  if (!isLegalDocumentKind(value)) notFound();
  return value;
}
