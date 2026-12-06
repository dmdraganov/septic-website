import { revalidatePath } from 'next/cache';
import { requireRole } from '@/modules/auth/application/require-role';
import { publishOfficeDocument } from '@/modules/legal-documents/application/office-documents';
import {
  legalDocuments,
  type LegalDocumentKind,
} from '@/modules/legal-documents/domain/legal-document-kind';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { failure, token } from '../office-action-support';
import { officeHref } from '../office-ui';

export async function publishDocument(
  kind: LegalDocumentKind,
  id: number,
  text: string,
  restore: boolean,
  key: string,
  back?: string
): Promise<FormActionResult> {
  try {
    const actor = await requireRole(await token(), ['admin']);
    const document = await publishOfficeDocument(
      actor.id,
      kind,
      id,
      text,
      restore,
      key
    );
    revalidatePath(legalDocuments[kind].href);
    return {
      href: officeHref('/admin/documents/' + kind + '/' + document.id, {
        documentResult: restore ? 'restored' : 'published',
        from: restore ? String(id) : undefined,
        back,
      }),
    };
  } catch (error) {
    return failure(error);
  }
}
