import { revalidatePath } from 'next/cache';
import { publishOfficeDocument } from '@/modules/legal-documents/application/office-documents';
import type { LegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';
import { OfficeError } from '@/shared/domain/office-operation';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { adminId } from '../preview-admin';

export async function publishDocumentPreview(
  kind: LegalDocumentKind,
  id: number,
  text: string,
  restore: boolean,
  key: string
): Promise<FormActionResult> {
  try {
    const document = await publishOfficeDocument(
      await adminId(),
      kind,
      id,
      text,
      restore,
      key
    );
    revalidatePath('/', 'layout');
    return {
      href:
        '/admin/documents/' +
        kind +
        '/' +
        document.id +
        (restore
          ? '?documentResult=restored&from=' + id
          : '?documentResult=published'),
    };
  } catch (error) {
    return {
      error:
        error instanceof OfficeError
          ? error.message
          : 'Не удалось опубликовать документ. Проверьте доступ и повторите попытку.',
    };
  }
}
