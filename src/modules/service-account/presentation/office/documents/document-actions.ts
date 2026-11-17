'use server';

import { requireRole } from '@/modules/auth/application/require-role';
import { saveOfficeDocument } from '@/modules/legal-documents/application/office-documents';
import type { LegalDocumentKind } from '@/modules/legal-documents/domain/legal-document-kind';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { token, failure } from '../office-action-support';
import { officeDocumentFormSchema } from '../office-form-schemas';

export async function saveDocumentEdit(
  kind: LegalDocumentKind,
  id: number | undefined,
  previousText: string | undefined,
  form: FormData
): Promise<FormActionResult> {
  try {
    const actor = await requireRole(await token(), ['admin']);
    const { markdown: text, key } = officeDocumentFormSchema.parse(
      Object.fromEntries(form)
    );
    const saved = await saveOfficeDocument(
      kind,
      text,
      id,
      previousText,
      actor.id,
      key
    );
    return id
      ? { message: 'Черновик сохранён.' }
      : { href: '/admin/documents/' + kind + '/' + saved.id };
  } catch (error) {
    return failure(error);
  }
}
