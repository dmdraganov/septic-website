import type { LegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';
import { officeReturnHref } from '@/shared/domain/office-search';

export function documentListPath(kind: LegalDocumentKind) {
  return '/admin/documents/' + kind;
}

export function officeDocumentBack(kind: LegalDocumentKind, back?: string) {
  return officeReturnHref(back, [
    '/admin/audit',
    '/admin/documents',
    documentListPath(kind),
  ]);
}
